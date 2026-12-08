# yiming.best

卢一铭的个人网站：首页、项目详情、经历、技术文章、留言。

- 线上地址：https://yiming.best（部署到 Cloudflare Pages 后生效）
- 技术栈：Vue 3 + Vite + TypeScript，[vite-ssg](https://github.com/antfu-collective/vite-ssg) 预渲染成静态 HTML；手写 CSS（CSS 变量 + 暗色模式），不用 UI 库；留言接口是 Cloudflare Pages Function，限流用 Cloudflare KV，通知发到飞书群机器人。

## 目录结构

```
yiming.best/
├── index.html                 # HTML 模板；内联脚本在绘制前恢复主题、给 <html> 加 js 标记（进场动画用）
├── vite.config.ts             # Vite + Markdown（Shiki 代码高亮）+ vite-ssg 配置；构建结束生成 sitemap.xml
├── wrangler.toml              # Cloudflare Pages 配置：输出目录 dist、KV 绑定 RATE_LIMIT
├── src/
│   ├── main.ts                # ViteSSG 入口（开启 hydration，注册 v-reveal）
│   ├── routes.ts              # 路由表：项目详情、文章路由由数据生成
│   ├── site.ts                # 站点名、域名、邮箱、GitHub
│   ├── data/                  # 项目、文章、技能的元数据（列表、页面头部、SEO 都从这里取）
│   ├── content/
│   │   ├── projects/*.md      # 项目详情正文（背景 / 我做了什么 / 难点与解决）
│   │   └── posts/*.md         # 文章正文
│   ├── pages/                 # 每个路由一个页面组件
│   ├── components/            # 页头（含 SiteLogo 标志）、页脚、主题切换、项目卡片、文章列表、留言表单；
│   │                          # BuildStory + StoryScene（首页钉住滚动的 TaskFlow 四步演示）、WebGLCanvas、CountUp
│   ├── three/                 # three.js 场景：cardField（首屏卡片海）、goldOrb（页尾金色粒子球）
│   ├── directives/reveal.ts   # v-reveal：滚进视口时加 data-revealed，配合 base.css 的 [data-reveal] 做进场动画
│   ├── composables/           # useSeo、useTheme（三态主题）、useThreeScene（WebGL 懒加载 / 暂停 / 换色）、静态正文不 hydrate
│   └── styles/                # variables.css（主题变量）、base.css、prose.css（正文排版）
├── shared/contact.ts          # 留言校验规则，前端和后端共用
├── server/contact-handler.ts  # 留言接口的全部逻辑（校验、蜜罐、限流、发飞书）
├── functions/api/contact.ts   # Cloudflare Pages Function，路由 /api/contact，只转调 server/
├── tests/contact.test.ts      # 留言接口单元测试（Vitest）
├── public/                    # favicon、分享图、robots.txt、项目截图
└── scripts/                   # 生成 favicon PNG / favicon.ico 和分享图的脚本（手动运行；换图后把 index.html 里图标的 ?v= 加一）
```

视觉：米白纸底 + 藏青墨色 + 暗金点缀（参考 regtank.ai）。动画的几条约定：

- 首屏文字用纯 CSS 动画进场，不等 JS，不影响 LCP；首屏以下的内容用 `data-reveal` + `v-reveal`。没有 JS 时内容直接可见。
- three.js（gzip 后约 130 KB）是单独的 chunk：元素接近视口、浏览器空闲时才下载；手机宽度（≤ 720px）不加载首屏场景；
  滚出视口、切到别的标签页时停掉渲染循环；跟随浅色 / 深色主题换色；不支持 WebGL2 时保留 CSS 画的静态底纹。
- 系统开了「减少动态效果」时：WebGL 只画静止的一帧，TaskFlow 演示不钉住、按顺序排开，进场动画全部关闭。

构建产物（`dist/`）里每个页面都是一个独立的 HTML 文件，例如 `dist/projects/taskflow.html`，带各自的 `<title>`、description、canonical 和 Open Graph 标签；另外有 `404.html` 和 `sitemap.xml`。

## 本地开发

需要 Node.js 20 以上。

```bash
npm install

npm run dev        # 只起前端（Vite，http://localhost:5173），改页面用这个；这时留言接口不可用
npm test           # 留言接口单元测试
npm run typecheck  # 前端（vue-tsc）+ Pages Function（tsc）类型检查
npm run build      # 类型检查 + 预渲染，输出到 dist/
```

### 本地完整测试（含留言接口）

```bash
cp .dev.vars.example .dev.vars   # 填入飞书机器人 webhook；.dev.vars 已在 .gitignore 里
npm run build
npm run preview                  # = wrangler pages dev，http://localhost:8788
```

`wrangler pages dev` 会同时提供 `dist/` 里的静态页面和 `functions/` 里的接口，KV 用本地模拟（存在 `.wrangler/` 下）。`.dev.vars` 里可以设 `LARK_TITLE_PREFIX="[测试] "`，本地发出的飞书消息标题会带上这个前缀，方便和线上留言区分。

## 新增文章或项目

1. 在 `src/data/posts.ts`（或 `projects.ts`）加一条元数据；
2. 在 `src/content/posts/`（或 `content/projects/`）放同名的 `.md` 正文；
3. `npm run build`，路由、预渲染页面和 sitemap 会自动生成。

## 留言接口 `POST /api/contact`

请求体：`{ "name": "称呼", "email": "邮箱", "message": "留言", "website": "" }`（`website` 是蜜罐字段，页面上对真人隐藏）。

处理顺序：来源检查 → 请求格式和大小 → 解析 JSON → 蜜罐 → 字段校验 → 按 IP 限流 → 发飞书。

| 状态码 | 含义 |
| --- | --- |
| 200 | 发送成功（蜜罐被填写时也返回 200，但不会发消息） |
| 400 | JSON 格式错，或字段不合法（返回 `fields` 说明每个字段的问题） |
| 403 | 不是从本站页面发出的请求（`Origin` 不匹配） |
| 405 | 不是 POST |
| 413 / 415 | 请求体超过 16 KB / 不是 JSON |
| 429 | 同一 IP 一小时内超过 5 次，带 `Retry-After` 头 |
| 500 | 没配置 `LARK_WEBHOOK_URL` |
| 502 | 飞书返回错误或请求失败 |

校验规则（`shared/contact.ts`，前后端共用）：称呼必填、最多 50 字；邮箱格式；留言 5–2000 字（按字符计数，emoji 算 1 个字）。

飞书消息用「富文本（post）」格式，内容包括来源「yiming.best 官网留言」、称呼、邮箱、访客国家 / 地区（`request.cf.country`）、北京时间和留言原文。

## 部署（Cloudflare Pages）

> 状态：**已上线**（2026-12-08）：https://yiming.best（Pages 项目 `yiming-best`）。重新部署时，下面的命令需要一铭的 Cloudflare 账号权限（`npx wrangler login`，或者设置环境变量 `CLOUDFLARE_API_TOKEN` 和 `CLOUDFLARE_ACCOUNT_ID`）。

```bash
# 1. 创建 Pages 项目（只需一次），生产分支 main
npx wrangler pages project create yiming-best --production-branch main

# 2. 创建限流用的 KV（只需一次），把输出的 id 填进 wrangler.toml 的 [[kv_namespaces]]
npx wrangler kv namespace create RATE_LIMIT

# 3. 配置飞书 webhook（密钥，只需一次；命令会提示粘贴，不要写进任何文件）
npx wrangler pages secret put LARK_WEBHOOK_URL --project-name yiming-best

# 4. 构建并上传（读取 wrangler.toml 里的项目名、输出目录和 KV 绑定）
npm run build
npx wrangler pages deploy --branch main
```

部署后先访问 `https://yiming-best.pages.dev` 验证页面和留言，再在 Cloudflare 控制台的 Pages 项目 → Custom domains 里绑定 `yiming.best`。

也可以在 Cloudflare 控制台把这个 GitHub 仓库连到 Pages 项目，之后推送到 main 自动构建（构建命令 `npm run build`，输出目录 `dist`，Node 版本设为 20 以上）。
