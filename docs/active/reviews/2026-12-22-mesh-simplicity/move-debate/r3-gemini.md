### Attacks on [FINAL.md](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/debate/FINAL.md)

#### 1. Crash points
- **Holds:** A crashing before step 3 or before step 4 (after clean exit); B crashing before answering `ready` #2 or during step 7 before writing `start-failed` (chat stays on B; Try again/Move work).
- **1a. Exit proof fails or times out (step 3):** A calls `stopSessionForHandoff`, which returns `unknown` after 15 s while Claude may still live ([session-manager.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/session-manager.ts#L803-L842)). Step 3 says "No answer: A reopens the chat" without guarding against unproven exit; reopening spawns a second process on one file.
  - **Breaks:** P2 (one device). **Likelihood:** Medium.
  - **Fix:** If exit proof times out, never reopen; keep the chat fenced and report "could not stop cleanly" until exit is observed.
- **1b. Missing "B is running" report & crash during B's start:** A writes `hand-over` (step 4). Either (i) B starts cleanly, but [FINAL.md](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/debate/FINAL.md#L22-L28) defines only `give`/`ready`/`answer`—no message tells a non-watching asker (Resume list or phone) that B is running (today `watch/router.ts` only updates active watchers); or (ii) B crashes mid-start, restarts in a new run, skips auto-start (step 5) and never bounces `start-failed`. Screens sit on "starting" for 90 s then "unknown". Also `ready` has a "20 s without progress" timer with no progress message defined.
  - **Breaks:** P4, P7. **Likelihood:** High (every 3rd-party move for missing report; Low for crash mid-start).
  - **Fix:** Add an owner live-status reply/push (`starting | running | stopped-why`) and progress ticks on `ready`; if B restarts owning a stopped chat, report `stopped` immediately.
- **1c. Closed chat on A or step-7 bounce drops `mode`:** Moving a closed chat on A, or B bouncing `start-failed` (no live session on B), reads `modeOf` = `null` ([mesh-move-host.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh-move-host.ts#L64)); writing empty `mode` resets permissions. Also step 3 must not reopen a chat that was closed before step 1.
  - **Breaks:** P6. **Likelihood:** High (closed-chat moves), Medium (bounces).
  - **Fix:** On `start-failed`, copy the incoming `hand-over.mode`; when closed on A, take `mode` from `lastChatMode` and skip reopen on abort.

#### 2. B starting only if the same app run answered `ready`
- **2a. Same app run, days later:** A gets `ready` #2 from B (app run #1), writes `hand-over`, then sleeps/disconnects before sending. Three days later A wakes; B (desktop/super-host still in run #1) receives `hand-over`, matches "this app run answered `ready`", auto-starts a 3-day-old chat, and if auth/folder changed, bounces `start-failed` back to A. Similarly, an earlier move's `ready` in run #1 can falsely trigger auto-start on a later `hand-over`.
  - **Breaks:** P3/P7 (violates "Heard days later, it starts nothing"). **Likelihood:** Medium.
- **2b. B restarts in the 1 s between `ready` #2 and `hand-over`:** B stays owner, starts nothing, never bounces; asker stalls 90 s (see 1b).
  - **Breaks:** P4, P7. **Likelihood:** Low.
- **Fix:** Gate auto-start on a single-use `{ parent, version, lines, hash }` token remembered from `ready` #2 with a 90 s TTL; without it, B reports `stopped` (not `starting`).

#### 3. "More Continue-heres wins" with branches, returns, and removals
- **3a. Return on a losing branch silently loses finished replies:** `C0 (A, 4 lines)` → `H1 (A→B, 4)` → B writes lines 5..200 → `H2 (B→A, 200)` → `H3 (A→B, 200)` (0 Continue-heres). Offline C (at `C0`) presses Continue here → `T1 (C, 4, 1 Continue-here)`. Logs merge; `T1` beats `H3`. In [decide.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/decide.ts#L356-L361) Rule 10a (`latest` per `hostDev`), B's latest off-lineage entry is `H3` (point 200 → tail 0, skipping `H1`), A's `H2` has point 200 (tail 0), and A's `C0` copy has 4 lines (tail 0). B's lines 5..200 vanish with zero tail versions.
  - **Breaks:** P1. **Likelihood:** Medium.
- **3b. Removing old owner A strips ownership from live owner B:** User moves chats off old laptop A to B (`H1` signed by **A**, `to: B`), then removes A from phone C (behind on `H1` or in `recent` storage mode so C cannot vouch for `H1` in `backed`; witness writing isn't built yet, [host-change.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/host-change.ts#L12)). Under [decide.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/decide.ts#L178-L195) Rules 2–3, `H1` becomes void/unbacked on C—and on B the moment `Remove(A)` arrives before B writes a witness—so B's stop rule kills B's live session mid-reply and reverts ownership.
  - **Breaks:** P1, P4, P5. **Likelihood:** High (standard device-retirement flow).
- **3c. Removals + DAG count instability:** Voiding a removed device's mid-chain `takeover` either drops the count and flips the winner later (breaking P2/P5 and `decide.ts` Rule 8 `main` stability) or, if void entries still count, lets a removed device inflate a descendant's count. Also `takeover.parent` is a DAG (`string[]`), so "counted from the entries" is undefined.
- **Fix:** Replace DAG-wide Continue-here counting with today's prefix/divergence rule plus a single equal-length tie-break (`takeover > hand-over` in `rank`, [decide.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/decide.ts#L245)); enforce `signer === hostDev(parent)` for `hand-over`; build witness writing and run it synchronously on `Remove(A)` *before* the stop rule so remaining `to = B` vouches for its own `hand-over`.

#### 4. Chat created offline or imported on several devices
- **Offline new chat holds** (random UUID; log names nobody), except Rule 3's "is its file placed?" must apply only to resumes/moves, not new chats.
- **Imported on several devices:** A and B both import chat X (`claim_A`, `claim_B` — different roots). Before `claim_B` arrives, A moves to C (`H1`, root `claim_A`) or C presses Continue here (`T1`). Because `combineOf` ([combine.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/combine.ts#L25)) only matches `claim`, `decide` falls back to raw hashes and spuriously splits identical chats with differing plumbing lines; or if raw hashes match and `claim_B` has `ranHere`/lower id, `claim_B` absorbs `H1`/`T1` because FINAL.md limits its order rule to "the same root", silently reverting the move/takeover.
  - **Breaks:** P2, P4. **Likelihood:** Medium.
  - **Fix:** Carry optional `combine` on `hand-over`/`takeover` and rank `takeover > hand-over > claim` across roots on equal-length ties.

#### 5. Mode changed during the move
- **5a. *Leaving* only blocks sends:** In today's code, `native:set-permission-mode` ([native.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/ipc/native.ts#L258)), `native:set-binding` ([native.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/ipc/native.ts#L245)), and `MODES_SET` ([modes.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/ipc/modes.ts#L56)) do not check `meshMoveHold`. User tightens `full-auto` → `ask` during step 2; A closes with stale mode (or reads `null` after exit) and B launches in `full-auto`.
- **5b. Claude 400 ms `modeSettle` race:** User presses Shift+Tab (`MODE_SETTLE_MS = 400`, [session-live.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/session-live.ts#L40)) 100 ms before moving; step 3 closes Claude before the footer settles, carrying the old (looser) mode.
  - **Breaks:** P6. **Likelihood:** Medium–High.
  - **Fix:** *Leaving* refuses all chat mutations (sends, permission mode, model, effort/fast); step 1 waits/refuses while `modeSettle` is pending; snapshot mode after *leaving* and before exit, and flush effort/fast entries before `hand-over`.

#### 6. Messages in the queue of a device that was taken over (and 10 s unconfirmed)
- **6a. Taken-over device's local queue vanishes:** Waiting, held (stopped), and uncertain items live only in A's local `ClaudeQueueStore` ([claude-queue-store.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/claude-queue-store.ts#L55)) or native RAM. B takes over while A is offline. When A reconnects and Rule 3 ends A's session, native queued items are deleted and Claude items vanish behind B's watch tab (permanently orphaned if the chat later returns placed-beside under a new id).
  - **Breaks:** P1, P4. **Likelihood:** High (any Continue-here on a queued chat).
- **6b. Unconfirmed sends past 10 s:** `busy()` ([session-record.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/session-record.ts#L802-L814)) expires `inFlight`/`inputOnItsWay`/`handedOver` after 10 s (`SEND_IN_FLIGHT_MS`), letting step 1 proceed mid-delivery in violation of Rule 4.
  - **Breaks:** P1, P5. **Likelihood:** Medium.
- **Fix:** Remove the 10 s expiry (refuse moves while any item is `delivering`/`uncertain` or input is unrecorded); when Rule 3 stops a taken-over session with local queued/held/uncertain items, surface them on A ("not sent — taken over", copy/resend/dismiss; uncertain marked "unknown").

#### 7. Continuous stop rule while the log is unsettled or still loading
- **7a. Unsettled (`pending`) runs two reachable sessions:** B and C both did Continue-here offline and reconnect → `decide` returns `host: 'pending'`. Rule 3 only stops a session "the log gives to another device", so neither stops while waiting for `relation` (or indefinitely on `cannot-verify`).
  - **Breaks:** P2. **Likelihood:** Medium.
- **7b. Continue-here while unsettled drops the unchosen branch:** D takes over unsettled `[T_B (100 lines), T_C (20 diverged lines)]` with `parent: [T_B, T_C], atLines: 100`. [decide.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/decide.ts#L370) + [host-change.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/host-change.ts#L217) computes C's `parent` tail as `max(0, 20 - 100) = 0`—losing C's finished replies! (Omitting `T_C` leaves the chat unsettled.)
  - **Breaks:** P1. **Likelihood:** High whenever used.
- **7c. Cross-group reorder on load (`GROUP_ROSTER` vs `ctl`):** At reconnect, a removed device B's stale `takeover` arrives in `ctl` 50 ms before `Remove(B)` arrives in `GROUP_ROSTER` → Rule 3 kills A's live reply before `Remove(B)` voids it.
  - **Breaks:** P5. **Likelihood:** Low–Medium.
- **Fix:** On `pending`, block new sends immediately (and end both if two `takeover` tips conflict); for unsettled Continue-here, name all tips in `parent` and compute any parent's tail from line 0 whenever its hash at `atLines` ≠ `atHash`; apply pending roster frames before running a control-log stop.

#### 8. An asker that is a phone
- **8a. One-use `check` nonce breaks retries and multi-target popups:** Phone P gets nonce `#1` from `check`, sends `give(#1)`, switches Wi-Fi/LTE (dropping `answer`), and retries `give(#1)`. A already consumed `#1` and refuses the retry while actually moving to B. Worse, opening Move on two devices (or checking two targets in one popup) overwrites A's "latest `check` answer", breaking the first tap. (Also visiting-browser phones hit `remoteAllowed: false` on `IPC.MESH_MOVE_CHAT`, [ipc/mesh.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/ipc/mesh.ts#L63).)
  - **Breaks:** P4 (false failure on retry), P3/P7 (clobbered popup). **Likelihood:** High.
- **8b. Step 3 closes A before step 4 while phone watches A:** A's watcher sees `gone` mid-move (even if `ready` #2 fails and A reopens), and if phone OS suspends during the 90 s wait, no live status message lets it reconcile on wake (see 1b).
  - **Breaks:** P4. **Likelihood:** High.
- **Fix:** Replace the one-use `check` nonce with stateless `(hostEntry, bootId)` + idempotent `reqId`; send watchers a `moving` state during step 3; reconcile from log + owner status on wake.

#### 9. Two moves asked at once
- **Same chat to A (C asks A→B, D asks A→E):** Holds for P2 once the `check`-nonce clobber (8a) is fixed; A's *leaving* mark serializes them.
- **9a. Second move while B is still starting (`starting 60 s`):** A commits `H1` to B; during B's 1–60 s launch (`hasSession` is still `false`, [mesh-move-host.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh-move-host.ts#L59)), C sends `give(to: D)` to B. Step 1 doesn't refuse while starting → B hands off to D while B's own spawn is in flight.
  - **Breaks:** P2. **Likelihood:** Low–Medium.
- **9b. Straight back (A→B→A) with underspecified `ready`:** `ready` asks only "hold it to line N?", omitting `(version, hash)`. If A holds an older version with ≥N lines, A says `yes`, B commits `H2` and goes offline → A lacks B's version and cannot start.
  - **Breaks:** P3. **Likelihood:** Medium.
- **Fix:** Refuse `give` with `busy` while a start is in flight; `ready` must carry `(version, lines, hash)`.

---
### Can still be removed without breaking P1–P7
1. **The one-use `check` number** — replace with stateless `(hostEntry, bootId)` + `reqId` dedup (removes state and fixes 8a).
2. **The `news before a start or take 10 s` timer** — local log load is ms, `close()` already parks causal gaps, and a `give` naming an unknown `hostEntry` just refuses `checking`. (Drops timers to 4.)
3. **DAG-wide "more Continue-heres wins" counting** — a single equal-length tie-break (`takeover > hand-over`) is simpler and avoids 3a/3c.
4. **Optional (product trade-off): Step 7's `start-failed` auto-bounce + `reason` field** — P3 allows "or says where it is"; leaving the chat on B with Try again/Move satisfies P1–P7 without bounce logic.

---
### Is the build order safe?
**No**—three steps break "the app works after each":
1. **Step 3 removes `STALE_MS` before Step 6 switches to `give`:** while old `move.ask` ([move-chat.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/move-chat.ts#L480)) is still live in Steps 3–5, delayed frames can hijack a chat later. Move deletion of `STALE_MS` to Step 7.
2. **Step 2 adds the unconditional continuous stop rule before Step 6:** during Steps 2–5, B still commits before starting, so A must keep `moving(chat)` ([move-follow.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/move-follow.ts#L93)) and `#newsPending` until Step 7 or take-back breaks.
3. **Step 6 flips moves to `give`/`ready`** with no mixed-version fallback (safe only if all devices upgrade in lockstep; otherwise keep answering old `move.ask` until Step 7). Also Step 4 will fail `decide-fuzz.test.ts` until 3a and 7b are fixed.

---
### Build this?
**No.** Fix the P1/P2/P4/P6 holes above (especially 1b, 3a, 3b, 5a–b, 6a–b, 7a–b, 8a, 9a–b) and the build order first, then build it.
