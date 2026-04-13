import test from "node:test";
import assert from "node:assert/strict";
import { AcpProcessManager } from "../src/acp/process-manager.js";

test("throws when restart limit exceeded", async () => {
  const manager = new AcpProcessManager({
    cliPath: "qwen",
    cliArgs: ["--acp"],
    maxRestartAttempts: 0,
    restartBackoffMs: 1
  });

  await assert.rejects(() => manager.restart(), /Restart limit exceeded/);
});

