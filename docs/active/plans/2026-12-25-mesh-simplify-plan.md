---
status: active
---
# Mesh: simplify, then join polish once, then finish

Read `2026-12-25-mesh-simplify-brief.md` first. Reviews behind this: `docs/active/reviews/2026-12-25-mesh-simpler-design/` (chats, files, app-joins, built-vs-decided); the devices review is private: `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/private-review/devices.md`.

Critic's findings, accepted in full (they overrule the chats and devices reviews where they differ): `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/private-review/critic.md`.

Start: app `ddec97eaa`, Mesh core 43,989 source lines, server 2,586. No size target to chase: every step must end smaller, with fewer timers and saved records, and is measured. A step that needs a new special case stops and comes back to the manager.

## Settled choices
| Part | Choice | Why |
|---|---|---|
| Chats: protection against paired devices lying | Delete what only guards against a lying device; keep restored-backup handling | He decided to trust paired devices; frames are already signed and checked |
| Who runs a chat (`control/decide.ts`, `combine*.ts`) | Keep | Already right for two presses while offline and first pairing. "Highest run wins" is wrong; do not build it |
| Chat storage | Leave the store. No run per app start (changed 2026-12-26): each one copies the whole chat on every device (10.8 MB became 346 MB after 30 starts). A rewrite carries its number in its copy's id; the limit of 16 stays against a loop, and must show when it trips | Compacting only appends, so rewrites are rare; restored-backup handling is about 100 lines and works |
| Moving a chat | Simplify in place | Rebuilt Dec 22; 12 of 12 real moves |
| Watching and typing | Leave | Works |
| File transfer | Keep the engines as they are, fixed (decided 2026-12-26, after two designs were measured) | A single pull removes about 550 lines, adds a few hundred and two new saved details, and re-proves a path that now finishes on slow links |
| Project history | One hidden store, not two; keep git and the merge code | Merge is proven |
| Device list, keys, encryption | Leave as is | Security-reviewed |
| Joining groups, saved device state, delivery | Simplify | Joiner and its other devices take different paths |
| App wiring | Rewrite once, on top of polish | 136 clashing files, none in the Mesh folder |

Must stay: signed frames and delivery receipts; save before send or acknowledge; line count plus hash when devices compare; a new check that a version belongs to the frame's chat.

## Order
0. **Decisions corrected** against raw answers; one list of what is true now.
1. **Clear and split**, one builder. Delete unreachable and test-only code. Give each owner `start(link)`, `stop()`, `reset()`, then move code out of `service.ts` one owner per commit: projects, device set and pairing, chats with moves, thin top. Outside names unchanged. At the same time, away from `service.ts`: the delivery and server fixes (first three bugs below, and a line acknowledged though never saved, `link.ts:933`).
2. **Three tracks at once**, one builder each, a fresh reviewer per step:
   - Chats: random id per rewrite; delete the distrust layer; the start-up lock; then one state per chat and fewer timers.
     Starting a chat: not signed in to the server within 10 s counts as offline, and offline starts at once. A device that says it has more and brings nothing for 10 minutes no longer blocks typing; continuing while behind makes a new version (his decision). Resume is refused only while the rest is really on its way.
   - Files: slow-transfer bug; one store per project; repairs that keep deletions deleted; then remove timers and states already covered by the regular round. No new transfer engine.
   - Devices: one saved group file; joiner follows its own note; one deliver.
   Also, from the step 1 review: a message handler that keeps failing stalls its chat group with only a log line (`link.ts`, retried for ever). Devices track: it must show, not stall quietly. Chats track: `START_OVER_QUIET_MS` and what only "start over" needed can go.
   Chats track: the chat store's lock guesses from process numbers whether its old holder died (`store/lock.ts`); in doubt the Mesh refuses to start after a crash, for ever, and says only `start-failed`. Use a lock the system releases by itself when the process dies, and delete the guessing. Check it on Windows, Mac and Android.
   Two-computer rigs (`desktop/tests/mesh-rig`, `MESH_RIG=1`) pass 22 of 22; run them in every step's review. They do not cover files, moves, typing, same wifi, the super-host, or the server refusing an unlisted set.
   Files track, with the one pull: side-file notes are cleared before the files are removed, so a copy arriving then can write a name back (`version-erase.ts:346`); a delete drops every prepared transfer, not only its own (`:363`). Rules: never file a record under a file's name; delete a file and its record in one turn.
   No edits to existing app files outside `main/mesh` in steps 1 and 2.
   State after step 1 (2026-12-25): split and delivery fixes joined and reviewed, app `session/64-mesh-sync-build`. Reach another part with `this.mesh.<projectOwner|deviceOwner|chatOwner>`; a test's stand-in goes on the owner that calls the method, or it is silently unused.
   State of step 2 (2026-12-26): DONE. Files, devices and chats joined, reviewed and pushed (app `f77a2f5cb`; 5,452 Mesh tests, rigs 22 of 22). Step 3 is running on the two real computers with the kit in `~/mesh-rig`.
   Accepted, not to be worked around: 500 chats announced at once can make a start wait about 34 s (200: 13 s); a chat queued over 10 minutes at a busy sender may be marked stopped, typing then makes a new version; two devices left behind over 90 days that meet again are not asked to pair again.
   Open: a chat window left open from before pairing with a reply running, then taken on by the Mesh: the finished reply shows only in that window (simulator seed 7004). Look at it again at step 4, where the app side is rewritten.
   Machine rule: never create, delete or move `node_modules` copies or worktrees under `youcoded-dev` while his app is open (it froze his app); tests run with `nice -n 19` and `--maxWorkers=6`, one heavy job at a time.
