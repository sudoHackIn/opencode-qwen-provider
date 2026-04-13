import test from "node:test";
import assert from "node:assert/strict";
import { createQwenAcpMvpProvider } from "../../src/index.js";

test("recovers from idle process crash on next dispatch", async () => {
  const provider = createQwenAcpMvpProvider({
    cliPath: "node",
    cliArgs: ["scripts/mock-qwen-acp.mjs"],
    requestTimeoutMs: 500,
    maxRestartAttempts: 3
  });

  await provider.init();
  await provider.runTurn({
    chatId: "idle-crash-chat",
    userText: "first"
  });

  // Simulate idle crash between turns.
  provider.processManager.process.kill("SIGKILL");
  await new Promise((resolve) => setTimeout(resolve, 100));

  const parts = await provider.runTurn({
    chatId: "idle-crash-chat",
    userText: "second"
  });
  await provider.close();

  const textParts = parts.filter((part) => part.type === "text-delta");
  assert.ok(textParts.length > 0);
});

