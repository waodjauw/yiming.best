/**
 * 留言接口的全部逻辑。functions/api/contact.ts 只是把 Cloudflare 的请求转进来。
 * 单独放一个文件，是为了在 Node 里用 Vitest 直接测（tests/contact.test.ts）。
 *
 * 处理顺序：
 *   来源检查 → 请求格式 / 大小 → 解析 JSON → 蜜罐 → 字段校验 → 按 IP 限流 → 发飞书 → 返回结果
 */
import { validateContact, type ContactInput } from '../shared/contact'

export interface ContactEnv {
  /** 飞书自定义机器人 webhook，密钥，线上用 `wrangler pages secret put` 配置 */
  LARK_WEBHOOK_URL?: string
  /** 可选：加在飞书消息标题前面，本地调试时设成「[测试] 」 */
  LARK_TITLE_PREFIX?: string
  /** KV，记录每个 IP 的留言次数 */
  RATE_LIMIT?: Pick<KVNamespace, 'get' | 'put'>
}

export interface ContactDeps {
  fetch: typeof fetch
  now: () => number
}

export const RATE_LIMIT_MAX = 5
export const RATE_LIMIT_WINDOW_SECONDS = 60 * 60
const MAX_BODY_BYTES = 16 * 1024
/** 蜜罐字段名：页面上对真人隐藏，脚本自动填表时往往会把它也填上 */
export const HONEYPOT_FIELD = 'website'

type Json = Record<string, unknown>

function json(status: number, body: Json, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  })
}

/** 北京时间（中国不实行夏令时，固定 UTC+8），格式 2026-12-08 09:30:00 */
export function beijingTime(ms: number): string {
  return new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 19).replace('T', ' ')
}

function countryLabel(code: string | undefined): string {
  if (!code) return '未知'
  try {
    const name = new Intl.DisplayNames(['zh-CN'], { type: 'region' }).of(code)
    return name && name !== code ? `${code}（${name}）` : code
  } catch {
    return code
  }
}

interface RateRecord {
  count: number
  resetAt: number
}

/**
 * 固定窗口限流：每个 IP 每小时最多 RATE_LIMIT_MAX 次。
 * KV 不是强一致的（不同机房之间同步有延迟），所以这是「大致」限流，挡住刷接口足够了。
 */
export async function checkRateLimit(
  kv: NonNullable<ContactEnv['RATE_LIMIT']>,
  ip: string,
  now: number,
): Promise<{ limited: boolean; retryAfter: number }> {
  const key = `contact:${ip}`
  const saved = await kv.get<RateRecord>(key, 'json')
  const record: RateRecord =
    saved && saved.resetAt > now ? saved : { count: 0, resetAt: now + RATE_LIMIT_WINDOW_SECONDS * 1000 }
  const retryAfter = Math.max(1, Math.ceil((record.resetAt - now) / 1000))

  if (record.count >= RATE_LIMIT_MAX) return { limited: true, retryAfter }

  record.count += 1
  // KV 的过期时间最少 60 秒；窗口结束后记录自动消失
  await kv.put(key, JSON.stringify(record), { expirationTtl: Math.max(60, retryAfter) })
  return { limited: false, retryAfter: 0 }
}

/** 拼飞书自定义机器人的「富文本（post）」消息。用户输入全部放在 text 标签里，不会被当成 Markdown 或链接解析。 */
export function buildLarkMessage(
  input: ContactInput,
  meta: { country: string; time: string; host: string; titlePrefix?: string },
) {
  const line = (label: string, value: string) => [
    { tag: 'text', text: `${label}：` },
    { tag: 'text', text: value },
  ]
  return {
    msg_type: 'post',
    content: {
      post: {
        zh_cn: {
          title: `${meta.titlePrefix ?? ''}yiming.best 官网留言`,
          content: [
            line('来源', `yiming.best 官网留言（${meta.host}）`),
            line('称呼', input.name),
            line('邮箱', input.email),
            line('访客国家/地区', meta.country),
            line('时间', `${meta.time}（北京时间）`),
            [{ tag: 'text', text: '留言：' }],
            ...input.message.split(/\r?\n/).map((text) => [{ tag: 'text', text }]),
          ],
        },
      },
    },
  }
}

