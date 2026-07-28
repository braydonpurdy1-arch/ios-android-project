# iOS AI Agent Security Blueprint (Online + Offline, Authorization-First)

## 1) Security Objectives
- No account/tool access without explicit user authorization.
- No plaintext credentials on device or server logs.
- Default-deny for all write/destructive actions.
- Short-lived sessions, revocable at any moment.
- Tamper-evident auditing for every sensitive action.

## 2) iOS Architecture (Secure by Default)
- App: Swift/SwiftUI (or Flutter iOS target).
- Local secure storage: Keychain + Secure Enclave keys.
- Local DB: SQLCipher/Realm encrypted.
- Auth: OAuth2 Authorization Code + PKCE.
- API: TLS-only, certificate pinning.
- Step-up auth: Face ID/Touch ID + signed approval challenge.
- Offline model (optional): Core ML / llama.cpp wrapper for local drafting only.

## 3) Identity & Session Security
- OAuth providers only (Google, Microsoft, GitHub, Apple).
- Access token TTL: 5–15 minutes.
- Refresh token rotation enabled (single-use refresh).
- Device-bound session:
  - Generate Secure Enclave keypair at first launch.
  - Register public key with backend.
  - Backend requires signature for high-risk approvals.
- Global “revoke all sessions” endpoint and UI button.

## 4) Keychain & Secure Enclave Requirements
- Store only:
  - refresh token (encrypted at rest by iOS)
  - device key identifier
  - minimal session metadata
- Keychain class:
  - `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`
- Secure Enclave:
  - ECDSA key for challenge signing.
- Never store:
  - provider passwords
  - long-lived API secrets
  - raw OAuth client secrets in app

## 5) Authorization Model (Critical)
- Policy engine enforced server-side.
- Action classes:
  - Read-only (summaries/listing): may be auto-allowed.
  - Write/External effects (send/post/push/pay/delete): always require explicit approval.
- Approval token constraints:
  - nonce
  - action + exact target binding
  - 30–90 sec expiry
  - single-use
  - cryptographic signature check

## 6) iOS Step-Up Flow
1. User requests sensitive action (e.g., send email).
2. Server returns challenge object.
3. App prompts Face ID/Touch ID.
4. App signs challenge using Secure Enclave key.
5. App sends signature + challenge back.
6. Server verifies signature + nonce + expiry.
7. If valid, action executes once; otherwise denied.

## 7) Network Security
- ATS strict mode:
  - disallow HTTP
  - TLS 1.2+ (prefer 1.3)
- Certificate pinning:
  - pin leaf/intermediate public key hashes
  - graceful rotation strategy with overlapping pins
- Request hardening:
  - idempotency keys for mutations
  - server-side replay detection
  - strict timeout + retry policy (no blind infinite retries)

## 8) App Hardening
- Jailbreak detection signals (risk score input, not sole trust gate):
  - suspicious writable system paths
  - dynamic library injection signals
  - debugger attached in production
- If high risk:
  - degrade to read-only mode
  - block sensitive actions
  - force re-auth
- Screen protections:
  - blur sensitive screens in app switcher
  - optional screenshot warning mode
- Clipboard hygiene:
  - never auto-copy secrets/tokens

## 9) Data Protection & Privacy
- Encrypt local DB with key from Keychain/Secure Enclave.
- Data minimization:
  - store summaries, not raw sensitive payloads where possible.
- Redaction:
  - strip tokens, emails, IDs from logs.
- Retention:
  - configurable TTL for memory/history.
- User controls:
  - export data
  - delete memory
  - disconnect connectors

## 10) Offline Mode (iOS Reality)
- iOS cannot run unrestricted always-on background compute.
- Offline mode should support:
  - local Q&A
  - drafting
  - queued intents
- On reconnect:
  - queued intents sync to server
  - sensitive intents still require approval before execution

## 11) Push & Background
- Use APNs (or Firebase wrapper) for event-driven wake.
- BackgroundTasks for limited refresh windows.
- Never perform unapproved write actions in background.
- Background jobs can prepare drafts/summaries only.

## 12) Threat Controls
- Token theft: short TTL + rotation + device binding.
- Replay: nonce + one-time approval token.
- Prompt injection from external content:
  - sanitize tool outputs
  - explicit tool allowlist
  - write actions require approval regardless of prompt.
- MITM: TLS pinning + strict cert validation.
- Malicious file inputs:
  - server-side AV scanning pipeline before parsing.

## 13) CI/CD Security Gates (iOS)
- SAST (SwiftLint + Semgrep/CodeQL)
- Dependency scanning (SPM/CocoaPods checks)
- Secret scanning (pre-commit + CI)
- Build signing checks
- Supply chain provenance (signed artifacts)

## 14) Incident Response
- One-tap “panic revoke” in app.
- Backend:
  - revoke refresh tokens
  - invalidate approvals
  - disable connectors
- Force app re-auth + key re-registration.

## 15) iOS Build Checklist
- [ ] PKCE OAuth completed
- [ ] Secure Enclave keypair generated + registered
- [ ] Step-up approval flow implemented
- [ ] Cert pinning enabled
- [ ] Local DB encrypted
- [ ] Jailbreak risk gating enabled
- [ ] Revoke-all flow tested
- [ ] Audit logs validated end-to-end
