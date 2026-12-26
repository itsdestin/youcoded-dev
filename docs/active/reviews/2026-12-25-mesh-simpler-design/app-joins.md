---
status: active
---
# Mesh wiring and joining polish

I changed nothing and ran no tests or app. All "after" sizes are estimates from reading. `M` = `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main`, `R` = its sibling `renderer`.

## 1. Now

**Size (no tests)**
- Main adds 53,984 lines, renderer 10,863, shared 1,529.
- `M/mesh/service.ts` is 5,126 lines with roughly 150 private fields. Project files alone take about 1,000 (2738-3712).
- `devices-ui.ts` (1,088) is a second front over it, with many pass-throughs.

**Timers**
- 201 lines in the Mesh main code mention a timer, type declarations included; 38 are in service.ts.
- service.ts has about 20 timing limits (112, 167, 295-337, 463, 471).

**Seams**
- `watch/app-bridge.ts`, `move-bridge.ts`, `active.ts`, `mesh-host-app.ts` and `mesh-move-host.ts` total 667 lines.
- `RemoteChats` and module setters sit beside them. About 30 places in existing handlers call them directly.

**"Runs elsewhere"**
- One forwarding point exists (`M/ipc/channel-def.ts:85-100`), but about 20 channels each pass their own closure with their own failure shape.

**Tab replaced**
- Main says it five ways: extra `session:destroyed` arguments, `session:handed-over`, `replacesTab`, `endedInto`, and the phone translation.
- `App.tsx` answers with about ten refs, a 4 s timer and three swap paths. "Continue here", project-copy switch and hand-over each carry the draft differently.

**Renderer**
- About 20 polls or retries ask for facts main already has, e.g. `RunsOn.tsx:94`, `DeviceNotices.tsx:92`, `project-files.ts`, `sync-problems.ts`, `mesh-gate.tsx:43`, `open-after-move.ts` (36 tries), `continue-wait.ts` (every 200 ms).

**Unused or test-only**
- No app caller found by name search: `startChatOver` (1554, out of the first release), `leftoverLines` (1568), `isWatching` (3271), `sharedProject` (3650), `directCut` (3887), `setRelayHolding` (3889), `sideSweep` (4292). Some have tests, which go with them.
- `deleteChat`/`restoreChat` (3946) belong to the release after.
- `test-control.ts`, `test-verbs.ts` and about 10 `YOUCODED_MESH_*` switches ship in the app.

## 2. Target

**Owners.** Each owns its own state:
- **mesh:** start, stop, route messages.
- **device-set:** pair, join, remove, notices.
- **chats:** who runs it, settings, closes.
- **moves:** one async operation per chat. Its progress is local variables, replacing `#sideComing`, `#noStart`, `#owedTabs`, `#initiated`, `#watchOpens`, `#ending`, `#left`, `#movedAway` and similar.
- **projects:** one record per project, replacing about ten parallel maps and sets.

**One seam.** A single `MeshApp` object for calls, plus one event stream back. No setters, no `activeMeshUi()` in handlers.

**One forwarding rule.** A session channel a peer may call is forwarded when the chat runs elsewhere, with one failure shape. Exceptions are declared in the table.

**One tab event.** `session:replaced {oldId, newId, chatId}`, sent only once the new tab exists. The old tab stays until then, and drafts are keyed by chat. This replaces `hand-over-follow`, the swap gate, the switch stash and the 4 s timer.

**One pushed state.** `mesh:state` carries devices, who runs what, moves, copies, problems and notices into one store with selectors. "Move when the reply ends" waits in main, not in a window.

**One start gate.** `startSession`'s Mesh blocks (elsewhere, restore, folder, talk-only, mode, notes) become one `prepareStart()` returning start options or a refusal.

## 3. Files (estimated lines)

| Part | Before | After |
|---|---|---|
| service.ts, split by owner | 5,126 | 2,600 |
| devices-ui.ts | 1,088 | 400 |
| Five bridge/adapter files → one | 667 | 300 |
| mesh-remote-chats.ts | 699 | 450 |
| boot-hook.ts | 392 | 200 |
| test-control, test-verbs (to test rig) | 138 | 0 |
| switchover/ (keep the import) | 1,128 | 600 |
| Mesh additions to ipc-handlers | 455 | 200 |
| Mesh additions to App.tsx | 347 | 100 |
| Renderer mesh files and stores | ~8,000 | ~6,000 |

**Deleted:** `active.ts`, `move-bridge.ts`, `hand-over-follow.ts`, and most of `pending-move.ts`, `open-after-move.ts` and `continue-wait.ts`.
**Kept:** wording, dialogs, `channel-def.ts`, `SessionProxy`.

## 4. Steps

