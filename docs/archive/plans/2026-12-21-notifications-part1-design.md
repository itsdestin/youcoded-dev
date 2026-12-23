---
status: shipped
card: 232
branch: session/232-notifications-design
deck: docs/archive/design/2026-11-11-notifications/notifications.json (before-build approved 2026-12-21)
---
# Notifications part 1 — technical design

Paths relative to `youcoded/desktop/src/` unless `tests/`. Line numbers as of the branch rebased 2026-12-21.

## 0. Today
- Blue is per-screen, from memory lost on restart: `viewedSessions` React state (`renderer/App.tsx:511`); added on switch (`:2169-2179`) and from the buddy (`:1186-1199`); removed by a `chatStore.subscribeAll` callback run on every dispatch (`:2182-2210`, likely jank); cleared on server switch (`:2135`). Blue = `timeline.length>0 && !viewed && !active` (`renderer/hooks/useSessionAttention.ts:222,250`). Phone: `statusFromSummary(summary, unseen)` (`:34-41`), `mergeSummaryStatuses` (`:76-92`), `viewedAfterSummaries` (`:48-54`, `useSessionSummaries.ts:53-55`). Buddy seen: `tellOwnerSeenInBuddy` → `SESSION_SEEN_IN_BUDDY` (`main/main.ts:571-600`).
- Ready chime: desktop on `isThinking` true→false (`App.tsx:1098-1128`), per window, no watching check or burst; phone on summary `working` flip (`useSessionSummaries.ts:41-52`) via `playSoundOncePerBurst` (`utils/sound-burst.ts`). Red sound `hooks/useAttentionSound.ts` unchanged.
- Every session event goes `publish()` → `records.note()` → `fold()` (`main/publish.ts:66-73`, `main/session-record.ts:407-431,819-926`), including `specialists:event`, `native:shell-event` and the `running-work` live fact (`session-record.ts:973-975`). Summary (`:758-767`) announced when `summaryKeyOf` changes (`:277-309`); delivered to windows and phones (`ipc-handlers.ts:1293-1303`), but event-driven push only with a phone connected (`session-summary-push.ts:62-70`).
- Claude Code running work (66539c025): `main/running-work-tracker.ts`, `RunningWork {items, settled, asOf}` (`shared/running-work.ts`), items `kind: agent|command|watcher|workflow`, `startedAt`, `waiting`, `ownerAgentId`; `session:live {kind:'running-work'}`; empty for older Claude Code.
- Native shells: `ShellRunView` `status`, `startedAt` (`shared/types.ts:870-890`); 5-min reminder `LONG_RUN_NOTICE_MS[0]` (`harness/shell-registry.ts:50`, emitted `:495-501`); nothing records that it fired. Native helpers: `SpecialistRunView.status`.
- Idle pill drawn (`SessionStrip.tsx:262-286`), `SessionInfo.lastMessageAt` unfilled. Tail reader exists: `readSessionTranscriptMeta` (`main/session-browser.ts:333-420`).
- Phone app "done" notification keeps its own seen memory (`main/background-status.ts:50-78`).

## 1. Architecture: one host-side decision
New `main/reply-attention.ts` (`ReplyAttention`, Electron-free, injected clock/timers) plus record facts. Screens report presence; the host decides blue and the chime.

