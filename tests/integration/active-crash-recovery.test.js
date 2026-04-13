import test from "node:test";
import assert from "node:assert/strict";
import { createQwenAcpMvpProvider } from "../../src/index.js";

test("returns recoverable error when process crashes during active turn", async () => {
  const provider = createQwenAcpMvpProvider({
    cliPath: "node",
    cliArgs: ["scripts/mock-qwen-acp-crash-active.mjs"],
    requestTimeoutMs: 200,
    maxRestartAttempts: 3
  });

  await provider.init();

  await assert.rejects(
    () =>
      provider.runTurn({
        chatId: "active-crash-chat",
        userText: "boom"
      }),
    (error) => {
      assert.equal(Boolean(error?.retriable), true);
      return true;
    }
  );

  // Provider should attempt restart path and keep process manager usable.
  await assert.doesNotReject(() => provider.processManager.healthcheck());
  await provider.close();
});

