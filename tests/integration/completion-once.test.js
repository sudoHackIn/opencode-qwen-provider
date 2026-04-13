import test from "node:test";
import assert from "node:assert/strict";
import { createQwenAcpMvpProvider } from "../../src/index.js";

test("emits completion exactly once per turn", async () => {
  const provider = createQwenAcpMvpProvider({
    cliPath: "node",
    cliArgs: ["scripts/mock-qwen-acp.mjs"]
  });

  await provider.init();
  const parts = await provider.runTurn({
    chatId: "completion-once-chat",
    userText: "ping"
  });
  await provider.close();

  const completionParts = parts.filter((part) => part.type === "completion");
  assert.equal(completionParts.length, 1);
});

