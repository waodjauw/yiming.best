import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import type { SceneFactory, SceneHandle, ThemeColors } from '../three/types'

function cssVar(style: CSSStyleDeclaration, name: string): string {
  return style.getPropertyValue(name).trim()
}

export function readThemeColors(): ThemeColors {
  const style = getComputedStyle(document.documentElement)
  return {
    bg: cssVar(style, '--bg'),
    paper: cssVar(style, '--bg-elevated'),
    line: cssVar(style, '--paper-line'),
    gold: cssVar(style, '--gold'),
    goldStrong: cssVar(style, '--gold-strong'),
    ink: cssVar(style, '--text'),
    dark: style.colorScheme === 'dark' || cssVar(style, 'color-scheme') === 'dark',
  }
}

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!c.getContext('webgl2')
  } catch {
    return false
  }
}

/** 浏览器空闲时再加载 three.js，别跟首屏抢主线程 */
function whenIdle(): Promise<void> {
  return new Promise((resolve) => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(() => resolve(), { timeout: 1500 })
    else setTimeout(resolve, 200)
  })
}

interface Options {
  /** 指针事件挂在哪个元素上（canvas 本身 pointer-events: none，压在内容下面） */
  pointerTarget?: () => HTMLElement | null | undefined
  /** 计算滚出进度用的元素，默认是 host */
  scrollTarget?: () => HTMLElement | null | undefined
  /** 满足这个媒体查询才启用（比如手机上首屏被文字盖住大半，不值得下载 three.js） */
  media?: string
}

/** 等元素接近视口（上下 600px 内）再加载，页尾的场景不在首屏抢资源 */
function whenNear(el: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        io.disconnect()
        resolve()
      },
      { rootMargin: '600px 0px' },
    )
    io.observe(el)
  })
}

/**
 * 把一个 three.js 场景挂到 canvas 上，统一处理：
 * - 懒加载：元素接近视口、且浏览器空闲时才 import three.js，预渲染（SSR）阶段完全不碰
 * - 不支持 WebGL2 → 什么也不做，留着 CSS 画的静态底纹
 * - prefers-reduced-motion → 只画静止的一帧，不跑动画循环
 * - 滚出视口 / 切到别的标签页 → 停掉 requestAnimationFrame
 * - 跟随浅色 / 深色主题换色；尺寸变化时重设画布
 */
export function useThreeScene(
  host: Ref<HTMLElement | null>,
  canvas: Ref<HTMLCanvasElement | null>,
  load: () => Promise<SceneFactory>,
  options: Options = {},
) {
  const ready = ref(false)
  let scene: SceneHandle | null = null
  let raf = 0
  let running = false
  let visible = false
  let disposed = false
  let last = 0
  let elapsed = 0
  const cleanups: (() => void)[] = []

  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

  function loop(now: number) {
    if (!scene || !running) return
    const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60
    last = now
    elapsed += dt
    scene.frame(elapsed, dt)
    raf = requestAnimationFrame(loop)
  }

  function start() {
    if (running || !scene || reduced() || document.hidden || !visible) return
    running = true
    last = 0
    raf = requestAnimationFrame(loop)
  }

  function stop() {
    running = false
    cancelAnimationFrame(raf)
  }

  function renderStill() {
    if (scene && !running) scene.frame(elapsed || 6, 0)
  }

  function resize() {
    const el = canvas.value
    if (!el || !scene) return
    const rect = el.getBoundingClientRect()
    scene.resize(Math.max(1, rect.width), Math.max(1, rect.height), Math.min(window.devicePixelRatio || 1, 1.75))
    renderStill()
  }

  function updateScroll() {
    const target = options.scrollTarget?.() ?? host.value
    if (!target || !scene?.setScroll) return
    const rect = target.getBoundingClientRect()
    const p = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height)))
    scene.setScroll(p)
  }

  onMounted(async () => {
    if (options.media && !window.matchMedia(options.media).matches) return
    if (!webglAvailable() || !host.value) return
    await whenNear(host.value)
    if (disposed) return
    await whenIdle()
    if (disposed || !canvas.value || !host.value) return

    let factory: SceneFactory
    try {
      factory = await load()
      if (disposed || !canvas.value) return
      scene = factory(canvas.value, readThemeColors())
    } catch (err) {
      console.warn('[webgl] 场景初始化失败，保留静态底纹', err)
      return
    }

    resize()
    updateScroll()
    renderStill()
    ready.value = true

    const ro = new ResizeObserver(resize)
    ro.observe(canvas.value)
    cleanups.push(() => ro.disconnect())

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        if (visible) start()
        else stop()
      },
      { rootMargin: '80px' },
    )
    io.observe(host.value)
    cleanups.push(() => io.disconnect())

    const onVisibility = () => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', onVisibility)
    cleanups.push(() => document.removeEventListener('visibilitychange', onVisibility))

    const onScroll = () => {
      updateScroll()
      if (!running) renderStill()
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    cleanups.push(() => window.removeEventListener('scroll', onScroll))

    // 主题：手动切换改的是 <html data-theme>，跟随系统时看 prefers-color-scheme
    const onTheme = () => {
      // 等 CSS 变量生效后再读
      requestAnimationFrame(() => {
        scene?.setColors(readThemeColors())
        renderStill()
      })
    }
    const mo = new MutationObserver(onTheme)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    cleanups.push(() => mo.disconnect())
    const mqDark = window.matchMedia('(prefers-color-scheme: dark)')
    mqDark.addEventListener('change', onTheme)
    cleanups.push(() => mqDark.removeEventListener('change', onTheme))

    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMotion = () => (mqMotion.matches ? (stop(), renderStill()) : start())
    mqMotion.addEventListener('change', onMotion)
    cleanups.push(() => mqMotion.removeEventListener('change', onMotion))

    const pointerEl = options.pointerTarget?.() ?? host.value
    if (scene.pointer && pointerEl) {
      const onMove = (e: PointerEvent) => {
        if (e.pointerType === 'touch') return
        const rect = canvas.value!.getBoundingClientRect()
        const x = ((e.clientX - rect.left) / rect.width) * 2 - 1
        const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1)
        scene?.pointer?.(x, y, true)
      }
      const onLeave = () => scene?.pointer?.(0, 0, false)
      pointerEl.addEventListener('pointermove', onMove, { passive: true })
      pointerEl.addEventListener('pointerleave', onLeave)
      cleanups.push(() => {
        pointerEl.removeEventListener('pointermove', onMove)
        pointerEl.removeEventListener('pointerleave', onLeave)
      })
    }

    start()
  })

  onBeforeUnmount(() => {
    disposed = true
    stop()
    cleanups.forEach((fn) => fn())
    scene?.dispose()
    scene = null
  })

  return { ready }
}
