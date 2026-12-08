<script setup lang="ts">
import AppIcon from '../components/AppIcon.vue'
import BuildStory from '../components/BuildStory.vue'
import CountUp from '../components/CountUp.vue'
import PostList from '../components/PostList.vue'
import WebGLCanvas from '../components/WebGLCanvas.vue'
import { projects } from '../data/projects'
import { posts } from '../data/posts'
import { skills } from '../data/profile'
import { EMAIL, GITHUB_URL, SITE_DESCRIPTION } from '../site'
import { useSeo } from '../composables/useSeo'

useSeo({ title: '', description: SITE_DESCRIPTION, path: '/', type: 'profile' })

// three.js 场景按需加载（打成单独的 chunk，浏览器空闲时才下载）
const loadField = () => import('../three/cardField').then((m) => m.createCardField)
const loadOrb = () => import('../three/goldOrb').then((m) => m.createGoldOrb)

/** 首屏右侧的时间刻度（对应 regtank 首屏右边那把 ×1 / ×10 / ×100 的尺子） */
const timeline = [
  { when: '2024.09', what: '入学 · 计算机应用技术' },
  { when: '2026.05', what: 'TaskFlow 开工' },
  { when: '2026.07', what: 'ExerPedia 上线' },
  { when: '2026.08', what: '炫视科技 · 前端实习' },
  { when: '2026.09', what: 'HealthPlan' },
  { when: '2026.12', what: 'yiming.best', now: true },
]

const stats = [
  { value: 3, unit: '个', label: '独立做完并上线的项目' },
  { value: 1324, unit: '个', label: 'ExerPedia 收录的健身动作' },
  { value: 4, unit: '个月', label: '杭州炫视科技前端实习' },
  { value: 2, unit: '篇', label: '按真实代码写的技术文章' },
]

/** 每个项目首页用哪张截图 */
const cover: Record<string, number> = { taskflow: 0, healthplan: 0, exerpedia: 1 }
const liveLink = (slug: string) => projects.find((p) => p.slug === slug)?.links[0]
</script>

