import { RetriableError } from "../errors.js";

function withTimeout(promise, timeoutMs, message) {
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new RetriableError(message)), timeoutMs);
  });

  return Promise.race([promise, timeout]).finally(() => {
    clearTimeout(timer);
  });
}

export class AcpTransport {
  constructor(processManager, config) {
    this.processManager = processManager;
    this.config = config;
    this.nextId = 1;
    this.pending = new Map();
    this.onEvent = null;
    this.boundProcess = null;
  }

  async connect() {
    const child = await this.processManager.ensureStarted();
    this.#bindProcess(child);
  }

  async sendRequest(method, params = {}) {
    const processRef = await this.processManager.ensureStarted();
    this.#bindProcess(processRef);
    const id = this.nextId++;
    const payload = JSON.stringify({
      jsonrpc: "2.0",
      id,
      method,
      params
    }) + "\n";

    const resultPromise = new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });

    processRef.stdin.write(payload);
    return withTimeout(resultPromise, this.config.requestTimeoutMs, `ACP timeout for ${method}`);
  }

  async sendNotification(method, params = {}) {
    const processRef = await this.processManager.ensureStarted();
    this.#bindProcess(processRef);
    const payload = JSON.stringify({
      jsonrpc: "2.0",
      method,
      params
    }) + "\n";
    processRef.stdin.write(payload);
  }

  #bindProcess(child) {
    if (!child || this.boundProcess === child) return;
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => this.#handleStdout(chunk));
    child.stderr.on("data", () => {});
    this.boundProcess = child;
  }

  #handleStdout(rawChunk) {
    const lines = String(rawChunk)
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    for (const line of lines) {
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        continue;
      }

      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(message.error);
        else resolve(message.result);
        continue;
      }

      if (this.onEvent) this.onEvent(message);
    }
  }
}
