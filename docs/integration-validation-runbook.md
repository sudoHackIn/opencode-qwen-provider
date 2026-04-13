# Integration Validation Runbook

Практический сценарий запуска регрессионных и live-проверок для ACP-адаптера.

## 1) Prerequisites

- Node.js установлен.
- `qwen` доступен в `PATH`.
- Для live теста нужен валидный Qwen auth.

Проверка:

```bash
command -v qwen
node -v
```

Ожидаемо:
- команда `qwen` найдена;
- Node запускается без ошибок.

## 2) Быстрый локальный регресс (без реального Qwen)

```bash
npm test
```

Ожидаемо:
- `pass > 0`
- `fail = 0`
- `live qwen ...` может быть `SKIP` (это нормально).

## 3) Только интеграционные тесты

```bash
npm run test:integration
```

Ожидаемо:
- проходят сценарии:
  - process unavailable
  - completion once
  - idle crash recovery
  - active crash recovery
- live тест может быть `SKIP`.

## 4) Smoke сценарий (single-turn + multi-turn)

```bash
npm run smoke
```

Ожидаемо:
- `Smoke run completed for single-turn and multi-turn scenarios.`
- код возврата `0`.

## 5) Подготовка к live прогону (реальный Qwen ACP)

Если live тест падает с auth-ошибкой, выполнить:

```bash
qwen auth
```

Ожидаемо:
- успешная авторизация в выбранном методе (`qwen-oauth` / другой).

## 6) Live интеграционный тест (реальный агент)

```bash
npm run test:integration:live
```

Ожидаемо:
- тест `live qwen acp responds to real prompt` проходит;
- если auth истекла, тест падает с `Authentication required` и нужно повторить шаг 5.

## 7) Обновление матрицы сценариев

После каждого прогона обновить:

- `/Users/vladislav/projects/opencode-qwen-provider/docs/spec-validation-matrix.md`

Обновлять:
- `Status`
- `Evidence`
- `Notes` (если есть отклонения/регресс).

## 8) Ручной живой probe (без test runner)

```bash
node --input-type=module -e 'import { createQwenAcpMvpProvider } from "./src/index.js"; const p=createQwenAcpMvpProvider({cliPath:"qwen",cliArgs:["--acp"],requestTimeoutMs:45000}); await p.init(); const out=await p.runTurn({chatId:"manual-live",userText:"Reply with one short word: pong"}); console.log(out); await p.close();'
```

Ожидаемо:
- массив stream-партий с текстом и одним completion;
- код возврата `0`.

Если ошибка `Authentication required`:
- выполнить `qwen auth`;
- повторить probe.

## 9) Honest Check Through OpenCode CLI

Этот блок проверяет именно подключение через `opencode plugin`, а не standalone запуск провайдера.

### 9.1 Сборка локального пакета

```bash
npm_config_cache=/tmp/npm-cache npm pack
```

Ожидаемо:
- появится tarball вида `opencode-qwen-provider-0.1.0.tgz`.

### 9.2 Попытка установки в OpenCode

```bash
opencode plugin ./opencode-qwen-provider-0.1.0.tgz --force
```

Ожидаемо (текущий статус репозитория):
- установка НЕ проходит с ошибкой:
  - `No plugin targets found`
  - `does not expose plugin entrypoints in package.json`
  - ожидаются entrypoints: `exports["./tui"]` или `exports["./server"]` (или `main` для server-plugin).

Это честный результат: текущий пакет пока тестируется как standalone provider runtime, но не оформлен как OpenCode plugin package entrypoint.

### 9.3 Что нужно добавить для реального OpenCode подключения

1. Добавить plugin entrypoint в `package.json` (`exports["./server"]` или `main` под server plugin).
2. Реализовать server plugin adapter в формате, который ожидает OpenCode plugin host.
3. Повторить:

```bash
opencode plugin ./opencode-qwen-provider-0.1.0.tgz --force
opencode models
opencode run -m <provider/model> "ping"
```

Ожидаемо после реализации entrypoint:
- plugin устанавливается без ошибки;
- в `opencode models` виден provider/model;
- `opencode run` проходит через подключенный провайдер.
