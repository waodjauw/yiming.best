/**
 * 项目的元数据：列表卡片、详情页头部、SEO 都从这里取。
 * 详情页正文（背景 / 我做了什么 / 难点与解决）写在 src/content/projects/<slug>.md。
 */
export interface ProjectLink {
  label: string
  href: string
}

export interface ProjectImage {
  src: string
  alt: string
  width: number
  height: number
  caption: string
}

export interface Project {
  slug: string
  name: string
  /** 一句话介绍（卡片和详情页副标题） */
  tagline: string
  /** SEO description */
  description: string
  period: string
  role: string
  stack: string[]
  links: ProjectLink[]
  images: ProjectImage[]
}

export const projects: Project[] = [
  {
    slug: 'taskflow',
    name: 'TaskFlow 智能任务管理系统',
    tagline: '接入大模型的任务管理应用：一句话建任务、AI 拆解目标、SSE 流式生成周报。',
    description:
      'TaskFlow：Vue 3 + Pinia 前端、Cloudflare Pages Functions 代理 DeepSeek 的任务管理系统，支持自然语言创建任务、AI 拆解子任务、SSE 流式周报，AI 接口按 IP 限流，手写 CSS 三端响应式。',
    period: '2026.05 – 2026.12',
    role: '个人项目 · 独立开发（前端 + 后端）',
    stack: ['Vue 3', 'Pinia', 'Vue Router', 'Vite', 'Cloudflare Pages Functions', 'Workers KV', 'Express', 'DeepSeek API', 'Vitest', 'Playwright', 'GitHub Actions'],
    links: [
      { label: '在线演示', href: 'https://taskflow.yiming.best' },
      { label: '静态版（GitHub Pages）', href: 'https://waodjauw.github.io/taskflow/' },
      { label: '源码', href: 'https://github.com/waodjauw/taskflow' },
    ],
    images: [
      {
        src: '/images/projects/taskflow-desktop.webp',
        alt: 'TaskFlow 桌面端：左侧视图、优先级和类别导航，顶部统计卡片，下方三列任务卡片',
        width: 1200,
        height: 750,
        caption: '桌面端（GitHub Pages 静态版，2026-12-08 截图）',
      },
      {
        src: '/images/projects/taskflow-mobile.webp',
        alt: 'TaskFlow 手机端：顶部逾期提醒，横向滑动的统计卡片，单列任务列表',
        width: 480,
        height: 1039,
        caption: '手机端（独立的一套组件树）',
      },
    ],
  },
  {
    slug: 'healthplan',
    name: 'HealthPlan 饮食热量记录',
    tagline: '记录每天吃了什么、算出热量和三大营养素。NestJS + PostgreSQL 后端，Web 和安卓共用一个 TypeScript 核心包。',
    description:
      'HealthPlan：NestJS + Prisma + PostgreSQL 后端，React + Tailwind Web 端，Expo 安卓端，pnpm monorepo 共用 TypeScript 核心包的饮食热量记录应用。',
    period: '2026.09',
    role: '个人项目 · 独立开发（全栈 + 移动端）',
    stack: ['NestJS', 'Prisma', 'PostgreSQL', 'JWT', 'React 18', 'TypeScript', 'Tailwind CSS', 'Expo（React Native）', 'pnpm workspace', 'Vitest'],
    links: [
      { label: '在线演示', href: 'https://healthplan.yiming.best' },
      { label: '源码', href: 'https://github.com/waodjauw/HealthPlan' },
    ],
    images: [
      {
        src: '/images/projects/healthplan-desktop.webp',
        alt: 'HealthPlan Web 端首页：左侧当天吃了什么（5 条记录及各自热量），右侧当日汇总 1,083 kcal 和碳水、蛋白质、脂肪的克数与供能占比',
        width: 1200,
        height: 750,
        caption: 'Web 端首页（体验账号的示例数据，2026-12-08 截图）',
      },
      {
        src: '/images/projects/healthplan-mobile.webp',
        alt: 'HealthPlan 手机端首页：当日汇总在上，饮食记录列表在下，每条记录可删除',
        width: 480,
        height: 1039,
        caption: '手机端（同一个 Web 应用的响应式布局）',
      },
    ],
  },
  {
    slug: 'exerpedia',
    name: 'ExerPedia 健身动作百科',
    tagline: '面向健身新手的中英双语动作百科：1,324 个动作，按身体部位、器械、名称组合筛选。',
    description:
      'ExerPedia：Vue 3 + TypeScript 健身动作百科，1,324 个动作按部位分片按需加载，筛选条件与 URL 同步，中英双语，Three.js 可交互 3D 人体。',
    period: '2026.07',
    role: '个人项目 · 独立开发（前端）',
    stack: ['Vue 3', 'TypeScript', 'Vite', 'Pinia', 'Vue Router', 'Vue I18n', 'SCSS', 'Three.js', 'GSAP', 'GitHub Actions'],
    links: [
      { label: '在线访问', href: 'https://waodjauw.github.io/ExerPedia/' },
      { label: '源码', href: 'https://github.com/waodjauw/ExerPedia' },
    ],
    images: [
      {
        src: '/images/projects/exerpedia-home.webp',
        alt: 'ExerPedia 首页首屏：标题「探索每一个动作。」和动作总数 1,324',
        width: 1200,
        height: 750,
        caption: '首页首屏（2026-12-08 截图）',
      },
      {
        src: '/images/projects/exerpedia-bodymap.webp',
        alt: 'ExerPedia 首页的三维网格人体，右侧是肩部、背部、胸部等 10 个身体部位入口',
        width: 1200,
        height: 750,
        caption: '首页的 3D 人体：拖拽旋转，点击部位进入对应动作',
      },
    ],
  },
]

export function findProject(slug: string): Project {
  const project = projects.find((p) => p.slug === slug)
  if (!project) throw new Error(`未知项目：${slug}`)
  return project
}