**In `M/mesh` only, on the current branch**
1. Delete unused and test-only code. *Guard: knip, `tests/mesh`.*
2. Make moves and starts one operation. *Guard: move and random-moves tests.*
3. One record per project. *Guard: file-sync tests.*
4. Split out device-set and chats; fold in devices-ui. *Guard: pairing, join, removal tests.*
5. Shrink switchover. *Guard: import tests.*
6. Define `MeshApp`, with the old bridges as temporary thin wrappers. This is the one step that may not shrink the code, so land it with step 4.

**On a new branch from polish, after #903**

7. Bring the new Mesh files over; add channels, preload and shim. *Guard: IPC parity, `ipc-fields`, app starts.*
8. Remove Welcome back. Interrupted chats go through the ordinary reopen path and `prepareStart()`. *Guard: a chat closed or taken elsewhere never reopens here.*
9. Add the forwarding rule and `MeshApp`; delete the wrappers. *Guard: `session-channels`.*
10. Add `session:replaced`; hand-edit App and InputBar. *Guard: `quiet-start`, `mesh-move-draft-flow`, `chat-order-sender-matches-receiver`.*
11. Add pushed state; delete the polls. *Guard: `busy-app-render-budget`.*
12. Phone shells, compiled. Then a two-computer run and `verify.sh --final`.

## 5. Clash with polish

A trial merge against `a10b7c04d` gives **136 conflicting files**: main 38, renderer 70, shared 8, tests 10, Android 7, iOS 1, build config 2. Sixty have a single conflict. **No file in `M/mesh` conflicts.**

| Cause (my approximate grouping) | Files |
|---|---|
| Both added to channel lists, types, config | 20 |
| Per-handler or per-card "runs elsewhere" edits | 25 |
| Message box, sending, tab swap | 12 |
| Resume, new chat, session lists | 14 |
| Project and file screens | 18 |
| Startup and runtime core | 20 |
| Phone shells | 8 |
| Small UI, workbench | 12 |

- **Vanish if simplified first:** `InitializingCover` edits, Welcome back edits, and part of the "runs elsewhere" and tab-swap groups. Most others stay, because polish rewrote those lines too.
- **Grow by waiting:** 120 (Dec 22), 133 (Dec 24), 136 (Dec 25). Polish expects no more App or IPC changes, so growth should slow. Settings and phone file changes may still move.
- **Re-apply by hand:** `InputBar` (23 conflicts), `App.tsx` (16), `native-session-host` (16), `ipc-handlers`, `ipc/session`, `ResumeBrowser`, `submit-outgoing`, the approval and question cards, project screens, `SecretKeyStore.kt`.

**Traps**
- `holdPick` means two things: polish holds a slash command (`App.tsx:1176`), the Mesh holds a model choice (`mesh/model-ask.ts:16`). Rename the Mesh's.
- Both sides add different trailing arguments to `session:destroyed` (Mesh: hand-over and chat; polish: crash resume). Make it one object.
- Polish holds an early message while a chat starts. A moved chat must use that hold, not a second one.

**Recommended order: simplify inside `M/mesh`, then do every app join once, on top of polish.**
- **Not "combine now":** it resolves 136 files of wiring we plan to delete.
- **Not "simplify everything first":** it rewrites app lines polish has already replaced.
- The Mesh folder is conflict-free, so it can shrink safely now. Until step 7, freeze Mesh edits to existing app files. Keep the old branch as the behaviour reference.

## 6. Would change what he decided

- Rounds 13 and 15 say a moved chat shows "Initializing session..." with a spinner; polish shows the chat at once, with a notice only if it is slow. His later word appears to settle it; confirm for moved chats.
- Shortening the file wait before a moved chat starts (up to 4 minutes, `service.ts` side-file limits).
- The Mesh switch defaults to off; he decided one release for everyone.

## 7. Bugs (from reading, not reproduced)

1. **Messages can become unreachable from Resume.** `service.ts:3808-3842`: an old chat file that cannot be read, or fails part-way, counts as "nothing extra" and is hidden. The failed result is cached until the file changes. Show it instead.
2. **A chat may resume without its history, silently.** `service.ts:2526-2533`: after 2 s the start goes on without restored files. A failure is reported; a timeout is not.
3. **Two copies of a chat may run.** `service.ts:2539-2545`: if the relay does not answer in time, the start continues with only a log line.
4. **Missing side files are not shown.** `service.ts:2278-2286`: only logged.
5. **Mesh controls can stay missing.** `mesh-gate.tsx:43-63`: asking stops after 60 s, so a later start is not noticed until the control is redrawn.

**Not checked**
- PR 903's contents, or its effect on the conflict count.
- Full bodies of `devices-ui.ts`, `switchover/`, `move-chat.ts`, `move-follow.ts` and `open-watch.ts`; the Android code.
- knip: "unused" above rests on name search.

### Critical Files for Implementation
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/service.ts`
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/watch/app-bridge.ts`
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/ipc/channel-def.ts`
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/ipc-handlers.ts`
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/renderer/App.tsx`
