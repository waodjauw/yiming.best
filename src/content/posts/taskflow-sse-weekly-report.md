TaskFlow 有一个「AI 周报」功能：把本周的任务数据发给大模型，生成一份 Markdown 周报。这篇按仓库里的真实代码，讲清楚它的流式输出是怎么做的、断流时怎么重试，以及重试方案是怎么一步步改对的。

> 文中代码都来自 [waodjauw/taskflow](https://github.com/waodjauw/taskflow) 的 `cloudflare` 分支、提交 [`3270526`](https://github.com/waodjauw/taskflow/commit/32705269ba0357d5b4ff4597b0c6da260141f3e6)：解析逻辑在 [`shared/ai.js`](https://github.com/waodjauw/taskflow/blob/32705269ba0357d5b4ff4597b0c6da260141f3e6/shared/ai.js#L125-L176)，线上接口在 [`functions/api/ai/weekly-report.js`](https://github.com/waodjauw/taskflow/blob/32705269ba0357d5b4ff4597b0c6da260141f3e6/functions/api/ai/weekly-report.js)（Cloudflare Pages Functions），本地开发用的 Express 版在 [`server/index.js`](https://github.com/waodjauw/taskflow/blob/32705269ba0357d5b4ff4597b0c6da260141f3e6/server/index.js#L37-L80)，前端在 [`src/composables/useClaudeAI.js`](https://github.com/waodjauw/taskflow/blob/32705269ba0357d5b4ff4597b0c6da260141f3e6/src/composables/useClaudeAI.js#L30-L117) 和 [`src/components/ai/AIWeeklyReport.vue`](https://github.com/waodjauw/taskflow/blob/32705269ba0357d5b4ff4597b0c6da260141f3e6/src/components/ai/AIWeeklyReport.vue#L57-L136)。「原来的做法有什么问题」一节说的是更早的两个版本：`2e5d775`（main 分支）和 `e6f7ee8`（迁到 Cloudflare 的第一版）。

## 为什么要流式

周报接口允许模型最多输出 2048 个 token。如果等模型全部生成完再一次性返回，用户点了按钮之后只能看着加载动画干等。流式输出的思路是：模型每生成一小段，就马上转给浏览器显示出来，用户几乎立刻能看到第一个字，后面像打字一样往下走。总耗时没变，但等待的感受完全不同。

整条链路是这样的：

1. 浏览器 `POST /api/ai/weekly-report`，请求体里带上本周的任务和统计数据；
2. 服务端（线上是 Cloudflare Pages Functions，本地开发是 Express）用 `stream: true` 请求 DeepSeek，拿到一个流式响应；
3. 服务端逐行解析这个流，取出每一小段文字，按 SSE 格式写给浏览器；
4. 浏览器用 `fetch` + `ReadableStream` 一块一块地读，拼到页面上，用 `marked` 渲染成 Markdown。

## 服务端：把模型的流转成自己的 SSE

SSE（Server-Sent Events）本质上就是一个不关闭的 HTTP 响应，内容类型是 `text/event-stream`，服务端不断往里写 `data: ...` 加一个空行。以 Express 版为例，接口一开始先把响应头写出去：

```js
res.writeHead(200, {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
  Connection: "keep-alive",
});

const send = (data) => res.write(sseEvent(data));
```

`sseEvent` 在 `shared/ai.js` 里，Express 和 Functions 共用：

```js
export const sseEvent = (data) => `data: ${JSON.stringify(data)}\n\n`;
```

然后读取 DeepSeek 返回的流。DeepSeek 的流式响应也是 SSE 格式，每行是 `data: {...}`，最后一行是 `data: [DONE]`。解析逻辑同样放在 `shared/ai.js`：

```js
export function createDeltaParser() {
  const decoder = new TextDecoder();
  let buffer = "";

  function parseLines(lines) {
    const out = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data: ")) continue;
      const jsonStr = trimmed.slice(6);
      if (jsonStr === "[DONE]") continue;
      let content;
      try {
        content = JSON.parse(jsonStr).choices?.[0]?.delta?.content;
      } catch {
        continue; // 跳过解析不了的行
      }
      if (content) out.push(content);
    }
    return out;
  }

  return {
    // bytes: Uint8Array，返回这一块里解析出的文本片段数组
    push(bytes) {
      buffer += decoder.decode(bytes, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      return parseLines(lines);
    },
    // 上游结束时调用，处理最后一行没有换行符的情况
    flush() {
      const rest = buffer + decoder.decode();
      buffer = "";
      return parseLines([rest]);
    },
  };
}
```

Express 版的接口用它边读边发：

```js
const parser = createDeltaParser();
const reader = response.body.getReader();
while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  for (const chunk of parser.push(value)) send({ chunk });
}
for (const chunk of parser.flush()) send({ chunk });

send({ done: true });
```

这段代码有几个容易忽略的细节。

**一、网络上收到的「块」不等于「行」。** `reader.read()` 每次拿到多少字节，由网络传输决定，一行可能被切成两半，分两次到达。所以不能拿到一块就直接解析，要先拼进 `buffer`，按换行切开，**最后一段可能不完整，用 `lines.pop()` 取出来留到下一轮**，只解析前面完整的行。上游结束时再调一次 `flush()`，处理最后一行没有换行符的情况。

**二、中文字符也可能被切开。** 一个汉字在 UTF-8 里占 3 个字节，同样可能被切在两个块之间。`decoder.decode(bytes, { stream: true })` 里的 `stream: true` 就是告诉解码器：末尾不完整的字节先别解码，等下一块来了拼上再说。少了这个参数，周报里会偶尔出现乱码。

**三、发给前端的是自己定的格式。** 服务端没有把 DeepSeek 的原始数据直接转发，而是取出 `choices[0].delta.content`，重新包成三种消息：`{ chunk }`（一段文字）、`{ done: true }`（结束）、`{ error }`（出错）。这样前端完全不需要知道上游是哪家模型，以后换模型只改服务端。另外，用 `JSON.stringify` 包一层还有个作用：周报正文里有大量换行，而 SSE 是按行分割的协议，直接写进去会把格式搞乱；JSON 编码后换行变成了 `\n` 两个字符，每条消息保证只占一行。

**四、出错时状态码已经改不了了。** 响应头在调用模型之前就发出去了，状态码固定是 200。如果后面调用模型失败，只能在流里发一条 `{ error }` 消息告诉前端，然后在 `finally` 里结束响应：

```js
} catch (e) {
  if (!upstreamAbort.signal.aborted) {
    console.error("weekly-report stream error:", e.message);
    send({ error: streamErrorMessage(e) });
  }
} finally {
  res.end();
}
```

`streamErrorMessage` 会在错误信息前面加上「AI 生成中断: 」。`upstreamAbort` 是发给 DeepSeek 那个请求的 `AbortController`，后面讲「关闭弹窗」时会再提到它。

### 线上版：Pages Functions 里没有 `res.write()`

Workers 运行时没有 Express 那种可以一直往里写的 `res`。流式响应的写法是：`new TransformStream()` 得到一根「管子」，把 `readable` 那头放进 `Response` 立刻返回，再用 `waitUntil` 在后台跑一个 `pump()`，读 DeepSeek 的流、往 `writable` 那头写：

```js
context.waitUntil(pump());

return new Response(readable, {
  headers: {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
  },
});
```

`pump()` 里用的是同一个 `createDeltaParser()`，发出的事件格式和 Express 版一模一样，所以前端不用区分后端是哪一个。

## 前端：为什么不用 EventSource

浏览器有现成的 `EventSource` 可以接收 SSE，但它**只能发 GET 请求，不能带请求体**。周报需要把本周的任务列表发给服务端，放在 URL 里既有长度限制也不合适，所以前端用 `fetch` 发 POST，自己读取和解析响应流：

```js
async function readStream(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (cancelled) return; // 已取消：这条流里剩下的数据一律丢掉，不能再写进界面
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6);

      if (data === "[DONE]") {
        onDone?.();
        return;
      }

      let parsed;
      try {
        parsed = JSON.parse(data);
      } catch {
        continue; // 跳过解析不了的行
      }
      if (parsed.error) throw new Error(parsed.error); // 服务端报"AI 生成中断"→ 走重试
      if (parsed.chunk) onChunk?.(parsed.chunk);
      if (parsed.done) {
        onDone?.();
        return;
      }
    }
  }
}
```

读取的方式和服务端一模一样：拼 `buffer`、按行切、留下最后半行。这个简化的解析器之所以够用，是因为我们的服务端只会发单行的 `data:` 消息，前端不需要处理 SSE 规范里的多行数据、`event:`、`id:` 这些字段。

解析不了的行直接 `continue` 跳过；服务端发来的 `{ error }` 直接抛出去，交给外层的重试逻辑。`cancelled` 那一行是后面修「关闭弹窗」时加的。

组件 `AIWeeklyReport.vue` 在 `onChunk` 里把每段文字追加到 `content`，`renderedContent` 是一个计算属性，用 `marked.parse` 把累积的文本渲染成 HTML，同时让滚动条跟到底部，看起来就是打字机效果。

## 断流重试：原来的做法有什么问题

能触发重试的情况有三种：请求本身失败（比如网络不通，或者返回了 5xx）、读取过程中连接中断（`reader.read()` 抛错）、服务端在流里发来 `{ error }`。最多重试 2 次，第一次等 1 秒，第二次等 2 秒；都失败了就调用 `onError`，弹窗里显示错误信息和「重新生成」按钮。

难的不是「要不要重试」，而是**重试之后页面上该显示什么**。这里前后改过两次。

**最早的版本（`2e5d775`）：内容重复。** 前端重试时在请求体里带上已经收到的字数 `lastCharCount`，看起来像是想「从断开的地方续上」，但服务端并没有读取这个字段，每次都让模型从头重新生成；前端重试时也没有清空已经显示的内容，`onChunk` 继续往后追加。结果是：如果在生成到一半时断开，重试成功后页面上是「前半篇旧内容 + 一整篇新内容」。

**迁到 Cloudflare 的第一版（`e6f7ee8`）：两篇不同的周报被拼在一起。** 这一版让服务端读了 `lastCharCount`，把新生成内容的前 N 个字丢掉再发。字数对上了，内容却对不上：服务端没法「接着上次写」，重新请求就是让模型重新生成一篇，措辞、长度都和上一篇不一样。比如第一篇显示了 41 个字（「## 本周总结 / 本周共 8 个任务，已完成 3 个，完成率 38%。」）就断了，重试时模型写的是「## 本周回顾 / 这周一共安排了 8 项任务……」，跳过它的前 41 个字再接上去，前半截是第一篇、后半截是第二篇从某句话中间开始。

当时单元测试和端到端测试都是绿的，因为 mock 的模型每次返回的文字一模一样——测试的假设（「重新生成的文本和上次相同」）恰好掩盖了问题。

**关闭弹窗并不能真正停止请求。** 这两版前端都在 `fetch` 的参数里临时创建一个 `AbortController`，只把 `signal` 传进去，controller 本身没有保存下来，也就从来没有调用过 `abort()`。弹窗关闭时调用的取消函数只是把 `aborted` 设为 `true`，而这个标志只在出错后的 `catch` 里检查：流还在继续读，`onChunk` 还在往 `content` 里追加；如果正好在等重试，定时器到点还会再发一次请求。用户关掉弹窗又马上重新打开，新旧两个流会同时往同一个变量里写。`2e5d775` 的服务端也没有监听客户端断开，用户走了，它仍然会把整篇周报从模型那里读完。

## 后来怎么改（提交 `3270526`）

### 断流：清空，从头重新生成

既然续不上，就不续：重试前先通知界面清空已经显示的内容，然后用和第一次完全相同的请求体重新请求，从头显示新的一篇。重试逻辑在 `connect()` 的 `catch` 里：

```js
async function connect() {
  controller = new AbortController();
  try {
    const response = await fetch(`${BASE}/weekly-report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tasks, stats }),
      signal: controller.signal,
    });
    if (cancelled) return;
    if (!response.ok) {
      // 显示服务端给的中文原因（如 429 限流）；4xx 是请求本身的问题，重试也没用
      const err = await response.json().catch(() => ({}));
      const e = new Error(err.error || "请求失败");
      e.noRetry = response.status >= 400 && response.status < 500;
      throw e;
    }
    await readStream(response);
  } catch (e) {
    if (cancelled) return; // 主动取消（abort 也会走到这里），不算出错
    if (!e.noRetry && retries < MAX_RETRIES) {
      retries++;
      onRetry?.(retries); // 界面清空旧内容、提示"连接中断，正在重新生成"
      retryTimer = setTimeout(connect, 1000 * retries);
    } else {
      onError?.(e.message || "流式生成中断");
    }
  }
}
```

弹窗组件收到 `onRetry` 时清空内容，加载区显示提示：

```js
onRetry() {
  // 重连会让模型重新生成一篇不同的周报，不能接在旧内容后面：先清空，再从头显示
  content.value = ''
  notice.value = '连接中断，正在重新生成…'
  loading.value = true
},
```

服务端这边删掉了 `lastCharCount` 和跳字的逻辑，周报接口只认任务和统计数据，Express 和 Functions 每次都完整生成：

```js
export function weeklyReportInput(body = {}) {
  const tasks = Array.isArray(body.tasks) ? body.tasks.filter((t) => t && typeof t === "object") : [];
  const stats = body.stats && typeof body.stats === "object" ? body.stats : {};
  return { tasks, stats };
}
```

旧版前端如果还带着 `lastCharCount`，这个字段会被直接忽略。

上面代码里还能看到另一处改动（迁到 Cloudflare 时加的）：非 200 的响应会读出服务端给的中文原因，4xx（比如限流返回的 429）直接报错、不再白白重试。

### 关闭弹窗：真正中止请求

`streamWeeklyReport` 现在返回一个 `cancel()`：

```js
return function cancel() {
  cancelled = true;
  clearTimeout(retryTimer);
  controller?.abort();
};
```

三行各管一件事：

- `controller.abort()`：真正中止 `fetch`，浏览器断开连接。每次 `connect()` 都新建一个 controller 并保存在外层变量里，取消的总是当前这次请求。
- `clearTimeout(retryTimer)`：如果正在等重试，把这次重试取消掉。
- `cancelled = true`：`abort()` 之前已经读进来的那一块数据还在循环里处理，`readStream` 每处理一行前都检查这个标志，保证 cancel 之后不会再触发任何 `onChunk` / `onDone` / `onError`。

弹窗组件保证同一时刻只有一条流能往 `content` 里写：关闭、重新打开、点「重新生成」、组件卸载时，都先停掉上一条。

```js
// 中止正在进行的请求（以及还没触发的重试），旧流之后不会再回调
function stopStream() {
  if (cancelStream) cancelStream()
  cancelStream = null
}

