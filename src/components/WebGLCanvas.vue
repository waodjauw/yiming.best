<script setup lang="ts">
import { ref } from 'vue'
import { useThreeScene } from '../composables/useThreeScene'
import type { SceneFactory } from '../three/types'

/**
 * 承载一个 three.js 场景的画布。
 * 预渲染的 HTML 里只有一个画着点阵底纹的 div（variant 决定底纹样式）；
 * 浏览器空闲时再加载 three.js，第一帧画好后画布淡入、盖住底纹。
 * 指针事件挂在父元素上（画布本身不接收事件，不挡住上面的文字和按钮）。
 */
const props = defineProps<{
  load: () => Promise<SceneFactory>
  variant: 'field' | 'orb'
  label: string
  /** 只在满足这个媒体查询时启用 WebGL，否则一直显示静态底纹 */
  media?: string
}>()

const host = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)

const { ready } = useThreeScene(host, canvas, props.load, {
  pointerTarget: () => host.value?.parentElement,
  scrollTarget: () => host.value?.parentElement,
  media: props.media,
})
</script>

<template>
  <div ref="host" class="webgl" :class="[`webgl--${variant}`, { 'is-ready': ready }]" role="img" :aria-label="label">
    <canvas ref="canvas" class="webgl__canvas" />
  </div>
</template>

<style scoped>
.webgl {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.webgl__canvas {
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 1.6s var(--ease-out);
}

.webgl.is-ready .webgl__canvas {
  opacity: 1;
}

/* 没有 WebGL / 还没加载完时的静态底纹：一格一格的小「卡片」 */
.webgl--field {
  background-color: var(--bg);
  background-image:
    linear-gradient(var(--paper-line) 2px, transparent 2px),
    linear-gradient(90deg, var(--bg) 6px, transparent 6px);
  background-size: 26px 12px, 26px 12px;
  background-position: 0 4px, 0 0;
  -webkit-mask-image: linear-gradient(180deg, #000 55%, transparent 100%);
  mask-image: linear-gradient(180deg, #000 55%, transparent 100%);
}

.webgl--field.is-ready {
  background-image: none;
}

.webgl--orb {
  background: radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--gold) 22%, transparent) 0, transparent 38%);
  -webkit-mask-image: radial-gradient(closest-side, #000 72%, transparent 100%);
  mask-image: radial-gradient(closest-side, #000 72%, transparent 100%);
}

.webgl--orb.is-ready {
  background: none;
}
</style>
