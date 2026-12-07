import { onMounted, ref } from 'vue'

export type ThemeMode = 'system' | 'light' | 'dark'

const STORAGE_KEY = 'theme'
const ORDER: ThemeMode[] = ['system', 'light', 'dark']

/**
 * 三态主题：跟随系统 → 浅色 → 深色 → 跟随系统……
 * - 「跟随系统」时不写 data-theme，交给 CSS 的 prefers-color-scheme 处理
 * - 手动选择时写到 <html data-theme> 和 localStorage
 * 首屏防闪烁由 index.html 里的内联脚本负责，这里只管点击切换。
 */
export function useTheme() {
  // 预渲染时没有 localStorage，先按「跟随系统」渲染，挂载后再读真实值
  const mode = ref<ThemeMode>('system')

  onMounted(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') mode.value = saved
  })

  function apply(next: ThemeMode) {
    mode.value = next
    const root = document.documentElement
    if (next === 'system') {
      delete root.dataset.theme
      localStorage.removeItem(STORAGE_KEY)
    } else {
      root.dataset.theme = next
      localStorage.setItem(STORAGE_KEY, next)
    }
  }

  function cycle() {
    apply(ORDER[(ORDER.indexOf(mode.value) + 1) % ORDER.length])
  }

  return { mode, cycle }
}