async function sendToLark(webhook: string, payload: unknown, doFetch: typeof fetch): Promise<boolean> {
  try {
    const res = await doFetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    // 飞书出错时 HTTP 状态也可能是 200，要看返回体里的 code（成功是 0）
    const body = (await res.json().catch(() => null)) as { code?: number; StatusCode?: number; msg?: string } | null
    const code = body?.code ?? body?.StatusCode
    if (!res.ok || code !== 0) {
      console.error('飞书 webhook 返回错误', res.status, body?.code, body?.msg)
      return false
    }
    return true
  } catch (err) {
    console.error('飞书 webhook 请求失败', err)
    return false
  }
}

export async function handleContact(
  request: Request,
  env: ContactEnv,
  // 包一层箭头函数：Workers 里把 fetch 当成别的对象的方法调用会报 Illegal invocation
  deps: ContactDeps = { fetch: (input, init) => fetch(input, init), now: () => Date.now() },
): Promise<Response> {
  // 1. 来源检查：浏览器发 POST 一定带 Origin，不是本站页面发来的直接拒绝
  const origin = request.headers.get('Origin')
  const host = new URL(request.url).host
  if (origin) {
    let originHost = ''
    try {
      originHost = new URL(origin).host
    } catch {
      /* 非法 Origin 按不匹配处理 */
    }
    if (originHost !== host) return json(403, { ok: false, error: '请求来源不被允许' })
  }

  // 2. 只收 JSON，且限制大小
  if (!(request.headers.get('Content-Type') ?? '').includes('application/json')) {
    return json(415, { ok: false, error: '请求格式不正确' })
  }
  if (Number(request.headers.get('Content-Length') ?? 0) > MAX_BODY_BYTES) {
    return json(413, { ok: false, error: '内容太长' })
  }
  const text = await request.text()
  if (text.length > MAX_BODY_BYTES) return json(413, { ok: false, error: '内容太长' })

  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return json(400, { ok: false, error: '请求格式不正确' })
  }

  // 3. 蜜罐：真人看不到这个输入框，填了就是机器人。假装成功，不给它任何提示
  const honeypot = (body as Json | null)?.[HONEYPOT_FIELD]
  if (typeof honeypot === 'string' && honeypot.trim() !== '') return json(200, { ok: true })

  // 4. 字段校验（与前端同一套规则）
  const result = validateContact(body)
  if (!result.ok) return json(400, { ok: false, error: '请检查表单内容', fields: result.errors })

  if (!env.LARK_WEBHOOK_URL) {
    console.error('缺少环境变量 LARK_WEBHOOK_URL')
    return json(500, { ok: false, error: '留言功能暂未配置，请改用邮件联系' })
  }

  // 5. 按 IP 限流
  const now = deps.now()
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown'
  if (env.RATE_LIMIT) {
    const { limited, retryAfter } = await checkRateLimit(env.RATE_LIMIT, ip, now)
    if (limited) {
      const minutes = Math.ceil(retryAfter / 60)
      return json(
        429,
        { ok: false, error: `留言太频繁了，请 ${minutes} 分钟后再试`, retryAfter },
        { 'Retry-After': String(retryAfter) },
      )
    }
  } else {
    console.warn('没有绑定 RATE_LIMIT KV，本次不限流')
  }

  // 6. 发到飞书
  const cf = (request as Request & { cf?: { country?: string } }).cf
  const payload = buildLarkMessage(result.data, {
    country: countryLabel(cf?.country),
    time: beijingTime(now),
    host,
    titlePrefix: env.LARK_TITLE_PREFIX,
  })
  const sent = await sendToLark(env.LARK_WEBHOOK_URL, payload, deps.fetch)
  if (!sent) return json(502, { ok: false, error: '消息没发出去，请稍后再试或直接发邮件' })

  return json(200, { ok: true })
}
