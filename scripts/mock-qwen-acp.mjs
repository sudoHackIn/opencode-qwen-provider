import readline from "node:readline";

let sessionCounter = 1;
const sessions = new Set();

function write(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity
});

rl.on("line", (line) => {
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    return;
  }

  if (message.method === "initialize") {
    write({
      jsonrpc: "2.0",
      id: message.id,
      result: {
        protocolVersion: 1,
        agentInfo: { name: "mock-qwen", version: "0.0.1" },
        authMethods: [],
        agentCapabilities: {}
      }
    });
    return;
  }

  if (message.method === "session/new") {
    const sessionId = `mock-session-${sessionCounter++}`;
    sessions.add(sessionId);
    write({
      jsonrpc: "2.0",
      id: message.id,
      result: { sessionId }
    });
    return;
  }

  if (message.method === "session/prompt") {
    const sessionId = message?.params?.sessionId;
    if (!sessions.has(sessionId)) {
      write({
        jsonrpc: "2.0",
        id: message.id,
        error: {
          code: -32602,
          message: `Session not found: ${sessionId}`
        }
      });
      return;
    }

    write({
      jsonrpc: "2.0",
      method: "session/update",
      params: {
        sessionId,
        update: {
          sessionUpdate: "agent_message_chunk",
          content: { type: "text", text: "mock-reply" }
        }
      }
    });

    write({
      jsonrpc: "2.0",
      id: message.id,
      result: { stopReason: "end_turn" }
    });
    return;
  }

  write({
    jsonrpc: "2.0",
    id: message.id,
    error: {
      code: -32601,
      message: `Unknown method: ${message.method}`
    }
  });
});
