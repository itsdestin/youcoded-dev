---
status: active
---
# cc-sessions review (youcoded master c8f6295d4, read-only)

Paths are under `youcoded/desktop/src/` unless noted. Line numbers checked today.

## Verdict
The live path (PTY worker, one line parser, hooks) is sound. The weak spots are the edges: close/resume teardown is spread over several owners with known holes, and the message queue has failure states that never recover, so it can stop a chat from sending. There is real dead code (two request channels no screen calls) and a set of hand-written copies inside the MCP server strings. Old-Claude-Code tolerance code is small and mostly fail-open safety, not worth a campaign. A third of this area's lines are comments, many of them history.

## The four questions
**How many modules parse Claude transcripts? Ten.** Only the first is "the" parser.

| # | Reader | What differs |
|---|---|---|
| 1 | `main/transcript-watcher.ts` `parseTranscriptLine` | Full event parse. Reused by the page reader, subagent watcher and chatsearch page reads. |
| 2 | `main/session-browser.ts` `readSessionTranscriptMeta` | 64KB tail + 256KB head for time, model, branch, first-prompt title; own "real prompt" test, skips `<` text, joins with space. |
| 3 | `main/session-browser.ts:830` `loadHistory` | Whole-file read, `end_turn` only, no tag stripping. Dead (finding 1). |
| 4 | `main/transcript-utils.ts` `readTranscriptMeta` | Looks for `costInfo`/`context_window`, which appear to be status-line fields, not transcript fields. Dead (finding 1). |
| 5 | `main/transcript-cwd.ts` | cwd only. |
| 6 | `main/claude-queue-evidence.ts` | Streams every project's file looking for one uuid. |
| 7 | `main/conversations/slug-repair.ts` | uuid and content-hash sets (one-time repair, sync reads). |
| 8 | `main/chatsearch-index/index-core.ts` | User turns only; `isRealUserTurn`/`userTurnText`, joins with `\n`. |
| 9 | `main/chatsearch-index/transcript-reader.ts` | Head check for sidechain files. |
| 10 | `main/workflow-watcher.ts` `latestActionOf` | Last action of an agent file, plus `journal.jsonl`. |

The Kotlin duplicate parsers are gone (old item D9 is done), and so is W5.

**Old Claude Code compatibility.** The app installs the self-updating CC (this machine: 2.1.354), so very old versions are near nil. Found: hook owner gate passes when there is no `_claude_pid` (`main/hook-relay.ts:60-70`), session mapping adopts when `source` is absent (`main/session-id-mapping.ts`), legacy spinner regex (`shared/attention-classifier.ts:100`), unboxed-dialog 15-line window (`shared/ink-select-parser.ts:745`, also serves test screens), queue checkouts without an epoch. Together perhaps 30 lines; all fail safe. Recommend leaving them. **Keep** the typed-terminal send fallback: iPhone/older hosts and `YOUCODED_CC_MODS=0` use it. The opposite risk is bigger: `supportsClaudeControlVersion` (`main/session-manager.ts:159`) matches only `2.1.x`, so CC 2.2 or 3.0 would silently turn off controls and the queue.

**Close/resume races.** Findings 3, 5, 6.

**Is the queue proportionate?** Not for what it does today. About 1,950 lines in `main/claude-queue*` (wc), plus roughly 640 in the control bridge files (shared with other controls) and roughly 700 renderer lines, to hold messages while Claude is busy. The exactly-once delivery design is coherent, but its cautious "stay blocked until certain" states have no way out (finding 2). Fix the exits before shrinking anything. A smaller design (memory-only queue) would change what survives a restart, so that is Destin's call; I do not recommend deciding it from this review.

## Findings (biggest first)

