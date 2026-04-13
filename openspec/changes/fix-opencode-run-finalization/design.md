## Context

The current Qwen ACP provider can return valid text, but `opencode run` with the default `build` agent keeps creating additional steps instead of terminating after a completed answer. This indicates a contract mismatch between adapter completion semantics (`finishReason`, usage shape, and stream termination events) and OpenCode's run-loop expectations. The project also requires scenario-based validation tracking in `docs/spec-validation-matrix.md`, so run-mode behavior must be covered by explicit regression scenarios.

## Goals / Non-Goals

**Goals:**
- Define one canonical completion contract for the adapter that OpenCode run-loop accepts as terminal.
- Ensure a single user prompt in `opencode run` results in one bounded completion for terminal-answer cases.
- Add deterministic tests that detect re-step loops and fail fast when completion contract regresses.
- Update runbook/matrix guidance so post-apply validation includes this contract.

**Non-Goals:**
- Introducing consent/approval UX in this change.
- Redesigning agent policy logic inside OpenCode itself.
- Supporting advanced tool-calling workflows beyond no-consent MVP scope.

## Decisions

1. Enforce normalized completion envelope in provider output.
- Decision: emit a strict mapping for `finishReason`, `usage`, and stream finish events from ACP result into AI SDK/OpenCode shape.
- Rationale: minimizes ambiguity in run-loop termination heuristics and makes behavior testable.
- Alternatives considered:
  - Keep permissive/missing usage fields and rely on OpenCode defaults: rejected due to repeated loop behavior.
  - Patch OpenCode runtime: rejected for MVP scope and ownership boundary.

2. Add bounded run-mode integration checks.
- Decision: add an integration scenario that invokes `opencode run` and asserts bounded step count + process termination.
- Rationale: existing unit/integration tests validate adapter internals but do not prove end-to-end run-loop completion.
- Alternatives considered:
  - Manual-only validation: rejected because regressions are likely and hard to catch.

3. Make validation matrix the source of truth for scenario status.
- Decision: track finalization scenarios in `docs/spec-validation-matrix.md` with PASS/PARTIAL/BLOCKED/NOT_EVALUATED and evidence links.
- Rationale: aligns with project policy and simplifies regression triage.

## Risks / Trade-offs

- [Risk] OpenCode run-loop semantics may change across OpenCode versions. → Mitigation: pin acceptance scenario expectations per tested OpenCode version and document version in evidence.
- [Risk] Live `opencode run` tests are brittle in sandboxed CI or missing auth environments. → Mitigation: keep deterministic mocked tests mandatory; gate live checks with explicit preflight and `qwen auth` recovery instructions.
- [Risk] Forcing strict completion mapping may hide nuanced stop reasons from ACP. → Mitigation: map known reasons explicitly and preserve raw reason in debug logs for diagnosis.

## Migration Plan

1. Implement provider completion/usage normalization in one adapter module.
2. Add run-mode integration test harness with timeout and loop guard.
3. Update `docs/integration-validation-runbook.md` and `docs/spec-validation-matrix.md` scenario entries.
4. Execute regression sequence: `npm test`, `npm run test:integration`, `npm run smoke`, `npm run test:integration:live` (run `qwen auth` then rerun live if auth is missing/expired).
5. Rollback strategy: revert adapter completion mapping changes and disable new run-mode scenario if it causes widespread false positives, then re-iterate with stricter fixtures.

## Open Questions

- Should run-mode acceptance assert exact step count (=1) or allow a bounded small range (e.g., <=2) for future OpenCode minor behavior differences?
- Do we want a provider option flag to switch between strict and permissive completion mapping for debugging?
- Should live run-mode check be required in CI, or remain a manual/pre-release gate only?
