import readline from "node:readline";

const sessions = new Set();
let sessionCounter = 1;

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
      result: { protocolVersion: 1, agentInfo: { name: "mock-crash", version: "0.0.1" } }
    });
    return;
  }

  if (message.method === "session/new") {
    const sessionId = `crash-session-${sessionCounter++}`;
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
        error: { code: -32602, message: `Session not found: ${sessionId}` }
      });
      return;
    }
    // Simulate active-turn crash: kill process before responding to request.
    process.exit(1);
  }
});