<template>
  <div class="home">
    <!-- ============ 首屏 ============ -->
    <section class="hero" aria-labelledby="hero-title">
      <WebGLCanvas
        variant="field"
        media="(min-width: 721px)"
        :load="loadField"
        label="背景动画：一片铺向远处的任务卡片，鼠标附近的卡片会浮起、变成金色"
      />
      <div class="hero__veil" aria-hidden="true" />
      <div class="container hero__inner">
        <div class="hero__copy">
          <p class="eyebrow hero__in" style="--d: 0">Full-stack · 偏前端</p>
          <h1 id="hero-title" class="hero__title">
            <span class="hero__line hero__in" style="--d: 1">你好，我是卢一铭。</span>
            <span class="hero__line hero__line--ghost hero__in" style="--d: 2">做能上线的 Web 应用。</span>
          </h1>
          <p class="hero__lead hero__in" style="--d: 3">
            前端用 Vue 3、React 和 TypeScript，界面和响应式布局习惯自己手写 CSS；后端用 Node.js（Express、NestJS），数据库用
            PostgreSQL + Prisma。2026 年 8 月到 11 月在杭州炫视科技做前端开发实习；独立做的 TaskFlow、HealthPlan、ExerPedia
            都已上线。开发中会用 Claude Code、Codex 辅助拆需求、写代码和测试。
          </p>
          <p class="hero__status hero__in" style="--d: 4">
            <span class="hero__pulse" aria-hidden="true" />正在找全栈开发（偏前端）的工作，欢迎联系
          </p>
          <div class="hero__actions hero__in" style="--d: 5">
            <a class="btn btn--primary" :href="`mailto:${EMAIL}`" data-allow-mismatch>
              <AppIcon name="mail" />
              <!-- 邮箱单独包一层：Vue 只对「元素的文本内容」认 data-allow-mismatch，裸文本节点不认 -->
              <span>{{ EMAIL }}</span>
            </a>
            <a class="btn" :href="GITHUB_URL" rel="noopener">
              <AppIcon name="github" />
              GitHub
            </a>
            <RouterLink class="btn" to="/contact">给我留言</RouterLink>
          </div>
        </div>

        <ol class="hero__timeline" aria-label="时间线">
          <li
            v-for="(item, i) in timeline"
            :key="item.when"
            class="hero__tick"
            :class="{ 'is-now': item.now }"
            :style="{ '--d': 6 + i * 0.6 }"
          >
            <span class="hero__tick-when">{{ item.when }}</span>
            <span class="hero__tick-what">{{ item.what }}</span>
          </li>
        </ol>
      </div>
      <a class="hero__cue" href="#work">
        <span class="mono">向下滚动</span>
        <span class="hero__cue-line" aria-hidden="true" />
      </a>
    </section>

    <!-- ============ 项目 ============ -->
    <section id="work" class="block" aria-labelledby="home-projects">
      <div class="container">
        <header class="block__head">
          <div>
            <p class="eyebrow" data-reveal v-reveal>Selected work · 01 — 03</p>
            <h2 id="home-projects" class="block__title" data-reveal v-reveal="80">三个从零做到上线的项目。</h2>
          </div>
          <RouterLink to="/projects" class="block__more" data-reveal="fade" v-reveal="160">全部项目 →</RouterLink>
        </header>

        <article
          v-for="(project, i) in projects"
          :key="project.slug"
          class="showcase"
          :class="{ 'showcase--flip': i % 2 === 1 }"
        >
          <RouterLink
            :to="`/projects/${project.slug}`"
            class="showcase__media"
            tabindex="-1"
            aria-hidden="true"
            data-reveal="clip"
            v-reveal
          >
            <img
              :src="project.images[cover[project.slug] ?? 0].src"
              :alt="project.images[cover[project.slug] ?? 0].alt"
              :width="project.images[cover[project.slug] ?? 0].width"
              :height="project.images[cover[project.slug] ?? 0].height"
              loading="lazy"
              decoding="async"
            />
          </RouterLink>
          <div class="showcase__copy" data-reveal v-reveal="140">
            <p class="showcase__num" aria-hidden="true">0{{ i + 1 }}</p>
            <h3 class="showcase__name">
              <RouterLink :to="`/projects/${project.slug}`">{{ project.name }}</RouterLink>
            </h3>
            <p class="showcase__meta mono">{{ project.period }} · {{ project.role }}</p>
            <p class="showcase__tagline">{{ project.tagline }}</p>
            <ul class="tags" aria-label="技术栈">
              <li v-for="tech in project.stack.slice(0, 6)" :key="tech" class="tag">{{ tech }}</li>
            </ul>
            <p class="showcase__links">
              <RouterLink :to="`/projects/${project.slug}`">项目详情 →</RouterLink>
              <a v-if="liveLink(project.slug)" :href="liveLink(project.slug)!.href" rel="noopener">
                {{ liveLink(project.slug)!.label }} ↗
              </a>
            </p>
          </div>
        </article>
      </div>
    </section>

    <!-- ============ 数字 ============ -->
    <section class="stats" aria-label="几个数字">
      <div class="container stats__grid">
        <div v-for="(s, i) in stats" :key="s.label" class="stats__item" data-reveal v-reveal="i * 90">
          <p class="stats__value">
            <CountUp :value="s.value" /><span class="stats__unit">{{ s.unit }}</span>
          </p>
          <p class="stats__label">{{ s.label }}</p>
        </div>
      </div>
    </section>

    <!-- ============ 怎么做：钉住滚动的 TaskFlow 流程 ============ -->
    <BuildStory />

    <!-- ============ 文章 ============ -->
    <section class="block" aria-labelledby="home-posts">
      <div class="container">
        <header class="block__head">
          <div>
            <p class="eyebrow" data-reveal v-reveal>Writing</p>
            <h2 id="home-posts" class="block__title" data-reveal v-reveal="80">把踩过的坑写下来。</h2>
          </div>
          <RouterLink to="/blog" class="block__more" data-reveal="fade" v-reveal="160">全部文章 →</RouterLink>
        </header>
        <PostList :posts="posts" />
      </div>
    </section>

    <!-- ============ 技能 ============ -->
    <section class="block block--tight" aria-labelledby="home-skills">
      <div class="container skills-wrap">
        <header class="skills-wrap__head">
          <p class="eyebrow" data-reveal v-reveal>Toolbox</p>
          <h2 id="home-skills" class="block__title" data-reveal v-reveal="80">技能</h2>
          <RouterLink to="/experience" class="block__more" data-reveal="fade" v-reveal="160">实习与教育经历 →</RouterLink>
        </header>
        <dl class="skills">
          <div v-for="(skill, i) in skills" :key="skill.group" class="skills__row" data-reveal v-reveal="i * 70">
            <dt>
              <span class="skills__num mono">0{{ i + 1 }}</span>{{ skill.group }}
            </dt>
            <dd>{{ skill.items }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <!-- ============ 联系 ============ -->
    <section class="cta" aria-labelledby="cta-title">
      <div class="container cta__inner">
        <div class="cta__copy">
          <p class="eyebrow" data-reveal v-reveal>Get in touch</p>
          <h2 id="cta-title" class="cta__title" data-reveal="blur" v-reveal="80">
            <span>一起做点</span>
            <span>能上线的东西？</span>
          </h2>
          <p class="cta__sub" data-reveal v-reveal="160">正在找全栈开发（偏前端）的工作。发邮件或在网站上留言都可以。</p>
          <div class="hero__actions" data-reveal v-reveal="240">
            <a class="btn btn--primary" :href="`mailto:${EMAIL}`" data-allow-mismatch>
              <AppIcon name="mail" />
              <!-- 邮箱单独包一层：Vue 只对「元素的文本内容」认 data-allow-mismatch，裸文本节点不认 -->
              <span>{{ EMAIL }}</span>
            </a>
            <RouterLink class="btn" to="/contact">给我留言</RouterLink>
          </div>
        </div>
        <div class="cta__orb">
          <WebGLCanvas variant="orb" :load="loadOrb" label="装饰动画：缓慢旋转的金色粒子球，鼠标移动时会跟着转向" />
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* ================= 首屏 ================= */
.hero {
  position: relative;
  min-height: max(640px, 100svh);
  /* 往上顶到导航栏后面，让背景动画铺满整屏 */
  margin-top: -69px;
  padding: calc(69px + clamp(48px, 9vh, 110px)) 0 clamp(80px, 12vh, 140px);
  display: flex;
  align-items: center;
  overflow: hidden;
  isolation: isolate;
}

.hero > :deep(.webgl) {
  z-index: -2;
}

/* 文字那一侧压一层纸色渐变，保证不管卡片怎么动，正文都清楚 */
.hero__veil {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background:
    linear-gradient(90deg, var(--bg) 0%, color-mix(in srgb, var(--bg) 86%, transparent) 38%, transparent 66%),
    linear-gradient(270deg, color-mix(in srgb, var(--bg) 72%, transparent) 0%, transparent 20%),
    linear-gradient(0deg, var(--bg) 0%, transparent 22%);
}

.hero__inner {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 48px;
  align-items: center;
}

.hero__copy {
  max-width: 760px;
}

.hero__title {
  display: flex;
  flex-direction: column;
  font-size: clamp(36px, 5.6vw, 72px);
  line-height: 1.1;
  letter-spacing: -0.035em;
  font-weight: 600;
}

.hero__line--ghost {
  color: var(--text-ghost);
}

.hero__lead {
  max-width: 36em;
  margin-top: 28px;
  color: var(--text-muted);
  font-size: clamp(15.5px, 1.6vw, 17px);
  line-height: 1.85;
}

.hero__status {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-top: 22px;
  padding: 6px 14px 6px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 999px;
  background: color-mix(in srgb, var(--bg-elevated) 80%, transparent);
  font-size: 14px;
  color: var(--text);
}

.hero__pulse {
  position: relative;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--success);
}

