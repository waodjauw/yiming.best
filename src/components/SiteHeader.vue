<script setup lang="ts">
import { useRoute } from 'vue-router'
import ThemeToggle from './ThemeToggle.vue'

const route = useRoute()

const nav = [
  { to: '/projects', label: '项目' },
  { to: '/experience', label: '经历' },
  { to: '/blog', label: '文章' },
  { to: '/contact', label: '联系' },
]

// 在 /projects/taskflow 时，「项目」也要高亮
const isActive = (to: string) => route.path === to || route.path.startsWith(`${to}/`)
</script>

<template>
  <header class="site-header">
    <div class="container site-header__inner">
      <RouterLink to="/" class="brand" aria-label="卢一铭 · 首页">卢一铭</RouterLink>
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
      <ThemeToggle />
    </div>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 10;
  background: var(--bg);
  border-bottom: 1px solid var(--border);
}

.site-header__inner {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 64px;
}

.brand {
  font-size: 18px;
  font-weight: 700;
  color: var(--text);
  letter-spacing: 0.06em;
  margin-right: auto;
  padding: 6px 0;
}

.brand:hover {
  color: var(--accent);
  text-decoration: none;
}

.nav {
  display: flex;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.nav__link {
  display: inline-flex;
  align-items: center;
  height: 40px;
  padding: 0 12px;
  border-radius: var(--radius-sm);
  color: var(--text-muted);
  font-size: 15px;
  font-weight: 500;
}

.nav__link:hover {
  color: var(--text);
  background: var(--bg-muted);
  text-decoration: none;
}

.nav__link.is-active {
  color: var(--accent);
  font-weight: 600;
}

@media (max-width: 400px) {
  .site-header__inner {
    gap: 6px;
  }

  .nav__link {
    padding: 0 8px;
  }
}
</style>