### 1a. Record facts (`session-record.ts`)
- `replyStartedAt`: main clock at a person-sent `user-message`/`skill-invoked` (not `injected`, not `background-task`).
- `lastMessageAt`: on non-injected `user-message` or `assistant-text`; `noteLastMessageAt` keeps the larger.
- `helpers` (native specialists running), `shells` (native running shells `{startedAt, noticed}`).
- `assistantNotified` (always false in part 1; part 3's plug), reset at `replyStartedAt`.
- `live`: true from `begin()` for new sessions; resumed sessions only after replay completes.
- `holdingOf(rec, now)`: native helper running; native shell running with `startedAt >= replyStartedAt && !noticed`; Claude Code item `agent|workflow`; Claude Code `command|watcher` with `startedAt >= replyStartedAt` and younger than `LONG_RUN_NOTICE_MS[0]`. Restored shells never hold.
- `ShellRegistry` sets `stillRunningNoticed` on first `long-running`; `ShellRunView.stillRunningNoticed?`.

### 1b. Summary (`shared/session-summary-types.ts`)
Add `holding`, `ready` (in the key) and `lastMessageAt` (payload only). Push to windows on change too (`session-summary-push.ts:66`: `hasAudience() || hasPhone()`).

### 1c. ReplyAttention
- State: `unseen: Map<conversationId, readyAt>`, `presence: Map<screenKey, {sessionId, front, idle, door}>`, `pendingReady` timers. Key by conversation id (`sessionIdMap.get(id) ?? id`).
- Persisted to `~/.claude/youcoded-unseen-replies.json` `{"v":1,"unseen":{...}}` via `createDebouncedJsonWriter`; loaded async after the window exists; capped at 500; missing = seen.
- `seenNow(sid)`: a screen showing `sid`, front, not idle. Computer screens share one idle (any app window input counts); phone its own; phone app front also requires host `foreground`.
- Ready edge: `working||holding` → neither, with `hasHistory && live && attention==='ok' && awaitingCount===0 && !assistantNotified`. Hold release waits `READY_GRACE_MS=2000`, cancelled if work resumes; plain turn end immediate. Seen now → nothing. Else unseen + write + announce + chime; idle-but-shown marks `pendingIdle`, cleared on next `idle:false`.
- Marking seen on every presence report.
- Chime: host burst window `SOUND_BURST_WINDOW_MS` (moved to shared); first edge sends `attention:chime` to one computer window (last focused, else leader) and every phone socket; screens apply their own mute/volume.
- Cleanup on session close and screen gone (`destroyed`, `unregisterSocket`).

### 1d. Presence reports
Channel `attention:presence` + push `attention:chime` in `backend-contract.ts`, `preload.ts`, `remote-shim.ts`, mock-shim. Hook `usePresenceReport(sessionId|null)` in App and `BuddyChatApp`: `front = visibilityState==='visible'`; idle via passive input listeners writing a timestamp, one self-re-arming timeout sending `idle:true` at 180 s; listeners only while front; sends on change only.

### 1e. Drawing
Summaries become a `useSyncExternalStore` store for every screen. `statusFromSummary`: red → amber → green (`working||holding`) → blue (`ready`) → grey. Desktop keeps local red/amber/green; green also reads `summary.working||holding`; blue = `summary.ready`. Idle pill: sessions carry `lastMessageAt` from the store, copying only changed rows.

### 1f. lastMessageAt from disk
`main/last-message-time.ts` `readLastMessageAt(path, provider)`: one async 64 KB tail read, backwards scan (Claude Code: non-meta user text or non-synthetic assistant; native: `user-message` not injected or `assistant-text`); fallback last line time. Once per session at create/resume; live values win.

### 1g. Migration
Missing file = all seen; `live` guard stops replay edges; phone server-switch reset loses its `viewedSessions` line.

### 1h. Removed
`viewedSessions` and setters, the per-dispatch subscription, `viewedAfterSummaries`, the old chime effects (desktop and phone). `tellOwnerSeenInBuddy` kept only for failure dots.

## 2. Tasks
1. Shared types; move `SOUND_BURST_WINDOW_MS`.
2. Record `lastMessageAt` (tests: set by user/assistant, not injected; streaming causes no extra summary announcements).
3. Disk seed `last-message-time.ts` (fixtures both runtimes; tail-only read; blocking-calls test green).
4. Idle pill wiring (App render: "10m Idle" desktop and narrow).
5. `stillRunningNoticed` (shell-registry seam).
6. `holdingOf` + folds (table test).
7. `ReplyAttention` core (fake clock; the scenarios listed in the deck).
8. IPC both doors + parity tests + workbench boot check.
9. `usePresenceReport` (jsdom fake timers).
10. Drawing from the host; `viewedSessions` removal; render-budget tests stay green.
11. Sound via `attention:chime`; old chimes removed.
12. Docs: `cc-dependencies.md` row; comments; react-renderer rule pointer.

## 3. Risks
- R1 Linux cannot detect a covered window: counts as front until idle.
- R2 Resume replays could light restored chats: `live` guard; confirm native resume has a "replay finished" point.
- R3 Phone clock skew on ages (fix with `hostNow` if needed).
- R4 Windows now get event-driven summary pushes.
- R5 `background-status.ts` done-count should read `summary.ready` (visible on phone).

## 4. Decisions taken to the deck (late, as Choices I made)
- D1 a visible but unfocused window (second monitor, buddy) counts as in front.
- D2 the computer is one screen for idle; input in other apps does not count.
- D3 Claude Code commands/watchers stop holding after 5 minutes; helpers/workflows until they end.
- D4 a follow-up reply on a still-unseen blue conversation stays blue, no second chime.
- D5 errors/questions: no blue or chime (red covers them).
- D6 tail fallback to last line's time.

## 5. Changes from review round 1 (all 13 findings accepted)
- **Claude Code turn end waits for a settled running-work list** before any ready edge (cap 2 s if it never settles), so a helper started in the last turn never causes blue-then-green (F1).
- **Claude Code command hold expires by timer** at `startedAt + LONG_RUN_NOTICE_MS[0]`, re-checking the record (F2).
- **The ready decision lives in the record**: `ReplyAttention` is called from the fold before `announceIfChanged`, and `summary()` reads `unseen` synchronously, so one push goes green → blue (F3).
- **Idle on the host** (replaces 1d's per-window 180 s timers): each screen sends a throttled `attention:input` ping (at most once per 10 s while input continues) plus `attention:presence {sessionId, front}` on change. Host idle for the computer = now − latest ping from any computer window > 180 s; phone screens use their own pings. Listeners: pointerdown, pointermove, keydown, wheel, touchstart, touchmove, scroll; all passive; only while front (F4, F12).
- **Buddy presence** reports the buddy manager's watched session only while expanded; a docked or peeking buddy reports `sessionId: null` (F5).
- **Never a bare Idle**: `lastMessageAt` falls back to the session start time when no message exists or before the disk seed lands (F6).
- **Persisted load**: edges before the load are queued and merged, in-memory wins (F7).
- **Resume**: `live` flips on the first event from the running process after resume; resuming a finished transcript produces no unseen entry and no chime; screens replaying events never decide anything (F8).
- **Stale helpers**: a Claude Code helper stops holding once a settled running-work list omits it (F9).
- **Pushes**: `lastMessageAt` is outside the push dedupe key; the store exposes `useSessionSummary(id)` per row; explicit render-budget test that a change for session B does not render session A's row (F10).
- **Double turn end** chimes once (test) (F11).
- `door` dropped; Android uses the same node backend and `remote-shim.ts` (no Kotlin half); MAP on-disk row for `youcoded-unseen-replies.json` (task 12); **task 13**: `background-status.ts` done-count reads `summary.ready` (F13).

## 6. Changes from review round 2 (all 6 accepted)
- **Claude Code turn-end wait** ends on the first running-work publication after the turn's Stop (an earlier list never counts), cap 6 s; a session whose Claude Code has never published a list does not wait (replaces 5's "cap 2 s").
- **`records.reevaluate(sessionId)`**: one public call that recomputes `holding`/`ready`, announces if changed; used by presence changes, the grace, wait and command timers, and cleanup.
- **Disk seed forces one push** when it sets `lastMessageAt`.
- **`live` per runtime**: Claude Code on the first hook event after spawn; native at the send call site / resume completion in `native-session-host`.
- **Input ping** throttle is leading-edge; becoming visible counts as a ping.
- **Buddy presence is host-side** from `buddyManagerRef.watchedSession()` / `onWatchedSessionChanged`, only while expanded.

## 7. Changes from review round 3 (both accepted; review cap reached)
- `running-work-tracker` signals "stop list read" to the record synchronously, published or not; the turn-end wait ends on it. The 6 s cap applies only to sessions that never send a list.
- A pending turn-end wait counts as `holding`: the light stays green (Working) until the list is read, so green → blue with no grey step.

## 8. As built (differences from the above)
- One channel `attention:presence {sessionId, front, input, hello?}`; no separate input ping. `hello` (opened / came back / reconnected) makes the host send the summaries again.
- Unseen list lives in `<userData>/unseen-replies.json`, not `~/.claude`: a dev copy and the installed app share `~/.claude` and would erase each other's marks.
- The per-runtime `live` flag is replaced by the event's own time: a turn end older than 5 minutes gives no light and no sound. Works for every provider.
- `scroll` is not input: a streaming chat scrolls itself. A pointer "move" that did not move is ignored.
- `sessionId` is null while anything full-screen covers the chat, including the phone's menu and games. Terminal view counts as reading.
- A Claude Code turn started by a finished background task is green (no message announces it), for 60 s after the notice if no answer comes (then grey, no chime), and up to 10 minutes after the last sign of life once it has begun answering.
- Opening an old conversation no longer lights it blue when you look away: only a finished reply does.
- Antigravity (#872): helpers hold until their end notice, commands 5 minutes, from its own receipts (`followOwnTasks`); idle time read from its saved copy. Not put to Destin: list under "Choices" in After build.
- Media (#871, not merged): when it lands, its price card must count in `awaitingCount` (R-5: red for anything that stops the work), and video jobs must hold in `replyFacts`. The video rule needs Destin's word.
- A page that opens, reloads or reconnects does not count as somebody being there; the first move, key or touch does.
- A phone app newer than its computer works blue and the chime out for itself (`useOlderComputerReady`), until the computer is updated.
