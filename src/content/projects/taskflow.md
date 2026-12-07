## 背景

TaskFlow 是一个在浏览器里用的任务管理应用：任务增删改查、循环任务（每天 / 每周 / 每月）、按视图 / 优先级 / 类别 / 关键词筛选、截止提醒、PIN 锁屏，数据保存在浏览器的 localStorage 里。

在这些基础功能之上，我接入了大模型（DeepSeek），做了三个 AI 功能：

- **一句话建任务**：输入「周五前完成项目报告，高优先级，工作类别」，AI 解析出标题、优先级、类别、截止时间，预填到表单里，确认后保存。
- **AI 拆解目标**：输入一个大目标，AI 拆成 3–6 个子任务，勾选后批量添加。
- **AI 周报**：根据本周任务数据生成 Markdown 周报，边生成边显示。

项目从 2026 年 5 月底开始。最初是一个单独的 HTML 文件，当天就重构成了 Vue 3 项目；7 月初加上 Express 后端、AI 功能和自动化测试；12 月把 AI 接口改写成 Cloudflare Pages Functions，迁到 Cloudflare Pages。

## 我做了什么

个人项目，界面、前端、后端、测试和部署都由我完成，开发过程中用 Claude Code 辅助。

- **前端**：Vue 3 组合式 API + Pinia + Vue Router（Hash 模式，7 条路由）。不用 UI 组件库，用 CSS 变量和手写样式实现桌面 / 平板 / 手机三档布局（断点 768px、1024px）和暗色主题；手机端是一套独立的组件树（抽屉导航 + 底部弹出的筛选面板）。搜索输入做了 250ms 防抖。
- **状态管理**：按职责拆成 6 个 Pinia Store（任务、分类、设置、PIN 锁、批量操作、右键菜单），依赖保持单向，用 `pinia-plugin-persistedstate` 持久化到 localStorage。
- **后端**：3 个接口：`/api/ai/parse-task`、`/api/ai/breakdown`、`/api/ai/weekly-report`，由服务端调用 DeepSeek，API Key 只存在服务端。线上跑在 Cloudflare Pages Functions；本地开发仍可用 Express（`server/`）。提示词、调用 DeepSeek、解析返回这些逻辑放在 `shared/ai.js`，两边共用一份，请求和响应格式一致。
- **AI 接口按 IP 限流**：每个 IP 每小时最多调用 20 次（三个接口合计），计数存在 Cloudflare KV；超限返回 429，带 `Retry-After` 和中文提示，被拦的请求不会打到 DeepSeek。请求体上限 100 KB（超了返回 413）。
- **部署**：线上：Cloudflare Pages + Pages Functions（<https://taskflow.yiming.best>），前端静态文件走 CDN，`/api/ai/*` 由 Functions 处理；本地开发仍可用 Express（`server/`）。另有一个只含前端的 GitHub Pages 静态版，由 GitHub Actions 在推送到 main 时跑单元测试、构建并发布。
- **测试**：Vitest 单元测试覆盖任务 Store、工具函数、AI 接口的公共逻辑、Functions（限流、请求体上限、SSE 转发）和前端的周报流；Playwright 端到端测试一套跑在 Vite + Express 上（新建任务、筛选、批量模式、AI 输入区），一套跑在本地模拟的 Cloudflare 环境（`wrangler pages dev`）加 mock 的 DeepSeek 上（三个 AI 功能、周报断流、限流）。

## 难点与解决

### 1. 大模型的 API Key 不能出现在前端

如果在浏览器里直接请求大模型接口，Key 会出现在每个用户的网络请求里。我的做法是加一层服务端：前端只请求自己的 `/api/ai/*`，服务端带上 Key 去调 DeepSeek。本地开发用 Express，Vite 用 `proxy` 把 `/api` 转到本地 3001 端口，前后端分开启动也不用处理跨域。

线上用的是 Cloudflare Pages Functions：`functions/api/ai/` 下每个文件就是一个接口，和前端页面同域，Key 存在 Cloudflare 的加密变量里。纯静态托管跑不了 AI 功能，所以 GitHub Pages 上的静态版只有前端。

### 2. 周报要等很久才出现

周报允许模型最多输出 2048 个 token，等全部生成完再返回，用户要盯着加载动画等很久。改成流式：服务端读取模型的流式响应，逐行解析后用 SSE 推给前端，前端用 `fetch` + `ReadableStream` 边收边渲染 Markdown。

中途断开时最多自动重试 2 次。重新请求时模型生成的是另一篇文本，没法接着上次续写，所以重试前先清空已显示的内容、提示「连接中断，正在重新生成」，再从头显示新的一篇。关掉弹窗会中止请求（`AbortController`），服务端发现浏览器断开后也停止向 DeepSeek 拉流。

完整的实现、重试方案是怎么改过来的，以及还没处理好的边界情况，写在了文章 [《TaskFlow 的 SSE 流式周报与断流重试》](/blog/taskflow-sse-weekly-report)。

### 3. 模型返回的 JSON 不可靠

模型可能在 JSON 外面包一层 Markdown 代码块、多说几句解释，或者返回不在约定范围里的枚举值。我做了几层处理：提示词里写死字段和可选值 → 服务端用正则提取 JSON 再解析 → 前端对优先级、周期做白名单校验，不合法就用默认值，类别必须是已有分类 → AI 只预填表单，由用户确认后才保存。

详见文章 [《LLM 结构化输出的解析与容错》](/blog/llm-structured-output)。

### 4. 弹窗打开卡顿

新建任务弹窗打开时明显卡顿。我找到三个原因并一起改掉了（提交 `a3edaa5`）：

- 遮罩层用了 `backdrop-filter: blur()`，开销很大 → 去掉模糊，加深遮罩颜色；锁屏和手机抽屉也一样处理。
- 弹窗用 `v-if`，每次打开都要重新创建整个组件 → 改成 `v-show`，只创建一次，之后只切换显示。
- 输入标题时每敲一个字都做一次重复任务检查 → 加 300ms 防抖。

之后把其余弹窗也统一改成 `v-show`，同时解决了取色器等原生控件卡死的问题（提交 `6e6bc19`）。

### 5. 一个 Store 管所有状态，越来越难改

最初任务、分类、设置、锁屏、批量选择、右键菜单的状态都在一个 `taskStore` 里。我按职责拆成 6 个 Store，并把纯函数提取到 `utils/helpers.js`，方便单独写单元测试（提交 `9d1481e`）。拆分时约定依赖只能单向：分类、批量、右键菜单依赖任务 Store，锁屏依赖设置 Store，反过来不行，避免循环依赖。
