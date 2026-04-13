export const DEFAULT_MVP_CONFIG = {
  cliPath: "qwen",
  cliArgs: ["--acp"],
  requestTimeoutMs: 30_000,
  healthcheckTimeoutMs: 5_000,
  maxRestartAttempts: 2,
  restartBackoffMs: 250,
  noConsentMode: true,
  unsupportedEventPolicy: "warn"
};

export function createConfig(overrides = {}) {
  return {
    ...DEFAULT_MVP_CONFIG,
    ...overrides
  };
}

