## 1. Provider Scaffold

- [x] 1.1 Добавить provider entrypoint для Qwen ACP MVP и зарегистрировать его в конфигурации OpenCode
- [x] 1.2 Добавить runtime-компоненты адаптера: process manager, ACP transport client и session registry
- [x] 1.3 Определить конфигурационные параметры MVP (путь к CLI, timeout, retry/backoff)

## 2. ACP Session and Message Flow

- [x] 2.1 Реализовать запуск и health-проверку subprocess `qwen --acp`
- [x] 2.2 Реализовать операции ACP для create session и send message в рамках одного пользовательского хода
- [x] 2.3 Реализовать правило маппинга `OpenCode chat -> ACP session` с reset/rollover при новом чате

## 3. Streaming and Error Mapping

- [x] 3.1 Реализовать преобразование ACP text events в OpenCode stream text deltas
- [x] 3.2 Реализовать terminal completion event и гарантировать корректный порядок stream-частей
- [x] 3.3 Реализовать обработку transport/protocol ошибок с выдачей recoverable retriable error

## 4. MVP Constraints (No Consent)

- [x] 4.1 Зафиксировать в адаптере режим без OpenCode consent gate для пользовательских сообщений
- [x] 4.2 Ограничить MVP-поведение до базового request/response сценария и явно обрабатывать unsupported event types
- [x] 4.3 Документировать ограничения MVP (без consent policy, без расширенного tool lifecycle)

## 5. Reliability and Verification

- [x] 5.1 Добавить restart/retry логику при падении ACP subprocess в idle и active состояниях
- [x] 5.2 Добавить contract-тесты для ACP transport и event mapping (success/failure paths)
- [x] 5.3 Добавить session lifecycle тесты (new chat, same chat reuse, reset creates new mapping)
- [x] 5.4 Провести smoke-проверку single-turn и multi-turn сценариев в dev-окружении