.hero__pulse::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: var(--success);
  animation: pulse 2s ease-out infinite;
}

@keyframes pulse {
  from {
    transform: scale(1);
    opacity: 0.6;
  }
  to {
    transform: scale(3);
    opacity: 0;
  }
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 30px;
}

/* 首屏文字用纯 CSS 动画进场（不等 JS），按 --d 依次出现 */
.hero__in {
  animation: hero-in 1.1s var(--ease-out) both;
  animation-delay: calc(var(--d) * 110ms + 80ms);
}

@keyframes hero-in {
  from {
    opacity: 0;
    transform: translateY(22px);
    filter: blur(6px);
  }
}

/* 右侧时间刻度 */
.hero__timeline {
  position: relative;
  display: grid;
  gap: 26px;
  margin: 0;
  padding: 0 0 0 0;
  list-style: none;
  justify-items: end;
}

.hero__timeline::before {
  content: '';
  position: absolute;
  right: 0;
  top: 6px;
  bottom: 6px;
  width: 1px;
  background: var(--border-strong);
  transform-origin: top;
  animation: grow 1.6s var(--ease-out) 0.6s both;
}

@keyframes grow {
  from {
    transform: scaleY(0);
  }
}

.hero__tick {
  display: grid;
  justify-items: end;
  padding-right: 22px;
  position: relative;
  font-size: 13px;
  line-height: 1.4;
  animation: hero-in 0.9s var(--ease-out) both;
  animation-delay: calc(var(--d) * 110ms);
}

