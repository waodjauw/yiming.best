<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import SiteLogo from './SiteLogo.vue'
import ThemeToggle from './ThemeToggle.vue'

const route = useRoute()

const nav = [
  { to: '/projects', label: '项目' },
  { to: '/experience', label: '经历' },
  { to: '/blog', label: '文章' },
]

// 在 /projects/taskflow 时，「项目」也要高亮
const isActive = (to: string) => route.path === to || route.path.startsWith(`${to}/`)

// 页面顶部时导航栏透明，往下滚了才出现毛玻璃底和分隔线
const scrolled = ref(false)
const onScroll = () => {
  scrolled.value = window.scrollY > 8
}
onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
  <header class="site-header" :class="{ 'is-scrolled': scrolled }">
    <div class="container site-header__inner">
      <RouterLink to="/" class="brand" aria-label="卢一铭 · 首页">
        <SiteLogo class="brand__logo" />
        <span class="brand__text">
          <span class="brand__name">卢一铭</span>
          <svg class="brand__swash" viewBox="0 0 64 8" aria-hidden="true" preserveAspectRatio="none">
            <path d="M1 5.5C14 2.2 33 1.6 63 4.2" />
          </svg>
        </span>
      </RouterLink>
      <nav aria-label="主导航">
        <ul class="nav">
          <li v-for="item in nav" :key="item.to">
            <RouterLink
              :to="item.to"
              class="nav__link"
              :class="{ 'is-active': isActive(item.to) }"
              :aria-current="route.path === item.to ? 'page' : undefined"
            >
              {{ item.label }}
            </RouterLink>
          </li>
        </ul>
      </nav>
      <RouterLink
        to="/contact"
        class="nav__cta"
        :class="{ 'is-active': route.path === '/contact' }"
        :aria-current="route.path === '/contact' ? 'page' : undefined"
      >
        联系我
      </RouterLink>
      <ThemeToggle />
    </div>
    <span class="site-header__progress" aria-hidden="true" />
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 20;
  background: transparent;
  border-bottom: 1px solid transparent;
  transition: background-color 0.4s var(--ease-out), border-color 0.4s var(--ease-out);
}

.site-header.is-scrolled {
  background: var(--header-bg);
  border-bottom-color: var(--border);
  -webkit-backdrop-filter: saturate(1.4) blur(14px);
  backdrop-filter: saturate(1.4) blur(14px);
}

.site-header__inner {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 68px;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-right: auto;
  padding: 6px 0;
  color: var(--text);
  font-size: 19px;
  font-weight: 600;
  letter-spacing: 0.08em;
  line-height: 1.2;
}

/* 标志悬停时轻轻转一下 */
.brand__logo {
  transition: transform 0.6s var(--ease-out);
}

.brand:hover .brand__logo {
  transform: rotate(-8deg) scale(1.06);
}

.brand__text {
  position: relative;
  padding-bottom: 4px;
}

.brand:hover {
  color: var(--text);
  text-decoration: none;
}

/* 名字下面那笔金色的「签名线」，加载时画出来，悬停时再画一次 */
.brand__swash {
  position: absolute;
  left: -2px;
  right: -4px;
  bottom: -3px;
  width: calc(100% + 6px);
  height: 7px;
  overflow: visible;
}

.brand__swash path {
  fill: none;
  stroke: var(--gold);
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-dasharray: 70;
  stroke-dashoffset: 70;
  animation: swash 1.4s 0.3s var(--ease-out) forwards;
}

.brand:hover .brand__swash path {
  animation: swash-again 0.9s var(--ease-out);
}

@keyframes swash {
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes swash-again {
  from {
    stroke-dashoffset: 70;
  }
  to {
    stroke-dashoffset: 0;
  }
}

.nav {
  display: flex;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.nav__link {
  position: relative;
  display: inline-flex;
  align-items: center;
  height: 40px;
  padding: 0 12px;
  color: var(--text-muted);
  font-size: 15px;
  font-weight: 500;
}

/* 悬停 / 当前页：底下一道金线从中间展开 */
.nav__link::after {
  content: '';
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 6px;
  height: 1px;
  background: var(--gold);
  transform: scaleX(0);
  transition: transform 0.4s var(--ease-out);
}

.nav__link:hover {
  color: var(--text);
  text-decoration: none;
}

.nav__link:hover::after,
.nav__link.is-active::after {
  transform: scaleX(1);
}

.nav__link.is-active {
  color: var(--text);
}

.nav__cta {
  display: inline-flex;
  align-items: center;
  height: 38px;
  padding: 0 16px;
  margin-left: 6px;
  border-radius: var(--radius-sm);
  background: var(--ink);
  color: var(--ink-contrast);
  font-size: 14px;
  font-weight: 600;
  transition: background-color 0.3s var(--ease-out), transform 0.3s var(--ease-out);
}

.nav__cta:hover {
  background: var(--ink-hover);
  color: var(--ink-contrast);
  text-decoration: none;
  transform: translateY(-1px);
}

/* 阅读进度：一根金线随滚动从左往右长（只在支持滚动驱动动画的浏览器里出现） */
.site-header__progress {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 1px;
  background: var(--gold);
  transform-origin: left;
  transform: scaleX(0);
  opacity: 0;
}

@supports (animation-timeline: scroll()) {
  .site-header.is-scrolled .site-header__progress {
    opacity: 1;
    animation: progress linear both;
    animation-timeline: scroll(root block);
  }
}

@keyframes progress {
  to {
    transform: scaleX(1);
  }
}

@media (max-width: 520px) {
  .site-header__inner {
    gap: 4px;
  }

  .nav__link {
    padding: 0 8px;
  }

  .nav__link::after {
    left: 8px;
    right: 8px;
  }

  .nav__cta {
    padding: 0 10px;
    margin-left: 2px;
  }
}

@media (max-width: 420px) {
  .brand {
    gap: 8px;
  }

  .brand .brand__logo {
    width: 26px;
    height: 26px;
  }
}

@media (max-width: 380px) {
  .brand {
    font-size: 17px;
    letter-spacing: 0.04em;
  }

  /* 太窄的屏幕只留标志，名字由 aria-label 提供 */
  .brand__text {
    display: none;
  }

  .nav__link {
    padding: 0 6px;
    font-size: 14px;
  }
}
</style>
