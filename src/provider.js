import { AcpClient } from "./acp/client.js";
import { AcpProcessManager } from "./acp/process-manager.js";
import { AcpTransport } from "./acp/transport.js";
import { createConfig } from "./config.js";
import { mapAcpEventToOpenCodePart } from "./event-mapper.js";
import { RetriableError } from "./errors.js";
import { SessionRegistry } from "./session-registry.js";

function formatAcpError(error) {
  if (!error) return "unknown ACP error";
  const message = error?.message || "unknown ACP error";
  const details = error?.data?.details;
  if (typeof details === "string" && details.length > 0) {
    return `${message}: ${details}`;
  }
  return message;
}

export class QwenAcpMvpProvider {
  constructor(options = {}) {
    this.config = createConfig(options);
    this.registry = new SessionRegistry();
    this.processManager = new AcpProcessManager(this.config);
    this.transport = new AcpTransport(this.processManager, this.config);
    this.client = new AcpClient(this.transport);
  }

  async init() {
    await this.transport.connect();
    await this.client.initialize();
    const healthy = await this.processManager.healthcheck();
    if (!healthy) {
      throw new RetriableError("ACP subprocess failed health check");
    }
  }

  async resetChat(chatId) {
    this.registry.reset(chatId);
  }

  async close() {
    await this.processManager.stop();
  }

  async runTurn({ chatId, userText }) {
    if (!this.config.noConsentMode) {
      throw new Error("MVP provider only supports no-consent mode");
    }

    return this.#runTurnAttempt({ chatId, userText, allowRetryOnMissingSession: true });
  }

  async #runTurnAttempt({ chatId, userText, allowRetryOnMissingSession }) {
    const sessionId = await this.#getOrCreateSession(chatId);
    const parts = [];

    this.client.setEventHandler((event) => {
      const part = mapAcpEventToOpenCodePart(event, this.config);
      if (part) parts.push(part);
    });

    try {
      const result = await this.client.sendPrompt({
        sessionId,
        userText
      });
      parts.push({
        type: "completion",
        stopReason: result?.stopReason || "end_turn",
        usage: result?.usage || null
      });
      return parts;
    } catch (error) {
      const errorMessage = error?.message || "";
      const sessionMissing = /Session not found/i.test(errorMessage);
      if (sessionMissing && allowRetryOnMissingSession) {
        this.registry.reset(chatId);
        return this.#runTurnAttempt({
          chatId,
          userText,
          allowRetryOnMissingSession: false
        });
      }

      if (!this.processManager.isAlive()) {
        await this.processManager.restart();
      }
      if (error && error.retriable) throw error;
      throw new RetriableError(`ACP message failed (${formatAcpError(error)})`, error);
    }
  }

  async #getOrCreateSession(chatId) {
    const existing = this.registry.get(chatId);
    if (existing) return existing;

    try {
      const result = await this.client.createSession({ cwd: process.cwd() });
      const sessionId = result.sessionId || result.id;
      return this.registry.set(chatId, sessionId);
    } catch (error) {
      await this.processManager.restart();
      throw new RetriableError(`Unable to create ACP session (${formatAcpError(error)})`, error);
    }
  }
}
