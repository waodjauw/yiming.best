/**
 * Cloudflare Pages Function：/api/contact
 * 文件路径就是路由（functions/api/contact.ts → /api/contact）。
 * 只接受 POST；其他方法返回 405。具体逻辑在 server/contact-handler.ts，方便单元测试。
 */
import { handleContact, type ContactEnv } from '../../server/contact-handler'

export const onRequest: PagesFunction<ContactEnv> = (context) => {
  if (context.request.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: '只支持 POST' }), {
      status: 405,
      headers: { Allow: 'POST', 'Content-Type': 'application/json; charset=utf-8' },
    })
  }
  return handleContact(context.request, context.env)
}
