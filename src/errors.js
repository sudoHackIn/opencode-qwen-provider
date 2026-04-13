export class RetriableError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = "RetriableError";
    this.cause = cause;
    this.retriable = true;
  }
}

export class ProtocolError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = "ProtocolError";
    this.cause = cause;
  }
}

