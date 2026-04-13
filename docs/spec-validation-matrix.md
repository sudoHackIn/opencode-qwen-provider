# Spec Validation Matrix

Этот файл — единый трекер проверки сценариев по спекам/фичам.
Обновлять после каждого заметного изменения в реализации или тестовом контуре.

## Status Legend

- `PASS` — сценарий проверен и успешно воспроизводится
- `PARTIAL` — проверен частично (не все аспекты/условия)
- `BLOCKED` — проверка заблокирована внешним фактором
- `NOT_EVALUATED` — сценарий пока не проверялся

## Feature: `qwen-acp-mvp-bridge`

Source spec:
- `/Users/vladislav/projects/opencode-qwen-provider/openspec/changes/mvp-opencode-qwencode-no-consent/specs/qwen-acp-mvp-bridge/spec.md`

Last updated:
- 2026-04-14

| Requirement | Scenario | Status | Evidence | Notes |
|---|---|---|---|---|
| OpenCode SHALL communicate with Qwen through ACP subprocess | Adapter starts ACP process successfully | PASS | `npm run smoke`; live probe with `qwen --acp` initialize | Реальный ACP handshake подтвержден |
| OpenCode SHALL communicate with Qwen through ACP subprocess | Adapter rejects request when ACP process is unavailable | PASS | `tests/integration/process-unavailable.test.js` | Проверяется timeout/retriable path на unresponsive ACP |
| Chat session mapping SHALL remain isolated per OpenCode chat | New chat creates new ACP session | PASS | `scripts/smoke.mjs`; `tests/session-registry.test.js` | Проверено через reset/new chat путь |
| Chat session mapping SHALL remain isolated per OpenCode chat | Existing chat reuses ACP session | PASS | `tests/session-registry.test.js`; `scripts/smoke.mjs` | Проверен reuse внутри одного chatId |
| Chat session mapping SHALL remain isolated per OpenCode chat | Reset chat invalidates old session mapping | PASS | `tests/session-registry.test.js`; `scripts/smoke.mjs` | Маппинг удаляется при reset |
| Adapter SHALL stream assistant text responses into OpenCode format | Text deltas are forwarded in order | PASS | `tests/event-mapper.test.js`; `tests/integration/completion-once.test.js` | Для MVP потока order сохраняется в порядке входящих `session/update` |
| Adapter SHALL stream assistant text responses into OpenCode format | Stream completion is signaled once | PASS | `tests/integration/completion-once.test.js` | Есть явная проверка на ровно один completion per turn |
| MVP mode SHALL run without OpenCode consent gating | User message proceeds without consent prompt | PASS | `src/provider.js` (`noConsentMode`), smoke path | Consent gate в MVP не используется |
| Adapter SHALL recover from process failure with explicit error signaling | Process exits during idle state | PASS | `tests/integration/idle-crash-recovery.test.js` | Проверен restart + session reset/recreate на следующем turn |
| Adapter SHALL recover from process failure with explicit error signaling | Process exits during active turn | PASS | `tests/integration/active-crash-recovery.test.js` | Проверен recoverable error при падении во время prompt |

## Live Validation Notes

- Реальный `qwen --acp` отвечает по ACP-методам `session/new` и `session/prompt` (не `session/create`/`session/message`).
- Live e2e успешно пройден командой `RUN_LIVE_QWEN=1 npm run test:integration:live` (pass, 2026-04-13).
- Live end-to-end message flow требует валидной auth (`qwen auth`) перед запуском `test:integration:live`.

## Feature: `opencode-run-finalization`

Source spec:
- `/Users/vladislav/projects/opencode-qwen-provider/openspec/changes/fix-opencode-run-finalization/specs/opencode-run-finalization/spec.md`

Last updated:
- 2026-04-13

| Requirement | Scenario | Status | Evidence | Notes |
|---|---|---|---|---|
| Run mode SHALL terminate after completed provider response | Single-turn terminal response | PASS | `RUN_OPENCODE_RUN=1 node --test tests/integration/opencode-run-finalization.test.js`; `npm test` (`SKIP` by default) | Подтверждено завершение single-turn без бесконечного цикла после фикса `finishReason` контракта (`unified/raw`) |
| Adapter SHALL provide normalized completion metadata | Completion metadata emitted | PASS | `tests/ai-sdk-provider.test.js`; `npm test` | Проверены unknown stop reason, missing usage, string usage totals и empty text completion |
| Regression checks SHALL detect run-loop regressions | Loop detection guard | PASS | `tests/integration/opencode-run-finalization.test.js` | Добавлены timeout + max-events fail-fast guards, чтобы исключить hanging regression |
| Validation matrix SHALL track finalization scenario status | Scenario status recorded | PASS | `docs/spec-validation-matrix.md`; `docs/opencode-run-finalization-audit.md` | Статусы и evidence зафиксированы в матрице |

## Regression Update Checklist

При каждом изменении ACP-адаптера:
1. Запустить `npm test`.
2. Запустить `npm run smoke`.
3. Прогнать live e2e с `qwen --acp` (если auth валиден).
4. Прогнать run-finalization сценарий: `RUN_OPENCODE_RUN=1 node --test tests/integration/opencode-run-finalization.test.js`.
5. Обновить статусы и evidence в этой таблице.
6. Если найден регресс, добавить краткую заметку в Notes у соответствующего сценария.
