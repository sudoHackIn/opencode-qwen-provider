import { QwenAcpMvpProvider } from "./provider.js";

export function createQwenAcpMvpRuntime(options = {}) {
  return new QwenAcpMvpProvider(options);
}

