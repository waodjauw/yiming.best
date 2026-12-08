import type { Directive } from 'vue'

/**
 * v-reveal：元素滚进视口时加上 data-revealed 属性，配合 base.css 里的 [data-reveal] 做进场动画。
 *
 *   <div data-reveal v-reveal>            淡入 + 上移
 *   <div data-reveal="blur" v-reveal="120">  模糊到清晰，延迟 120ms
 *
 * data-reveal 必须写在模板里（这样预渲染的 HTML 里就有，首屏不会先显示再藏起来）；
 * 指令只在浏览器里生效，预渲染阶段什么也不做。
 */
let observer: IntersectionObserver | null = null

function getObserver(): IntersectionObserver {
  if (observer) return observer
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        // 用属性而不是 class：组件重新渲染时 Vue 会整体重写 class，手动加的 class 会被冲掉
        ;(entry.target as HTMLElement).dataset.revealed = ''
        observer!.unobserve(entry.target)
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  )
  return observer
}

export const vReveal: Directive<HTMLElement, number | undefined> = {
  mounted(el, binding) {
    if (binding.value) el.style.setProperty('--reveal-delay', String(binding.value))
    if (!('IntersectionObserver' in window)) {
      el.dataset.revealed = ''
      return
    }
    getObserver().observe(el)
  },
  beforeUnmount(el) {
    observer?.unobserve(el)
  },
}

/** 告诉 index.html 里的保底脚本：进场动画已经接管，不用强制显示内容了 */
export function markRevealReady() {
  ;(window as unknown as { __revealReady?: boolean }).__revealReady = true
}
