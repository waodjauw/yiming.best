<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import { useTheme, type ThemeMode } from '../composables/useTheme'

const { mode, cycle } = useTheme()

const LABELS: Record<ThemeMode, { now: string; next: string; icon: 'monitor' | 'sun' | 'moon' }> = {
  system: { now: '跟随系统', next: '浅色', icon: 'monitor' },
  light: { now: '浅色', next: '深色', icon: 'sun' },
  dark: { now: '深色', next: '跟随系统', icon: 'moon' },
}
const current = computed(() => LABELS[mode.value])
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :aria-label="`主题：${current.now}，点击切换为${current.next}`"
    :title="`主题：${current.now}`"
    @click="cycle"
  >
    <AppIcon :name="current.icon" />
  </button>
</template>

<style scoped>
.theme-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  color: var(--text-muted);
  cursor: pointer;
}

.theme-toggle:hover {
  color: var(--accent);
  border-color: var(--accent);
}
</style>
