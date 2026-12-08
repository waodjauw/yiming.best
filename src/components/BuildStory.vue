<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import StoryScene from './StoryScene.vue'

/**
 * 首页中段：用 TaskFlow 的一个功能，走一遍「一句话 → 结构化数据 → 流式周报 → 上线」。
 *
 * 宽屏（且没开「减少动态效果」）时整段「钉住」：区块高 = 步数 × 85vh + 一屏，
 * 里面的内容 position: sticky 停在视口里，滚动只用来切换第几步。
 * 窄屏 / 减少动态效果 / 没有 JS：四步从上到下依次排开，每步进入视口时播放一次动画。
 */
const steps = [
  {
    kind: 'parse',
    kicker: '一句话建任务',
    title: '听懂一句大白话。',
    body: '在 TaskFlow 里输入「周五前完成项目报告，高优先级，工作类别」，AI 解析出标题、优先级、类别和截止时间，预填进表单，确认后才保存。',
    tech: 'Vue 3 · Pinia · DeepSeek',
  },
  {
    kind: 'guard',
    kicker: '结构化输出',
    title: '不轻信模型的 JSON。',
    body: '模型会多说一句话、包一层代码块、编出不存在的优先级。提示词约束 → 服务端提取 JSON → 前端白名单兜底 → 用户确认，每一层都假设上一层会漏。',
    tech: '正则提取 · 白名单 · 默认值',
    href: '/blog/llm-structured-output',
    hrefLabel: '读这篇文章',
  },
  {
    kind: 'stream',
    kicker: 'SSE 流式周报',
    title: '边生成，边显示。',
    body: '周报最长 2048 个 token，不让人干等：服务端把模型的流转成 SSE，前端用 fetch + ReadableStream 边收边渲染。断流时清空、从头重新生成，最多重试 2 次；关掉弹窗就用 AbortController 真正中止。',
    tech: 'SSE · ReadableStream · AbortController',
    href: '/blog/taskflow-sse-weekly-report',
    hrefLabel: '读这篇文章',
  },
  {
    kind: 'edge',
    kicker: '部署与限流',
    title: '放到离用户最近的地方。',
    body: '前端走 Cloudflare Pages 的 CDN，/api/ai/* 由 Pages Functions 处理，Key 只存在服务端；每个 IP 每小时最多 20 次，计数放在 KV，超了返回 429。',
    tech: 'Cloudflare Pages · Functions · KV',
    href: 'https://taskflow.yiming.best',
    hrefLabel: '在线体验 TaskFlow',
    external: true,
  },
] as const

const root = ref<HTMLElement | null>(null)
const stepEls = ref<HTMLElement[]>([])
const pinned = ref(false)
const active = ref(0)
const progress = ref(0)
// 每一步的动画是否在播：钉住时只有当前步；排开时看它是否在视口里
const live = ref<boolean[]>(steps.map(() => false))

let mq: MediaQueryList | null = null
let io: IntersectionObserver | null = null
let raf = 0

function measure() {
  raf = 0
  const el = root.value
  if (!el || !pinned.value) return
  const rect = el.getBoundingClientRect()
  const total = Math.max(1, rect.height - window.innerHeight)
  const p = Math.min(1, Math.max(0, -rect.top / total))
  progress.value = p
  const next = Math.min(steps.length - 1, Math.floor(p * steps.length))
  active.value = next
  const inView = rect.top < window.innerHeight && rect.bottom > 0
  live.value = steps.map((_, i) => inView && i === next)
}

function onScroll() {
  if (!raf) raf = requestAnimationFrame(measure)
}

function applyMode() {
  pinned.value = !!mq?.matches
  io?.disconnect()
  if (pinned.value) {
    measure()
  } else {
    live.value = steps.map(() => false)
    io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // v-for 里的 ref 数组不保证顺序，用 data-index 找是第几步
          const i = Number((entry.target as HTMLElement).dataset.index)
          if (Number.isNaN(i)) continue
          const copy = [...live.value]
          copy[i] = entry.isIntersecting
          live.value = copy
        }
      },
      { threshold: 0.35 },
    )
    stepEls.value.forEach((el) => io!.observe(el))
  }
}

