import test from "node:test";
import assert from "node:assert/strict";
import { SessionRegistry } from "../src/session-registry.js";

test("creates and reuses session mapping for same chat", () => {
  const registry = new SessionRegistry();
  registry.set("chat-1", "session-a");
  assert.equal(registry.get("chat-1"), "session-a");
});

test("reset removes chat mapping", () => {
  const registry = new SessionRegistry();
  registry.set("chat-1", "session-a");
  registry.reset("chat-1");
  assert.equal(registry.get("chat-1"), undefined);
});

