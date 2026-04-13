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

function flattenContent(content) {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => {
      if (!part || typeof part !== "object") return "";
      if (part.type === "text" && typeof part.text === "string") return part.text;
      // Preserve non-text blocks so each next step sees full context.
      try {
        return JSON.stringify(part);
      } catch {
        return "";
      }
    })
    .filter(Boolean)
    .join("\n")
    .trim();
}

function buildPromptTranscript(prompt = []) {
  return prompt
    .map((msg) => {
      const role = String(msg?.role || "user").toUpperCase();
      const text = flattenContent(msg?.content);
      if (!text) return "";
      return `${role}: ${text}`;
    })
    .filter(Boolean)
    .join("\n\n")
    .trim();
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

  const input = normalizeTokenTotal(inputTotal, fallbackInput);
  const output = normalizeTokenTotal(outputTotal, fallbackOutput);

  return {
    inputTokens: { total: input },
    outputTokens: { total: output },
    totalTokens: input + output
  };
}

function normalizeTokenTotal(value, fallback) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return fallback;
  return Math.floor(numeric);
}

function mapStopReason(reason) {
  if (!reason) return "stop";
  const normalized = String(reason).toLowerCase();
  if (normalized === "max_tokens" || normalized === "length") return "length";
  if (normalized === "tool_call" || normalized === "tool_calls") return "tool-calls";
  if (normalized === "content_filter") return "content-filter";
  if (normalized === "error") return "error";
  return "stop";
}

function toFlatUsage(usage) {
  if (!usage || typeof usage !== "object") {
    return { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  }

  const input = normalizeTokenTotal(
    usage?.inputTokens?.total ?? usage?.inputTokens ?? usage?.promptTokens ?? usage?.prompt_tokens ?? 0,
    0
  );
  const output = normalizeTokenTotal(
    usage?.outputTokens?.total ??
      usage?.outputTokens ??
      usage?.completionTokens ??
      usage?.completion_tokens ??
      0,
    0
  );
  const total = normalizeTokenTotal(usage?.totalTokens ?? input + output, input + output);
  return {
    inputTokens: input,
    outputTokens: output,
    totalTokens: total
  };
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

  constructor(modelId, settings, runtimeStore, sharedDefaultChatId) {
    this.modelId = modelId;
    this.settings = settings;
    this.runtimeStore = runtimeStore;
    this.defaultChatId = sharedDefaultChatId;
    this.loopStateByChatId = new Map();
    this.loopStateByPrompt = new Map();
  }

  get provider() {
    return this.settings.name || "qwen-acp";
  }

  async doGenerate(options) {
    const warnings = [];
    const userText = extractUserText(options.prompt);
    const promptText = buildPromptTranscript(options.prompt) || userText;
    const runtime = await this.runtimeStore.getOrCreate(this.modelId, this.settings);
    const chatId =
      options?.providerOptions?.chatId ||
      options?.providerOptions?.sessionId ||
      options?.providerOptions?.sessionID ||
      this.defaultChatId;
    this.#assertNotLooping(chatId, userText);
    this.#assertNotLoopingByPrompt(userText);
    const parts = await runtime.runTurn({
      chatId,
      userText: promptText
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
      rawFinishReason: completion?.stopReason || "end_turn",
      usage,
      request: { body: { text: promptText } },
      response: {
        id: randomId(),
        timestamp: new Date(),
        modelId: this.modelId
      },
      warnings
    };
  }

  #assertNotLooping(chatId, userText) {
    const now = Date.now();
    const maxAutoRepeats = this.settings.maxAutoRepeatsPerPrompt ?? 3;
    const ttlMs = this.settings.loopGuardWindowMs ?? 60_000;
    const normalizedText = String(userText || "").trim();
    const state = this.loopStateByChatId.get(chatId);

    if (!state || state.userText !== normalizedText || now - state.updatedAt > ttlMs) {
      this.loopStateByChatId.set(chatId, {
        userText: normalizedText,
        repeats: 1,
        updatedAt: now
      });
      return;
    }

    const repeats = state.repeats + 1;
    this.loopStateByChatId.set(chatId, {
      userText: normalizedText,
      repeats,
      updatedAt: now
    });

    if (repeats > maxAutoRepeats) {
      throw new Error(
        `Loop guard triggered: repeated prompt observed ${repeats} times for chat ${chatId}`
      );
    }
  }

  #assertNotLoopingByPrompt(userText) {
    const now = Date.now();
    const maxAutoRepeats = this.settings.maxAutoRepeatsPerPrompt ?? 3;
    const ttlMs = this.settings.loopGuardWindowMs ?? 60_000;
    const key = `${this.modelId}::${String(userText || "").trim()}`;
    const state = this.loopStateByPrompt.get(key);

    if (!state || now - state.updatedAt > ttlMs) {
      this.loopStateByPrompt.set(key, { repeats: 1, updatedAt: now });
      return;
    }

    const repeats = state.repeats + 1;
    this.loopStateByPrompt.set(key, { repeats, updatedAt: now });
    if (repeats > maxAutoRepeats) {
      throw new Error(
        `Loop guard triggered: prompt repeated ${repeats} times within ${ttlMs}ms`
      );
    }
  }

  async doStream(options) {
    const warnings = [];
    const generated = await this.doGenerate(options);
    const textPart = generated.content.find((part) => part.type === "text");
    const text = textPart?.text || "";
    const textId = randomId();
    const flatUsage = toFlatUsage(generated.usage);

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
          finishReason: {
            unified: generated.finishReason,
            raw: generated.rawFinishReason
          },
          usage: generated.usage,
          totalUsage: flatUsage,
          rawFinishReason: generated.rawFinishReason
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
  const runtimeStore = settings.runtimeStore || createRuntimeStore();
  const sharedDefaultChatId = randomId();

  const createModel = (modelId) =>
    new QwenAcpLanguageModel(modelId, settings, runtimeStore, sharedDefaultChatId);

  const provider = function provider(modelId) {
    return createModel(modelId);
  };

  provider.languageModel = createModel;
  return provider;
}
