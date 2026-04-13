# OpenCode Run Finalization Audit

Date: 2026-04-13
Change: `fix-opencode-run-finalization`

## Scope

Audit of adapter output contracts in `doGenerate`/`doStream` against OpenCode run-mode finalization expectations.

## Expected Contract (Run Mode)

- The terminal answer path must emit a single final completion signal.
- Completion metadata must have a valid normalized finish reason.
- Usage totals must be explicit numeric totals (`input`, `output`, `total`) without ambiguous/null values.
- Stream mode must always emit exactly one terminal `finish` event and close.

## Mismatch Found Before This Change

1. `finishReason` mapping was permissive and under-specified:
- Unknown/ACP-specific stop reasons were collapsed implicitly without an explicit normalization table.
- This made run-loop termination reasoning opaque when upstream reasons varied.

2. Usage normalization accepted loosely shaped values but did not sanitize numeric strings/invalid values strictly:
- Non-number totals could silently fall back, and normalization intent was not explicit.
- This could produce inconsistent contract surfaces between ACP responses.

3. Stream finalization correctness was not explicitly guarded by integration loop checks:
- `doStream` emitted a finish event, but there was no bounded `opencode run` guard to fail fast on regressions.
- Result: potential loops were not caught by deterministic automated checks.

## Resolution Strategy

- Implement strict finish-reason normalization and token-total sanitation in AI SDK mapping.
- Add focused unit coverage for missing usage, unknown stop reason, and empty text completion.
- Add a bounded `opencode run` integration scenario with timeout and event-count loop guard.
