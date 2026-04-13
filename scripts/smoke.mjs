import { createQwenAcpMvpProvider } from "../src/index.js";

async function main() {
  const provider = createQwenAcpMvpProvider({
    cliPath: "node",
    cliArgs: ["scripts/mock-qwen-acp.mjs"]
  });

  await provider.init();
  const firstTurn = await provider.runTurn({
    chatId: "smoke-chat",
    userText: "ping"
  });

  const secondTurn = await provider.runTurn({
    chatId: "smoke-chat",
    userText: "ping-again"
  });

  if (firstTurn.length === 0 || secondTurn.length === 0) {
    throw new Error("Missing streamed parts in smoke run");
  }

  await provider.resetChat("smoke-chat");
  const thirdTurn = await provider.runTurn({
    chatId: "smoke-chat",
    userText: "new-chat"
  });

  if (thirdTurn.length === 0) {
    throw new Error("Reset chat smoke path produced no output");
  }

  await provider.close();
  console.log("Smoke run completed for single-turn and multi-turn scenarios.");
}

main().catch((error) => {
  console.error("Smoke run failed:", error.message);
  process.exit(1);
});
