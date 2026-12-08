<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'

/**
 * 「从一句话到一份周报」里每一步右边那张「纸」。全部是 HTML + CSS 动画：
 * live=true 时加 .is-live，CSS 动画从头播放；live=false 时停在最终状态。
 * 没有 JS / 减少动态效果时，看到的就是最终状态。
 */
const props = defineProps<{
  kind: 'parse' | 'guard' | 'stream' | 'edge'
  live: boolean
}>()

/* ---------- 第 1 步：一句话建任务 ---------- */
const sentence = '周五前完成项目报告，高优先级，工作类别'
const parsedFields = [
  { k: '标题', v: '完成项目报告' },
  { k: '优先级', v: 'high · 高', gold: true },
  { k: '类别', v: 'work · 工作' },
  { k: '截止', v: '本周五 18:00' },
]

/* ---------- 第 2 步：四层防线 ---------- */
type RawPart = { t: string; c?: 'noise' | 'bad' | 'fix' | 'key' | 'str' }
const rawLines: RawPart[][] = [
  [{ t: '好的，解析结果如下：', c: 'noise' }],
  [{ t: '```json', c: 'noise' }],
  [{ t: '{' }],
  [{ t: '  "title"', c: 'key' }, { t: ': ' }, { t: '"完成项目报告"', c: 'str' }, { t: ',' }],
  [{ t: '  "priority"', c: 'key' }, { t: ': ' }, { t: '"urgent"', c: 'bad' }, { t: '"medium"', c: 'fix' }, { t: ',' }],
  [{ t: '  "cat"', c: 'key' }, { t: ': ' }, { t: '"work"', c: 'str' }, { t: ',' }],
  [{ t: '  "confidence"', c: 'key' }, { t: ': ' }, { t: '"high"', c: 'str' }],
  [{ t: '}' }],
  [{ t: '```', c: 'noise' }],
]
const layers = ['提示词写死字段和可选值', '服务端用正则抠出 JSON', '前端白名单，不合法给默认值', '用户确认后才保存']

/* ---------- 第 3 步：SSE 流式周报（含一次断流重来） ---------- */
const report = [
  { label: '', text: '本周周报', h: true },
  { label: '已完成', text: '项目报告初稿；周报断流重试的端到端测试' },
  { label: '进行中', text: '手机端筛选面板，进度 60%' },
  { label: '下周', text: '给 AI 接口的限流补单元测试' },
]
const total = report.reduce((n, l) => n + l.label.length + l.text.length, 0)
const shown = ref(total)
const phase = ref<'idle' | 'streaming' | 'interrupted' | 'retrying' | 'done'>('done')
const chunks = ref(0)
let timer: ReturnType<typeof setTimeout> | null = null

const visibleReport = computed(() => {
  let left = shown.value
  return report.map((line) => {
    const label = line.label.slice(0, Math.max(0, left))
    left -= line.label.length
    const text = line.text.slice(0, Math.max(0, left))
    left -= line.text.length
    return { ...line, label, text, started: label.length + text.length > 0 }
  })
})

const statusText = computed(
  () =>
    ({
      idle: '等待中',
      streaming: '生成中…',
      interrupted: '连接中断',
      retrying: '重新生成（1/2）',
      done: '已完成',
    })[phase.value],
)

function clearTimer() {
  if (timer) clearTimeout(timer)
  timer = null
}

function streamTo(limit: number, next: () => void) {
  const tick = () => {
    if (shown.value >= limit) return next()
    const step = 1 + Math.floor(Math.random() * 3)
    shown.value = Math.min(limit, shown.value + step)
    chunks.value++
    timer = setTimeout(tick, 45 + Math.random() * 60)
  }
  tick()
}

function play() {
  clearTimer()
  shown.value = 0
  chunks.value = 0
  phase.value = 'streaming'
  timer = setTimeout(() => {
    streamTo(Math.floor(total * 0.45), () => {
      phase.value = 'interrupted'
      timer = setTimeout(() => {
        // 断流后续写不了：清空已显示的内容，从头重新生成
        shown.value = 0
        phase.value = 'retrying'
        timer = setTimeout(() => streamTo(total, () => (phase.value = 'done')), 500)
      }, 1100)
    })
  }, 500)
}

if (props.kind === 'stream') {
  watch(
    () => props.live,
    (live) => {
      if (typeof window === 'undefined') return
      if (live && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) play()
      else if (!live) {
        clearTimer()
        shown.value = total
        phase.value = 'done'
      }
    },
  )
}
onBeforeUnmount(clearTimer)

