import test from "node:test";
import assert from "node:assert/strict";
import { createQwenAcpMvpProvider } from "../../src/index.js";

const RUN_LIVE = process.env.RUN_LIVE_QWEN === "1";

test("live qwen acp responds to real prompt (requires auth)", { skip: !RUN_LIVE }, async () => {
  const provider = createQwenAcpMvpProvider({
    cliPath: "qwen",
    cliArgs: ["--acp"],
    requestTimeoutMs: 45_000
  });

  await provider.init();
  const parts = await provider.runTurn({
    chatId: "live-auth-chat",
    userText: "Reply in one word: pong"
  });
  await provider.close();

  assert.ok(parts.length > 0);
});

