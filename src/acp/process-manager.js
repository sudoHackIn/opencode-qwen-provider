import { spawn } from "node:child_process";

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class AcpProcessManager {
  constructor(config, hooks = {}) {
    this.config = config;
    this.hooks = hooks;
    this.process = null;
    this.restartCount = 0;
  }

  isAlive() {
    return Boolean(this.process && !this.process.killed && this.process.exitCode === null);
  }

  async start() {
    if (this.isAlive()) return this.process;

    const child = spawn(this.config.cliPath, this.config.cliArgs, {
      stdio: ["pipe", "pipe", "pipe"]
    });

    child.once("error", (error) => {
      if (this.hooks.onError) this.hooks.onError(error);
    });

    child.once("exit", (code, signal) => {
      if (this.hooks.onExit) this.hooks.onExit({ code, signal });
    });

    this.process = child;
    return child;
  }

  async ensureStarted() {
    if (!this.isAlive()) await this.start();
    return this.process;
  }

  async healthcheck() {
    await this.ensureStarted();
    return this.isAlive();
  }

  async restart() {
    if (this.process && this.isAlive()) this.process.kill();
    this.process = null;

    if (this.restartCount >= this.config.maxRestartAttempts) {
      throw new Error("Restart limit exceeded");
    }

    this.restartCount += 1;
    await delay(this.config.restartBackoffMs * this.restartCount);
    return this.start();
  }

  async stop() {
    if (this.process && this.isAlive()) {
      this.process.kill("SIGTERM");
    }
    this.process = null;
  }
}