/* ---------- 第 4 步：边缘部署 + 限流 ---------- */
const nodes = [
  { k: '浏览器', v: 'Vue 3 单页应用' },
  { k: 'Cloudflare Pages', v: '静态资源走 CDN', gold: true },
  { k: 'Pages Functions', v: '/api/ai/*　Key 只在服务端' },
  { k: 'DeepSeek', v: '流式返回' },
]
const quota = 20
</script>

<template>
  <div class="paper" :class="[`paper--${kind}`, { 'is-live': live }]">
    <!-- 1. 一句话建任务 -->
    <template v-if="kind === 'parse'">
      <div class="paper__bar">
        <span class="mono">TaskFlow · 新建任务</span>
        <span class="paper__dots" aria-hidden="true"><i /><i /><i /></span>
      </div>
      <div class="ai-input">
        <span class="ai-input__spark" aria-hidden="true">✦</span>
        <span class="ai-input__typed" :style="{ '--chars': sentence.length }">{{ sentence }}</span>
      </div>
      <p class="ai-hint"><span class="ai-hint__dot" />AI 解析完成，请确认后保存 · 置信度 高</p>
      <dl class="fields">
        <div v-for="(f, i) in parsedFields" :key="f.k" class="fields__row" :style="{ '--i': i }">
          <dt>{{ f.k }}</dt>
          <dd :class="{ 'is-gold': f.gold }">{{ f.v }}</dd>
        </div>
      </dl>
      <div class="fake-actions" aria-hidden="true">
        <span class="fake-btn">取消</span>
        <span class="fake-btn fake-btn--primary">保存</span>
      </div>
    </template>

    <!-- 2. 四层防线 -->
    <template v-else-if="kind === 'guard'">
      <div class="paper__bar">
        <span class="mono">假如模型这样回</span>
        <span class="paper__dots" aria-hidden="true"><i /><i /><i /></span>
      </div>
      <div class="raw" role="presentation">
        <div v-for="(line, i) in rawLines" :key="i" class="raw__line">
          <span v-for="(part, j) in line" :key="j" :class="part.c ? `raw__${part.c}` : undefined">{{ part.t }}</span>
        </div>
      </div>
      <ol class="layers">
        <li v-for="(layer, i) in layers" :key="layer" :style="{ '--i': i }">
          <span class="layers__n">{{ i + 1 }}</span>{{ layer }}
        </li>
      </ol>
    </template>

    <!-- 3. SSE 流式周报 -->
    <template v-else-if="kind === 'stream'">
      <div class="paper__bar">
        <span class="mono">AI 周报</span>
        <span class="stream-status" :class="`is-${phase}`">{{ statusText }}</span>
      </div>
      <div class="report" aria-live="off">
        <template v-for="(line, i) in visibleReport" :key="i">
          <p v-if="line.started" :class="line.h ? 'report__h' : 'report__p'">
            <strong v-if="line.label">{{ line.label }}</strong>{{ line.text }}
          </p>
        </template>
        <span v-if="phase === 'streaming' || phase === 'retrying'" class="report__caret" aria-hidden="true" />
        <p v-if="phase === 'interrupted'" class="report__notice">连接中断，正在重新生成…</p>
      </div>
      <p class="net mono">
        <span>POST /api/ai/weekly-report</span>
        <span>text/event-stream</span>
        <span>{{ live ? chunks : 42 }} chunks</span>
      </p>
    </template>

    <!-- 4. 边缘部署 + 限流 -->
    <template v-else>
      <div class="paper__bar">
        <span class="mono">taskflow.yiming.best</span>
        <span class="paper__dots" aria-hidden="true"><i /><i /><i /></span>
      </div>
      <ol class="flow">
        <li v-for="(n, i) in nodes" :key="n.k" class="flow__node" :class="{ 'is-gold': n.gold }" :style="{ '--i': i }">
          <span class="flow__k">{{ n.k }}</span>
          <span class="flow__v">{{ n.v }}</span>
        </li>
      </ol>
      <div class="quota">
        <p class="quota__label mono">Workers KV · 每个 IP 每小时 {{ quota }} 次</p>
        <div class="quota__grid" aria-hidden="true">
          <i v-for="n in quota" :key="n" :style="{ '--i': n }" />
        </div>
        <p class="quota__429"><b>429</b> Too Many Requests · Retry-After</p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.paper {
  position: relative;
  width: 100%;
  max-width: 480px;
  padding: 18px 22px 22px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow-lift);
  font-size: 14px;
  line-height: 1.6;
}

/* 纸张底下再垫两张，像一叠文件 */
.paper::before,
.paper::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.paper::before {
  transform: translate(10px, 10px);
  opacity: 0.7;
}

