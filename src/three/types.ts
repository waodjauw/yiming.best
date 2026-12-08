/** 从 CSS 变量里读出来的主题色，WebGL 场景跟着浅色 / 深色主题换色 */
export interface ThemeColors {
  bg: string
  paper: string
  line: string
  gold: string
  goldStrong: string
  ink: string
  dark: boolean
}

/**
 * 每个 WebGL 场景对外暴露的接口。生命周期（懒加载、暂停、主题、销毁）统一由
 * composables/useThreeScene.ts 管，场景本身只管「画」。
 */
export interface SceneHandle {
  resize(width: number, height: number, pixelRatio: number): void
  setColors(colors: ThemeColors): void
  /** 画一帧。time 是秒，dt 是距上一帧的秒数（已截断，切回标签页时不会突跳） */
  frame(time: number, dt: number): void
  /** 指针位置，归一化到 [-1, 1]，y 向上；inside=false 表示指针离开了 */
  pointer?(x: number, y: number, inside: boolean): void
  /** 宿主元素滚出视口的进度 0 → 1 */
  setScroll?(progress: number): void
  dispose(): void
}

export type SceneFactory = (canvas: HTMLCanvasElement, colors: ThemeColors) => SceneHandle
