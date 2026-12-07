<script setup lang="ts">
import type { Component } from 'vue'
import { defineStaticMarkdown } from '../composables/staticMarkdown'
import { findPost, formatDate } from '../data/posts'
import { findProject } from '../data/projects'
import { useSeo } from '../composables/useSeo'

const props = defineProps<{ slug: string }>()
const post = findPost(props.slug)
const project = post.project ? findProject(post.project) : null

const bodies = import.meta.glob<{ default: Component }>('../content/posts/*.md')
const Body = defineStaticMarkdown(bodies[`../content/posts/${props.slug}.md`])

useSeo({
  title: post.title,
  description: post.description,
  path: `/blog/${post.slug}`,
  type: 'article',
  publishedTime: post.date,
})
</script>

<template>
  <article class="page">
    <div class="container container--narrow">
      <p class="crumb"><RouterLink to="/blog">文章</RouterLink></p>
      <header class="page-head">
        <h1>{{ post.title }}</h1>
        <p class="meta">
          <time :datetime="post.date">{{ formatDate(post.date) }}</time>
          <template v-if="project">
            <span aria-hidden="true"> · </span>
            <RouterLink :to="`/projects/${project.slug}`">{{ project.name }}</RouterLink>
          </template>
        </p>
      </header>
      <Body />
      <footer class="post-footer">
        <p>有问题或想法，欢迎<RouterLink to="/contact">留言</RouterLink>告诉我。</p>
      </footer>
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
}

.post-footer {
  margin-top: 48px;
  padding-top: 20px;
  border-top: 1px solid var(--border);
  color: var(--text-muted);
}
</style>
