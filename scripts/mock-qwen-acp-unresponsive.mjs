import readline from "node:readline";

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
      result: { protocolVersion: 1, agentInfo: { name: "mock-unresponsive", version: "0.0.1" } }
    });
    return;
  }

  // Intentionally ignore all other requests to force timeouts.
});