3. **Prove it.** Random-move and two-device simulators clean, then the two real computers with the lists in the reviews.
4. **Join polish** on a new branch from polish, on Destin's word: Mesh files as they are, wiring rewritten (one forwarding rule, one tab-replaced event, one pushed state), Welcome back removed, tests in the new style (#903 is in polish at 6a9775ed9).
   Map and work packages: `2026-12-26-mesh-polish-join-map.md` (1,117 files outside the Mesh folder; 815 copy over, 295 written again). Bring master (Local Engine Settings) in first. Changes to the map: the shared base must build and start from the first day, with stand-ins for what later packages fill in, so every package can be tested as it lands; 4 to 6 builders at once. Its question 2 is already decided: device on, watch live; device off, the "Phone is offline" popup asks first (design-chats-3#O-1, simplify#L-14).
   State of step 4 (2026-12-26, started on Destin's word): branch `session/64-mesh-join`, folder `/home/destin/mesh-join` (outside the folder his app watches). Base stands; five builders, brief and packages in that folder. Before the join is final: bring in polish once more (crashed-chat bar, page history, unsent-message warning, Assistant Environments, Full auto checker) and the Mesh folder from `session/64-mesh-sync-build`.
5. **Finish.** Real phone, Windows, Mac, Antigravity move; security review (Claude and Gemini); full final check; one walkthrough with him; server on, then release, each on his word.

## For Destin, with drawings, before or at the walkthrough
- A large file no device has any more says "Waiting" for ever, with no button. Only a device that has the file can remove it. What should it say and offer?
- A message that keeps failing shows in the existing "Something went wrong" box on Devices.
- A chat that reached 16 rewrites says so (existing words if any fit).
- A full disk shows nothing on either device; syncing resumes when space is freed.
- "Devices couldn't start" offers only Report bug and Diagnose; restarting the app is the only way back. Add Try again?
- A chat copy whose newest messages are only on a device that is off can be resumed; nothing on screen says the end is missing. What should it say?
- A computer was off and wrote replies, the chat was continued on another one, and that one was then removed: the "Continue here" popup does not say the replies are kept as a second version (the ordinary popup does). Same sentence there?
- Android file button: he picked Download (simplify#Q-58); polish has since put Share there. Show both buttons.
- The close-window popup once "resume next launch" is gone: its sentence, and where "Automations don't run while YouCoded is closed" goes.
- A phone opening a chat that lives on another device, on polish's new phone screen.
- From the check of all decisions against the code (list with owners: `/home/destin/mesh-join/GAPS.md`): draft words for "waiting", a chat that stopped syncing, an unreadable part, Linux without a password safe, and what a paired device may do.
- Tell him: a project's `.mcp.json` stays behind because it often holds keys (tool connections don't travel); a project's git history is copied once, later commits don't travel, only the files do. Does either need to change?
- "Runs on": on a phone the super-host is listed and picked first (self-hosting#E-1). On computers too?
- Tell him: after a phone loses its key it shows the red box with Pair again, but no list of the other devices with red dots (design-2#S-2): their names were locked with the lost key.
- Draft words from builder 3: "Waiting" · "This chat has stopped syncing." · "An older copy of this chat on this computer can't be read." · small labels "Stopped syncing", "Part can't be read". Move divider: "Moved to Laptop" · "Continued on Laptop. If Desktop was mid-reply, files it changed stay changed."
- Tell him: Drive, iCloud and GitHub backups now include chats that only ran on another device, so they grow.
- `docs/privacy.html` must describe paired devices and what our server holds, before the server goes on.
- Before the server goes on: a daily ceiling for the whole server (what it costs at most per day, and what people notice when it is reached). His decision, with real figures.
- New words needed: a chat that stopped syncing after 16 rewrites; an old chat file that cannot be read; a chat copy stopped by a full disk ("Not enough room" exists, but only for moving).

## Bugs that must be gone (code paths confirmed by a second reader)
- New sets are never registered with the public server, so it would refuse them.
- The server keeps messages after delivery, because the writer never confirms its own; same for mixed wifi and server delivery. Breaks his cloud caching sentence.
- After the server's 90-day erase a device can miss messages.
- A slow project update is deleted after an hour, then restarted larger.
- An unreadable old chat file is hidden instead of shown; a chat can start without its history or beside another copy after a silent timeout.
- A chat stops syncing silently after 16 rewrites.
- Native Stop pressed in the start-up gap is lost.
- A missing large file can vanish from the list.

## Facts for step 4 (from the polish session, 2026-12-25)
- Polish is app `2bb0522d3`, workspace `6e2517e87` (test rebuild and phone browser in; Local Engine Settings not yet).
- "Initializing session" page is already gone there (PR 905): reuse `useStartupNotice`, `useStaysTrue`, `past-chat-reader.ts`, `App.tsx` holdPick (the Mesh's own `holdPick` means something else: rename it). Welcome back removal is ours to build.
- Phones may use most `browser:*` channels; new pushes go in `PLAIN_PUSHES` in `remote-shim.ts`. `ipc-channels.test.ts` and `remote-shim-refusals.test.ts` are replaced by bridge-surface, bridge-arguments, channel-table-rules, phone-open-set, remote-browser-refusals.
- The per-reply Copy button was removed on his request: don't bring it back.
- Stop pressed just after sending is lost (built-in assistant): `startTurns` in `harness/native-session-host.ts` claims the turn, then `send()` in `harness-session.ts` resets `interrupted`. Remember a Stop made while a turn is claimed; `send()` still records the message, then stops at once.
- `ipc-handlers.ts` near `meshSettled(10_000)`: it gives up silently before asking whether the chat runs elsewhere, and its comment about the restore is out of date.
- Build here too: move divider and the assistant's note, read/unread sync, red dots on other devices' rows, error-ended replies not counted as finished.
- Everyday settings sync (his words, DECISIONS "What syncs"): one `SYNCED_PREFS` table and one hook, rows from section B of `../reviews/2026-12-25-mesh-simpler-design/what-should-sync.md` (not comments outside projects). Never send an untouched default; an item missing on this device is hidden, not deleted. Section D items wait for his answer. An automation must never run on two devices.
- Automations: `2026-12-25-mesh-automations.md`.
- One "Sync theme across devices?" switch, off by default.