.paper::after {
  transform: translate(20px, 20px);
  opacity: 0.4;
}

.paper__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--border);
}

.paper__dots {
  display: inline-flex;
  gap: 5px;
}

.paper__dots i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  border: 1px solid var(--border-strong);
}

/* ---------- 1 ---------- */
.ai-input {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 46px;
  padding: 10px 14px;
  border: 1px solid var(--gold);
  border-radius: var(--radius-sm);
  background: var(--bg);
  overflow: hidden;
}

.ai-input__spark {
  color: var(--gold);
  flex: none;
}

.ai-input__typed {
  display: inline-block;
  white-space: nowrap;
  overflow: hidden;
  max-width: 100%;
  color: var(--text);
  border-right: 2px solid transparent;
}

.is-live .ai-input__typed {
  animation:
    type 1.7s steps(var(--chars)) 0.35s both,
    caret 0.75s step-end 0s 4;
}

@keyframes type {
  from {
    width: 0;
  }
  to {
    width: calc(var(--chars) * 1em);
  }
}

@keyframes caret {
  50% {
    border-right-color: var(--gold);
  }
}

.ai-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 12px 0 6px;
  font-size: 13px;
  color: var(--success);
}

.ai-hint__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.fields {
  margin: 0;
  display: grid;
}

.fields__row {
  display: grid;
  grid-template-columns: 72px 1fr;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 1px dashed var(--border);
}

.fields dt {
  color: var(--text-faint);
}

.fields dd {
  margin: 0;
  color: var(--text);
}

.fields dd.is-gold {
  justify-self: start;
  padding: 0 8px;
  border: 1px solid var(--gold);
  border-radius: 2px;
  color: var(--gold-strong);
  font-family: var(--font-mono);
  font-size: 12.5px;
}

.is-live .ai-hint,
.is-live .fields__row {
  animation: rise 0.7s var(--ease-out) both;
  animation-delay: calc(2.1s + var(--i, 0) * 0.14s);
}

.is-live .ai-hint {
  animation-delay: 2s;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}

.fake-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
}

.fake-btn {
  padding: 4px 14px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-sm);
  font-size: 13px;
  color: var(--text-muted);
}

.fake-btn--primary {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--ink-contrast);
}

.is-live .fake-btn--primary {
  animation: press 0.5s var(--ease-out) 3.2s both;
}

@keyframes press {
  50% {
    transform: scale(0.94);
    box-shadow: 0 0 0 6px color-mix(in srgb, var(--gold) 30%, transparent);
  }
}

/* ---------- 2 ---------- */
.raw {
  padding: 12px 14px;
  background: var(--bg);
  border-radius: var(--radius-sm);
  font-family: var(--font-mono);
  font-size: 12.5px;
  line-height: 1.75;
  overflow-x: auto;
}

.raw__line {
  white-space: pre;
}

.raw__key {
  color: var(--text-muted);
}

.raw__str {
  color: var(--text);
}

.raw__noise {
  color: var(--text-faint);
  text-decoration: line-through;
  text-decoration-color: var(--gold);
  opacity: 0.55;
}

.raw__bad {
  color: var(--danger);
  text-decoration: line-through;
}

.raw__fix {
  margin-left: 8px;
  padding: 0 4px;
  color: var(--gold-strong);
  background: var(--gold-soft);
  border-radius: 2px;
}

.is-live .raw__noise {
  animation: strike-noise 0.8s var(--ease-out) 1.3s both;
}

@keyframes strike-noise {
  from {
    opacity: 1;
    color: var(--danger);
    text-decoration-color: transparent;
  }
}

.is-live .raw__bad {
  animation: strike-bad 0.6s var(--ease-out) 2.3s both;
}

@keyframes strike-bad {
  from {
    text-decoration-color: transparent;
  }
}

.is-live .raw__fix {
  animation: pop 0.6s var(--ease-out) 2.7s both;
}

@keyframes pop {
  from {
    opacity: 0;
    transform: translateX(-6px);
  }
}

.layers {
  display: grid;
  gap: 2px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
  counter-reset: layer;
}

.layers li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  color: var(--text);
}

.layers__n {
  display: inline-grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1px solid var(--gold);
  background: var(--gold);
  color: var(--accent-contrast);
  font-family: var(--font-mono);
  font-size: 11px;
}

.is-live .layers li {
  animation: layer-dim 0.5s var(--ease-out) both;
  animation-delay: calc(0.4s + var(--i) * 0.85s);
}

.is-live .layers__n {
  animation: layer-on 0.5s var(--ease-out) both;
  animation-delay: calc(0.4s + var(--i) * 0.85s);
}

