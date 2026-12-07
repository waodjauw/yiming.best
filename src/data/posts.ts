/** 文章元数据。正文在 src/content/posts/<slug>.md */
export interface Post {
  slug: string
  title: string
  description: string
  /** YYYY-MM-DD */
  date: string
  tags: string[]
  /** 关联的项目 slug */
  project?: string
}

export const posts: Post[] = [
  {
    slug: 'taskflow-sse-weekly-report',
    title: 'TaskFlow 的 SSE 流式周报与断流重试',
    description:
      '服务端把大模型的流式响应转成 SSE，前端用 fetch + ReadableStream 边收边渲染；断流重试从「跳过前 N 个字」改成「清空后从头重新生成」，关弹窗真正中止请求。按 TaskFlow 的真实代码拆一遍，也写清楚还没处理好的地方。',
    date: '2026-12-08',
    tags: ['SSE', '流式输出', 'Cloudflare Pages Functions', 'Vue 3'],
    project: 'taskflow',
  },
  {
    slug: 'llm-structured-output',
    title: 'LLM 结构化输出的解析与容错',
    description:
      '让大模型返回 JSON 只是第一步。TaskFlow 用了四层防线：提示词约束、服务端提取 JSON、前端枚举白名单和默认值、最后由用户确认。每一层管什么、漏了什么。',
    date: '2026-12-08',
    tags: ['LLM', 'JSON', '容错', 'Vue 3'],
    project: 'taskflow',
  },
]

export function findPost(slug: string): Post {
  const post = posts.find((p) => p.slug === slug)
  if (!post) throw new Error(`未知文章：${slug}`)
  return post
}

export function formatDate(date: string): string {
  const [y, m, d] = date.split('-')
  return `${y} 年 ${Number(m)} 月 ${Number(d)} 日`
}
