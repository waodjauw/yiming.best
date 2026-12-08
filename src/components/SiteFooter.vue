<script setup lang="ts">
import { EMAIL, GITHUB_URL } from '../site'
</script>

<template>
  <footer class="site-footer">
    <div class="container site-footer__inner">
      <p>© 2026 卢一铭</p>
      <ul>
        <li><a :href="`mailto:${EMAIL}`" data-allow-mismatch>{{ EMAIL }}</a></li>
        <li><a :href="GITHUB_URL" rel="noopener">GitHub</a></li>
        <li><a :href="`${GITHUB_URL}/yiming.best`" rel="noopener">本站源码</a></li>
      </ul>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  border-top: 1px solid var(--border);
  color: var(--text-faint);
  font-size: 14px;
}

.site-footer__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 24px;
  padding-top: 24px;
  padding-bottom: 24px;
}

ul {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

a {
  color: var(--text-muted);
  display: inline-block;
  padding: 4px 0;
}

a:hover {
  color: var(--accent);
}
</style>
