/** 全站共用的基本信息。改邮箱、域名只改这里。 */
export const SITE_URL = 'https://yiming.best'
export const SITE_NAME = '卢一铭'
export const SITE_TITLE = '卢一铭 · 全栈开发（偏前端）'
export const SITE_DESCRIPTION =
  '卢一铭的个人网站：全栈开发（偏前端），Vue 3 / React + TypeScript，Node.js（Express、NestJS）+ PostgreSQL。项目、经历与技术文章。'
/**
 * 线上开着 Cloudflare 的「邮箱地址混淆」：返回给浏览器的 HTML 里，mailto 链接和邮箱文字会被改写成
 * /cdn-cgi/l/email-protection 加一段解码脚本，和预渲染的 HTML 对不上，Vue 激活时会报 hydration mismatch。
 * 所以模板里显示这个邮箱的 <a> 都加了 data-allow-mismatch（Vue 3.5+），让 Vue 直接用自己渲染的内容；
 * 邮箱文字要放在单独的元素里（如 <span>），Vue 对和图标并排的裸文本节点不检查这个属性。
 */
export const EMAIL = 'hi@yiming.best'
export const GITHUB_USER = 'waodjauw'
export const GITHUB_URL = `https://github.com/${GITHUB_USER}`
