# Android AI Agent Security Blueprint (Online + Offline, Authorization-First)

## 1) Security Objectives
- Nothing accesses accounts/credentials without explicit user authorization.
- No plaintext secrets at rest.
- Default-deny for write/destructive operations.
- Device integrity affects permissions.
- Full auditable history of sensitive actions.

## 2) Android Architecture
- App: Kotlin (or Flutter Android target).
- Secure storage: Android Keystore (StrongBox if available).
- Local DB: SQLCipher/Room encrypted.
- Auth: OAuth2 + PKCE.
- API security: TLS + certificate pinning.
- Step-up auth: BiometricPrompt + signed challenge response.
- Offline model: on-device quantized model (llama.cpp/NNAPI path) for local-only tasks.

## 3) Identity & Sessions
- Access token: 5–15 min.
- Refresh token rotation with reuse detection.
- Device registration:
  - generate keypair in Keystore (hardware-backed preferred)
  - upload public key to backend
- High-risk action requires challenge signature from device key.
- Session management screen with per-device revoke.

## 4) Keystore Requirements
- Key properties:
  - purpose: sign/verify
  - user authentication required for sensitive signing
  - invalidated on biometric enrollment changes (if desired policy)
- Store:
  - refresh token encrypted
  - device key alias
  - minimum metadata
- Never store:
  - provider credentials
  - hardcoded secrets in APK

## 5) Authorization & Approval Model
- Server policy engine is source of truth.
- Write actions require explicit approval every time.
- Approval artifacts:
  - nonce
  - action/target binding
  - short expiry
  - single-use
  - signature required
- Read actions can be auto-approved by policy.

## 6) Step-Up Authentication Flow (Android)
1. User initiates sensitive action.
2. Backend creates challenge.
3. App prompts BiometricPrompt.
4. App signs challenge via Keystore key.
5. Backend verifies signature, expiry, nonce.
6. Execute one-time authorized action only.

## 7) Integrity & Root Risk
- Use Play Integrity API signals:
  - app integrity
  - device integrity
  - account licensing
- Root/emulator/hooking detection signals:
  - su binaries, writable system partitions, known hook frameworks
- On failed integrity policy:
  - block high-risk operations
  - switch to read-only mode
  - require re-verification

## 8) Network Security
- Enforce HTTPS only.
- Network Security Config with cert pinning.
- Strict hostname verification.
- Idempotency keys on mutation endpoints.
- Replay resistance:
  - nonce + server-side dedupe window.

## 9) Local Data Security
- EncryptedSharedPreferences for small secret metadata.
- SQLCipher/Room encryption for cached content.
- PII minimization:
  - avoid storing raw third-party message bodies when possible.
- Local retention policy + user delete controls.

## 10) Offline Mode
- Offline capability:
  - draft, summarize, local note reasoning
- No unapproved external writes offline.
- Queue pending actions with local IDs.
- On reconnect:
  - sync queue
  - request user approval for sensitive actions before execution.

## 11) Background Execution Reality
- Foreground service can run longer, but OEM battery policies may stop it.
- For true permanence: keep primary agent in cloud.
- Mobile app receives push alerts and handles approvals.

## 12) Threat Controls
- Token theft: rotation + short TTL + device bound sessions.
- Prompt injection: sanitize tool output; approval-required writes.
- Malicious file ingestion: server-side AV before parsing.
- MITM: pinning + TLS.
- Replay attacks: nonce + one-time approval + short expiry.

## 13) CI/CD Security Gates (Android)
- SAST (Detekt + Semgrep/CodeQL)
- Dependency scanning (Gradle/SBOM)
- Secret scanning
- APK signing verification in CI
- Container + IaC scans for backend infra

## 14) Incident Response
- Panic revoke:
  - invalidate sessions/tokens
  - revoke connector grants
  - disable high-risk policy group
- Alerting:
  - unusual location/device
  - repeated failed approval signatures
- Forced re-auth after incident.

## 15) Android Build Checklist
- [ ] PKCE OAuth implemented
- [ ] Keystore hardware-backed key registered
- [ ] Biometric step-up flow enforced
- [ ] Play Integrity gating active
- [ ] Cert pinning enabled
- [ ] Local DB encrypted
- [ ] Revoke-all tested
- [ ] Audit log integrity validated