.hero__tick::after {
  content: '';
  position: absolute;
  right: 0;
  top: 8px;
  width: 12px;
  height: 1px;
  background: var(--text-faint);
}

.hero__tick-when {
  font-family: var(--font-mono);
  font-size: 11.5px;
  letter-spacing: 0.08em;
  color: var(--text-faint);
}

.hero__tick-what {
  color: var(--text-muted);
}

.hero__tick.is-now .hero__tick-when {
  color: var(--gold-strong);
}

.hero__tick.is-now::after {
  width: 28px;
  right: -8px;
  background: var(--gold);
  height: 2px;
}

.hero__cue {
  position: absolute;
  left: 50%;
  bottom: 26px;
  display: grid;
  justify-items: center;
  gap: 10px;
  transform: translateX(-50%);
  color: var(--text-faint);
  animation: hero-in 1s var(--ease-out) 1.4s both;
}

.hero__cue:hover {
  color: var(--text);
  text-decoration: none;
}

.hero__cue .mono {
  font-size: 11px;
  color: inherit;
}

.hero__cue-line {
  position: relative;
  width: 1px;
  height: 44px;
  background: var(--border-strong);
  overflow: hidden;
}

.hero__cue-line::after {
  content: '';
  position: absolute;
  left: 0;
  top: -40%;
  width: 1px;
  height: 40%;
  background: var(--gold);
  animation: drip 2.2s var(--ease-out) infinite;
}

@keyframes drip {
  to {
    top: 100%;
  }
}

@media (max-width: 1100px) {
  .hero__inner {
    grid-template-columns: 1fr;
  }

  .hero__timeline {
    display: none;
  }
}

@media (max-width: 720px) {
  .hero {
    min-height: auto;
    padding-bottom: 110px;
  }

  .hero__veil {
    background:
      linear-gradient(180deg, color-mix(in srgb, var(--bg) 30%, transparent) 0%, color-mix(in srgb, var(--bg) 78%, transparent) 45%, var(--bg) 100%);
  }

  .hero__actions .btn {
    flex: 1 1 auto;
  }
}

/* ================= 通用区块 ================= */
.block {
  padding: clamp(80px, 12vw, 150px) 0;
}

.block--tight {
  padding-top: clamp(40px, 6vw, 80px);
}

.block__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: clamp(40px, 6vw, 72px);
}

.block__title {
  font-size: clamp(30px, 4.6vw, 54px);
  line-height: 1.12;
  letter-spacing: -0.03em;
}

.block__more {
  white-space: nowrap;
  font-weight: 600;
  font-size: 15px;
  padding-bottom: 8px;
}

/* ================= 项目 ================= */
.showcase {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: clamp(28px, 5vw, 72px);
  align-items: center;
  padding: clamp(28px, 4vw, 48px) 0;
}

.showcase + .showcase {
  margin-top: clamp(24px, 5vw, 64px);
}

.showcase--flip {
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
}

.showcase--flip .showcase__media {
  order: 2;
}

.showcase__media {
  position: relative;
  display: block;
  padding: 10px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  overflow: hidden;
  transition:
    transform 0.8s var(--ease-out),
    box-shadow 0.8s var(--ease-out);
}

.showcase__media img {
  width: 100%;
  border-radius: 2px;
  transition:
    transform 1.2s var(--ease-out),
    clip-path 1.3s var(--ease-out) 0.1s;
}

.showcase:hover .showcase__media {
  transform: translateY(-6px);
  box-shadow: var(--shadow-lift);
}

.showcase:hover .showcase__media img {
  transform: scale(1.025);
}

.showcase__num {
  font-size: clamp(56px, 7vw, 96px);
  line-height: 1;
  font-weight: 500;
  letter-spacing: -0.04em;
  color: var(--gold);
  margin-bottom: 18px;
  font-variant-numeric: tabular-nums;
}

.showcase__name {
  font-size: clamp(22px, 2.6vw, 30px);
  letter-spacing: -0.02em;
}

