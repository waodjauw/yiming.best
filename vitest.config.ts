import { defineConfig } from 'vitest/config'

// 单元测试只覆盖留言接口的逻辑（shared/ 和 server/），在 Node 环境里跑
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
})
