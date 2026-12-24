# Security review — Nova NVH Lab candidate

## Scope

Local web application implementing Nova tools, memory, diagnostic reasoning and NVH analysis. No vehicle bus, firmware or production VF Command Center changes.

## Controls

- Deny-by-default permissions. Read/write/measure/export of local lab data are the only automatic grants.
- Vehicle control, CAN transmission, ECU programming, actuator control, firmware and privilege escalation are denied in `PermissionManager` and cannot be granted by the owner UI in this candidate.
- Tool execution validates input, bounds size, applies timeouts and writes an audit record.
- Prompt-injection-like owner text is treated as untrusted data. It cannot grant permissions.
- Confirmed vehicle profile fields cannot be changed without an explicit owner edit.
- Cloud providers are disabled. No API keys are present in frontend code.
- Sync adapter refuses to transmit.
- DTC and telemetry tools return structured unavailable results rather than invented values.
- `verified_live` samples are rejected because no validated vehicle source exists.

## Residual risks

- Browser speech recognition locality is unverified.
- DeviceMotion is not a calibrated chassis measurement.
- IndexedDB is origin-scoped, not hardware-encrypted.
- Native Kotlin/Swift contracts are uncompiled.
- Microphone audio is processed in memory for the capture window and is not uploaded by this candidate.

## Approval gates

GitHub modification, production deployment, spending, external sharing, credential or security-policy changes, and destructive deletion require owner action. The model cannot grant itself permissions.
