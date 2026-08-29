# NovaCore

`NovaCore` is the provider-neutral foundation for the local-first Nova iPhone client.

Current implementation includes:

- `NovaGateway` orchestration entry point
- first-class `NovaSkill` registry
- local-first model router
- explicit model locality metadata
- EVE-aligned policy engine
- owner-approval contract for state-changing actions
- deny-by-default approval provider
- hard denial for safety-critical actions

## Local inference adapters

The package intentionally keeps model runtimes behind `NovaLanguageModel` so the host app can plug in:

1. Apple Foundation Models / Core AI
2. a packaged on-device model
3. llama.cpp + Metal
4. approved cloud providers

No cloud provider is required by `NovaCore` itself.

## Security invariant

A model never gets authority merely because it generated a tool call. `NovaGateway` evaluates the action first. State-changing actions require an approval provider, and the default provider always denies.

## Next iOS layer

The SwiftUI application should add:

- streaming chat UI
- speech recognition and Nova voice output
- model download/storage manager
- capability/thermal/memory checks
- Keychain + Secure Enclave identity
- Face ID approval provider
- encrypted structured memory
- App Intents / Shortcuts integration
- head-unit pairing
