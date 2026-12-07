import { describe, expect, it, vi } from 'vitest'
import { validateContact, charLength } from '../shared/contact'
import {
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_SECONDS,
  beijingTime,
  handleContact,
  type ContactEnv,
} from '../server/contact-handler'

/** 用 Map 模拟 Cloudflare KV（只实现用到的 get / put） */
function fakeKV() {
  const store = new Map<string, string>()
  return {
    store,
    kv: {
      async get(key: string, type?: string) {
        const value = store.get(key) ?? null
        return value !== null && type === 'json' ? JSON.parse(value) : value
      },
      async put(key: string, value: string) {
        store.set(key, value)
      },
    } as unknown as NonNullable<ContactEnv['RATE_LIMIT']>,
  }
}

const WEBHOOK = 'https://open.feishu.cn/open-apis/bot/v2/hook/test'
const NOW = Date.UTC(2026, 11, 8, 1, 30, 0) // 北京时间 2026-12-08 09:30:00

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://yiming.best/api/contact', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://yiming.best',
      'CF-Connecting-IP': '203.0.113.7',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const valid = { name: '张三', email: 'zhangsan@example.com', message: '你好，想聊聊前端岗位。' }

function setup(larkResponse: unknown = { code: 0, msg: 'success' }) {
  const { kv, store } = fakeKV()
  const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
    new Response(JSON.stringify(larkResponse), { status: 200 }),
  )
  const env: ContactEnv = { LARK_WEBHOOK_URL: WEBHOOK, RATE_LIMIT: kv }
  let now = NOW
  const deps = { fetch: fetchMock as unknown as typeof fetch, now: () => now }
  return { env, deps, fetchMock, store, setNow: (t: number) => (now = t) }
}

describe('validateContact', () => {
  it('合法输入会去掉首尾空白', () => {
    const r = validateContact({ name: '  张三 ', email: ' a@b.cn ', message: '  12345  ' })
    expect(r).toEqual({ ok: true, data: { name: '张三', email: 'a@b.cn', message: '12345' } })
  })

  it('称呼必填且不超过 50 字', () => {
    expect(validateContact({ ...valid, name: '' })).toMatchObject({ ok: false, errors: { name: '请填写称呼' } })
    expect(validateContact({ ...valid, name: '字'.repeat(50) }).ok).toBe(true)
    expect(validateContact({ ...valid, name: '字'.repeat(51) }).ok).toBe(false)
  })

  it('邮箱格式', () => {
    for (const email of ['a@b', 'a b@c.com', '@c.com', 'abc', 'a@b.c']) {
      expect(validateContact({ ...valid, email }).ok, email).toBe(false)
    }
    expect(validateContact({ ...valid, email: 'first.last+tag@sub.example.co' }).ok).toBe(true)
  })

  it('留言 5–2000 字，按字符计数（emoji 算 1 个）', () => {
    expect(charLength('👍👍👍👍👍')).toBe(5)
    expect(validateContact({ ...valid, message: '👍👍👍👍👍' }).ok).toBe(true)
    expect(validateContact({ ...valid, message: '1234' }).ok).toBe(false)
    expect(validateContact({ ...valid, message: 'a'.repeat(2000) }).ok).toBe(true)
    expect(validateContact({ ...valid, message: 'a'.repeat(2001) }).ok).toBe(false)
  })

  it('字段类型不对时按空值处理', () => {
    const r = validateContact({ name: 123, email: null, message: ['x'] })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['email', 'message', 'name'])
  })
})

describe('beijingTime', () => {
  it('固定按 UTC+8 输出', () => {
    expect(beijingTime(NOW)).toBe('2026-12-08 09:30:00')
    expect(beijingTime(Date.UTC(2026, 11, 31, 16, 0, 0))).toBe('2027-01-01 00:00:00')
  })
})

