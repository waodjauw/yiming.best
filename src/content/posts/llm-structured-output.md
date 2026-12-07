TaskFlow 里有两个 AI 功能需要模型返回「结构化数据」，而不是一段给人看的文字：

- **一句话建任务**：把「周五前完成项目报告，高优先级，工作类别」解析成一个任务对象（标题、优先级、类别、截止时间……），填进新建任务的表单；
- **AI 拆解目标**：把一个大目标拆成 3–6 个子任务，返回一个数组。

大模型的输出本质上是一段文本，它「大概率」会按你要求的格式来，但不保证。这篇按 TaskFlow 仓库里的代码，讲我是怎么把这段不可靠的文本变成程序能放心使用的数据的。一共四层，每层管一类问题，也各有漏掉的地方。

> 文中代码来自 [waodjauw/taskflow](https://github.com/waodjauw/taskflow) 的提交 `2e5d775`：[`server/index.js`](https://github.com/waodjauw/taskflow/blob/2e5d77550e4fb5ceff24ecd4818fa90852c485aa/server/index.js#L39-L101)、[`src/components/modals/TaskModal.vue`](https://github.com/waodjauw/taskflow/blob/2e5d77550e4fb5ceff24ecd4818fa90852c485aa/src/components/modals/TaskModal.vue#L152-L175)、`src/components/ai/AITaskBreakdown.vue`。

## 第一层：在提示词里把格式说死

服务端调用模型时，系统提示词要求「只返回一个严格的 JSON 对象」，用户提示词里把每个字段和可选值都列出来：

```js
const SYSTEM_PROMPT = `你是一个智能任务管理助手。当前日期是 ${new Date().toLocaleDateString("zh-CN")}。所有日期输出统一使用 YYYY-MM-DDTHH:mm 格式。`;
```

```js
messages: [
  { role: "system", content: SYSTEM_PROMPT + " 你的回复必须是一个严格的 JSON 对象，不要包含其他内容。" },
  {
    role: "user",
    content: `将以下自然语言描述解析为任务对象。请推断标题、描述、优先级、分类、截止日期、周期和初始进度。\n\n描述：${text}\n\n按以下 JSON 格式输出（不要包含 markdown 代码块）：\n{"title":"任务标题","desc":"任务描述或空字符串","cat":"work|study|personal|health|finance 之一","priority":"critical|high|medium|low 之一","deadline":"YYYY-MM-DDTHH:mm 或空字符串","cycle":"none|daily|weekly|monthly 之一","progress":0到100的整数,"confidence":"high|medium|low"}`,
  },
],
```

这里有几个刻意的安排：

- **字段名和枚举值直接写出来**，而不是让模型自己决定叫 `priority` 还是 `level`、写「高」还是 `high`。
- **日期格式指定为 `YYYY-MM-DDTHH:mm`**，正好是表单里 `<input type="datetime-local">` 要求的值格式，解析结果可以直接填进去。
- **把当前日期写进系统提示词**，否则模型不知道「周五前」是哪一天。
- **要求返回 `confidence`**，让模型自己说对这次解析有多大把握，界面上会显示出来。
- 明确说「不要包含 markdown 代码块」，因为模型很喜欢把 JSON 包在 ` ```json ` 里。

但提示词只是「请求」，不是「保证」。模型仍然可能在前面加一句「好的，解析结果如下」，或者把优先级写成 `urgent`。所以后面还需要几层。

## 第二层：服务端从回复里把 JSON 抠出来

拿到模型的回复后，服务端不直接 `JSON.parse` 整段文本，而是先用正则找出 JSON 的部分：

```js
const data = await response.json();
const content = data.choices?.[0]?.message?.content || "";
const jsonMatch = content.match(/\{[\s\S]*\}/);
if (!jsonMatch) throw new Error("无法解析 AI 返回的 JSON");

const parsed = JSON.parse(jsonMatch[0]);
res.json(parsed);
```

`/\{[\s\S]*\}/` 的意思是：从第一个 `{` 开始，一直匹配到最后一个 `}`（`[\s\S]` 能匹配包括换行在内的任意字符，`*` 是贪婪匹配）。这样无论模型在 JSON 前后加了解释文字，还是包了一层 Markdown 代码块，都能把中间的对象取出来。拆解目标的接口返回的是数组，对应的正则换成了 `/\[[\s\S]*\]/`。

这一层失败时（找不到 JSON，或者 `JSON.parse` 报错），接口返回 500 和一条错误信息，前端显示在 AI 输入框下面，用户可以再试一次或者手动填写。

这一层只能保证「拿到的是合法 JSON」，保证不了「内容是对的」。`{"priority": "urgent"}` 能顺利通过 `JSON.parse`，但 `urgent` 不是我们认识的优先级。还有一种它处理不了的情况：如果模型在 JSON **后面**的解释文字里也出现了 `}`，贪婪匹配会一直吃到那里，解析就失败了。

## 第三层：前端按白名单一个字段一个字段地收

真正决定「哪些值能进表单」的，是前端 `TaskModal.vue` 里的 `aiParse`：

```js
const result = await parseNaturalLanguage(aiInput.value)
form.value.title = result.title || ''
form.value.desc = result.desc || ''
form.value.priority = ['critical', 'high', 'medium', 'low'].includes(result.priority) ? result.priority : 'medium'
form.value.deadline = result.deadline || ''
form.value.cycle = ['daily', 'weekly', 'monthly', 'none'].includes(result.cycle) ? result.cycle : 'none'
form.value.progress = typeof result.progress === 'number' && result.progress >= 0 && result.progress <= 100 ? result.progress : 0
if (result.cat && catStore.categories.find(c => c.id === result.cat)) {
  form.value.cat = result.cat
}
aiConfidence.value = result.confidence || ''
toastService.showToast('AI 解析完成，请确认后保存', 'success')
```

逐行看，规则是这样的：

| 字段 | 规则 | 不合法时 |
| --- | --- | --- |
| `title`、`desc` | 有就用 | 空字符串 |
| `priority` | 必须是四个值之一 | `medium` |
| `cycle` | 必须是四个值之一 | `none`（不循环） |
| `progress` | 必须是 0–100 的数字 | `0` |
| `cat` | 必须是用户**现有**的分类 | 不填，留给用户选 |

`cat` 的处理和其他字段不一样，值得单独说。TaskFlow 的分类是用户可以增删的，默认的五个分类可能已经被删掉了。所以这里不是检查「是不是那五个值之一」，而是检查「用户现在有没有这个分类」。没有的话不会硬塞一个默认值，而是留空，保存时 `save()` 会提示「请选择类别」，让用户自己决定。

拆解目标的结果走的是同一个思路。批量添加子任务时：

```js
const defaultCat = catStore.categories[0]?.id || 'work'
selected.forEach(item => {
  taskStore.addTask({
    title: item.title,
    desc: item.desc || '',
    cat: item.cat && catStore.categories.find(c => c.id === item.cat) ? item.cat : defaultCat,
    priority: ['critical', 'high', 'medium', 'low'].includes(item.priority) ? item.priority : 'medium',
    deadline: item.deadline || '',
    cycle: item.cycle || 'none',
    progress: item.progress || 0,
  })
})
```

这里分类不合法时用的是第一个分类，而不是留空，因为批量添加没有逐个确认的表单。拿到结果时还有一层检查：`(items || []).map(...)` 防止返回 `null`，结果为空数组时直接报「AI 未返回有效的子任务」。

## 第四层：让用户确认，而不是直接保存

最后一层不在代码细节里，而在交互设计上：**AI 的结果只是「建议」**。

- 一句话建任务：AI 只负责把表单填好，提示「AI 解析完成，请确认后保存」，并显示模型给出的置信度（高 / 中 / 低）。用户可以改任何一个字段，点保存才会真正创建任务。
- 拆解目标：结果以列表展示，每一项都可以取消勾选，也可以在保存前改优先级和分类。

前三层能挡住「格式错」，但挡不住「理解错」。比如模型把「下周五」算成了这周五，格式完全合法，只有用户自己能发现。所以最后一道关交给人。

## 为什么校验放在前端

这套校验主要在前端做，服务端只负责提取和解析 JSON。原因是 TaskFlow 的数据（包括用户自定义的分类）都存在浏览器的 localStorage 里，服务端根本不知道用户现在有哪些分类，「`cat` 必须是现有分类」这条规则只能在前端检查。

代价是：如果以后有别的客户端调用这个接口，就得自己再做一遍校验。比较好的分工是服务端做与用户无关的通用校验（枚举值、类型、日期格式），前端只做依赖本地数据的那部分。

## 还没做好的地方

回头看代码，有几处漏洞是现有这几层都没覆盖到的：

1. **截止时间没有校验格式。** `deadline` 只做了 `result.deadline || ''`。如果模型返回「下周五」或者 `2026-12-12 18:00`（中间是空格而不是 `T`），`datetime-local` 输入框会显示为空，但 `form.deadline` 里仍然存着这个非法字符串，用户看不到，保存时会原样存下来（`addTask` 不会再处理它）。之后 `new Date('下周五')` 是无效日期，这个任务永远不会被判为逾期，也进不了「今日」「本周」视图。应该用正则加 `new Date()` 检查一下，不合法就清空。
2. **AI 只知道默认的五个分类。** 提示词里的分类是写死的 `work|study|personal|health|finance`，用户自己新建的分类，模型永远选不到。可以在请求里把用户当前的分类列表一起发给服务端，拼进提示词。
3. **「当前日期」可能是错的。** `SYSTEM_PROMPT` 是在服务启动时算好的一个常量，服务连续运行跨过了零点，日期就过期了；而且它用的是服务器的时区，如果服务器是 UTC 时间，北京时间凌晨 0 点到 8 点之间算出来的会是前一天。应该每次请求时重新生成，最好由浏览器把用户本地的日期和时区一起传上来。
4. **数字范围检查不完整。** `progress` 检查了范围，但没检查是不是整数，`33.5` 也能通过。问题不大，但和提示词里「整数」的要求不一致。

## 小结

把大模型的输出当成**不可信的外部输入**，和对待用户在表单里填的内容一样：先在提示词里约束格式，再在服务端把 JSON 提取出来，然后在使用的地方按白名单逐个字段校验、给出默认值，最后让人确认。每一层都假设上一层会漏，这样任何一层出问题，都不会把一个非法的值悄悄存进数据里。
