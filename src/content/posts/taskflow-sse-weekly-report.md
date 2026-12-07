TaskFlow 有一个「AI 周报」功能：把本周的任务数据发给大模型，生成一份 Markdown 周报。这篇按仓库里的真实代码，讲清楚它的流式输出是怎么做的、失败时怎么重试，以及我回头看代码时发现的几个还没处理好的地方。

> 文中代码都来自 [waodjauw/taskflow](https://github.com/waodjauw/taskflow) 的提交 `2e5d775`：服务端在 [`server/index.js`](https://github.com/waodjauw/taskflow/blob/2e5d77550e4fb5ceff24ecd4818fa90852c485aa/server/index.js#L103-L183)，前端在 [`src/composables/useClaudeAI.js`](https://github.com/waodjauw/taskflow/blob/2e5d77550e4fb5ceff24ecd4818fa90852c485aa/src/composables/useClaudeAI.js#L30-L108) 和 `src/components/ai/AIWeeklyReport.vue`。

## 为什么要流式

周报接口允许模型最多输出 2048 个 token。如果等模型全部生成完再一次性返回，用户点了按钮之后只能看着加载动画干等。流式输出的思路是：模型每生成一小段，就马上转给浏览器显示出来，用户几乎立刻能看到第一个字，后面像打字一样往下走。总耗时没变，但等待的感受完全不同。

整条链路是这样的：

1. 浏览器 `POST /api/ai/weekly-report`，请求体里带上本周的任务和统计数据；
2. Express 用 `stream: true` 请求 DeepSeek，拿到一个流式响应；
3. Express 逐行解析这个流，取出每一小段文字，按 SSE 格式写给浏览器；
4. 浏览器用 `fetch` + `ReadableStream` 一块一块地读，拼到页面上，用 `marked` 渲染成 Markdown。

## 服务端：把模型的流转成自己的 SSE

SSE（Server-Sent Events）本质上就是一个不关闭的 HTTP 响应，内容类型是 `text/event-stream`，服务端不断往里写 `data: ...` 加一个空行。接口一开始先把响应头写出去：

```js
res.writeHead(200, {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
  Connection: "keep-alive",
});

const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);
```

然后读取 DeepSeek 返回的流。DeepSeek 的流式响应也是 SSE 格式，每行是 `data: {...}`，最后一行是 `data: [DONE]`：

```js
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
    const trimmed = line.trim();
    if (!trimmed || !trimmed.startsWith("data: ")) continue;
    const jsonStr = trimmed.slice(6);
    if (jsonStr === "[DONE]") continue;

    try {
      const chunk = JSON.parse(jsonStr);
      const content = chunk.choices?.[0]?.delta?.content;
      if (content) send({ chunk: content });
    } catch {
      // skip unparseable lines
    }
  }
}

send({ done: true });
```

这段代码有几个容易忽略的细节。

**一、网络上收到的「块」不等于「行」。** `reader.read()` 每次拿到多少字节，由网络传输决定，一行可能被切成两半，分两次到达。所以不能拿到一块就直接解析，要先拼进 `buffer`，按换行切开，**最后一段可能不完整，用 `lines.pop()` 取出来留到下一轮**，只解析前面完整的行。

**二、中文字符也可能被切开。** 一个汉字在 UTF-8 里占 3 个字节，同样可能被切在两个块之间。`decoder.decode(value, { stream: true })` 里的 `stream: true` 就是告诉解码器：末尾不完整的字节先别解码，等下一块来了拼上再说。少了这个参数，周报里会偶尔出现乱码。

**三、发给前端的是自己定的格式。** 服务端没有把 DeepSeek 的原始数据直接转发，而是取出 `choices[0].delta.content`，重新包成三种消息：`{ chunk }`（一段文字）、`{ done: true }`（结束）、`{ error }`（出错）。这样前端完全不需要知道上游是哪家模型，以后换模型只改服务端。另外，用 `JSON.stringify` 包一层还有个作用：周报正文里有大量换行，而 SSE 是按行分割的协议，直接写进去会把格式搞乱；JSON 编码后换行变成了 `\n` 两个字符，每条消息保证只占一行。

**四、出错时状态码已经改不了了。** 响应头在调用模型之前就发出去了，状态码固定是 200。如果后面调用模型失败，只能在流里发一条 `{ error }` 消息告诉前端，然后在 `finally` 里结束响应：

```js
} catch (e) {
  console.error("weekly-report stream error:", e.message);
  send({ error: "AI 生成中断: " + e.message });
} finally {
  res.end();
}
```

## 前端：为什么不用 EventSource

浏览器有现成的 `EventSource` 可以接收 SSE，但它**只能发 GET 请求，不能带请求体**。周报需要把本周的任务列表发给服务端，放在 URL 里既有长度限制也不合适，所以前端用 `fetch` 发 POST，自己读取和解析响应流：

```js
fetch(`${BASE}/weekly-report`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body,
  // …
})
  .then(async (response) => {
    if (!response.ok) throw new Error("请求失败");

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
        if (!line.startsWith("data: ")) continue;
        const data = line.slice(6);
        // …
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.chunk) {
            lastCharCount += parsed.chunk.length;
            onChunk?.(parsed.chunk);
          }
          if (parsed.done) {
            onDone?.();
            return;
          }
        } catch (e) {
          if (e.message.includes("AI")) throw e;
        }
      }
    }
  })
```

读取的方式和服务端一模一样：拼 `buffer`、按行切、留下最后半行。这个简化的解析器之所以够用，是因为我们的服务端只会发单行的 `data:` 消息，前端不需要处理 SSE 规范里的多行数据、`event:`、`id:` 这些字段。

组件 `AIWeeklyReport.vue` 在 `onChunk` 里把每段文字追加到 `content`，`renderedContent` 是一个计算属性，用 `marked.parse` 把累积的文本渲染成 HTML，同时让滚动条跟到底部，看起来就是打字机效果。

注意 `catch (e)` 里那一行：解析某一行 JSON 失败时，错误会被吞掉，跳过这一行继续读；但服务端主动发来的 `{ error }` 消息，内容以「AI 生成中断」开头，包含「AI」两个字，会被重新抛出，进入下面的重试逻辑。用错误信息里的字符串来区分错误类型能用，但比较脆弱，后面会再提到。

## 失败重试

整个请求被包在一个 `connect` 函数里，失败时由 `.catch` 决定要不要重来：

```js
function streamWeeklyReport(tasks, stats, { onChunk, onDone, onError }) {
  let aborted = false;
  let lastCharCount = 0;
  let retries = 0;
  const MAX_RETRIES = 2;

  function connect(retryCharCount = 0) {
    const body = JSON.stringify({ tasks, stats, lastCharCount: retryCharCount });
    // …fetch 和读取逻辑…
      .catch((e) => {
        if (aborted) return;
        if (retries < MAX_RETRIES) {
          retries++;
          setTimeout(() => connect(lastCharCount), 1000 * retries);
        } else {
          onError?.(e.message || "流式生成中断");
        }
      });
  }

  connect();

  return () => {
    aborted = true;
  };
}
```

能触发重试的情况有三种：请求本身失败（比如网络不通，或者返回了非 200 的状态码）、读取过程中连接中断（`reader.read()` 抛错）、服务端在流里发来 `{ error }`。最多重试 2 次，第一次等 1 秒，第二次等 2 秒；都失败了就调用 `onError`，弹窗里显示错误信息和「重新生成」按钮。

`streamWeeklyReport` 返回一个取消函数，弹窗关闭时调用它，把 `aborted` 设为 `true`，之后再出错就不会重试，也不会弹错误。

## 回头看：还没处理好的地方

上面是代码现在做到的。写这篇文章时我把每条路径又走了一遍，发现下面几个问题，记在这里，也是下一步要改的地方。

**1. 中途断开后重试，内容会重复。** 重试时请求体里带上了已收到的字符数 `lastCharCount`，看起来像是想「从断开的地方续上」，但服务端并没有读取这个字段，每次都是让模型从头重新生成。而前端重试时没有清空已经显示的内容，`onChunk` 会继续往后追加。结果是：如果在生成到一半时断开，重试成功后，页面上会是「前半篇旧内容 + 一整篇新内容」。如果是在还没收到任何内容时失败（比如请求一发出去就出错），重试是没问题的。

另外，即使服务端读了 `lastCharCount` 也续不上：模型每次生成的文本都不一样，跳过前 N 个字符拼出来的内容是对不上的。比较现实的做法是重试前通知界面清空、从头展示。

**2. 关闭弹窗并不能真正停止请求。** `fetch` 里虽然创建了一个 `AbortController`，但它是在一个立即执行的函数里临时创建的，没有保存下来，也从来没有调用 `abort()`。取消函数只是设置了 `aborted = true`，而读取循环里并不检查这个标志，所以关掉弹窗之后，请求还在继续，`onChunk` 也还在往 `content` 里追加。如果用户关掉弹窗又马上重新打开，新旧两个流会同时往同一个变量里写。服务端也没有监听客户端断开，用户走了，它仍然会把整篇周报从模型那里读完。

**3. 连接被「正常」关闭时，界面会一直停在生成中。** 读取循环在 `done` 为 `true` 时直接 `break`，函数正常结束，既不调用 `onDone` 也不进入 `catch`。服务端自己总会发 `done` 或 `error`，但如果连接是被中间的代理正常关掉的（而不是报错断开），前端既不会重试也不会报错。

**4. 有些错误重试没有意义。** 服务端发来的 `{ error }` 一律会重试，包括 API Key 无效这类重试一百次也不会好的错误。另外，用 `e.message.includes("AI")` 区分错误类型，是靠错误文案里碰巧有「AI」两个字，哪天改了文案，重试逻辑就悄悄失效了。

对应的改法都不复杂：把 `AbortController` 保存下来，取消时调用 `abort()`，服务端监听请求的 `close` 事件并中止对模型的请求；读取循环结束时如果没收到 `done`，按断流处理；重试前通过回调让界面清空内容；用自定义的错误类型或错误码代替字符串匹配，并区分「可以重试」和「不用重试」的错误。

## 小结

流式输出的核心就三件事：服务端把上游的流按行解析、转成自己的消息格式写出去；前端用 `fetch` + `ReadableStream` 按同样的方式读回来；中间任何一环都要考虑「数据被切成了任意大小的块」。而重试比看起来难：要想清楚失败发生在什么时候、已经展示了什么、重来一次会不会和已有内容冲突，以及用户离开时有没有把请求真正停掉。
