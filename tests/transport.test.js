import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { AcpTransport } from "../src/acp/transport.js";

function createFakeProcess() {
  const stdout = new EventEmitter();
  stdout.setEncoding = () => {};
  const stderr = new EventEmitter();
  const stdin = {
    write(payload) {
      const request = JSON.parse(payload.trim());
      queueMicrotask(() => {
        stdout.emit(
          "data",
          JSON.stringify({
            jsonrpc: "2.0",
            id: request.id,
            result: { ok: true }
          }) + "\n"
        );
      });
    }
  };

  return {
    stdout,
    stderr,
    stdin,
    killed: false,
    exitCode: null
  };
}

test("resolves JSON-RPC request/response", async () => {
  const processRef = createFakeProcess();
  const manager = {
    ensureStarted: async () => processRef
  };

  const transport = new AcpTransport(manager, { requestTimeoutMs: 100 });
  await transport.connect();
  const result = await transport.sendRequest("session/create", {});
  assert.equal(result.ok, true);
});

