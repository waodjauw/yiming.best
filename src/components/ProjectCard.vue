<script setup lang="ts">
import type { Project } from '../data/projects'

defineProps<{ project: Project; headingLevel?: 'h2' | 'h3' }>()
</script>

<template>
  <article class="card project-card">
    <component :is="headingLevel ?? 'h3'" class="project-card__title">
      <RouterLink :to="`/projects/${project.slug}`" class="project-card__link">{{ project.name }}</RouterLink>
    </component>
    <p class="project-card__meta">{{ project.period }} · {{ project.role }}</p>
    <p class="project-card__tagline">{{ project.tagline }}</p>
    <ul class="tags" aria-label="技术栈">
      <li v-for="tech in project.stack.slice(0, 6)" :key="tech" class="tag">{{ tech }}</li>
    </ul>
  </article>
</template>

<style scoped>
.project-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 22px;
  transition: border-color 0.15s, box-shadow 0.15s;
}

.project-card:hover {
  border-color: var(--accent);
  box-shadow: var(--shadow);
}

.project-card__title {
  font-size: 18px;
}

.project-card__link {
  color: var(--text);
}

/* 整张卡片可点击：把链接的点击区域撑满卡片 */
.project-card__link::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: var(--radius);
}

.project-card__link:hover {
  text-decoration: none;
}

.project-card:hover .project-card__link {
  color: var(--accent);
}

.project-card__meta {
  font-size: 14px;
  color: var(--text-faint);
}

.project-card__tagline {
  color: var(--text-muted);
  font-size: 15px;
  flex: 1;
}
</style>
