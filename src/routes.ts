import type { RouteRecordRaw } from 'vue-router'
import { projects } from './data/projects'
import { posts } from './data/posts'

/**
 * 路由表。项目详情和文章的路由由数据生成，新增一篇文章只需要：
 *   1. 在 src/data/posts.ts 加一条元数据
 *   2. 在 src/content/posts/ 放同名 .md
 * vite-ssg 会把这里每个静态路径都预渲染成一个 HTML 文件。
 */
export const routes: RouteRecordRaw[] = [
  { path: '/', component: () => import('./pages/HomePage.vue') },
  { path: '/projects', component: () => import('./pages/ProjectsPage.vue') },
  ...projects.map((p) => ({
    path: `/projects/${p.slug}`,
    component: () => import('./pages/ProjectPage.vue'),
    props: { slug: p.slug },
  })),
  { path: '/experience', component: () => import('./pages/ExperiencePage.vue') },
  { path: '/blog', component: () => import('./pages/BlogPage.vue') },
  ...posts.map((p) => ({
    path: `/blog/${p.slug}`,
    component: () => import('./pages/PostPage.vue'),
    props: { slug: p.slug },
  })),
  { path: '/contact', component: () => import('./pages/ContactPage.vue') },
  // /404 会被单独渲染成 404.html；其余任何未知路径在浏览器里也显示同一个页面
  { path: '/404', component: () => import('./pages/NotFoundPage.vue') },
  { path: '/:pathMatch(.*)*', component: () => import('./pages/NotFoundPage.vue') },
]
