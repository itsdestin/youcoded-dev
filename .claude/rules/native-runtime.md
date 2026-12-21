---
paths:
  # Split 2026-08-12: harness/{tools,injection,mcp,skills,search}/** moved to
  # harness-tools.md. `*` does not cross slashes, so `harness/*` = top-level
  # harness files only (harness-session, native-session-host, capability-profile, …).
  # Split 2026-08-12: harness/specialists/** moved to native-specialists.md
  # (rule-body budget) — content moved, glob moved with it, no duplication.
  - "**/desktop/src/main/harness/*"
  - "**/desktop/src/main/harness/prompts/**"
  - "**/desktop/src/main/providers/**"
  - "**/desktop/src/main/native-home.ts"
  - "**/desktop/src/renderer/components/native-send.ts"
last_verified: 2026-11-19
verify:
  # The floors under remembered grants (2026-09-23): a silent move of this check would
  # make the "Always-allow beats the deny list" line read as the whole story again.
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
# Multi-model native runtime (provider seam + sessions + local reliability)

`SessionProvider` is `'claude' | 'native' | 'shell'`; shell is a terminal, not AI. Every provider branch handles it. **Depth: `youcoded/docs/native-runtime.md`, `provider-dependencies.md`; siblings: `harness-tools.md`, `native-permissions.md`.**

## Provider seam (Phase 0) — guard: `ipc-channels.test.ts`
- **`'gemini'` is GONE**. **`native.supported` is the ONLY gate** — a boolean, not IPC; ON by default, kill switch `YOUCODED_NATIVE=0`; remote-shim's `native.supported` reads the host's `capabilities.nativeSessions` (false on an older computer or a kill-switched host).
- **`createSession` throws only for a fresh native session without a binding**; the native branch builds NO PTY worker — guard every `session.worker.X`.

## Native sessions (Plan A) — guards: `harness-session`/`native-session-host`/`native-send`/`native-home`
- **API keys: `safeStorage`-encrypted in `userData/native-secrets.json`, NEVER `~/.youcoded/`** (a `secretRef` only, no plaintext fallback); `~/.youcoded/` writes ride `NativeHome.mutateJson` (→ `mutateFileUnderLock`, THROWS on lock exhaustion).
- **`SessionStore` coalesces same-`partId` deltas; display-only payload-less `assistant-thinking` heartbeats are NEVER persisted; `session-error` IS saved (text capped at 2,000 chars, only text/errorCode/errorKind/usage) so a reopened chat keeps its red note, and history replay skips transient kinds (temporary, no-internet, sign-in expired).** Callers serialize per session; re-entrant `send()` throws.
- **`send()` never throws — synchronous `NativeSendResult`** (`'sent'|'queued'` FIFO-10 `|'failed'`, real reason); the queue drains ONLY on settle; **interrupt aborts the current turn only — the queue still drains**; `destroy()` order is load-bearing (destroy → append-chain → dispose → delete).
- **The native queue lives in the host, not any screen**: screens draw it from `session:live` and cancel via `native:queue-remove`; `native:*` shapes match on all transports (interrupt/retry fire-and-forget).
- **Native sends bypass PTY** (`native-send.ts`); content equals `buildOutgoingMessage(...).content`.

## Tool loop (`harness-session.ts`) — guards: `harness-session-loop`/`harness-history-rebuild`/`harness-sdk-toolcall-contract`/`permission-engine`
- **The emit surface is FROZEN** — new loop states map onto existing `TranscriptEventType`s.
- **Tool-call/result pairing holds EVERYWHERE** (driver, `rebuildHistory`, `fitToContext`) — a dangling tool_call bricks sessions.
- **An ask PAUSES the turn, not ends it** — no re-`send()` while open. **Carve-out: a HUMAN dismissal (broker `dismissed`) ENDS it.**
- **Permission precedence:** tool-layer guards never yield; the destructive deny-list is CONFIG — a remembered Always-allow beats it, never the three Bash floors (rm, secret paths, admin) beneath (`harness-tools.md`), which force an ask.

## M2 conversations/sync — guards: `ipc-handlers`/`holder-takeover`
- **Native sessions are Conversation Store rows** (rule `conversations.md`).
- **`quiesce(id)` is STRONGER teardown than `interrupt()`** — cross-device takeover only, never Stop. Its send refusal lasts until destroy (`endQuiesce` only for an aborted takeover).

## Local reliability (Plan C) — guards: `capability-profile`/`known-models`/`compaction` tests
- **CapabilityProfile NEVER branches on a model name** (`known-models.ts` is the ONLY modelId inspection); `supportsTools:false` → plain chat.
- **A local model's REAL context window is read (`/props`) + clamped, never guessed** — ONE number feeds tiering, compaction, StatusBar.
- **Near-limit compaction: one validated summary, never pruning.** Keep tool groups and accepted history; shorten only the summarizer's copy. **One exception (Destin, 2026-11-12):** when the next request cannot be sent at all and the model ANSWERED the summary request uselessly, the app's own stand-in (`standInSummary`) is committed the same way; never after a failed request, Stop or a model switch. The `compact-summary` line is the durable record — append, then adopt. Switches are fit-checked (`native:switch-model`).

## Stall watchdog & the park — guard: `harness-stall-watchdog.test.ts`
- **The park is a `return` that does NOT resolve the stall race** — stage 2 emits `{stalled:true}` and returns; nothing is torn down; a late chunk still continues the turn. That `return` IS the feature.
- **Check the park guard against the EXPRESSION, never prose.** `!isSpecialistChild && (sawFirstChunk || turnEverParked) && !willRetry`, `willRetry = !emittedAny && isFirstAttempt`. `willRetry` tests `emittedAny`, NOT `sawFirstChunk` — tool-argument fragments set only the latter, so a first-attempt tool-args stall auto-retries silently.
- **Clock 1 stays OUT OF SCOPE** — nothing streamed this attempt and the turn never parked → still ends in the prefill `StreamStallError`. `turnEverParked` is per-TURN (cleared at `send()` entry), so a post-park retry never dies on Clock 1.
- **A specialist child must NEVER park** — `SUBAGENT_DISPLAY_TYPES` excludes `assistant-thinking`, so a parked child shows no card, its `send()` never settles, and the parent's `Task` waits forever.
- **Retry erases in THREE places** — screen (`NATIVE_PARTS_DROPPED`, rule `chat-reducer.md`), disk (`SessionStore` discards the open part), model memory (`reportPartial('')`).
