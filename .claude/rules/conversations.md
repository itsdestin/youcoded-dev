---
paths:
  - "**/desktop/src/main/conversations/**"
  - "**/desktop/src/main/session-browser.ts"
  - "**/desktop/src/main/device-identity.ts"
  - "**/desktop/src/main/session-id-mapping.ts"
last_verified: 2026-12-21
verify:
  - path: youcoded/desktop/src/main/conversations/transcript-mirror.ts
    contains: "shrunk"
  - path: youcoded/desktop/src/main/conversations/store-core.ts
    contains: "mergeRecords"
  - path: youcoded/desktop/src/main/session-id-mapping.ts
    contains: "startup"
  - test: youcoded/desktop/tests/session-id-mapping.test.ts
  - test: youcoded/desktop/tests/session-browser.test.ts
  - path: youcoded/desktop/src/main/conversations/takeover.ts
  - path: youcoded/desktop/src/main/conversations/service.ts
    contains: "containedTranscriptPath"
  - path: youcoded/desktop/src/main/conversations/portable-model.ts
  - path: youcoded/desktop/src/main/session-browser.ts
    contains: "walkSlugParts"
  - path: youcoded/desktop/src/main/device-identity.ts
  - test: youcoded/desktop/tests/transcript-mirror.test.ts
  - test: youcoded/desktop/tests/conversation-store-core.test.ts
  - test: youcoded/desktop/tests/conversation-reconciler.test.ts
  - test: youcoded/desktop/tests/slug-path-resolution.test.ts
  - test: youcoded/desktop/tests/holder-takeover.test.ts
  - test: youcoded/desktop/tests/ipc-handlers.test.ts
  - test: youcoded/desktop/tests/takeover-dialog-copy.test.ts
---

# Conversation store, leases, resume identity

Records: `~/YouCoded/Personal/Conversations/<provider>/<id>.json` plus transcript mirrors; `antigravity/` stays local. Depth for every bullet: `youcoded/docs/conversations.md`. Android runs this backend.

## Store
- `sessionProvider` is required on every store call; materialize asserts the lane prefix.
- `lastUsedModel` is a `PortableModelRef`, never a local provider ULID; `isPlaceholderModelId` gates both writers; a subagent's event never writes it.
- Meta writes buffer while starting; await the write before broadcasting `SESSION_META_CHANGED`.
- Mirror-in is add/update only and shrink-guarded (CC deletion and `/clear` must not shrink the copy).
- `lastActive` is the transcript content timestamp, never mtime.
- `mergeRecords` converges (no positional merge).
- Record id and provider are a path-traversal boundary (reachable over remote WS); fire-and-forget writes `.catch()`.
- Materialize sweep and resume union skip LIVE sessions (renaming a transcript CC is appending to loses turns).
- The reconciler recovers the exact project key and skips symlinks.

## Leases and takeover
- Leases are Durable Object request/response, keyed on the per-install `deviceId`, never the device label or `getMachineIdentity()`.
- Materialize-on-end skips on timeout (overwriting an open inode is data loss).
- Takeover order: interrupt, flush, release, pushMoved, destroy, each step in try/catch.
- Never block a resume on a lease failure; filter `sessionIdMap` to live sessions.
- In `App.tsx`, `destroyedHandler` reads `movedSessionsRef.current`, not state.

## Identity and paths
- `sessionIdMap` remaps only on a `SessionStart` whose `source` is not `startup` (that is a foreign nested `claude`). Guard: `session-id-mapping.test.ts`.
- Name order: topic file, frozen index, first message, "Untitled". `SESSION_UUID_RE` gates record creation; seed `cleanupPeriodDays` 365 only when absent.
- `walkSlugParts` tries the LONGEST segment first (shortest resumes in `$HOME`); store-backed rows use `resolveLocalProject`.
