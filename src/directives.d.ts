// 全局注册的 v-reveal 指令（src/directives/reveal.ts），给模板类型检查用
import type { vReveal } from './directives/reveal'

declare module 'vue' {
  interface GlobalDirectives {
    vReveal: typeof vReveal
  }
}

export {}