/** 点上面的 01–04：滚到那一步的中间 */
function goTo(i: number) {
  const el = root.value
  if (!el) return
  if (!pinned.value) {
    stepEls.value.find((s) => s.dataset.index === String(i))?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return
  }
  const top = el.getBoundingClientRect().top + window.scrollY
  const total = el.offsetHeight - window.innerHeight
  window.scrollTo({ top: top + ((i + 0.5) / steps.length) * total, behavior: 'smooth' })
}

onMounted(() => {
  mq = window.matchMedia('(min-width: 960px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)')
  mq.addEventListener('change', applyMode)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  applyMode()
})

onBeforeUnmount(() => {
  mq?.removeEventListener('change', applyMode)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  io?.disconnect()
  cancelAnimationFrame(raf)
})
</script>

<template>
  <section
    ref="root"
    class="story"
    :class="{ 'is-pinned': pinned }"
    :style="{ '--steps': steps.length, '--p': progress }"
    aria-labelledby="story-title"
  >
    <div class="story__sticky">
      <div class="container story__frame">
        <header class="story__head">
          <p class="eyebrow">How I build · TaskFlow</p>
          <h2 id="story-title" class="story__title">从一句话，到一份周报。</h2>
          <ol class="story__nav" aria-label="步骤">
            <li v-for="(s, i) in steps" :key="s.kind">
              <button
                type="button"
                class="story__nav-btn"
                :class="{ 'is-active': pinned && i === active, 'is-past': pinned && i < active }"
                :aria-current="pinned && i === active ? 'step' : undefined"
                @click="goTo(i)"
              >
                <span class="story__nav-num">0{{ i + 1 }}</span>
                <span class="story__nav-label">{{ s.kicker }}</span>
              </button>
            </li>
          </ol>
        </header>

        <div class="story__steps">
          <article
            v-for="(s, i) in steps"
            :key="s.kind"
            ref="stepEls"
            :data-index="i"
            class="step"
            :class="{ 'is-active': !pinned || i === active, 'is-before': pinned && i < active }"
          >
            <div class="step__copy">
              <p class="step__kicker mono"><span>0{{ i + 1 }}</span>{{ s.kicker }}</p>
              <h3 class="step__title">{{ s.title }}</h3>
              <p class="step__body">{{ s.body }}</p>
              <p class="step__tech mono">{{ s.tech }}</p>
              <template v-if="'href' in s">
                <a v-if="'external' in s" class="step__link" :href="s.href" rel="noopener">{{ s.hrefLabel }} ↗</a>
                <RouterLink v-else class="step__link" :to="s.href">{{ s.hrefLabel }} →</RouterLink>
              </template>
            </div>
            <div class="step__scene">
              <StoryScene :kind="s.kind" :live="live[i]" />
            </div>
          </article>
        </div>

        <div class="story__ruler" aria-hidden="true">
          <span v-for="n in 17" :key="n" class="story__tick" :class="{ 'is-major': (n - 1) % 4 === 0 }" />
          <span class="story__marker" />
        </div>
        <p class="story__note mono" aria-hidden="true">示意数据 · Illustrative</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.story {
  position: relative;
  padding: clamp(64px, 10vw, 120px) 0;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  background:
    linear-gradient(90deg, color-mix(in srgb, var(--border) 55%, transparent) 1px, transparent 1px) 0 0 / calc(100% / 12) 100%,
    var(--bg);
}

.story__frame {
  position: relative;
}

.story__head {
  margin-bottom: clamp(32px, 5vw, 56px);
}

.story__title {
  font-size: clamp(28px, 4vw, 44px);
  letter-spacing: -0.025em;
}

.story__nav {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 0;
  margin: 22px 0 0;
  padding: 0;
  list-style: none;
}

.story__nav li {
  display: flex;
  align-items: center;
}

.story__nav li + li::before {
  content: '';
  width: clamp(16px, 3vw, 40px);
  height: 1px;
  margin: 0 10px;
  background: var(--border-strong);
}

.story__nav-btn {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  padding: 6px 2px;
  border: 0;
  background: none;
  font: inherit;
  color: var(--text-faint);
  cursor: pointer;
  transition: color 0.3s var(--ease-out);
}

.story__nav-btn:hover {
  color: var(--text);
}