@keyframes layer-dim {
  from {
    color: var(--text-faint);
  }
}

@keyframes layer-on {
  from {
    background: transparent;
    color: var(--gold-strong);
  }
}

/* ---------- 3 ---------- */
.stream-status {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--success);
}

.stream-status.is-streaming,
.stream-status.is-retrying {
  color: var(--gold-strong);
}

.stream-status.is-interrupted {
  color: var(--danger);
}

.report {
  min-height: 178px;
}

.report__h {
  margin-bottom: 8px;
  font-size: 18px;
  font-weight: 600;
  color: var(--text);
}

.report__p {
  margin: 6px 0;
  color: var(--text-muted);
}

.report__p strong {
  display: inline-block;
  min-width: 4.4em;
  color: var(--text);
  font-weight: 600;
}

.report__caret {
  display: inline-block;
  width: 8px;
  height: 16px;
  margin-left: 2px;
  vertical-align: -3px;
  background: var(--gold);
  animation: blink 0.8s step-end infinite;
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}

.report__notice {
  margin-top: 10px;
  padding: 8px 12px;
  border-left: 2px solid var(--danger);
  background: var(--danger-soft);
  color: var(--danger);
  font-size: 13px;
}

.net {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
  font-size: 11px;
  letter-spacing: 0.04em;
  text-transform: none;
}

/* ---------- 4 ---------- */
.flow {
  position: relative;
  display: grid;
  gap: 14px;
  margin: 0;
  padding: 0 0 0 22px;
  list-style: none;
}

/* 竖着的一根连线，金色光点沿着它往下走 */
.flow::before {
  content: '';
  position: absolute;
  left: 5px;
  top: 10px;
  bottom: 10px;
  width: 1px;
  background: var(--border-strong);
}

.flow::after {
  content: '';
  position: absolute;
  left: 2px;
  top: 6px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--gold);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--gold) 25%, transparent);
  opacity: 0;
}

.is-live .flow::after {
  animation: travel 2.4s var(--ease-out) 0.4s infinite;
}

@keyframes travel {
  0% {
    opacity: 0;
    transform: translateY(0);
  }
  10% {
    opacity: 1;
  }
  85% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateY(190px);
  }
}

.flow__node {
  position: relative;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--bg);
}

.flow__node::before {
  content: '';
  position: absolute;
  left: -21px;
  top: 50%;
  width: 7px;
  height: 7px;
  margin-top: -3.5px;
  border-radius: 50%;
  border: 1px solid var(--border-strong);
  background: var(--bg-elevated);
}

.flow__node.is-gold {
  border-color: var(--gold);
}

.flow__node.is-gold::before {
  border-color: var(--gold);
  background: var(--gold);
}

.flow__k {
  font-weight: 600;
  color: var(--text);
}

.flow__v {
  color: var(--text-faint);
  font-size: 13px;
  text-align: right;
}

.is-live .flow__node {
  animation: rise 0.6s var(--ease-out) both;
  animation-delay: calc(var(--i) * 0.12s);
}

.quota {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--border);
}

.quota__label {
  margin-bottom: 10px;
  font-size: 11px;
}

.quota__grid {
  display: grid;
  grid-template-columns: repeat(10, 1fr);
  gap: 5px;
  max-width: 260px;
}

.quota__grid i {
  aspect-ratio: 1;
  border: 1px solid var(--gold);
  border-radius: 2px;
  background: var(--gold);
  opacity: 0.85;
}

.is-live .quota__grid i {
  animation: fill 0.25s var(--ease-out) both;
  animation-delay: calc(0.8s + var(--i) * 0.09s);
}

@keyframes fill {
  from {
    background: transparent;
    opacity: 1;
  }
}

.quota__429 {
  margin-top: 10px;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--danger);
}

.quota__429 b {
  padding: 1px 6px;
  margin-right: 6px;
  border: 1px solid currentColor;
  border-radius: 2px;
}

.is-live .quota__429 {
  animation: rise 0.6s var(--ease-out) 2.8s both;
}

@media (max-width: 520px) {
  .paper {
    padding: 14px 16px 18px;
    font-size: 13.5px;
  }

  /* 窄屏一行放不下那句话：允许换行，去掉逐字打出的动画，只留光标闪烁 */
  .ai-input__typed {
    white-space: normal;
  }

  .is-live .ai-input__typed {
    animation: caret 0.75s step-end 0s 4;
  }

  .paper::after {
    display: none;
  }

  .paper::before {
    transform: translate(6px, 6px);
  }

  .flow__node {
    flex-direction: column;
    gap: 0;
  }

  .flow__v {
    text-align: left;
  }
}
</style>
