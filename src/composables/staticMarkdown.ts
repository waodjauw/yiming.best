import { defineAsyncComponent, type Component, type HydrationStrategy } from 'vue'

/**
 * Markdown 正文（文章、项目详情）是纯静态 HTML：没有按钮、没有响应式数据。
 * 预渲染出来的 HTML 已经是最终结果，浏览器端再 hydrate 一遍只是把几千个代码高亮节点白白走一遍，
 * 长文章在手机上会阻塞主线程几百毫秒（Lighthouse 的 TBT）。
 *
 * 所以首屏打开时这部分永远不 hydrate（Vue 3.5 的「懒 hydration」，策略里不调用 hydrate 即可）。
 * 站内跳转过来时不走 hydration，而是正常渲染，不受影响。
 */
const neverHydrate: HydrationStrategy = () => {}

export function defineStaticMarkdown(loader: () => Promise<{ default: Component }>) {
  return defineAsyncComponent({ loader, hydrate: neverHydrate })
}
