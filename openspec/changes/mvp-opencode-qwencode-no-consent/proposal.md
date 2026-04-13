## Why

Нужен быстрый MVP, который докажет жизнеспособность интеграции OpenCode с Qwen Code через ACP без усложнения consent/approval UX на первом этапе. Это снижает риски архитектурной ошибки и позволяет проверить основной поток запроса и ответа в реальных сессиях.

## What Changes

- Добавить provider-style адаптер, который запускает `qwen --acp` как subprocess и общается с ним по ACP.
- Реализовать базовый session lifecycle: создание ACP-сессии, отправка пользовательского сообщения, получение стриминга, завершение хода.
- Добавить маппинг ACP stream events в потоковый формат OpenCode для текстового ответа и ошибок.
- Зафиксировать режим MVP без consent-экрана в OpenCode (без policy engine в v1).
- Добавить минимальные механизмы восстановления при падении процесса/таймауте запроса.

## Capabilities

### New Capabilities
- `qwen-acp-mvp-bridge`: Базовая интеграция OpenCode с внешним Qwen ACP агентом для multi-turn чата без consent-потока.

### Modified Capabilities
- _None._

## Impact

- Затронутые системы: provider integration layer OpenCode, runtime orchestration, session management.
- Внешняя зависимость: установленный Qwen CLI с поддержкой `--acp`.
- API/контракты: внутренний stream contract OpenCode и ACP JSON-RPC transport.
- Операционные риски: сбой subprocess, рассинхрон сессий, нестабильные unknown ACP events.
