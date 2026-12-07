<script setup lang="ts">
import { useSeo } from '../composables/useSeo'

useSeo({ title: '页面不存在', description: '这个页面不存在。', path: '/404', noindex: true })
</script>

<template>
  <div class="page">
    <div class="container container--narrow">
      <header class="page-head">
        <p class="eyebrow">404</p>
        <h1>页面不存在</h1>
        <p>链接可能写错了，或者页面已经移走。</p>
      </header>
      <RouterLink class="btn btn--primary" to="/">回到首页</RouterLink>
    </div>
  </div>
</template>