function startGenerate() {
  stopStream() // 重新打开 / 点「重新生成」时，先停掉上一条流
  content.value = ''
  // …
}
```

浏览器断开之后，服务端也要停下来，否则 DeepSeek 会继续把 2048 个 token 生成完，白花钱。Express 版监听响应的 `close` 事件：

```js
// 浏览器断开（关弹窗 / 断网）时停止向 DeepSeek 拉流，不再白白消耗 token
res.on("close", () => upstreamAbort.abort());
```

Functions 里没有 `res`，也就没有这个事件；但浏览器断开后往 `writable` 里写会抛错，在 `send()` 里捕获到就中止上游请求：

```js
async function send(event) {
  try {
    await writer.write(encoder.encode(sseEvent(event)));
  } catch (e) {
    // 写失败 = 浏览器已经断开（关了弹窗 / 断网）：停止向 DeepSeek 拉流，省 token
    clientGone = true;
    upstreamAbort.abort();
    throw e;
  }
}
```

### 测试怎么防止同样的错再出现

第一版的问题是测试假设「重新生成的文本和上次相同」，所以这次专门让测试里的文本不同：

- 前端单元测试：第一次请求发两段就报错，第二次返回另一篇文本，断言调用了 `onRetry`、最终内容完全是第二篇、两次请求体完全相同；`cancel()` 之后 `signal.aborted` 为真，旧流再推来的数据不触发任何回调；在等重试时取消，不会再发请求。
- 组件测试：打开弹窗 → 关掉 → 马上再打开，让旧流继续吐数据，断言最终内容只有新的一篇。
- 端到端测试：mock 的模型每次生成的标题带「第 N 次生成」，第一次发 3 块后掐断连接，断言页面出现「连接中断，正在重新生成」、最终内容是「第 2 次生成」那一篇、完全不含「第 1 次生成」；另一条用例在第一篇还在输出时点关闭，断言浏览器侧的请求被中止，重新打开后只显示新的一篇。

这些新测试拿旧代码跑都会失败。

## 还没处理好的地方

**1. 连接被「正常」关闭时，界面会一直停在生成中。** `readStream` 在 `done` 为 `true` 时直接 `break`，函数正常结束，既不调用 `onDone` 也不进入 `catch`。我们的两个服务端总会发 `done` 或 `error`，但如果连接是被中间的代理正常关掉的（而不是报错断开），前端既不会重试也不会报错。改法：循环结束时如果没收到 `done`，按断流处理。

**2. 流里的 `{ error }` 一律重试。** HTTP 层面的 4xx 已经不重试了，但服务端在流里发来的错误（比如 API Key 无效、余额不足）仍然会重试两次，这类错误重试多少次也不会好。改法：服务端在错误事件里带上错误类型，前端区分「可以重试」和「不用重试」。

**3. 重新生成有代价。** 用户会看到已经显示的内容消失、从头再来一遍，断一次就多花一次完整生成的 token。真正的断点续传需要服务端把生成结果按请求 ID 存下来（比如存到 KV 或 Durable Object），重连时从缓存接着读；对一个周报功能来说不值得，现在的代码里也没有做。

## 小结

流式输出的核心就三件事：服务端把上游的流按行解析、转成自己的消息格式写出去；前端用 `fetch` + `ReadableStream` 按同样的方式读回来；中间任何一环都要考虑「数据被切成了任意大小的块」。

重试比看起来难。要想清楚：失败时页面上已经显示了什么，重来一次的结果和已有内容能不能拼在一起（对大模型来说，答案是不能），以及用户离开时有没有把请求真正停掉——前端停掉 `fetch`，服务端也要停掉对模型的请求。还有一条教训：mock 的行为如果比真实依赖「更理想」，测试就会替错误的设计作证。
