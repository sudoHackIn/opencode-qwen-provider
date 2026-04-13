# Qwen ACP Adapter for OpenCode (Design Draft)

## 1) Контекст и цель

Мы хотим, чтобы OpenCode выступал клиентом/оркестратором, а Qwen Code работал как внешний агент через `qwen --acp`.

Ограничение кейса:
- токен уже "зашит" в Qwen-агенте;
- переносить токен в отдельный model provider OpenCode нельзя или нежелательно.

Итоговая цель:
- интегрировать Qwen как агентный runtime через ACP;
- сохранить единый UX в OpenCode (включая consent/approval);
- получить устойчивые multi-turn сессии без парсинга TUI/stdout как основного контракта.

## 2) Scope / Non-Goals

### Scope
- Provider-style адаптер для OpenCode.
- ACP-клиент к subprocess `qwen --acp`.
- Маппинг стриминга, tool-вызовов и завершения в внутренний stream-контракт OpenCode.
- Явная session-модель: `OpenCodeSession -> QwenAcpSession`.
- Consent на уровне OpenCode как primary policy.

### Non-Goals
- Реализация Qwen как MCP server.
- Переписывание внутренней policy-модели Qwen.
- Полная унификация всех ACP-диалектов (сразу).
- Production-hardening всех edge-cases в первой версии.

## 3) Высокоуровневая архитектура

```text
+-----------------------+        +--------------------------+        +---------------------+
| OpenCode UI / Server  |        | Qwen ACP Adapter         |        | Qwen Code           |
| (host/orchestrator)   |<------>| (provider plugin layer)  |<------>| subprocess --acp    |
+-----------------------+        +--------------------------+        +---------------------+
            |                                |                                  |
            | consent UI                     | ACP JSON-RPC over stdio          |
            | session lifecycle              | session map / stream map         |
            | chat state                     | policy gate / retries            |
```

Ключевая идея:
- OpenCode контролирует UX, consent и lifecycle чатов.
- Адаптер переводит контракты OpenCode <-> ACP.
- Qwen отвечает за агентное исполнение внутри своей ACP-сессии.

## 4) Основные компоненты адаптера

1. `ProviderEntry`
- Точка регистрации в OpenCode как provider.
- Создаёт/получает `AdapterRuntime`.

2. `AcpProcessManager`
- Запуск `qwen --acp`.
- Мониторинг процесса (exit/restart/backoff).
- Каналы stdio + JSON-RPC transport.

3. `AcpClient`
- Базовые RPC-операции:
  - create session
  - send message
  - cancel
  - close/dispose session (если поддерживается)
- Подписка на stream/events.

4. `SessionRegistry`
- Хранит соответствие:
  - `openCodeSessionId -> qwenAcpSessionId`
  - session metadata (cwd, model, createdAt, lastUsedAt, status).
- Политика TTL/cleanup.

5. `ConsentPolicyEngine`
- Решает, требуется ли подтверждение от OpenCode пользователя.
- Категории действий:
  - safe-read
  - workspace-write
  - shell-exec
  - network
  - high-risk
- Возвращает `allow/deny/defer`.

6. `EventMapper`
- Преобразует ACP events в поток OpenCode.
- Гарантирует корректную последовательность stream parts.

7. `TelemetryLogger`
- Корреляция по `traceId/sessionId/requestId`.
- Логи для дебага рассинхрона consent/session/protocol.

## 5) Session model

Принцип:
- `1 OpenCode chat session = 1 Qwen ACP session`.

Правила:
- Новый чат в OpenCode => новая ACP-сессия.
- Продолжение того же чата => reuse той же ACP-сессии.
- Clear/Reset => новая ACP-сессия (старую закрыть или пометить stale).
- Нельзя reuse ACP-сессию между разными чатами OpenCode.

Это убирает рассинхрон между тем, что "помнит" UI, и тем, что "помнит" агент.

## 6) Consent/Approval model

Primary source of truth:
- consent выполняется в OpenCode UI.

