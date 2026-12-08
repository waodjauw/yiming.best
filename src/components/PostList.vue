<script setup lang="ts">
import { formatDate, type Post } from '../data/posts'

defineProps<{ posts: Post[]; headingLevel?: 'h2' | 'h3' }>()
</script>

<template>
  <ul class="post-list">
    <li v-for="(post, i) in posts" :key="post.slug" class="post-item" data-reveal v-reveal="i * 90">
      <p class="post-item__meta mono">
        <time :datetime="post.date">{{ formatDate(post.date) }}</time>
      </p>
      <div class="post-item__main">
        <component :is="headingLevel ?? 'h3'" class="post-item__title">
          <RouterLink :to="`/blog/${post.slug}`" class="post-item__link">{{ post.title }}</RouterLink>
        </component>
        <p class="post-item__desc">{{ post.description }}</p>
        <p class="post-item__tags">{{ post.tags.join(' / ') }}</p>
      </div>
      <span class="post-item__arrow" aria-hidden="true">→</span>
    </li>
  </ul>
</template>

<style scoped>
.post-list {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--border);
}

.post-item {
  position: relative;
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr) 40px;
  gap: 24px;
  padding: 28px 0;
  border-bottom: 1px solid var(--border);
}

/* 悬停：一道金线从左往右划过底边 */
.post-item::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 1px;
  background: var(--gold);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.6s var(--ease-out);
}

.post-item:hover::after,
.post-item:focus-within::after {
  transform: scaleX(1);
}

.post-item__meta {
  padding-top: 6px;
  text-transform: none;
  letter-spacing: 0.06em;
}

.post-item__title {
  font-size: clamp(19px, 2.4vw, 24px);
  letter-spacing: -0.015em;
}

.post-item__link {
  color: var(--text);
}

/* 整行可点 */
.post-item__link::after {
  content: '';
  position: absolute;
  inset: 0;
}

.post-item__link:hover {
  text-decoration: none;
}

.post-item__desc {
  margin-top: 10px;
  color: var(--text-muted);
  font-size: 15px;
}

.post-item__tags {
  margin-top: 10px;
  font-size: 13px;
  color: var(--text-faint);
}

.post-item__arrow {
  align-self: center;
  justify-self: end;
  font-size: 22px;
  color: var(--text-faint);
  transition: transform 0.5s var(--ease-out), color 0.3s;
}

.post-item:hover .post-item__arrow,
.post-item:focus-within .post-item__arrow {
  transform: translateX(6px);
  color: var(--gold-strong);
}

@media (max-width: 720px) {
  .post-item {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
    padding: 22px 0;
  }

  .post-item__meta {
    padding-top: 0;
  }

  .post-item__arrow {
    display: none;
  }
}
</style>
