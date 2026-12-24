# Acceptance test map

| Requirement | Test |
| --- | --- |
| Task routing | `tests/orchestrator-security.test.ts` |
| Actual tool invocation | diagnostic turn test |
| Diagnostic calculations | `tests/calculations.test.ts` |
| Missing data / no fabricated DTCs | `tests/tools.test.ts` |
| Stale telemetry | `tests/tools.test.ts` |
| Persistent memory | `tests/indexeddb.test.ts` |
| Diagnostic cases | `tests/memory-diagnostics.test.ts` |
| Learning progress | `tests/memory-diagnostics.test.ts` |
| Permission enforcement / CAN deny | `tests/tools.test.ts` |
| Approval gates | orchestrator GitHub/deploy test |
| Invalid inputs / timeouts | `tests/tools.test.ts` |
| Prompt injection | orchestrator security test |
| Export / delete | memory test |
| Offline core | tools run without network providers |
| Microphone denial | UI reports capture errors; physical denial depends on the browser |
