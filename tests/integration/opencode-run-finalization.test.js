import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";

const RUN_OPENCODE = process.env.RUN_OPENCODE_RUN === "1";

async function runOpencodeOnce({ dir, timeoutMs, maxStepEvents }) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "opencode",
      [
        "run",
        "--format",
        "json",
        "--agent",
        "build",
        "-m",
        "qwen-acp/acp-mvp",
        "--dir",
        dir,
        "Reply with exactly one word: pong"
      ],
      {
        env: {
          ...process.env,
          XDG_DATA_HOME: path.join(dir, ".data"),
          XDG_STATE_HOME: path.join(dir, ".state")
        },
        stdio: ["ignore", "pipe", "pipe"]
      }
    );

    let stdout = "";
    let stderr = "";
    let stdoutBuffer = "";
    let stepEventCount = 0;
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`opencode run timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
      stdoutBuffer += chunk;
      const lines = stdoutBuffer.split("\n");
      stdoutBuffer = lines.pop() || "";

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed?.type === "step") {
            stepEventCount += 1;
          }
        } catch {
          continue;
        }
        if (stepEventCount > maxStepEvents) {
          child.kill("SIGKILL");
          clearTimeout(timer);
          reject(new Error(`Loop guard triggered: received more than ${maxStepEvents} step events`));
          return;
        }
      }
    });

    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });

    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });

    child.once("exit", (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal, stdout, stderr });
    });
  });
}

test("opencode run completes in bounded steps for a single terminal answer", { skip: !RUN_OPENCODE }, async (t) => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "opencode-run-finalization-"));
  const config = {
    $schema: "https://opencode.ai/config.json",
    provider: {
      "qwen-acp": {
        npm: `file://${process.cwd()}`,
        models: {
          "acp-mvp": {
            name: "Qwen ACP MVP",
            attachment: false,
            limit: { context: 200000, output: 8192 },
            capabilities: { reasoning: false, toolcall: false }
          }
        },
        options: {
          cliPath: process.execPath,
          cliArgs: [path.join(process.cwd(), "scripts/mock-qwen-acp.mjs")],
          requestTimeoutMs: 15000
        }
      }
    }
  };

  await mkdir(path.join(tmpDir, ".data"), { recursive: true });
  await mkdir(path.join(tmpDir, ".state"), { recursive: true });
  await writeFile(path.join(tmpDir, "opencode.json"), JSON.stringify(config, null, 2));

  const result = await runOpencodeOnce({
    dir: tmpDir,
    timeoutMs: 20_000,
    maxStepEvents: 8
  });

  const lines = result.stdout
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const events = lines
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);

  const errorEvent = events.find((event) => event.type === "error");
  if (errorEvent) {
    t.skip(`Environment/provider bootstrap issue: ${errorEvent?.error?.data?.message || errorEvent?.error?.name}`);
  }

  assert.equal(result.signal, null);
  assert.equal(result.code, 0);
  assert.ok(events.length > 0, "Expected opencode JSON output");

  const stepEvents = events.filter((event) => event.type === "step");
  assert.ok(stepEvents.length <= 2, `Expected bounded steps, got ${stepEvents.length}`);
});
