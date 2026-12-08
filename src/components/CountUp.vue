<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * 数字滚动到位。预渲染的 HTML 里直接是最终值；
 * 浏览器里如果它还在视口下方，先归零，滚到时再从 0 数上去。
 */
const props = withDefaults(defineProps<{ value: number; duration?: number }>(), { duration: 1600 })

const el = ref<HTMLElement | null>(null)
const shown = ref(props.value)
let io: IntersectionObserver | null = null
let raf = 0

const fmt = (n: number) => n.toLocaleString('en-US')

function run() {
  const start = performance.now()
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / props.duration)
    const eased = 1 - Math.pow(1 - t, 4)
    shown.value = Math.round(props.value * eased)
    if (t < 1) raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
}

onMounted(() => {
  if (!el.value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (el.value.getBoundingClientRect().top < window.innerHeight) return
  shown.value = 0
  io = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      io?.disconnect()
      run()
    },
    { threshold: 0.6 },
  )
  io.observe(el.value)
})

onBeforeUnmount(() => {
  io?.disconnect()
  cancelAnimationFrame(raf)
})
</script>

<template>
  <span ref="el" class="count-up">{{ fmt(shown) }}</span>
</template>

<style scoped>
.count-up {
  font-variant-numeric: tabular-nums;
}
</style>
