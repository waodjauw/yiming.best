import { ViteSSG } from 'vite-ssg'
import App from './App.vue'
import { routes } from './routes'
import { markRevealReady, vReveal } from './directives/reveal'
import './styles/variables.css'
import './styles/base.css'
import './styles/prose.css'

// vite-ssg：构建时在 Node 里把每个路由渲染成 HTML，浏览器里再「激活」（hydrate）成 Vue 应用
export const createApp = ViteSSG(
  App,
  {
    routes,
    scrollBehavior(to, _from, savedPosition) {
      if (savedPosition) return savedPosition
      if (to.hash) return { el: to.hash }
      return { top: 0 }
    },
  },
  ({ app, isClient }) => {
    app.directive('reveal', vReveal)
    if (isClient) markRevealReady()
  },
  // 一定要开：默认值是 false，浏览器端会清空预渲染的 HTML 再重新渲染一遍，
  // 正文先消失再出现，造成布局跳动（Lighthouse 的 CLS 会变差）
  { hydration: true },
)