### cc-sessions-1: two request channels nothing calls (`session:history`, `transcript:read-meta`)
- kind: reduce
- where: `main/session-browser.ts:830-891`, `main/ipc/session.ts:387-417` and `:662`, `main/transcript-utils.ts` (72 lines, whole file), `main/preload.ts:1161,1534`, `renderer/remote-shim.ts:2382,2716`, `shared/backend-contract.ts:1117,1215`, `shared/session-channel-types.ts:44`, mock shim.
- today: both are wired through preload, phone shim and contract and answer requests. No renderer code calls either; chat history loads through `transcript:page`.
- simpler: delete both. `HistoryMessage` type goes too.
- net: about -180 source (counted ranges: loadHistory 63, transcript-utils 72, channels about 30, bridge/type lines about 15) and about -190 test lines (estimate: history and read-meta blocks in `tests/remote-server.test.ts:1504-1720`).
- could break: a phone page older than the host calling them. Disproof: `git grep` at tag v1.3.0 shows only a type mention in `useIpc.ts`, no call; the Kotlin handlers that existed then are gone; `rg` over desktop/src, app/src/main, scripts finds only wiring. `main-blocking-calls.test.ts:110` and `silent-catch-baseline.json` name them and need editing.
- user notices: nothing.
- why it is there: predates paged history (912a8d848, 730ca575b).
- confidence: high.

### cc-sessions-2: the queue has states it can never leave (carried: review 2026-11-18, deep-queue)
- kind: reliability
- today, verified in current code:
  - a Clear that is not confirmed leaves the journal in `phase:'executing'`. Retrying throws "already started" (`main/claude-queue.ts:384`), resume/prioritise throw "Clear is still frozen" (`:256,261`), and nothing resets `b.clearId` (`main/claude-queue-runtime.ts:311-316`). The bridge also memoises the failed result per clearId (`main/claude-control-bridge.ts:179-190`). A later non-Clear conversation change returns early (`runtime:236`). Recovery exists only if Claude really did clear.
  - `store.load()` throws on any one unreadable journal or on the 129th (`main/claude-queue-store.ts:98,105`); no quarantine, so every Claude chat fails to restore. Atomic writes make corruption unlikely; the cap is the realistic trigger, because journals holding leftover items never retire.
  - restore drops `immediate`/`pauseBypass` but keeps an item's `checkout` (`main/claude-queue.ts:95`), so an item being edited at quit can block the queue.
  - copies in `userData/queue-files` are never deleted (only writer: `main/claude-queue-attachments.ts:14`; no remover found).
- simpler: on unconfirmed Clear return the journal to `frozen` (or drop `clear`, stay paused); skip and set aside a bad journal; clear checkouts in restore; delete files with their item.
- net: about +30.
- could break: returning to `frozen` must not allow a second real `/clear` while the first is still in flight.
- user notices: a chat that refuses every send would recover.
- disproof: read every `r.clear` write in `claude-queue.ts`; checked whether the hook-driven rebind rescues it (only on a real clear). Not reproduced by running.
- confidence: medium-high.

### cc-sessions-3: a hook that arrives after close rebuilds the closed session's watchers (carried: review 2026-11-18, deep-session)
- kind: reliability
- where: `main/ipc-handlers.ts:2055-2118`, `:2215`; `main/hook-relay.ts:290`.
- today: close deletes `sessionIdMap`; a late non-SessionStart or SessionEnd hook then finds `current === undefined`, resolves to "adopt" (`main/session-id-mapping.ts:32`), writes the map and calls `startWatching` **before** checking the session exists (`:2115` vs `:2118`). `destroySession` emits exit before the worker has killed Claude, so late hooks are the normal order.
- simpler: `if (!sessionManager.getSession(desktopId)) return;` before the mapping block.
- net: +2.
- could break: a hook that legitimately precedes the session entry; `createSession` sets the entry before spawn, so none should.
- user notices: nothing (leaked watcher/poll per closed chat).
- disproof: the relay's session gate covers only permission requests; `startWatching` guards only duplicates.
- confidence: medium-high.

