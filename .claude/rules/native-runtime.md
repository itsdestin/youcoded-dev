---
paths:
  - "**/desktop/src/main/harness/*"
  - "**/desktop/src/main/harness/prompts/**"
  - "**/desktop/src/main/providers/**"
  - "**/desktop/src/main/native-home.ts"
  - "**/desktop/src/renderer/components/native-send.ts"
last_verified: 2026-12-21
verify:
  - path: youcoded/desktop/src/main/harness/harness-session.ts
    contains: "floorStop && configured.action !== 'deny'"
  - path: youcoded/desktop/src/main/harness/native-session-host.ts
    contains: "endQuiesce"
  - test: youcoded/desktop/tests/harness-compaction.test.ts
  - test: youcoded/desktop/tests/native-switch-model.test.ts
  - path: youcoded/desktop/src/main/harness/harness-session.ts
  - path: youcoded/desktop/src/main/harness/harness-session.ts
    contains: "sawFirstChunk .. this.turnEverParked. && !willRetry"
  - path: youcoded/desktop/src/main/harness/harness-session.ts
    contains: "const willRetry = !emittedAny && isFirstAttempt"
  - path: youcoded/desktop/src/main/harness/session-store.ts
    contains: "dropPart"
  - path: youcoded/desktop/src/main/harness/native-session-host.ts
    contains: "quiesce"
  - path: youcoded/desktop/src/main/harness/native-session-host.ts
    contains: "SUBAGENT_DISPLAY_TYPES"
  - path: youcoded/desktop/src/main/session-namer.ts
  - path: youcoded/desktop/src/main/conversations/portable-model.ts
  - path: youcoded/desktop/src/renderer/components/model/ModelPicker.tsx
  - path: youcoded/desktop/src/main/providers/provider-registry.ts
  - path: youcoded/desktop/src/main/native-home.ts
    contains: "mutateFileUnderLock"
  - path: youcoded/desktop/src/main/harness/wire-adapter.ts
    contains: "adaptForWire"
  - path: youcoded/desktop/src/main/harness/image-support.ts
  - path: youcoded/desktop/src/main/harness/message-size.ts
  - path: youcoded/desktop/src/main/harness/capability-profile.ts
    contains: "exposeSkillCatalog"
  - test: youcoded/desktop/tests/wire-adapter.test.ts
  - test: youcoded/desktop/tests/harness-session.test.ts
  - test: youcoded/desktop/tests/native-session-host.test.ts
  - test: youcoded/desktop/tests/native-send.test.ts
  - test: youcoded/desktop/tests/native-home.test.ts
  - test: youcoded/desktop/tests/session-namer.test.ts
  - test: youcoded/desktop/tests/provider-registry.test.ts
  - test: youcoded/desktop/tests/ipc-channels.test.ts
  - test: youcoded/desktop/tests/permission-engine.test.ts
  - test: youcoded/desktop/tests/harness-session-loop.test.ts
  - test: youcoded/desktop/tests/harness-history-rebuild.test.ts
  - test: youcoded/desktop/tests/harness-sdk-toolcall-contract.test.ts
  - test: youcoded/desktop/tests/prefill-lifecycle.test.ts
  - test: youcoded/desktop/tests/prefill-watchdog.test.ts
  - test: youcoded/desktop/tests/harness-stall-watchdog.test.ts
  - test: youcoded/desktop/tests/archive-boundary.test.ts
---

# Native runtime: providers, sessions, tool loop

`SessionProvider` includes `'shell'` (a terminal) and `'antigravity'` (outside this harness: `youcoded/docs/antigravity.md`); every provider branch names each. Depth: `youcoded/docs/native-runtime.md`, `provider-dependencies.md`. Tools: `harness-tools.md`; grants: `native-permissions.md`; rows: `conversations.md`.

## Providers and sessions
- `native.supported` is the only gate (kill switch `YOUCODED_NATIVE=0`; a phone reads `capabilities.nativeSessions`). Native sessions build no PTY worker: guard `session.worker.X`.
- API keys are `safeStorage`-encrypted in `userData/native-secrets.json`, never `~/.youcoded/` (`secretRef` only). Writes there use `NativeHome.mutateJson` (throws on lock exhaustion).
- `send()` never throws; it returns `'sent'|'queued'` (FIFO 10) `|'failed'`. Interrupt aborts the current turn only; the queue drains. `destroy()` order is load-bearing. The queue lives in the host and screens cancel with `native:queue-remove`.

## Tool loop (`harness-session.ts`)
- The emit surface is frozen: new states map onto existing `TranscriptEventType`s.
- Tool call/result pairing holds everywhere (driver, `rebuildHistory`, `fitToContext`) or the session bricks.
- An ask pauses the turn; only a human dismissal ends it.
- Remembered Always-allow beats the deny-list but never the three Bash floors (rm, secret paths, admin).
- `quiesce()` is for cross-device takeover only, never Stop.

## Local reliability
- `CapabilityProfile` never branches on a model name (`known-models.ts` alone inspects ids). The context window is read from `/props`, never guessed.
- Near-limit compaction writes one validated summary and never prunes; append the `compact-summary` line, then adopt. The only stand-in (`standInSummary`) is for a request that cannot be sent at all and got a useless answer; never after a failed request, Stop or a model switch.

## Stall watchdog and park (guard `harness-stall-watchdog.test.ts`)
- The park is a `return` that does NOT resolve the stall race; a late chunk still continues the turn.
- Guard expression: `!isSpecialistChild && (sawFirstChunk || turnEverParked) && !willRetry`, with `willRetry = !emittedAny && isFirstAttempt` (`emittedAny`, not `sawFirstChunk`).
- A turn that streamed nothing and never parked still fails with `StreamStallError`. A specialist child must never park (its parent would wait forever).
- Retry erases screen, disk and model memory.
