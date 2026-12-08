// 生成 favicon PNG / favicon.ico 和默认分享图（og-default.png）。只在设计改动时手动运行：
//   node scripts/make-images.mjs <playwright-core 的路径>
// 需要本机有 Chrome；仓库里提交的是生成好的图片，构建时不运行这个脚本。
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'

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

// favicon.ico：浏览器没看到 <link rel="icon"> 时会默认请求 /favicon.ico（Safari、部分书签 / RSS 工具）。
// ICO 里直接装 16 / 32 / 48 三张 PNG（Vista 以后都支持 PNG 格式的 ICO 条目）
const icoImages = []
for (const size of [16, 32, 48]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>*{margin:0}body{width:${size}px;height:${size}px}</style>${svg}`)
  icoImages.push({ size, png: await page.screenshot({ omitBackground: true }) })
  await page.close()
}
const header = Buffer.alloc(6 + 16 * icoImages.length)
header.writeUInt16LE(0, 0) // reserved
header.writeUInt16LE(1, 2) // type: icon
header.writeUInt16LE(icoImages.length, 4)
let offset = header.length
icoImages.forEach(({ size, png }, i) => {
  const e = 6 + i * 16
  header.writeUInt8(size, e) // width
  header.writeUInt8(size, e + 1) // height
  header.writeUInt8(0, e + 2) // palette
  header.writeUInt8(0, e + 3) // reserved
  header.writeUInt16LE(1, e + 4) // color planes
  header.writeUInt16LE(32, e + 6) // bits per pixel
  header.writeUInt32LE(png.length, e + 8)
  header.writeUInt32LE(offset, e + 12)
  offset += png.length
})
writeFileSync(pub('favicon.ico'), Buffer.concat([header, ...icoImages.map((x) => x.png)]))

const og = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await og.goto(pathToFileURL(join(root, 'scripts', 'og-template.html')).href)
await og.waitForLoadState('load')
await og.screenshot({ path: pub('og-default.png') })
await browser.close()
console.log('已生成 favicon-32.png、apple-touch-icon.png、favicon.ico、og-default.png')
