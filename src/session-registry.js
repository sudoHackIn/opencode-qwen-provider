export class SessionRegistry {
  constructor() {
    this.byChatId = new Map();
  }

  get(chatId) {
    return this.byChatId.get(chatId);
  }

  set(chatId, sessionId) {
    this.byChatId.set(chatId, sessionId);
    return sessionId;
  }

  reset(chatId) {
    this.byChatId.delete(chatId);
  }
}

