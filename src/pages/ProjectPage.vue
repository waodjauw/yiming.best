<script setup lang="ts">
import type { Component } from 'vue'
import { defineStaticMarkdown } from '../composables/staticMarkdown'
import AppIcon from '../components/AppIcon.vue'
import { findProject } from '../data/projects'
import { posts } from '../data/posts'
import { useSeo } from '../composables/useSeo'

const props = defineProps<{ slug: string }>()
const project = findProject(props.slug)

// 正文是 Markdown，构建时由 unplugin-vue-markdown 编译成 Vue 组件
const bodies = import.meta.glob<{ default: Component }>('../content/projects/*.md')
const Body = defineStaticMarkdown(bodies[`../content/projects/${props.slug}.md`])

const related = posts.filter((p) => p.project === project.slug)

useSeo({
  title: project.name,
  description: project.description,
  path: `/projects/${project.slug}`,
})
</script>

<template>
  <article class="page">
    <div class="container container--narrow">
      <p class="crumb"><RouterLink to="/projects">项目</RouterLink></p>
      <header class="page-head">
        <h1>{{ project.name }}</h1>
        <p>{{ project.tagline }}</p>
        <p class="meta">{{ project.period }} · {{ project.role }}</p>
        <div class="links">
          <a
            v-for="(link, i) in project.links"
            :key="link.href"
            :href="link.href"
            class="btn"
            :class="{ 'btn--primary': i === 0 }"
            rel="noopener"
          >
            <AppIcon :name="link.href.includes('github.com') ? 'github' : 'external'" />
            {{ link.label }}
          </a>
        </div>
      </header>
    </div>

    <div v-if="project.images.length" class="container shots">
      <figure
        v-for="(image, i) in project.images"
        :key="image.src"
        class="shot"
        :class="{ 'shot--tall': image.height > image.width }"
      >
        <img
          :src="image.src"
          :alt="image.alt"
          :width="image.width"
          :height="image.height"
          :loading="i === 0 ? 'eager' : 'lazy'"
          :fetchpriority="i === 0 ? 'high' : undefined"
          decoding="async"
        />
        <figcaption>{{ image.caption }}</figcaption>
      </figure>
    </div>

    <div class="container container--narrow">
      <Body />

      <section class="prose detail-section">
        <h2>技术栈</h2>
        <ul class="tags" aria-label="技术栈">
          <li v-for="tech in project.stack" :key="tech" class="tag">{{ tech }}</li>
        </ul>
      </section>

      <section class="prose detail-section">
        <h2>链接</h2>
        <ul>
          <li v-for="link in project.links" :key="link.href">{{ link.label }}：<a :href="link.href" rel="noopener">{{ link.href.replace(/^https:\/\//, '') }}</a></li>
          <li v-for="post in related" :key="post.slug">相关文章：<RouterLink :to="`/blog/${post.slug}`">{{ post.title }}</RouterLink></li>
        </ul>
      </section>
    </div>
  </article>
</template>

<style scoped>
.crumb {
  font-size: 15px;
  margin-bottom: 12px;
}

.crumb a::before {
  content: '← ';
}

.meta {
  font-size: 15px;
  color: var(--text-faint) !important;
  margin-top: 8px !important;
}

.links {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
}

.shots {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  margin-bottom: clamp(32px, 5vw, 48px);
}

.shot {
  margin: 0;
  flex: 1 1 0;
  min-width: 0;
}

.shot--tall {
  flex: 0 0 auto;
  width: min(30%, 260px);
}

.shot img {
  width: 100%;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  box-shadow: var(--shadow);
}

.shot figcaption {
  margin-top: 8px;
  font-size: 14px;
  color: var(--text-faint);
  text-align: center;
}

@media (max-width: 720px) {
  .shots {
    flex-direction: column;
    align-items: stretch;
  }

  .shot--tall {
    width: min(70%, 300px);
    align-self: center;
  }
}

.detail-section {
  margin-top: 2.2em;
}

.detail-section h2 {
  margin-top: 0;
}
</style>
