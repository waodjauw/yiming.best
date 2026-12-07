/// <reference types="vite-ssg" />
import { readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import Markdown from 'unplugin-vue-markdown/vite'
import Shiki from '@shikijs/markdown-exit'
import { SITE_URL } from './src/site'

const root = fileURLToPath(new URL('.', import.meta.url))
const outDir = join(root, 'dist')

/** 构建结束后扫描 dist 里的 .html，生成 sitemap.xml（404 页不收录） */
function writeSitemap() {
  const pages: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name)
      if (statSync(full).isDirectory()) walk(full)
      else if (name.endsWith('.html') && name !== '404.html') pages.push(full)
    }
  }
  walk(outDir)
  const urls = pages
    .map((file) => {
      const path = relative(outDir, file).split(sep).join('/').replace(/\.html$/, '')
      return path === 'index' ? '/' : `/${path}`
    })
    .sort()
    .map((path) => `  <url><loc>${SITE_URL}${path}</loc></url>`)
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
  writeFileSync(join(outDir, 'sitemap.xml'), xml)
  console.log(`[sitemap] ${urls.length} 个页面 → dist/sitemap.xml`)
}

export default defineConfig({
  plugins: [
    vue({ include: [/\.vue$/, /\.md$/] }),
    Markdown({
      // 代码块在构建时用 Shiki 上色，浏览器里不需要任何高亮脚本
      async markdownSetup(md) {
        md.use(
          await Shiki({
            // *-default 两套主题的颜色对比度都满足 WCAG AA（github-light 的橙色不够）
            themes: { light: 'github-light-default', dark: 'github-dark-default' },
            defaultColor: false,
          }),
        )
      },
      markdownOptions: { html: true, linkify: false, typographer: false },
      wrapperClasses: 'prose',
    }),
  ],
  ssgOptions: {
    script: 'async',
    // 不压缩 HTML：压缩器会删掉文本开头的空格，和浏览器端渲染结果对不上，引起 hydration mismatch
    formatting: 'none',
    dirStyle: 'flat',
    // 默认只渲染静态路由；额外把 /404 渲染成 404.html，Cloudflare Pages 找不到页面时会返回它
    includedRoutes: (paths) => [...paths.filter((p) => !p.includes(':')), '/404'],
    onFinished: writeSitemap,
  },
})
