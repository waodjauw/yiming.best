// 生成 favicon PNG 和默认分享图（og-default.png）。只在设计改动时手动运行：
//   node scripts/make-images.mjs <playwright-core 的路径>
// 需要本机有 Chrome；仓库里提交的是生成好的图片，构建时不运行这个脚本。
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'

const pw = process.argv[2]
if (!pw) throw new Error('用法：node scripts/make-images.mjs <playwright-core/index.mjs 路径>')
const { chromium } = await import(pathToFileURL(pw).href)

const root = fileURLToPath(new URL('..', import.meta.url))
const pub = (name) => join(root, 'public', name)
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome' })

// 直接把 SVG 内联进页面再截图（about:blank 页面不能加载 file:// 图片）
const svg = readFileSync(pub('favicon.svg'), 'utf8').replace('<svg ', '<svg width="100%" height="100%" ')
for (const size of [32, 180]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  // apple-touch-icon 不能有透明角（iOS 会填成黑色），所以 180 的版本铺满底色
  const bg = size === 180 ? '#1b1f4b' : 'transparent'
  await page.setContent(`<style>*{margin:0}body{width:${size}px;height:${size}px;background:${bg}}</style>${svg}`)
  await page.screenshot({ path: pub(size === 32 ? 'favicon-32.png' : 'apple-touch-icon.png'), omitBackground: size === 32 })
  await page.close()
}

const og = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await og.goto(pathToFileURL(join(root, 'scripts', 'og-template.html')).href)
await og.waitForLoadState('load')
await og.screenshot({ path: pub('og-default.png') })
await browser.close()
console.log('已生成 favicon-32.png、apple-touch-icon.png、og-default.png')