Related, same area (carried: deep-session, still open):
- `ipc-handlers.ts:2175` reads `getSession(id)?.provider` after `destroySession` already deleted the entry, so `isNative` is false there; the IPC close compensates at `:953`, but the window-close path (`main.ts` direct `destroySession`) skips `handoffAttempts.ended`, `pageSources.forget` and `resumePageBoundaries.delete`. A `SessionCleanup` registry now exists (`session-cleanup.ts`, R-4) and is the obvious home for these; only tests sign up to it today.
- Closing a Claude chat and resuming it at once: `resumeAdmission.markExit(claudeId, stop)` gets `nativeHost.destroy`, a no-op for Claude, so it settles at once while the old `claude` may still be flushing the same file (`destroySession` sends `kill` and disconnects, no wait).

### cc-sessions-4: MCP servers written as strings re-implement app code
- kind: reduce / agent-friction
- where: `main/claude-code-doc-comments-mcp.ts` (1145), `-pages-mcp.ts` (362), `assistant-browser/claude-code-browser-mcp.ts` (329), `main/claude-code-mcp.ts` (259).
- today: four hand-written JSON-RPC loops inside `String.raw`; 13 functions in the doc-comments string share names with `doc-comments/doc-comments-store.ts` and are hand-copied; the file lock from `artifacts/cas-write.ts` is copied into two strings. No type check or lint reaches inside them.
- simpler: write real `.ts` servers importing the store and lock, bundle each to one file at build.
- net: about -300 (estimate: 206 lines of same-named functions counted in doc-comments, plus two lock copies of about 40; minus a small build script).
- could break: packaging/asar, headless and Android (which runs the desktop backend) must ship the bundled files. There is no bundler step today.
- user notices: nothing.
- why: stated at `claude-code-mcp.ts:20-22`, to avoid a packaging step.
- disproof: no second Android copy exists to keep in step (`find app -name '*mcp*.js'` empty).
- confidence: medium.

### cc-sessions-5: the transcript watcher can emit after it was stopped
- kind: reliability
- where: `main/transcript-watcher.ts:1071` (`readNewLinesOnce`), `:1024` (`cleanupSession`).
- today: the read holds `session` across several awaits and emits with no stopped check. After `/clear` the watcher is restarted under the same desktop id, so an in-flight old read can deliver old-conversation lines into the new one. `subagent-watcher.ts` has exactly this guard.
- simpler: a `stopped` flag set in `cleanupSession`, checked after each await.
- net: +5. user notices: nothing normally; possibly a stray old line after clear.
- disproof: checked listeners are keyed by desktop id only. Window is milliseconds; not reproduced.
- confidence: medium (code), low (frequency).

### cc-sessions-6: four teardown copies in session-manager, one different
- kind: reliability / reduce
- where: `main/session-manager.ts:532-543, 640-651, 684-693, 791-802`.
- today: worker error, exit message, process exit and destroy each do status/delete/emit/close by hand. `destroySession` deletes **before** emitting; the others that emit while the entry exists behave differently for any listener that asks `getSession` (this caused the `isNative` bug above). The error path also skips `session-stopped` and the command-fallback timer clear.
- simpler: one `finalize(id, code)` that emits, runs the registry, then deletes.
- net: about -20 (estimate from the four blocks).
- could break: listeners that rely on the entry being gone during `destroySession`; check all ten `session-exit` subscriptions.
- confidence: medium.

### cc-sessions-7: background "/reload-plugins" can vanish or land too early
- kind: reliability
- where: `main/session-manager.ts:964-978`.
- today: checks only the pop-up gate and `inputBlocked`, not `info.awaitingStart`, and ignores `sendInput` returning false (PTY not ready), so it is silently dropped for a just-opened chat.
- simpler: treat `awaitingStart`/false as "retry". net: +2.
- user notices: a newly installed skill missing from a chat that was starting.
- confidence: medium.

### cc-sessions-8: the same user-text rules copied between readers
- kind: reduce / agent-friction
- where: readers 2, 3, 8 in the table; byte-tail loops in `transcript-watcher.ts` and `subagent-watcher.ts`.
- today: "is this a real user prompt, what is its text" is hand-written in three places (`session-browser.ts:401` says "Same gate as loadHistory"); two copies of the stat/read/carry/split loop with a 1MiB cap.
- simpler: title scan imports `isRealUserTurn`/`userTurnText` from `index-core`; one tail-reader helper.
- net: about -50 after finding 1 (estimate). Keep the deliberate difference documented at `index-core.ts:74`.
- confidence: medium. Partly new; related to old simplification items on parsers.

