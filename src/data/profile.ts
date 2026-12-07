/** 技能清单：与简历 v5 一致，只写在项目或实习里用到过的 */
export const skills: { group: string; items: string }[] = [
  {
    group: '前端',
    items:
      'HTML5、CSS3（Flex / Grid、响应式布局、CSS 变量主题）、JavaScript（ES6+）、TypeScript；Vue 3（组合式 API、Pinia、Vue Router）、React 18；Element Plus、Tailwind CSS、Vite',
  },
  {
    group: '后端',
    items:
      'Node.js、Express（REST 接口、中间件、SSE 流式响应）、NestJS（模块划分、DTO 参数校验、守卫）；JWT 鉴权、bcrypt 密码哈希、CORS 与环境变量配置',
  },
  { group: '数据库', items: 'PostgreSQL（表设计、索引、JSON 字段）、Prisma ORM（建模与迁移）' },
  {
    group: '工程化',
    items: 'Git / GitHub、GitHub Actions、Vitest 单元测试、Playwright 端到端测试；Cloudflare Pages / Pages Functions、Render、GitHub Pages 部署',
  },
  { group: 'AI 辅助开发', items: '使用 Claude Code、Codex 辅助需求拆解、编码、重构与测试用例编写' },
]
