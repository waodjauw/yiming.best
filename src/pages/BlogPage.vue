<script setup lang="ts">
import PostList from '../components/PostList.vue'
import { posts } from '../data/posts'
import { useSeo } from '../composables/useSeo'

useSeo({
  title: '文章',
  description: '卢一铭的技术文章：SSE 流式输出与断流重试、LLM 结构化输出的解析与容错，都基于自己项目里的真实代码。',
  path: '/blog',
})
</script>

<template>
  <div class="page">
    <div class="container container--narrow">
      <header class="page-head">
        <h1>文章</h1>
        <p>写自己项目里遇到的具体问题，代码都来自公开仓库。</p>
      </header>
      <PostList :posts="posts" heading-level="h2" />
    </div>
  </div>
</template>
