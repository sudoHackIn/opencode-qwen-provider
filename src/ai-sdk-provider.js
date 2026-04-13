import { createQwenAcpMvpRuntime } from "./runtime.js";

function randomId() {
  return `qwen_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function extractUserText(prompt = []) {
  for (let i = prompt.length - 1; i >= 0; i--) {
    const msg = prompt[i];
    if (msg.role !== "user") continue;
    if (typeof msg.content === "string") return msg.content;
    if (Array.isArray(msg.content)) {
      const parts = msg.content
        .filter((p) => p.type === "text" && typeof p.text === "string")
        .map((p) => p.text);
      return parts.join("\n").trim();
    }
  }
  return "";
}

function estimateTokens(text) {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

function emptyUsage() {
  return {
    inputTokens: { total: 0 },
    outputTokens: { total: 0 },
    totalTokens: 0
  };
}

function normalizeUsage(rawUsage, userText, outputText) {
  const fallbackInput = estimateTokens(userText);
  const fallbackOutput = estimateTokens(outputText);

  if (!rawUsage || typeof rawUsage !== "object") {
    return {
      inputTokens: { total: fallbackInput },
      outputTokens: { total: fallbackOutput },
      totalTokens: fallbackInput + fallbackOutput
    };
  }

  const inputTotal =
    rawUsage?.inputTokens?.total ??
    rawUsage?.input ??
    rawUsage?.promptTokens ??
    rawUsage?.prompt_tokens ??
    fallbackInput;
  const outputTotal =
    rawUsage?.outputTokens?.total ??
    rawUsage?.output ??
    rawUsage?.completionTokens ??
    rawUsage?.completion_tokens ??
    fallbackOutput;

  const input = Number.isFinite(inputTotal) ? inputTotal : fallbackInput;
  const output = Number.isFinite(outputTotal) ? outputTotal : fallbackOutput;

  return {
    inputTokens: { total: input },
    outputTokens: { total: output },
    totalTokens: input + output
  };
}

function mapStopReason(reason) {
  if (!reason) return "stop";
  if (reason === "max_tokens" || reason === "length") return "length";
  return "stop";
}

function createRuntimeStore() {
  const store = new Map();
  return {
    async getOrCreate(modelId, settings) {
      const cwd = settings.cwd || process.cwd();
      const key = `${cwd}::${modelId}`;
      if (store.has(key)) return store.get(key);

      const runtime = createQwenAcpMvpRuntime({
        cliPath: settings.cliPath || "qwen",
        cliArgs: settings.cliArgs || ["--acp"],
        requestTimeoutMs: settings.requestTimeoutMs ?? 45_000,
        restartBackoffMs: settings.restartBackoffMs ?? 250,
        maxRestartAttempts: settings.maxRestartAttempts ?? 2,
        noConsentMode: true
      });
      await runtime.init();
      store.set(key, runtime);
      return runtime;
    }
  };
}

class QwenAcpLanguageModel {
  specificationVersion = "v2";
  supportedUrls = {};

  constructor(modelId, settings, runtimeStore) {
    this.modelId = modelId;
    this.settings = settings;
    this.runtimeStore = runtimeStore;
  }

  get provider() {
    return this.settings.name || "qwen-acp";
  }

  async doGenerate(options) {
    const warnings = [];
    const userText = extractUserText(options.prompt);
    const runtime = await this.runtimeStore.getOrCreate(this.modelId, this.settings);
    const parts = await runtime.runTurn({
      chatId: options?.providerOptions?.chatId || "opencode-session",
      userText
    });

    const text = parts
      .filter((part) => part.type === "text-delta")
      .map((part) => part.text || "")
      .join("");
    const completion = parts.find((part) => part.type === "completion");
    const usage = normalizeUsage(completion?.usage, userText, text);
    const finishReason = mapStopReason(completion?.stopReason);

    return {
      content: [{ type: "text", text }],
      finishReason,
      usage,
      request: { body: { text: userText } },
      response: {
        id: randomId(),
        timestamp: new Date(),
        modelId: this.modelId
      },
      warnings
    };
  }

  async doStream(options) {
    const warnings = [];
    const generated = await this.doGenerate(options);
    const textPart = generated.content.find((part) => part.type === "text");
    const text = textPart?.text || "";
    const textId = randomId();

    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue({ type: "stream-start", warnings });
        controller.enqueue({ type: "text-start", id: textId });
        if (text) {
          controller.enqueue({ type: "text-delta", id: textId, delta: text });
        }
        controller.enqueue({ type: "text-end", id: textId });
        controller.enqueue({
          type: "finish",
          finishReason: generated.finishReason,
          usage: generated.usage
        });
        controller.close();
      }
    });

    return {
      stream,
      request: generated.request,
      response: { headers: {} }
    };
  }
}

export function createQwenAcp(settings = {}) {
  const runtimeStore = createRuntimeStore();

  const createModel = (modelId) =>
    new QwenAcpLanguageModel(modelId, settings, runtimeStore);

  const provider = function provider(modelId) {
    return createModel(modelId);
  };

  provider.languageModel = createModel;
  return provider;
}
