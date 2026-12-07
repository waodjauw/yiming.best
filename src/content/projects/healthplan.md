## 背景

HealthPlan 用来记录每天吃了什么：选食物、填克数，自动算出热量和碳水 / 蛋白质 / 脂肪，并给出每日汇总。有 Web 端和安卓端，电脑、平板、手机都能用。

内置 232 条常见食物（基础食材、家常菜、外卖和连锁饮品），数据来自《中国食物成分表》公开数据和品牌官网公示的营养信息，也可以添加自己的食物。

## 在线体验

[在线演示](https://healthplan.yiming.best)的登录页有「使用体验账号登录」按钮，点一下就能进去，不用注册。体验账号里预置了 2026 年 12 月 8 日一天的示例记录；打开的是其他日期、当天又没有记录时，首页会提示示例数据在哪一天，点一下就跳过去。也可以自己点「添加食物」记一条。

<figure>
  <img src="/images/projects/healthplan-demo-hint.webp" alt="体验账号打开没有记录的日期时，首页日期条下方出现提示条「体验账号的示例数据在 12 月 8 日，点此查看」" width="1200" height="750" loading="lazy" decoding="async">
  <figcaption>体验账号打开空白日期时的提示，点一下跳到有示例数据的那天</figcaption>
</figure>

## 我做了什么

个人项目，后端、Web 端和安卓端都由我完成。整个项目是一个 pnpm workspace 管理的 monorepo：

| 包 | 内容 |
| --- | --- |
| `packages/core` | 纯 TypeScript：领域类型、营养计算、中文搜索、内置食物数据，三端共用 |
| `apps/api` | NestJS + Prisma + PostgreSQL |
| `apps/web` | React 18 + Vite + Tailwind CSS |
| `apps/mobile` | Expo（React Native） |

- **后端**：认证（注册 / 登录 / 当前用户）、食物库、饮食记录、每日汇总四组 REST 接口。密码用 bcrypt 哈希保存，登录后签发 JWT，接口用守卫校验登录状态；查询都带上当前用户 id，用户之间的数据互相隔离。全局 `ValidationPipe` 开了 `whitelist` 和 `forbidNonWhitelisted`，请求里出现 DTO 没声明的字段会直接返回 400。
- **数据库**：用 Prisma 建了用户、食物、饮食记录三张表，表结构变更用 Prisma Migrate 管理（第二次迁移删掉了饮食记录上的 `mealType` 字段）。
- **核心包**：营养计算、食物搜索和食物数据集写成纯 TypeScript，后端和两个前端都直接 import，单元测试用 Vitest。
- **前端**：React + Tailwind 实现登录注册、饮食记录、每日汇总页面，支持响应式和暗色模式；安卓端用 Expo 构建。
- **部署**：后端部署在 Render。

## 难点与解决

### 1. 食物数据改了，历史记录不能跟着变

如果饮食记录只存 `foodId`，每次展示时再按食物的营养数据去算，那用户改了某个自定义食物的数据后，过去几个月的记录会一起变。

我的做法是**写入时存快照**：创建记录时按克数算好营养数据，存进 `FoodLog.nutrition`（PostgreSQL 的 JSON 字段），同时冗余保存 `foodName` 和 `category`。之后展示历史只读快照，不再回查食物表。

```ts
// apps/api/src/logs/logs.service.ts
const nutrition = calcNutrition(food.per100g, dto.grams)
const log = await this.prisma.foodLog.create({
  data: {
    userId,
    foodId: dto.foodId,
    foodName: food.name,
    category: food.category,
    date: dto.date,
    grams: dto.grams,
    nutrition: nutrition as unknown as Prisma.InputJsonValue,
  },
})
```

只有用户自己编辑这条记录（改克数或换食物）时，才会按当时的食物数据重新算一次快照。

### 2. 「哪一天」不是一个时间点

「9 月 5 日吃了什么」说的是用户日历上的一天，不是某个精确时刻。如果用 `DateTime` 存，经过 UTC 转换后，晚上的记录可能被算到前一天或后一天。所以记录日期统一存成 `'YYYY-MM-DD'` 字符串，并在饮食记录表上建了 `(userId, date)` 联合索引，对应最常用的查询「某个用户某一天的记录」。

```prisma
model FoodLog {
  id        String   @id @default(cuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  foodId    String
  foodName  String
  category  String
  date      String
  grams     Float
  nutrition Json
  createdAt DateTime @default(now())

  @@index([userId, date])
}
```

### 3. 一份核心代码给三个端用

NestJS 后端是 CommonJS，Web 端的 Vite 要 ES Module，安卓端的打包器 Metro 又有自己的解析规则。`core` 包因此产出两份构建结果，用 `package.json` 的 `exports` 按条件分发：

```json
"exports": {
  ".": {
    "types": "./dist/index.d.ts",
    "react-native": "./dist/esm/index.js",
    "import": "./dist/esm/index.js",
    "require": "./dist/index.js"
  }
}
```

接入安卓端时还遇到两个构建问题，都在提交记录里：EAS 云端构建时 `core` 还没编译，打包阶段找不到产物（提交 `f011147`，构建前先编译 `core`）；Metro 在 pnpm 的目录结构下解析依赖出错（提交 `0388ba1`）。

### 4. 中文食物搜索

用户可能输入「宫保鸡丁」，也可能输入拼音首字母「gbjd」或全拼。我在食物数据里预先存好别名、拼音首字母和全拼，搜索时按匹配程度打分再排序，名称完全匹配排最前：

```ts
// packages/core/src/search.ts（节选）
function scoreFood(food: Food, query: string): number {
  const name = normalize(food.name)
  if (name === query) return 100
  if (name.startsWith(query)) return 85
  if (name.includes(query)) return 70

  for (const alias of food.aliases) {
    const value = normalize(alias)
    if (value === query) return 80
    if (value.startsWith(query)) return 65
    if (value.includes(query)) return 55
  }
  // …拼音首字母 60 / 45，全拼前缀 30
  return 0
}
```

同分时按中文排序（`localeCompare(…, 'zh-Hans-CN')`）。这段逻辑放在 `core` 里，后端的搜索接口和前端用的是同一份代码。
