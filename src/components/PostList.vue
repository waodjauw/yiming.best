<script setup lang="ts">
import { formatDate, type Post } from '../data/posts'

defineProps<{ posts: Post[]; headingLevel?: 'h2' | 'h3' }>()
</script>

<template>
  <ul class="post-list">
    <li v-for="post in posts" :key="post.slug" class="post-item">
      <component :is="headingLevel ?? 'h3'" class="post-item__title">
        <RouterLink :to="`/blog/${post.slug}`">{{ post.title }}</RouterLink>
      </component>
      <p class="post-item__desc">{{ post.description }}</p>
      <p class="post-item__meta">
        <time :datetime="post.date">{{ formatDate(post.date) }}</time>
        <span aria-hidden="true"> · </span>
        <span>{{ post.tags.join(' / ') }}</span>
      </p>
    </li>
  </ul>
</template>

<style scoped>
.post-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.post-item {
  padding: 22px 0;
  border-top: 1px solid var(--border);
}

.post-item:last-child {
  border-bottom: 1px solid var(--border);
}

.post-item__title {
  font-size: 18px;
}

.post-item__title a {
  color: var(--text);
}

.post-item__title a:hover {
  color: var(--accent);
}

.post-item__desc {
  margin-top: 8px;
  color: var(--text-muted);
  font-size: 15px;
}

.post-item__meta {
  margin-top: 8px;
  font-size: 14px;
  color: var(--text-faint);
}
</style>