### cc-sessions-9: unsupported or unknown CC version is cached for the whole app run
- kind: reliability
- where: `main/session-manager.ts:730`, `:159`.
- today: `this.controlSupport ??= detect().catch(() => false)`: one 5s timeout at a busy boot turns off controls and queue until restart; and only `2.1.x` is accepted.
- simpler: do not cache a failure; accept `>= 2.1.300` numerically (or deliberately decide 2.2 needs a new check).
- net: about 0. user notices: queue present where it silently was not.
- confidence: high on behaviour, low on how often.

## Checked and dropped
- Topic watcher ignores a fresh read on start: false, `attachTopicWatch` registers synchronously before the read resolves.
- A saved queue send with an old epoch blocks sending for good: different drafts go out fresh, and `settleSavedQueueSends` returns it to the box; only an immediate identical retry is refused.
- `scan-cache.ts` not flushed at quit: deliberate, it is only a cache.
- `claude-settings.ts` multiple writers: fixed (old D5/W4/D6).
- Android copies of the MCP scripts drifting: no copies exist.
- `transcript:replay`/`getHistory` path: already removed (old W5).
- Line-limit comments: only `ipc-handlers.ts:592` in this area (stale).
- `simulateEvent` on HookRelay: test-only, 5 lines, not worth it.
- PTY spawn leaking parent CC variables: handled and well explained in `pty-worker.js:508-535`.

## Comments
Comment lines are about 30% of 12 main files here (2268 of 7466, counted by line prefix). From well over 40 read beside code, rough judgement, not a tally: keep 50%, shorten 35%, delete 12%, wrong or misplaced 3%.

Keep:
- `pty-worker.js` signal kill reported as exit 0 (node-pty quirk).
- `session-manager.ts:969-971` why the screen verdict also blocks `/reload-plugins`.
- `session-browser.ts` R1 cache: why only the R1 answer is cached and fallbacks run live.

Shorten:
- `session-browser.ts` R1/`resolveSlugToPath` blocks: history, dates and timings around a 2-line rule.
- "WHY (R-4): the registry runs right after the exit event on every exit path", repeated four times in `session-manager.ts`.
- `pty-worker.js` input-strategy essay: keep the four ConPTY/Ink facts, drop the narrative.

Delete:
- `transcript-watcher.ts:747-748` "Replaces the old build-an-array prune".
- `transcript-watcher.ts:923-926` what was removed and when.
- `session-browser.ts:51,128` "this ran on readFileSync before" notes ("WHY (perf/main-thread-async-reads, Task 2)").

Wrong or misplaced:
- `claude-code-mcp.ts:29` "byte-identical to the Android asset" contradicts `:23` ("there is no second copy").
- `claude-code-doc-comments-mcp.ts:126-127` "a future Android asset (T9c)".
- `transcript-watcher.ts:745-752`: the dedup comment sits above `turnUsage`, not the dedup sets.

## Features that may cost more than they are worth
Durability of the message queue across restarts and devices (journals, leases, attachment copies). Dropping it would lose: queued messages after an app restart or crash. Not recommended without fixing finding 2 first and Destin's say.

## Coverage
- Fully: session-manager, hook-relay, scan-cache, claude-code-mcp, claude-queue (main, store, runtime, transport), session-id-mapping.
- Partly: transcript-watcher (almost all), subagent-watcher, session-browser, ipc-handlers (session, hook and topic sections), queue plugin, pty-worker (spawn/input/kill), claude-settings, MCP doc-comments/pages/browser, ink-select-parser, attention-classifier, renderer queue send.
- Not read: session-live (small parts only), session-record, session-screens, session-namer, control bridge in depth, hook-scripts relay, workflow-watcher, most tests (and not compared in detail with PR #865; its queue tests replace today's, so fixes for finding 2 should be written against that branch).
- Nothing was run; all races are from reading.
