export class AcpClient {
  constructor(transport) {
    this.transport = transport;
    this.initialized = false;
  }

  async initialize() {
    if (this.initialized) return;
    await this.transport.sendRequest("initialize", {
      protocolVersion: 1,
      clientInfo: {
        name: "opencode-qwen-provider",
        version: "0.1.0"
      },
      clientCapabilities: {
        fs: {
          readTextFile: false,
          writeTextFile: false
        },
        terminal: false
      }
    });
    this.initialized = true;
  }

  async createSession({ cwd }) {
    return this.transport.sendRequest("session/new", {
      cwd,
      mcpServers: []
    });
  }

  async sendPrompt({ sessionId, userText }) {
    return this.transport.sendRequest("session/prompt", {
      sessionId,
      prompt: [
        {
          type: "text",
          text: userText
        }
      ]
    });
  }

  async cancel({ sessionId, turnId }) {
    return this.transport.sendNotification("session/cancel", { sessionId, turnId });
  }

  setEventHandler(handler) {
    this.transport.onEvent = handler;
  }
}
