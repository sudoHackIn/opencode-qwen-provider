import test from "node:test";
import assert from "node:assert/strict";
import { createQwenAcp } from "../src/ai-sdk-provider.js";

function createFakeRuntimeStore(parts) {
  return {
    async getOrCreate() {
      return {
        async runTurn() {
          return parts;
        }
      };
    }
  };
}

test("normalizes unknown stop reason and missing usage totals", async () => {
  const provider = createQwenAcp({
    runtimeStore: createFakeRuntimeStore([
      { type: "text-delta", text: "mock-reply" },
      { type: "completion", stopReason: "end_turn", usage: null }
    ])
  });

  const model = provider("acp-mvp");
  const result = await model.doGenerate({
    prompt: [{ role: "user", content: "ping" }],
    providerOptions: { chatId: "unit-chat-1" }
  });

  assert.equal(result.finishReason, "stop");
  assert.equal(result.usage.inputTokens.total, 1);
  assert.equal(result.usage.outputTokens.total, 3);
  assert.equal(result.usage.totalTokens, 4);
  assert.deepEqual(result.content, [{ type: "text", text: "mock-reply" }]);
});

test("normalizes string token usage totals and keeps empty text responses final", async () => {
  const provider = createQwenAcp({
    runtimeStore: createFakeRuntimeStore([
      { type: "completion", stopReason: "unknown_reason", usage: { prompt_tokens: "12", completion_tokens: "7" } }
    ])
  });

  const model = provider("acp-mvp");
  const result = await model.doGenerate({
    prompt: [{ role: "user", content: "ping" }],
    providerOptions: { chatId: "unit-chat-2" }
  });

  assert.equal(result.finishReason, "stop");
  assert.equal(result.usage.inputTokens.total, 12);
  assert.equal(result.usage.outputTokens.total, 7);
  assert.equal(result.usage.totalTokens, 19);
  assert.deepEqual(result.content, [{ type: "text", text: "" }]);
});

test("doStream emits a single normalized finish event", async () => {
  const provider = createQwenAcp({
    runtimeStore: createFakeRuntimeStore([
      { type: "text-delta", text: "pong" },
      { type: "completion", stopReason: "max_tokens", usage: { input: 2, output: 5 } }
    ])
  });

  const model = provider("acp-mvp");
  const streamResult = await model.doStream({
    prompt: [{ role: "user", content: "ping" }],
    providerOptions: { chatId: "unit-chat-3" }
  });

  const reader = streamResult.stream.getReader();
  const events = [];
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    events.push(value);
  }

  const finishEvents = events.filter((event) => event.type === "finish");
  assert.equal(finishEvents.length, 1);
  assert.equal(finishEvents[0].finishReason.unified, "length");
  assert.equal(finishEvents[0].finishReason.raw, "max_tokens");
  assert.equal(finishEvents[0].usage.inputTokens.total, 2);
  assert.equal(finishEvents[0].usage.outputTokens.total, 5);
  assert.equal(finishEvents[0].usage.totalTokens, 7);
});
