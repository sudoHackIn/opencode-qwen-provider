## ADDED Requirements

### Requirement: Run mode SHALL terminate after completed provider response
For no-consent MVP terminal-answer prompts, the adapter SHALL emit completion semantics that cause `opencode run` to terminate without autonomous repeated re-steps for the same prompt.

#### Scenario: Single-turn terminal response
- **WHEN** a user runs `opencode run` with a terminal-answer prompt against `qwen-acp/acp-mvp`
- **THEN** the run SHALL emit one bounded completion and stop without indefinite additional steps

### Requirement: Adapter SHALL provide normalized completion metadata
The adapter SHALL output normalized `finishReason` and token usage metadata in the shape expected by OpenCode runtime contracts.

#### Scenario: Completion metadata emitted
- **WHEN** the adapter returns a completed text response
- **THEN** emitted completion metadata SHALL include a valid finish reason and non-ambiguous usage totals

### Requirement: Regression checks SHALL detect run-loop regressions
The project SHALL include an automated integration scenario that fails when run-mode completion loops beyond a bounded threshold.

#### Scenario: Loop detection guard
- **WHEN** adapter output causes repeated run steps for one prompt beyond the defined bound
- **THEN** the integration check SHALL fail and mark the finalization scenario as not passing

### Requirement: Validation matrix SHALL track finalization scenario status
Spec-related finalization scenarios SHALL be recorded in `docs/spec-validation-matrix.md` with explicit status and evidence.

#### Scenario: Scenario status recorded
- **WHEN** regression checks are executed after implementation
- **THEN** the matrix SHALL be updated with PASS/PARTIAL/BLOCKED/NOT_EVALUATED status and command evidence for each finalization scenario