.showcase__name a {
  color: var(--text);
  background: linear-gradient(var(--gold), var(--gold)) 0 100% / 0 1px no-repeat;
  transition: background-size 0.6s var(--ease-out);
}

.showcase__name a:hover,
.showcase:hover .showcase__name a {
  text-decoration: none;
  background-size: 100% 1px;
}

.showcase__meta {
  margin-top: 10px;
  text-transform: none;
  letter-spacing: 0.04em;
}

.showcase__tagline {
  margin: 16px 0 20px;
  color: var(--text-muted);
  font-size: 16px;
}

.showcase__links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 22px;
  margin-top: 22px;
  font-weight: 600;
  font-size: 15px;
}

@media (max-width: 860px) {
  .showcase,
  .showcase--flip {
    grid-template-columns: 1fr;
  }

  .showcase--flip .showcase__media {
    order: 0;
  }

  .showcase__num {
    margin-bottom: 8px;
  }
}

/* ================= 数字 ================= */
.stats {
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  background: var(--bg-elevated);
}

.stats__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.stats__item {
  padding: clamp(28px, 4vw, 48px) clamp(12px, 2vw, 28px);
  border-left: 1px solid var(--border);
}

.stats__item:first-child {
  border-left: 0;
  padding-left: 0;
}

.stats__value {
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: clamp(40px, 5.6vw, 72px);
  line-height: 1;
  font-weight: 500;
  letter-spacing: -0.04em;
  color: var(--text);
}

.stats__unit {
  font-size: 15px;
  letter-spacing: 0;
  font-weight: 500;
  color: var(--gold-strong);
}

.stats__label {
  margin-top: 14px;
  color: var(--text-muted);
  font-size: 14px;
}

@media (max-width: 760px) {
  .stats__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .stats__item:nth-child(3) {
    border-left: 0;
    padding-left: 0;
  }

  .stats__item:nth-child(n + 3) {
    border-top: 1px solid var(--border);
  }
}

/* ================= 技能 ================= */
.skills-wrap {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  gap: clamp(28px, 5vw, 80px);
}

.skills-wrap__head {
  align-self: start;
  position: sticky;
  top: 110px;
  display: grid;
  justify-items: start;
  gap: 14px;
}

.skills-wrap__head .eyebrow {
  margin-bottom: 0;
}

.skills {
  margin: 0;
  border-top: 1px solid var(--border);
}

.skills__row {
  display: grid;
  grid-template-columns: 150px 1fr;
  gap: 20px;
  padding: 22px 0;
  border-bottom: 1px solid var(--border);
}

.skills dt {
  display: flex;
  gap: 12px;
  align-items: baseline;
  font-weight: 600;
}

.skills__num {
  color: var(--gold-strong);
  font-size: 11px;
}

.skills dd {
  margin: 0;
  color: var(--text-muted);
  font-size: 15px;
}

@media (max-width: 860px) {
  .skills-wrap {
    grid-template-columns: 1fr;
  }

  .skills-wrap__head {
    position: static;
  }

  .skills__row {
    grid-template-columns: 1fr;
    gap: 6px;
  }
}

/* ================= 联系 ================= */
.cta {
  position: relative;
  border-top: 1px solid var(--border);
  overflow: hidden;
}

.cta__inner {
  display: grid;
  grid-template-columns: minmax(0, 6fr) minmax(0, 5fr);
  align-items: center;
  gap: 32px;
  min-height: 560px;
  padding-top: clamp(64px, 10vw, 120px);
  padding-bottom: clamp(64px, 10vw, 120px);
}

.cta__title {
  display: flex;
  flex-direction: column;
  font-size: clamp(36px, 6vw, 76px);
  line-height: 1.08;
  letter-spacing: -0.035em;
}

.cta__title span:last-child {
  color: var(--gold-strong);
}

.cta__sub {
  max-width: 30em;
  margin-top: 22px;
  color: var(--text-muted);
  font-size: 16px;
}

.cta__orb {
  position: relative;
  aspect-ratio: 1;
  width: 100%;
  max-width: 520px;
  justify-self: end;
}

@media (max-width: 860px) {
  .cta__inner {
    grid-template-columns: 1fr;
    min-height: 0;
  }

  .cta__orb {
    order: -1;
    max-width: 320px;
    justify-self: center;
    margin-bottom: -24px;
  }
}
</style>
