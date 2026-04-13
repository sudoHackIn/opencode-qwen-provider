## ADDED Requirements

### Requirement: OpenCode SHALL communicate with Qwen through ACP subprocess
The integration layer SHALL start and manage a `qwen --acp` subprocess and use ACP JSON-RPC over stdio as the only protocol for session and message exchange in MVP mode.

#### Scenario: Adapter starts ACP process successfully
- **WHEN** OpenCode initializes the Qwen MVP provider
- **THEN** the adapter starts `qwen --acp` and marks transport as ready for RPC calls

#### Scenario: Adapter rejects request when ACP process is unavailable
- **WHEN** a user message arrives and ACP transport is not available
- **THEN** the adapter returns a structured retriable error to OpenCode

### Requirement: Chat session mapping SHALL remain isolated per OpenCode chat
The adapter SHALL create a dedicated ACP session for each new OpenCode chat and SHALL reuse that ACP session only within the same chat lifecycle.

#### Scenario: New chat creates new ACP session
- **WHEN** OpenCode starts a new chat
- **THEN** the adapter creates a new ACP session identifier and stores mapping to the chat identifier

#### Scenario: Existing chat reuses ACP session
- **WHEN** a follow-up message is sent in the same OpenCode chat
- **THEN** the adapter sends the message to the mapped existing ACP session

#### Scenario: Reset chat invalidates old session mapping
- **WHEN** OpenCode resets or clears chat context
- **THEN** the adapter stops reusing the previous ACP session mapping for subsequent turns

### Requirement: Adapter SHALL stream assistant text responses into OpenCode format
The adapter SHALL map ACP text response events into the OpenCode streaming contract so users receive incremental assistant output.

#### Scenario: Text deltas are forwarded in order
- **WHEN** ACP emits ordered text chunks for a response
- **THEN** the adapter forwards ordered text delta parts to OpenCode without reordering

#### Scenario: Stream completion is signaled once
- **WHEN** ACP emits response completion for a turn
- **THEN** the adapter emits one terminal completion event for that OpenCode turn

### Requirement: MVP mode SHALL run without OpenCode consent gating
In MVP mode, the adapter SHALL not block message dispatch on OpenCode consent checks and SHALL process normal request/response flow without interactive approval UI.

#### Scenario: User message proceeds without consent prompt
- **WHEN** a standard chat message is sent through the MVP provider
- **THEN** the adapter dispatches it to ACP without requesting OpenCode consent

### Requirement: Adapter SHALL recover from process failure with explicit error signaling
The adapter SHALL detect ACP subprocess termination during active or future turns and SHALL attempt controlled restart for subsequent requests.

#### Scenario: Process exits during idle state
- **WHEN** ACP subprocess exits unexpectedly while no turn is in progress
- **THEN** the adapter restarts the subprocess before the next dispatch attempt

#### Scenario: Process exits during active turn
- **WHEN** ACP subprocess exits before the turn completes
- **THEN** the adapter returns a recoverable failure for the active turn and allows retry on a fresh transport
