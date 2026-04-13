import test from "node:test";
import assert from "node:assert/strict";
import { createQwenAcpMvpRuntime } from "../../src/runtime.js";

test("returns retriable error when ACP becomes unresponsive", async () => {
  const provider = createQwenAcpMvpRuntime({
    cliPath: "node",
    cliArgs: ["scripts/mock-qwen-acp-unresponsive.mjs"],
    requestTimeoutMs: 150
  });

  await provider.init();

  await assert.rejects(
    () =>
      provider.runTurn({
        chatId: "unresponsive-chat",
        userText: "hello"
      }),
    (error) => {
      assert.equal(Boolean(error?.retriable), true);
      return true;
    }
  );

  await provider.close();
});
