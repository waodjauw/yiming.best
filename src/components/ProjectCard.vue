<script setup lang="ts">
import type { Project } from '../data/projects'

defineProps<{ project: Project; headingLevel?: 'h2' | 'h3'; index?: number }>()
</script>

<template>
  <article class="card project-card" data-reveal v-reveal="(index ?? 0) * 100">
    <div class="project-card__media" aria-hidden="true">
      <img
        :src="project.images[0].src"
        alt=""
        :width="project.images[0].width"
        :height="project.images[0].height"
        loading="lazy"
        decoding="async"
      />
    </div>
    <div class="project-card__body">
      <p v-if="index !== undefined" class="project-card__num" aria-hidden="true">0{{ index + 1 }}</p>
      <component :is="headingLevel ?? 'h3'" class="project-card__title">
        <RouterLink :to="`/projects/${project.slug}`" class="project-card__link">{{ project.name }}</RouterLink>
      </component>
      <p class="project-card__meta">{{ project.period }} · {{ project.role }}</p>
      <p class="project-card__tagline">{{ project.tagline }}</p>
      <ul class="tags" aria-label="技术栈">
        <li v-for="tech in project.stack.slice(0, 6)" :key="tech" class="tag">{{ tech }}</li>
      </ul>
    </div>
  </article>
</template>

<style scoped>
.project-card {
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition:
    border-color 0.4s var(--ease-out),
    box-shadow 0.6s var(--ease-out),
    transform 0.6s var(--ease-out),
    opacity 0.9s var(--ease-out);
}

.project-card:hover {
  border-color: var(--gold);
  box-shadow: var(--shadow-lift);
  transform: translateY(-4px);
}

.project-card__media {
  aspect-ratio: 16 / 10;
  overflow: hidden;
  border-bottom: 1px solid var(--border);
  background: var(--bg-muted);
}

.project-card__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top left;
  transition: transform 1.2s var(--ease-out);
}

.project-card:hover .project-card__media img {
  transform: scale(1.04);
}

.project-card__body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1;
  padding: 22px;
}

.project-card__num {
  font-size: 34px;
  line-height: 1;
  font-weight: 500;
  letter-spacing: -0.03em;
  color: var(--gold);
}

.project-card__title {
  font-size: 19px;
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

.project-card__meta {
  font-size: 13px;
  color: var(--text-faint);
}

.project-card__tagline {
  color: var(--text-muted);
  font-size: 15px;
  flex: 1;
}
</style>