describe('handleContact', () => {
  it('成功：发到飞书 webhook，消息里有来源、称呼、邮箱、国家、北京时间、留言', async () => {
    const { env, deps, fetchMock } = setup()
    const req = request({ ...valid, message: '第一行\n第二行', website: '' })
    Object.defineProperty(req, 'cf', { value: { country: 'CN' } })

    const res = await handleContact(req, env, deps)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })

    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(WEBHOOK)
    const payload = JSON.parse(String(init?.body))
    expect(payload.msg_type).toBe('post')
    const post = payload.content.post.zh_cn
    expect(post.title).toBe('yiming.best 官网留言')
    const text = JSON.stringify(post.content)
    for (const part of ['yiming.best 官网留言', '张三', 'zhangsan@example.com', 'CN', '2026-12-08 09:30:00（北京时间）', '第一行', '第二行']) {
      expect(text).toContain(part)
    }
  })

  it('LARK_TITLE_PREFIX 会加在标题前（本地调试用「[测试] 」）', async () => {
    const { env, deps, fetchMock } = setup()
    await handleContact(request(valid), { ...env, LARK_TITLE_PREFIX: '[测试] ' }, deps)
    const payload = JSON.parse(String(fetchMock.mock.calls[0][1]?.body))
    expect(payload.content.post.zh_cn.title).toBe('[测试] yiming.best 官网留言')
  })

  it('蜜罐字段被填写：假装成功，但不发消息、不计入限流', async () => {
    const { env, deps, fetchMock, store } = setup()
    const res = await handleContact(request({ ...valid, website: 'http://spam.example' }), env, deps)
    expect(res.status).toBe(200)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(store.size).toBe(0)
  })

  it('字段不合法：400 并返回每个字段的错误', async () => {
    const { env, deps, fetchMock } = setup()
    const res = await handleContact(request({ name: '', email: 'bad', message: 'hi' }), env, deps)
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(Object.keys(body.fields).sort()).toEqual(['email', 'message', 'name'])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('其他网站发来的请求：403', async () => {
    const { env, deps } = setup()
    const res = await handleContact(request(valid, { Origin: 'https://evil.example' }), env, deps)
    expect(res.status).toBe(403)
  })

  it('不是 JSON：415；JSON 写错：400；太大：413', async () => {
    const { env, deps } = setup()
    expect((await handleContact(request(valid, { 'Content-Type': 'text/plain' }), env, deps)).status).toBe(415)
    expect((await handleContact(request('{oops'), env, deps)).status).toBe(400)
    expect((await handleContact(request({ ...valid, message: 'a'.repeat(20000) }), env, deps)).status).toBe(413)
  })

  it(`同一 IP 一小时内最多 ${RATE_LIMIT_MAX} 次，超出返回 429 和 Retry-After，窗口过后恢复`, async () => {
    const { env, deps, fetchMock, setNow } = setup()
    for (let i = 0; i < RATE_LIMIT_MAX; i++) {
      expect((await handleContact(request(valid), env, deps)).status).toBe(200)
    }
    const limited = await handleContact(request(valid), env, deps)
    expect(limited.status).toBe(429)
    expect(Number(limited.headers.get('Retry-After'))).toBe(RATE_LIMIT_WINDOW_SECONDS)
    expect((await limited.json()).error).toContain('60 分钟')
    expect(fetchMock).toHaveBeenCalledTimes(RATE_LIMIT_MAX)

    // 别的 IP 不受影响
    expect((await handleContact(request(valid, { 'CF-Connecting-IP': '198.51.100.1' }), env, deps)).status).toBe(200)

    // 一小时后恢复
    setNow(NOW + RATE_LIMIT_WINDOW_SECONDS * 1000 + 1)
    expect((await handleContact(request(valid), env, deps)).status).toBe(200)
  })

  it('飞书返回错误码：502', async () => {
    const { env, deps } = setup({ code: 19024, msg: 'Key Words Not Found' })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await handleContact(request(valid), env, deps)
    expect(res.status).toBe(502)
  })

  it('没配置 webhook：500', async () => {
    const { env, deps } = setup()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await handleContact(request(valid), { ...env, LARK_WEBHOOK_URL: undefined }, deps)
    expect(res.status).toBe(500)
  })
})