.story__nav-num {
  font-family: var(--font-mono);
  font-size: 12px;
  letter-spacing: 0.1em;
}

.story__nav-label {
  font-size: 13px;
}

.story__nav-btn.is-active {
  color: var(--text);
}

.story__nav-btn.is-active .story__nav-num,
.story__nav-btn.is-past .story__nav-num {
  color: var(--gold-strong);
}

/* ---------- 每一步：左文右图 ---------- */
.step {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  align-items: center;
  gap: clamp(28px, 5vw, 80px);
  padding: clamp(28px, 5vw, 48px) 0;
}

.step + .step {
  border-top: 1px dashed var(--border);
}

.step__kicker {
  display: flex;
  gap: 12px;
  margin-bottom: 14px;
  color: var(--gold-strong);
}

.step__title {
  font-size: clamp(30px, 4vw, 48px);
  text-wrap: balance;
  line-height: 1.12;
  letter-spacing: -0.03em;
  font-weight: 600;
}

.step__body {
  max-width: 30em;
  margin-top: 18px;
  color: var(--text-muted);
  font-size: 16px;
}

.step__tech {
  margin-top: 18px;
  color: var(--text-faint);
  letter-spacing: 0.08em;
  text-transform: none;
}

.step__link {
  display: inline-block;
  margin-top: 14px;
  font-weight: 600;
  font-size: 15px;
}

.step__scene {
  display: flex;
  justify-content: center;
  padding: 0 20px 20px 0;
}

.story__ruler,
.story__note {
  display: none;
}

/* ---------- 钉住模式 ---------- */
.story.is-pinned {
  height: calc(var(--steps) * 85vh + 100vh);
  padding: 0;
}

.is-pinned .story__sticky {
  position: sticky;
  top: 0;
  height: 100vh;
  display: flex;
  align-items: center;
  padding-top: 68px;
  overflow: hidden;
}

.is-pinned .story__frame {
  display: grid;
  grid-template-rows: auto 1fr;
  height: min(100%, 760px);
}

.is-pinned .story__head {
  margin-bottom: 0;
}

.is-pinned .story__steps {
  display: grid;
  align-items: center;
}

.is-pinned .step {
  grid-area: 1 / 1;
  padding: 0;
  border: 0;
  visibility: hidden;
  /* 等淡出播完再隐藏，前后两步能交叉淡入淡出 */
  transition: visibility 0s linear 0.7s;
}

.is-pinned .step.is-active {
  visibility: visible;
  transition-delay: 0s;
}

.is-pinned .step__copy,
.is-pinned .step__scene {
  opacity: 0;
  transform: translateY(40px);
  transition:
    opacity 0.6s var(--ease-out),
    transform 0.9s var(--ease-out);
}

.is-pinned .step.is-before .step__copy,
.is-pinned .step.is-before .step__scene {
  transform: translateY(-40px);
}

.is-pinned .step.is-active .step__copy,
.is-pinned .step.is-active .step__scene {
  opacity: 1;
  transform: none;
  transition-delay: 0s;
}

.is-pinned .step.is-active .step__scene {
  transition-delay: 0.08s;
}

/* 右侧的刻度尺：金色标记随滚动往下走 */
.is-pinned .story__ruler {
  position: absolute;
  right: calc(var(--gutter) * -0.5);
  top: 12%;
  bottom: 12%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-end;
  width: 18px;
}

.story__tick {
  width: 6px;
  height: 1px;
  background: var(--border-strong);
}

.story__tick.is-major {
  width: 14px;
  background: var(--text-faint);
}

.story__marker {
  position: absolute;
  right: 0;
  top: calc(var(--p) * 100%);
  width: 26px;
  height: 1px;
  background: var(--gold);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--gold) 18%, transparent);
}

.is-pinned .story__note {
  display: block;
  position: absolute;
  right: var(--gutter);
  bottom: 0;
  font-size: 11px;
}

@media (max-width: 960px) {
  .step {
    /* minmax(0, 1fr) 而不是 1fr：否则输入框里不换行的那句话会把整列撑宽，窄屏横向溢出 */
    grid-template-columns: minmax(0, 1fr);
  }

  .step__scene {
    justify-content: flex-start;
  }
}
</style>
