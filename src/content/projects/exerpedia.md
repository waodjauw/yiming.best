## 背景

ExerPedia 是给健身新手用的中英双语动作百科：不用登录、不用先建训练计划，按身体部位、器械或中英文名称组合筛选，就能找到动作的图示、执行步骤和安全提示。

收录 1,324 个动作，覆盖 10 个身体部位、28 类器械。

## 我做了什么

个人项目。Vue 3 + TypeScript + Vite，Pinia 管理状态，Vue I18n 做中英文切换，GSAP + ScrollTrigger 做滚动动画，Three.js 做首页可交互的 3D 人体。

- **浏览页**：搜索、身体部位、器械三种条件组合筛选，筛选条件和 URL 查询参数双向同步，链接可以直接分享、刷新后能恢复；桌面和平板每页 24 条，手机改成每批 12 条的无限加载。
- **详情页**：执行步骤、安全提示，以及最多 4 个相关推荐。
- **首页**：半透明网格 3D 人体，可以拖拽旋转，点击某个部位直接进入对应的动作列表。
- **数据处理**：用脚本从原始数据集生成列表索引和详情分片，并把图片和 GIF 复制进项目、由站点自己托管；`pnpm build` 会先跑数据完整性校验和 TypeScript 类型检查，再打包。
- **无障碍**：键盘导航，筛选结果数量变化时有屏幕阅读器播报。
- **自动化部署**：推送到 main 后，GitHub Actions 依次跑 ESLint、Prettier 检查、测试和构建，然后发布到 GitHub Pages。

## 难点与解决

### 1. 1,324 个动作的数据不能一次性加载

列表页只需要名称、部位、器械和缩略图；执行步骤、说明这些大字段只有详情页才用。所以数据拆成两层：

- 一个轻量的列表索引 `exercises-index.json`（约 354 KB），浏览页只加载它；
- 详情按身体部位拆成 10 个分片（`public/data/details/*.json`），合计约 2.4 MB，最大的「上臂」分片约 554 KB。

打开某个动作时，只请求它所属部位的那一个分片，加载过的分片缓存在 Store 里。如果同一个分片同时被请求多次（比如快速切换相关动作），用一个 `Map` 缓存还在进行中的请求，保证只发一次网络请求；请求失败就把它从 `Map` 里删掉，下次可以重试：

```ts
// src/stores/exercises.ts
async function loadShard(shard: string, force = false) {
  if (detailShards.value[shard] && !force) return detailShards.value[shard]
  if (force) detailRequests.delete(shard)

  let request = detailRequests.get(shard)
  if (!request) {
    request = fetchJson<DetailShardPayload>(`/data/details/${shard}.json`).then((payload) => {
      if (payload.shard !== shard) throw new Error(`Unexpected detail shard: ${payload.shard}`)
      detailShards.value = { ...detailShards.value, [shard]: payload.items }
      return payload.items
    })
    detailRequests.set(shard, request)
  }

  try {
    return await request
  } catch (reason) {
    detailRequests.delete(shard)
    throw reason
  }
}
```

### 2. URL 里的参数不可信

筛选条件写在 URL 里（例如 `/#/explore?q=press&body=chest&equipment=dumbbell&page=2`），用户可以随便改。从 URL 恢复状态时逐个检查：身体部位和器械必须在已知列表里，否则当作没选；页码必须是正整数，并且不能超过当前筛选结果的总页数；手机端直接忽略页码（手机用无限加载）。检查完再把「干净」的参数写回 URL，非法参数就自然被移除了。

### 3. 1,324 个动作都要有像样的中文名

中文名的来源分两层：人工维护的术语表 `exercise-names.curated.zh.json` 优先，其余由脚本按健身术语词典（例如 bench press → 卧推）生成。构建前的校验脚本会检查每个动作都有中英文名、中文名里确实有汉字、没有和英文名一样的「回退」名称，还统一了一些专业术语（例如 BOSU 球、西斯深蹲），不符合就让构建失败，防止英文名混进中文界面。

### 4. 媒体版权

动作图片和 GIF 的版权属于 Gym visual，仓库按对方的许可条款以 180×180 分辨率分发，每个动作详情页都保留了版权声明。仓库的 `NOTICE.md` 写明了媒体和数据集各自的授权方式：数据部分是 MIT，媒体不随仓库授权。
