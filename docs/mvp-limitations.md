# Qwen ACP MVP Limitations

- Consent policy is intentionally disabled (`noConsentMode=true`).
- The provider handles only baseline request/response turns.
- Unsupported ACP events are logged as warnings and ignored.
- Tool lifecycle is not fully mapped in this MVP.
- Session state is kept in memory and is reset on process restart.

