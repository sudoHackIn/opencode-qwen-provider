## 1. Completion Contract in Provider

- [x] 1.1 Audit current adapter output shape (`doGenerate`/`doStream`) and document the exact mismatch against OpenCode run-mode expectations.
- [x] 1.2 Implement strict normalization for `finishReason`, usage totals, and stream finish events so terminal responses are unambiguously final.
- [x] 1.3 Add focused unit coverage for completion mapping edge cases (missing usage, unknown stop reason, empty text response).

## 2. Run-Mode Integration Safeguards

- [x] 2.1 Add an integration scenario that runs `opencode run` and asserts bounded step count and process termination for single-turn terminal prompts.
- [x] 2.2 Add loop-detection timeout/fail-fast logic so regressions fail deterministically instead of hanging.
- [x] 2.3 Verify no regression in existing crash-recovery and completion-once scenarios.

## 3. Validation and Regression

- [x] 3.1 Run `npm test`.
- [x] 3.2 Run `npm run test:integration`.
- [x] 3.3 Run `npm run smoke`.
- [x] 3.4 Run `npm run test:integration:live`; if auth is missing/expired run `qwen auth` and rerun `npm run test:integration:live`.
- [x] 3.5 Update `docs/spec-validation-matrix.md` with PASS/PARTIAL/BLOCKED/NOT_EVALUATED statuses and evidence for the new finalization scenarios.
- [x] 3.6 Update `docs/integration-validation-runbook.md` with the canonical “honest OpenCode run” verification flow for this contract.
