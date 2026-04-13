export function mapAcpEventToOpenCodePart(event, config) {
  if (!event || !event.method) return null;

  const method = event.method;
  const params = event.params || {};

  if (method === "session/update") {
    const update = params.update || {};
    const kind = update.sessionUpdate;

    if (kind === "agent_message_chunk" && update.content && update.content.type === "text") {
      return { type: "text-delta", text: update.content.text || "" };
    }

    if (kind === "agent_thought_chunk" && update.content && update.content.type === "text") {
      return { type: "reasoning-delta", text: update.content.text || "" };
    }

    if (kind === "tool_call" || kind === "tool_call_update") {
      return {
        type: "tool-update",
        status: update.status || null,
        title: update.title || null
      };
    }
  }

  if (config.unsupportedEventPolicy === "warn") {
    return {
      type: "warning",
      message: `Unsupported ACP event ignored: ${method}`
    };
  }

  return null;
}
