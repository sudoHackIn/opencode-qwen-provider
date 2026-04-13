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

## 9) Honest OpenCode Run Finalization Check

Каноничный сценарий для проверки finalization-контракта через реальный `opencode run`.

### 9.1 Запуск автоматизированного run-mode guard

```bash
RUN_OPENCODE_RUN=1 node --test tests/integration/opencode-run-finalization.test.js
```

Что делает тест:
- поднимает isolated `opencode` workspace с локальным `opencode.json`;
- запускает `opencode run --format json` через `build` agent;
- включает fail-fast guard:
  - hard timeout (20s);
  - max JSON events (loop detection);
- проверяет bounded step count и завершение процесса.

Ожидаемо:
- exit code `0`;
- нет `type: "error"` событий;
- step count в допустимой границе (<=2).

### 9.2 Если guard падает в локальной среде

Типовые причины:
- bootstrap/provider wiring issue (`Unable to create ACP session`);
- локальные ограничения среды (`HOME`/`XDG_STATE_HOME`, sandbox policy);
- сломанный completion contract (циклические steps/timeout).

Действия:
1. Снять raw JSON output теста и приложить к issue.
2. Отразить статус в `docs/spec-validation-matrix.md` как `PARTIAL` или `BLOCKED` с evidence.
3. После фикса повторить шаг 9.1 и обновить статус до `PASS`.
