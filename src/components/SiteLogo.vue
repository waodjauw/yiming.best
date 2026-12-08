<script setup lang="ts">
/**
 * 站点标志「合一 · Y」：名字首字母 Y，左笔连着竖笔，右边一笔留一道缝并入主干（前端、后端合为一）。
 * 和 public/favicon.svg 是同一个图形；改形状时两处一起改，再跑 scripts/make-images.mjs 重新生成 PNG。
 * 颜色跟着主题走：浅色是藏青底 + 米白 Y + 金色右笔，深色是金底 + 深色 Y + 米白右笔。
 */
</script>

<template>
  <svg class="site-logo" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <rect class="site-logo__tile" width="100" height="100" rx="23" />
    <polygon class="site-logo__arm" points="64.26,24 81.74,24 60.94,49.32 52.2,38.69" />
    <polygon class="site-logo__y" points="18.26,24 35.74,24 56.75,49.58 56.75,77 43.25,77 43.25,54.42" />
  </svg>
</template>

<style scoped>
.site-logo {
  --logo-tile: #1b1f4b;
  --logo-y: #f4f1ea;
  --logo-arm: #e2c27f;
  display: block;
  width: 30px;
  height: 30px;
  flex: none;
}

:root[data-theme='dark'] .site-logo {
  --logo-tile: #e2c27f;
  --logo-y: #14110a;
  --logo-arm: #f4f1ea;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) .site-logo {
    --logo-tile: #e2c27f;
    --logo-y: #14110a;
    --logo-arm: #f4f1ea;
  }
}

.site-logo__tile {
  fill: var(--logo-tile);
}

.site-logo__y {
  fill: var(--logo-y);
}

.site-logo__arm {
  fill: var(--logo-arm);
}
</style>
