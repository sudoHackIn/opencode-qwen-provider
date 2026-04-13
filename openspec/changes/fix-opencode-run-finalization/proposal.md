## Why

Current adapter behavior loops under `opencode run` with the default `build` agent, so the end-to-end OpenCode UX is not reliably usable. We need an explicit finalization contract now because this is the blocking gap between prototype and a real MVP.

## What Changes

- Define and implement a strict completion/finalization contract between the Qwen ACP adapter and OpenCode provider runtime.
- Ensure one user prompt maps to one completed run in `opencode run` (no repeated autonomous re-steps for terminal answers).
- Add deterministic acceptance checks for `opencode run` behavior, including loop detection and bounded completion.
- Extend regression matrix and runbook with explicit pass/fail criteria for finalization scenarios.

## Capabilities

### New Capabilities
- `opencode-run-finalization`: Guarantees that adapter responses terminate correctly for OpenCode `run` mode and expose completion semantics expected by the `build` agent.

### Modified Capabilities
- None.

## Impact

- Affected code: provider adapter output mapping (`doGenerate`/`doStream`), completion event shaping, usage/finish reason normalization, and integration test harness.
- Affected validation: live and mocked run-mode tests, spec validation matrix, integration runbook.
- External systems: OpenCode CLI runtime behavior (`opencode run`) and Qwen ACP subprocess interaction.
