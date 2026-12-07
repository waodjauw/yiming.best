/**
 * 留言表单的校验规则。
 * 前端（src/components/ContactForm.vue）和后端（functions/api/contact.ts）共用这一份，
 * 保证两边规则永远一致：前端校验是为了体验，后端校验才是真正的防线。
 */

export const LIMITS = {
  nameMax: 50,
  messageMin: 5,
  messageMax: 2000,
  emailMax: 254,
} as const

export interface ContactInput {
  name: string
  email: string
  message: string
}

export type ContactField = keyof ContactInput

export type ValidationResult =
  | { ok: true; data: ContactInput }
  | { ok: false; errors: Partial<Record<ContactField, string>> }

// 够用的邮箱格式检查：本地部分@域名.后缀，不含空白。完全按 RFC 5322 校验没有必要。
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** 按「字符」而不是 UTF-16 码元计数，emoji 也只算 1 个字 */
export function charLength(value: string): number {
  return Array.from(value).length
}

export function validateContact(raw: unknown): ValidationResult {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  const email = typeof input.email === 'string' ? input.email.trim() : ''
  const message = typeof input.message === 'string' ? input.message.trim() : ''

  const errors: Partial<Record<ContactField, string>> = {}

  if (!name) errors.name = '请填写称呼'
  else if (charLength(name) > LIMITS.nameMax) errors.name = `称呼最多 ${LIMITS.nameMax} 个字`

  if (!email) errors.email = '请填写邮箱'
  else if (email.length > LIMITS.emailMax || !EMAIL_RE.test(email)) errors.email = '邮箱格式不正确'

  const len = charLength(message)
  if (len < LIMITS.messageMin) errors.message = `留言至少 ${LIMITS.messageMin} 个字`
  else if (len > LIMITS.messageMax) errors.message = `留言最多 ${LIMITS.messageMax} 个字`

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, data: { name, email, message } }
}
