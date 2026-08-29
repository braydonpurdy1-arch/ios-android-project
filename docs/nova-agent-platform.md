# Nova Agent Platform — Local-First Architecture

This document locks the Henry/OpenClaw-inspired concepts into NovaForge without copying Henry's UI, branding, code, or proprietary assets.

## Control plane

`NovaGateway` is the single entry point for user intents. It coordinates model routing, skills, isolated specialist agents, memory, policy checks, approvals, and tool/device capabilities.

Flow:

1. User speaks or types to Nova.
2. Gateway classifies the intent.
3. A first-class Nova Skill is selected.
4. EVE policy evaluates the requested action.
5. Read-only work may proceed automatically.
6. State-changing work requires explicit owner approval.
7. Safety-critical vehicle actions are denied by default.
8. The model router selects an on-device or cloud provider.
9. A specialist agent executes in an isolated context.
10. Results and approved actions are recorded in an audit trail.

## First-class Nova Skills

Each skill has:

- stable identifier and version
- trigger/intents
- input/output contract
- required model capabilities
- required tools/device capabilities
- risk classification
- approval requirement
- memory scopes it may read/write
- audit metadata

Skills are registered with the gateway rather than embedded in one large assistant prompt.

## Isolated specialist agents

Initial roles:

- Core Assistant
- Vehicle Diagnostics
- Development / GitHub
- Research
- Security / EVE
- Navigation
- Media
- Device
- Memory
- NovaForge Image Studios

Agents receive only the context and tools required for their job. Parallel execution is permitted only for independent, non-conflicting read-only work.

## Model routing

Nova uses a provider-neutral `NovaLanguageModel` contract. The router may select:

- Apple Foundation Models / Core AI when supported
- packaged on-device models
- llama.cpp-compatible local models
- OpenAI
- Gemini
- Claude
- other approved providers

Local inference is preferred for privacy-sensitive or offline requests when the device has sufficient capability. Cloud escalation must be explicit in the UI when data would leave the device.

## iPhone local AI

The iPhone client is a local-first Nova node, not merely a remote-control UI.

Primary runtime strategy:

1. Use Apple's Foundation Models / Core AI APIs where the device and OS support them.
2. Support a packaged quantized local model through a provider adapter for devices that do not expose Apple's system model.
3. Keep a llama.cpp/Metal adapter as a portable fallback path.
4. Route large or specialist jobs to approved cloud providers only when local capability is insufficient or the user chooses it.

The host app will expose a clean model capability check instead of hard-coding assumptions about particular iPhone models.

## Memory

Memory is partitioned into domains:

- identity
- preferences
- vehicle
- projects
- skills
- devices
- conversations
- temporary session

Each skill/agent receives an allowlist of memory domains. Sensitive memory is encrypted and user-removable.

## Approval and safety

EVE remains authoritative for action policy:

- read-only: may auto-allow
- state-changing/external side effect: owner approval required
- safety-critical vehicle control, ECU flashing, immobilizer manipulation, unsafe CAN writes, and actuator control: deny by default

Approval must bind to the exact action and target. No generic approval may be reused for a different mutation.

## Setup UX

Nova adopts Henry's strong setup principles without cloning its interface:

- capability cards
- obvious enabled/disabled state
- progressive disclosure
- one primary action per step
- permissions requested only when needed
- explicit local/cloud model status
- visible owner-approval policy

## Implementation stages

### Stage 1 — foundation (this branch)

- Swift package with gateway abstractions
- skill registry
- model-provider abstraction
- policy engine
- approval contract

### Stage 2 — iPhone runtime

- SwiftUI host application
- local model adapter
- streaming generation
- speech input/output
- encrypted memory store
- Face ID approval flow

### Stage 3 — agent/device integration

- isolated specialist sessions
- App Intents / Shortcuts integration
- GitHub and other approved connectors
- push/background coordination
- NovaForge head-unit pairing

### Stage 4 — production hardening

- model benchmarking and thermal controls
- prompt-injection containment
- signed skill manifests
- audit integrity
- CI security gates
- App Store privacy manifest and entitlement review
