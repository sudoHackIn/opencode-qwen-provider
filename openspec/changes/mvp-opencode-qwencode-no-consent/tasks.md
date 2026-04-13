## 1. Provider Scaffold

- [ ] 1.1 Добавить provider entrypoint для Qwen ACP MVP и зарегистрировать его в конфигурации OpenCode
- [ ] 1.2 Добавить runtime-компоненты адаптера: process manager, ACP transport client и session registry
- [ ] 1.3 Определить конфигурационные параметры MVP (путь к CLI, timeout, retry/backoff)

## 2. ACP Session and Message Flow

- [ ] 2.1 Реализовать запуск и health-проверку subprocess `qwen --acp`
- [ ] 2.2 Реализовать операции ACP для create session и send message в рамках одного пользовательского хода
- [ ] 2.3 Реализовать правило маппинга `OpenCode chat -> ACP session` с reset/rollover при новом чате

## 3. Streaming and Error Mapping

- [ ] 3.1 Реализовать преобразование ACP text events в OpenCode stream text deltas
- [ ] 3.2 Реализовать terminal completion event и гарантировать корректный порядок stream-частей
- [ ] 3.3 Реализовать обработку transport/protocol ошибок с выдачей recoverable retriable error

## 4. MVP Constraints (No Consent)

- [ ] 4.1 Зафиксировать в адаптере режим без OpenCode consent gate для пользовательских сообщений
- [ ] 4.2 Ограничить MVP-поведение до базового request/response сценария и явно обрабатывать unsupported event types
- [ ] 4.3 Документировать ограничения MVP (без consent policy, без расширенного tool lifecycle)

## 5. Reliability and Verification

- [ ] 5.1 Добавить restart/retry логику при падении ACP subprocess в idle и active состояниях
- [ ] 5.2 Добавить contract-тесты для ACP transport и event mapping (success/failure paths)
- [ ] 5.3 Добавить session lifecycle тесты (new chat, same chat reuse, reset creates new mapping)
- [ ] 5.4 Провести smoke-проверку single-turn и multi-turn сценариев в dev-окружении
