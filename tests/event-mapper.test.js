import test from "node:test";
import assert from "node:assert/strict";
import { mapAcpEventToOpenCodePart } from "../src/event-mapper.js";

test("maps text delta events", () => {
  const part = mapAcpEventToOpenCodePart(
    {
      method: "session/update",
      params: {
        update: {
          sessionUpdate: "agent_message_chunk",
          content: {
            type: "text",
            text: "hello"
          }
        }
      }
    },
    { unsupportedEventPolicy: "warn" }
  );
  assert.equal(part.type, "text-delta");
  assert.equal(part.text, "hello");
});

test("maps reasoning chunk events", () => {
  const part = mapAcpEventToOpenCodePart(
    {
      method: "session/update",
      params: {
        update: {
          sessionUpdate: "agent_thought_chunk",
          content: {
            type: "text",
            text: "thinking"
          }
        }
      }
    },
    { unsupportedEventPolicy: "warn" }
  );
  assert.equal(part.type, "reasoning-delta");
  assert.equal(part.text, "thinking");
});

test("returns warning for unsupported events in warn mode", () => {
  const part = mapAcpEventToOpenCodePart(
    {
      method: "session/unknown",
      params: {}
    },
    { unsupportedEventPolicy: "warn" }
  );
  assert.equal(part.type, "warning");
});
