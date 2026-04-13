import { QwenAcpMvpProvider } from "./provider.js";

export function createQwenAcpMvpProvider(options = {}) {
  return new QwenAcpMvpProvider(options);
}

export function registerInOpenCode(config = {}) {
  return {
    providers: {
      qwenAcpMvp: {
        module: "opencode-qwen-provider",
        options: config
      }
    }
  };
}

export { QwenAcpMvpProvider } from "./provider.js";