Flow:
1. Адаптер получает intent/tool-event.
2. `ConsentPolicyEngine` классифицирует риск.
3. Для risky действий адаптер запрашивает approval в OpenCode.
4. При `allow` отправляет continuation/command в ACP.
5. При `deny` возвращает агенту блок/отмену и рендерит статус в UI.

Важно:
- избегать двойного UX-подтверждения (OpenCode + Qwen одновременно).
- внутренние permissions Qwen оставить как guardrail, но не основной UI-контур.

## 7) State machine (adapter-centric)

```text
[Idle]
  -> user turn
[Prepare]
  -> risk check
[AwaitingConsent]
  -> deny  -> [Blocked]
  -> allow -> [DispatchToACP]
[Streaming]
  -> text delta       -> [Streaming]
  -> tool request     -> [AwaitingConsent]
  -> completed        -> [Completed]
  -> error/timeout    -> [Failed]

[Blocked]   -> retry/edit prompt -> [Prepare]
[Completed] -> next turn         -> [Prepare]
[Failed]    -> retry/recover     -> [Prepare]
```

## 8) ACP ↔ OpenCode event mapping (v1)

Минимальный контракт v1:
- User message -> ACP session/message request.
- ACP text chunks -> OpenCode text deltas.
- ACP reasoning chunks (если есть) -> reasoning stream.
- ACP tool request -> OpenCode tool event + consent path.
- ACP tool result -> OpenCode tool-result part.
- ACP done -> OpenCode completion.
- ACP error -> OpenCode error part + recover strategy hint.

Рекомендация:
- на старте поддержать только необходимое под v1 и логировать unknown event types.

## 9) Отказоустойчивость и recovery

Сценарии:
1. Процесс Qwen умер.
- Перезапуск с backoff.
- Активные запросы пометить retriable/non-retriable.

2. Timeout на RPC или stream stall.
- Cancel request.
- Переход в `Failed` с возможностью retry.

3. Session drift (session not found/invalid).
- Принудительно создать новую ACP-сессию.
- Отметить предыдущую как stale.

4. Consent race conditions.
- Один активный consent gate на session/request.
- Idempotent обработка повторных approve/deny.

## 10) Безопасность и политика

- Не логировать секреты/токены.
- Redaction для команд и payload, где возможно.
- Ограничения по `cwd` и workspace boundaries.
- Явная политика для network/shell/write действий.

## 11) План внедрения (итеративно)

### Phase 0: Discovery + contract freeze
- Уточнить поддерживаемые ACP методы/события Qwen, нужные для v1.
- Зафиксировать mapping и session semantics.

### Phase 1: Skeleton adapter
- Provider entry.
- Process manager + ACP transport.
- Session registry.
- Text-only streaming path (без сложного tool consent).

### Phase 2: Consent + tools
- Consent policy engine.
- Tool request/result mapping.
- UI-compatible event ordering.

### Phase 3: Hardening
- Retry/backoff.
- Crash recovery.
- Диагностические логи и метрики.
- Тесты на session lifecycle и approval flows.

## 12) Тестовая стратегия

1. Contract tests
- Валидность JSON-RPC request/response.
- Корректность event mapping.

2. Session tests
- New chat -> new ACP session.
- Same chat -> same ACP session.
- Reset -> session rollover.

3. Consent tests
- allow/deny ветки.
- race conditions на параллельных запросах.

4. Failure tests
- kill subprocess.
- timeout/stall.
- malformed event.

## 13) Open Questions

1. Какие ACP event types у Qwen обязательны для первого production-ready потока?
2. Какие именно действия должны требовать обязательный consent в OpenCode?
3. Нужен ли мультипроцессный режим (один qwen-процесс на session) или достаточно shared process + multi-session?
4. Где хранить session metadata для перезапуска OpenCode: только in-memory или с дисковым кэшем?
5. Нужен ли explicit "plan/read-only" режим на стороне адаптера независимо от ACP mode?

## 14) Решения, зафиксированные в этом документе

- Интеграция через ACP, не через MCP.
- Формат интеграции: provider-style adapter для OpenCode.
- Consent primary в OpenCode.
- Сессии: `1 OpenCode chat = 1 ACP session`.
- Внедрение итерациями: skeleton -> consent/tools -> hardening.

