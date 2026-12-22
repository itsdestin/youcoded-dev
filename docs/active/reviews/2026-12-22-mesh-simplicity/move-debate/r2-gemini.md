## 1. Attacks on Both Designs

### Attacking `r1-opus.md`

1. **Breaks P1 (doubled message/action) via `got` without `seen` auto-replay.**
   Opus §8 says that on a `pass`, `return`, or owner restart, any `got(id)` lacking `seen(id)` means the program never recorded it, so the owner types it in again.
   - *Sequence:* Owner A writes `got(id, "run migration")`, answers `GOT`, and types the prompt into Claude Code. Claude Code writes the `user` line to its JSONL file (or begins running a tool before flushing) and **A crashes** before its watcher writes `seen(id)`—or A enters `Stopping` (which §6 step 4 specifies as reading the file to EOF, without synthesizing `seen(id)`). On restart or on B after `pass`, `got(id)` has no `seen(id)`, so the prompt is **typed a second time**. Even with a retroactive scan, Opus §15.2 admits Claude Code does not echo our `id` into the JSONL; as [file-messages.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/store/file-messages.ts) shows, prompts typed mid-turn are written as `attachment`/`queued_command` lines, not plain `user` lines, so naive matching fails and replays the prompt. (Today's [claude-queue.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/claude-queue.ts) quarantines interrupted deliveries on restart for this exact reason.)

2. **Breaks P1 (work demoted off main chat) & P3 (chat orphaned) via "earliest removal cut applies."**
   Opus §10 voids any entry by a removed device after its removal cut-off, taking the **earliest** cut if removals differ.
   - *Sequence:* Day 1: A owns `(1, 0)`; iPad P syncs `(1, 0)` and stays offline. Day 2: A cleanly passes to B `(1, 1)`; B works 20 days and passes to D `(1, 2)` with 500 turns. Day 22: A is stolen. User removes A on B (cut includes `(1, 1)`), and also removes A from P (or only from P, whose cut is at `(1, 0)`). By Opus's earliest-cut rule, P's stale cut wins and **voids `(1, 1)`**, collapsing the chain `(1, 1) → (1, 2)`. D is forced to stop, the chat snaps back to removed device A ("Not running anywhere"), and if P taps "Continue here", 20 days of legitimate normal moves are demoted to a side version. (Today's [decide.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/decide.ts) Rule 2 uses the **union** of remaining devices' cuts and witnesses to prevent this.)

3. **Breaks P6 (exact settings) via `PREP #1`→`Stopping` TOCTOU and store-resident settings.**
   - *Sequence A:* A runs with settings `S1`. B checks `S1` in `PREP #1` and answers `READY` while **A stays Running** (§6 step 3). Before A enters `Stopping`, A accepts `SEND(settings=S2)` (a model or mode B does not support). A stops and sends `PREP #2` checking only position `P2`, not settings compatibility. B confirms `P2`, A writes `pass`, and B now owns a chat whose settings it cannot run.
   - *Sequence B:* Settings live only as records inside per-baton sections (§2). Resolving active settings requires walking back across old sections; on a device that evicts old bodies (today's `storage-policy.ts`), the last `settings` record is unreadable, silently falling back to default permissions.

4. **Breaks P3/P7 (disappeared target after `READY`, slow launch failure, and `PREP` trickle).**
   - *Sequence:* B answers `READY` at §6 step 5 and immediately loses power/network. A has already killed its program (step 4) and now writes `pass` to dead B (step 6). The chat runs nowhere, A is `Not mine`, and the user must wait 30 s and manually run "Continue here" (the same recovery friction Opus criticized in `UNCERTAIN`). Similarly, if B fails to start after 90 s (`Program starting`) while A momentarily goes offline, `return` fails and the chat stays stuck on broken B; even when A is online, bouncing back costs up to 150 s (90 s start timeout + `return` + 60 s restart on A). Also, `"PREP without progress: 20 s"` has no total cap under slow trickle, and staying `Running` during `PREP #1` allows new messages to repeatedly trigger new replies and starve the move.

5. **Breaks P2/P1 on offline tie-break, post-spawn crash, and beat replay.**
   - *Concurrent `take` tie-break:* If `base` is per-section line count, a `take` from `(secD, 20)` after `A→D` has *more* total history than a `take` from `(secA, 100)`, yet loses `20 < 100`. Even with cumulative counts, a stale offline empty `take` at `(secA, 90)` overwrites a month of work started from `(secA, 80)`.
   - *Post-spawn crash:* §3 step 4 ("Save the run note, launch, then add the process id") leaks an untracked orphan process if the app is killed between `launch` and persisting the PID; on restart A launches a second process on the same chat (P2).
   - *Beat replay:* `MOVE` quotes only a beat number, with no `bootId`; after an owner restarts and its beat counter passes the old number, a delayed relay `MOVE` from an earlier run is accepted.

---

### Attacking `r1-gemini.md` (My Own Design)

1. **Breaks P3 (permanent deadlock — chat stuck with neither Move nor Continue-here possible).**
   - *Sequence:* B commits `CLAIM(e+1)` after starting Claude Code. Later B restarts and Claude Code fails to start (signed out or folder missing). My §3 recovery says B stays owner of `e+1` in state `IDLE` and reports `Heartbeat(state=IDLE)`. Now:
     - User asks to move B → A: my Gate rule rejects any `MoveRequest` when the owner is not in `RUNNING` → **Move refused forever.**
     - User tries "Continue here" on A: my §3 rule offers it only when the owner has no fresh `Heartbeat` past `T_WATCH`, is removed, or A is in `UNCERTAIN`. B *is* sending fresh heartbeats → **Continue-here unavailable.**
     The chat is permanently wedged.

2. **Breaks P1 (prompt lost from AI context) & P4 (screen lies "Sent") via `USER_SENT`, plus `SNAPSHOT` blow-up and P6 race.**
   - *Sequence A:* Owner A persists `USER_SENT(msg_id, text)` (`fsync`), feeds Claude Code, replies `MessageAck(ACCEPTED)` (sender shows **"Sent"**), and crashes before Claude Code flushes the prompt to JSONL (or Claude Code drops stdin while booting). On restart or move, `msg_id` is already in `USER_SENT` so retries are deduplicated, while materializing the JSONL file from `APPEND`/`SNAPSHOT` cannot inject a valid Claude Code JSONL line—so the phone says "Sent" while Claude Code never saw the message.
   - *Sequence B:* `SNAPSHOT(full_lines[])` as a single signed entry breaks on real 300 MB Claude Code chats ([adapter.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/store/adapter.ts)).
   - *Sequence C:* `UpdateSettings` is never blocked during `PREPARING`, so a settings edit after `MovePrepare` either gets dropped by the ticket or bypasses B's compatibility check (P6).

3. **Breaks P7 (75 s freeze into manual `UNCERTAIN`)
## 1. Attacks on Both Designs

### Attacking [r1-opus.md](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/debate/r1-opus.md)

1. **Breaks P1 (history lost by "earliest cut applies" on device removal):**
   - A runs a chat for two months (lines 1–500), syncing with B, then passes to B (`pass(1,1)` at line 500); B adds 50 turns. Device D sat offline for two months (last saw A at line 10).
   - A is lost. B removes A with cut-off line 500; D wakes up offline and also removes A with cut-off line 10.
   - Section 10 says *"if several removals differ, the earliest cut applies."* Line 10 wins: A's lines 11–500 and `pass(1,1)` are voided everywhere. B's 50 new turns now hang off a voided `base` (line 500). Either lines 11–500 are lost (breaking P1), or B tries to keep them while D ignores them (breaking log determinism). Even a *single* removal from a stale device C causes the same loss.

2. **Breaks P1 (doubled message/action via automatic replay of `got` without `seen`):**
   - Section 8 says: on a `pass`, `return`, or owner restart, *"the old program is dead and its file fully read, so '`got`, not `seen`' means the program never recorded it. The owner types it in."*
   - Sequence: Owner A writes `got(id, "delete prod db")`, replies `GOT`, and feeds it to Claude Code. Claude Code accepts the prompt and begins executing (or writes a `queued_command` attachment that `seen` fails to match), and A crashes before Claude Code flushes the normal `user` JSONL line (as [PROBLEM.md](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/debate/PROBLEM.md) notes, Claude Code writes the file *after* acting/showing text).
   - A restarts, sees `got` without `seen`, and types the prompt a second time—doubling the user message and its side effects.

3. **Breaks P5 & P6 (A stays `Running` during Step 3 `PREP`, then never re-checks settings in Step 5):**
   - Move A → B begins. In Step 3, B checks settings `S1` at position `P1` and answers `READY`. Because A stayed `Running` normally during Step 3:
     - *(P6)* A user toggles the chat's permission mode or model to `S2` (which B cannot run) right before Step 4. Step 5 (`PREP(P2)`) only asks *"do you hold it up to P2?"*, not whether `S2` is supported. A commits `pass` to B with unsupported settings.
     - *(P5)* A watcher sends prompt M during Step 3. A writes `got(M)` and feeds stdin right as B's `READY` arrives. Before Claude Code emits a "reply started" signal, Step 4 sees "no reply running", enters `Stopping`, and kills Claude Code mid-turn.

4. **Breaks P2 & P4 (30 s live window < 90 s startup, and no `STATE` heartbeat cadence):**
   - A commits `pass` to B (Step 6). B takes 50 s to start Claude Code (within the 1–60 s range and Opus's 90 s start timer).
   - The relay drops B's single `STATE: starting` frame (Opus's Section 5 defines a 30 s live window, with no periodic `STATE` resend timer).
   - At 30 s, A falsely displays *"Handed to B, no answer"* (breaking P4) and invites the user to tap "Continue here." The user takes over on A while B is still validly starting—causing two reachable devices to launch Claude Code (breaking P2).

5. **Breaks "straight back" (A → B → A) via un-bound `MOVE` replay, plus broken `(term, step)` branch ordering:**
   - `MOVE` quotes only a beat from A's 30 s live window—no `move_id` and no `expected_baton` check. If A → B → A finishes in 15 s (A is the same process, so the old beat is still inside A's 30 s live window), a delayed/duplicated `MOVE(to=B)` from the first move arrives at A and moves the chat right back to B.
   - Separately, `(term, step)` ranking breaks on offline splits: if B took `(2,0)` at 100 lines and C took `(2,0)` at 50 lines, B should beat C; but if C moves to D `(2,1)` before reconnecting, `(2,1) > (2,0)` lets the 50-line branch steal main-chat ownership from the 100-line branch simply by performing a move.

---

### Attacking [r1-gemini.md](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/debate/r1-gemini.md)

1. **Breaks P1 & P4 (`USER_SENT` written before feed, never materialized into JSONL):**
   - Watcher X sends `SendMessage(msg_id, text)`. Owner A fsyncs `USER_SENT(msg_id, text)`, replies `MessageAck(ACCEPTED)` (so X displays **"Sent"**), feeds stdin, and crashes 50 ms later before Claude Code writes to JSONL.
   - On restart, A rebuilds the JSONL strictly from `SNAPSHOT` + `APPEND` entries (`USER_SENT` is neither). When X retries or resumes, A sees `msg_id` already in `USER_SENT` and drops it. Result: X falsely showed "Sent" (P4), and the prompt never entered Claude Code's transcript or got answered (P1).

2. **Breaks P2 & P7 (`T_HANDOFF` vs. `T_START` race causes split-brain with zero crashes):**
   - A seals `H_end`, persists `ticket_sent=true`, and sends `HandoffTicket(e=1, attempt=1)` with `T_HANDOFF = 75 s`.
   - The relay delays the ticket by 20 s. B receives it at t=20 s and starts its own `T_START = 65 s` timer (expires at t=85 s).
   - At t=75 s, A's `T_HANDOFF` fires → A enters `UNCERTAIN`. At t=76 s, the user sees *"B's status unknown"* and taps "Continue here" → A writes `TAKEOVER(e=3)` and launches Claude Code. At t=80 s, B finishes starting and writes `CLAIM(e=2)`. Both run Claude Code during a normal move with no crash. (Even worse if B crashes at t=40 s, restarts, and resets `T_START` to 65 s on A's resent ticket.)

3. **Breaks P3 & P7 (`ticket_sent=true` strands a healthy owner in `UNCERTAIN`):**
   - A stops Claude Code, reads EOF, and fsyncs `ticket_sent=true`. A's Wi-Fi drops before `HandoffTicket` leaves A (or B drops offline before receiving it).
   - Because A cannot prove B never got the ticket, A cannot auto-resume. The user is locked out for 75 s (`T_HANDOFF`) and then forced through a split-brain warning even though B never saw the ticket.
   - Similarly, if A crashes after `ticket_sent=true` and `HandoffTicket` reaches B before `H_end` leaves A, B sits in `STARTING` for 65 s waiting for unreachable `H_end` before failing.

4. **Breaks P1 & Determinism (local-arrival-dependent `REMOVE_DEVICE` rule):**
   - Section 3 says store entries signed by removed device `R` stay valid if *"already stored locally before `REMOVE_DEVICE(R)`."*
   - If B received `R`'s turns 1–50 before `REMOVE_DEVICE(R)` and C received only turns 1–20 before `REMOVE_DEVICE(R)`, then after B and C sync, B accepts turns 21–50 while C rejects them forever. Two synced devices holding the same entries disagree (breaking determinism and losing turns 21–50 on C).

5. **Breaks P6 & P2 (unhandled `UpdateSettings` during `PREPARING`/`HANDING_OFF`, plus PID crash window):**
   - Watcher C sends `UpdateSettings(expected_epoch=1, ask)` while A is in `PREPARING` with ticket settings `bypass`. Either A drops the setting (lost change) or records `SET_SETTINGS` on `e=1` while B launches with `bypass` from the ticket (breaks P6).
   - In Phase 3 Step 10, B spawns Claude Code *before* persisting `(child_pid, child_start_time)`. A crash between `spawn` and `fsync` leaves an unreaped process; on restart B accepts A's resent ticket and spawns a second Claude Code on the same file on the same device (breaks P2).

---

## 2. Verdict on the Central Question

**`r1-opus` (and [existing-review.md](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/debate/existing-review.md) Proposal 2) is plainly right: the OWNER must make the move official.** I am changing my mind from Round 1.

The decisive realization is that **`r1-gemini`'s claimed gain doesn't actually exist.**
To prevent late closing lines (Failure #7) and reachable split-brain (P2), Owner A *must* close Claude Code and ingest EOF before Target B launches. Both designs already run preflight (install, sign-in, folder, model, settings) while A is still running, catching almost all failures before A stops. The only remaining case is a rare post-preflight startup crash on B—and by that point `r1-gemini` has *already* stopped A's process, so A still has to cold-start Claude Code to recover!

Thus `r1-gemini` pays the full cost of an asynchronous two-phase commit (`UNCERTAIN`, `ticket_sent` WAL, `attempt` counters, `rejected_moves`, `TAKEOVER(e+2)`, `HandoffTicket`, `MoveDeclined`, and fragile `T_HANDOFF > T_START` timers) solely to avoid writing one `return` entry on a <1% failure path. When the **owner** commits the hand-over in one local disk write *after* reaping its child, ingesting EOF, and confirming B holds the exact head, there is no ambiguity at any crash point: before that write A owns the chat; after it B owns the chat. Ownership lives in the log; whether Claude Code is currently up is a separate live report from the owner.

---

## 3. Stripped-Down Winner

Take `r1-opus`, fix every attack above (use a causal DAG instead of `(term, step)`, union-witness removal cut-offs, settings inside the hand-over entry, periodic `STATE`, no blind `got`/`seen` auto-replay), and strip everything unnecessary.

### Counts
- **States (4, process lifecycle only):** `IDLE`, `STARTING`, `RUNNING`, `STOPPING`. Ownership (`owner(chat)`) is a pure function of the control log, not a separate state (`Not mine` = `owner != self && IDLE`; `Stopped` = `owner == self && IDLE` with optional `last_error`).
- **Messages (6):**
  1. `SYNC` (any ↔ any) — control log entries + immutable store lines.
  2. `STATE` (owner → watchers/peers) — `{host_entry, state, busy, error?, move_status?, beat}`. Sent on every state change and every `T_BEAT` while watched, starting, or moving.
  3. `CMD` (any → owner) — `{req_id, chat, expected_host_entry, kind: prompt | stop | setting | move, body}`. Every owner-directed action shares one staleness and dedup rule.
  4. `ACK` (owner → sender) — `{req_id, status: accepted | refused, reason?, current_host_entry?}`.
  5. `PREP` (owner → target) — `{move_id, chat, host_entry, version, lines, hash, settings, check}`.
  6. `READY` (target → owner) — `{move_id, ok, reason?}`.
- **Timers (5 — all local monotonic, zero enforce safety):**
  1. `T_SYNC` (8 s) — pre-"Continue here" sync with reachable peers before allowing offline takeover (not run on normal starts).
  2. `T_PREP` (15 s, reset on sync progress) — bounds `PREP` → `READY`.
  3. `T_STOP` (10 s) — graceful exit before `SIGKILL` (always followed by `waitpid`).
  4. `T_START` (60 s) — bounds Claude Code launch before declaring failed start.
  5. `T_BEAT` (emit `STATE` every 3 s while active/starting; stale after 15 s) — UI liveness.
  *(Opus's 10-minute "wait for reply" engine timer is deleted: `CMD(move)` refuses immediately with `reply-running`, keeping P5 while letting the UI optionally wait for `STATE.busy == false`.)*
- **Agreed control entry kinds (3, plus membership `ADD`/`REMOVE`/`WITNESS`):**
  1. `HANDOVER(parent, to, version, atLines, atHash, settings, bounce?)` — valid only if `parent == null` (creation) or signed by `owner(parent)`! Replaces `claim`, `pass`, `return`, `seal`, and `sealedMode`.
  2. `TAKEOVER(parents[], to, atLines, atHash, settings)` — explicit offline "Continue here" (signed by `to`).
  3. `SETTING(field, value)` — mid-session settings edits (merged by causal DAG).
- **Store record types (1):** Append-only raw JSONL `line` inside immutable versions (a file rewrite starts a new version). Opus's `got`, `seen`, `stopped`, `rewrite`, and `settings` store records are all deleted.
- **Local records (2):**
  1. `ChatBinding` (one per chat): `{chat, host_entry, file, resume_session_id, kept_files[], child_pid, child_start_time}`. Written before placing/adopting/spawning.
  2. `SendQueue` / local outbox: deduplicated by `send_id`; uncertain crash deliveries are quarantined, never blindly re-typed.

### Exact Rules
- **Single start gate + continuous stop:** No code path may start Claude Code unless `owner(chat) == self && state == IDLE && transcript_placed`. Whenever the log changes *or* a session appears whose `owner(chat) != self`, immediately transition to `STOPPING` → kill/reap → read EOF into old version → `IDLE`.
- **Normal move (A → B, asked by A, B, or C):**
  1. Asker sends `CMD(move, expected_host_entry, to=B)` to A (local call if asker is A). A refuses with `ACK(refused)` if `expected_host_entry` mismatches, `state != RUNNING`, or `busy` (reply running or prompt waiting).
  2. **Preflight (A still `RUNNING`):** A sends `PREP(H_now, S_now)`. B checks install, sign-in, folder, model/provider, exact settings `S_now`, pulls missing store lines up to `H_now`, and replies `READY`. Refusal or `T_PREP` ends the move with A untouched.
  3. **Stop & seal (A enters `STOPPING`):** A now refuses all `CMD(prompt | setting | move)` with `ACK(refused: moving)`—state-gated, no expiry timer. A re-checks `busy` (if a reply started during preflight, abort back to `RUNNING` and refuse `reply-running`). A closes Claude Code (`T_STOP` → `SIGKILL` → `waitpid`) and ingests the file to EOF (`H_end`, including any stopped turn or closing lines).
  4. **Final sync check:** A sends `PREP(H_end, S_end)` (re-verifying `S_end` if settings changed during preflight, and confirming B holds closing lines and is still alive). If B fails/times out, A exits `STOPPING`, restarts locally on `H_end`, and reports move failed—nothing committed.
  5. **Commit:** A writes `HANDOVER(parent, to=B, version, H_end, S_end)` to disk (`fsync`), exits `STOPPING` → `IDLE`, and broadcasts via `SYNC`. Screens show *"Handed to B — starting."*
  6. **Start on B:** On syncing `HANDOVER`, B forks locally at `(version, H_end)`, places the file, persists `ChatBinding`, enters `STARTING` (emitting `STATE(STARTING)` every 3 s), and launches Claude Code with exact `S_end`. Only upon `STATE(RUNNING)` do screens say *"Moved / Running on B."*
  7. **Failed start on B:** If launch fails (`T_START` or early exit) and `!bounce`: B sends `PREP` to A; if A answers `READY`, B writes `HANDOVER(..., to=A, bounce=true)` so A restarts. If A is unreachable or this was already a `bounce`, B stays owner in `IDLE(last_error)` and screens truthfully say *"On B — could not start (reason)."*
- **Offline "Continue here":** Sync up to `T_SYNC`. If owner answers online, run normal move above. Otherwise warn with active settings and local end point; on confirmation, write `TAKEOVER` at `pointToKeep` and start. Concurrent takeovers remain two labelled versions (no silent overwrite via `(term, step)`).
- **Messages typed during a move:** Refused by A in `STOPPING` with `ACK(refused: moving)` (text kept with its `send_id`), sent to B once `owner == B` and `STATE(RUNNING)`. Never doubled, never falsely marked "Sent."
- **Removal:** Union of remaining devices' removal cut-offs + witnesses + backing rule (exact semantics of today's [decide.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/decide.ts) Rules 2–3).

---

## 4. Fitting It to Today's Code

### Keep As-Is (Already Satisfies the Promises)
- **[store/](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/store/store.ts) and [replicator/](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/replicator/forks.ts):** Immutable append-only hash-chained versions, zero-copy `forkVersion`, crash-safe WAL, `stoppedTurnEnd`, `queuedPromptsInStore`.
- **[control/control-log.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/control-log.ts), [control/fold.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/fold.ts), [control/roster-view.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/roster-view.ts), `crypto/roster.ts`, `control/combine*.ts`:** Signed causal DAG, `ctl.sum`/`ctl.have` sync, deterministic roster removals + witnesses.
- **[claude-queue.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/claude-queue.ts), [claude-queue-transport.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/claude-queue-transport.ts), and `sendId` / `session:send-outcomes`:** Durable `sendId` dedup and crash quarantine—strictly safer than Opus's auto-replay.
- **[watch/](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/watch/router.ts) (`router.ts`, `proxy.ts`, `host-port.ts`), [open-watch.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/open-watch.ts), and `meshMoveHold` in [ipc/session.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/ipc/session.ts):** Live heartbeats, status pushes, and send-refusal wiring stay intact.
- **[real-prompt.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/real-prompt.ts), [carried-mode.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/carried-mode.ts) (`chooseStartMode`), `transcript-place.ts`, `chat-fold.ts`, `switchover/`:** Needed for offline `takeover` and transcript placement.

### Replace / Update
- **[control/entries.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/entries.ts) & [control/decide.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/decide.ts):** Add host entry kind `handover` (`{ parent, to, version, segment, atLines, atHash, mode, effort?, fast?, model?, provider?, bounce? }`). In `decide.ts`, admit `handover` only when `parent` is a valid host entry and `dev(e) === hostDev(parent)`; treat it like a single-parent host entry under Rules 2–3 (backing/cut-off) with default tail fate `'none'`.
- **[host-change.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/host-change.ts):** Add `handOver()`; restrict `takeOver()` to offline/removed-host recovery (drop `o.final`, `FINAL_WAIT_MS`, and `currentSeal` waits).
- **[move-chat.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/move-chat.ts):** Replace the 4-role taker-commits state machine (~514 lines) with owner-commits `move` + `prep`/`ready` (~200 lines) and a state-gated `#stopping` set feeding `sendHeld()` (no 20 s hold expiry!).
- **[ipc-handlers.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/ipc-handlers.ts) (`startSession`) & [service.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/service.ts) / [move-follow.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/move-follow.ts):** Add one `mayRunHere(chat)` start gate on *every* resume path (waiting if Mesh is still booting, never bypassed by `!cwd` or `meshStart`) plus continuous stop-what-isn't-ours on both log changes and session creation.
- **[become-host.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/become-host.ts), [service.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/service.ts), [chat-feed.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/chat-feed.ts):** Collapse the 7 file-binding records (`#boundFile`, `#boundChat`, `#aliasOf`, `adopted-*.json`, alias journal, `.point`, feed note's `file`) into one atomic `<mesh>/bindings/<hash>.json` record per chat, read before `ChatFeed.start()`. Teach `becomeHost` to place from `handover` as well as `takeover`.
- **[devices-ui.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/devices-ui.ts):** Route online `continueHere` through the owner-commits move (eliminating the 4 s timeout bug where a slow host is treated as offline); show *"Handed to B — starting"* until B reports running.

### Delete
- **[control/seal.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/seal.ts)**, `sealHead`/`sealOf`/`currentSeal`, `sealedMode` in [control/settings.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/control/settings.ts), and `#carry` in `service.ts` (keep old `seal` entries ignored as unknown kinds on read).
- From `move-chat.ts`: `hold`/`release`/`cancel` roles, `HOLD_MS`/`HOLD_RENEW_MS`, `LIMBO_MS`/`LIMBO_SILENT_MS`, `startWord`, `heard`, `STALE_MS`, `takeBack`, `#committing`, `#cancelled`, `#asking`, `#heldClosed`, `MoveNote`.
- From `move-follow.ts` and `service.ts`: `handed-*.json`, `#handed`, `#newsPending`, `#leaving`, `#cameFrom`, `holdForContinue`/`releaseContinue`, duplicate `stillMine` checks.
- From `become-host.ts`: `.point` recovery (`dropPoints`) and split `AliasJournal`/`AdoptedFile` files.

### Smallest Safe Build Order (App Working After Every Step)
1. **Start gate + continuous stop (`ipc-handlers.ts`, `service.ts`):** Gate every resume in `startSession` on `mayRunHere(chat)` and continuously end sessions not owned by `self`. Zero wire changes; immediately closes stale-button split-brain.
2. **Unified `ChatBinding` record (`become-host.ts`, `service.ts`, `chat-feed.ts`):** Introduce `<mesh>/bindings/<hash>.json` with one-time migration from `placed/` and `adopted-*.json`. Fixes multi-source file-binding drift while keeping current moves working.
3. **`handover` entry in `entries.ts`, `decide.ts`, `host-change.ts`, `become-host.ts`:** Add, fuzz (`decide-fuzz.test.ts`), and support placing + reading `mode` from `handover`. Current move protocol still runs; mixed builds stay safe.
4. **Switch `move-chat.ts` and `devices-ui.ts` to owner-commits:** Move uses `move` + `prep`/`ready` + owner stop → EOF → `handover` + single `bounce` on failed start; online `continueHere` uses the same path; `sendHeld` becomes state-gated. Re-run `handover-sim`, `move-safety`, `move-late-news`, `phone-send-during-move`, `stopped-turn-moves`, `carried-mode-move`.
5. **Delete obsolete machinery:** Remove `seal.ts`, `handed-*.json`, `sealedMode`, `#carry`, limbo/cancel/renewal code, and old hold paths.

---

## 5. Still Disputed or Needing Real-Program Tests

### Still Disputed (Product / Design Calls)
1. **Cold-restart on A after a rare post-preflight failure on B:** Under owner-commits, if preflight passes on B, A closes Claude Code, commits `handover`, and then B's launch crashes, A must cold-start Claude Code on bounce-back (losing live terminal scrollback and taking another 1–60 s). Confirm this rare UX cost is acceptable to eliminate taker-commits complexity.
2. **Wait vs. refuse on `reply-running` (P5):** Immediate refusal in the engine with optional UI auto-retry keeps the protocol stateless, whereas holding a queued move in the engine survives closing the popup. Pick one.
3. **Offline "Continue here" permission mode (P6 vs. P3):** If A tightened permissions offline before dying, B's stale copy still shows the looser mode. Confirm whether the warning dialog alone suffices (matching [carried-mode.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/carried-mode.ts)'s no-caps rule) or if unsealed offline takeovers should default to a stricter mode unless explicitly overridden.

### Must Test Against Real Claude Code
1. **Post-exit file writes (`endSession` → EOF):** Verify whether any child/helper process of Claude Code still flushes JSONL lines *after* the main process exits (`waitpid`), or whether killing the process group guarantees zero writes after exit.
2. **Placed-beside resume (`nameDiffersFromLines` in [become-host.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh/become-host.ts#L55)) & file adoption:** Test whether current Claude Code reliably resumes `<newId>.jsonl` when lines inside carry `<oldChatId>`, confirm what new filename it writes to, and verify whether `/compact`, `/clear`, or rewind can rotate files without firing `onTranscriptStart`.
3. **Early Stop before first write:** Test pressing Stop 100–500 ms after sending a prompt—verify what Claude Code writes (or omits) in JSONL and on `endSession`, and how `claude-queue` quarantine + `queued_command` attachments behave if a move starts immediately after Stop.
4. **Slow or wedged startups vs. `cameUp` ([mesh-move-host.ts](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/app/desktop/src/main/mesh-move-host.ts#L107)):** Test a 35–55 s cold start and an expired OAuth token (which can hang at Claude's theme/login prompt instead of exiting) to ensure `T_START` / `cameUp` neither falsely bounce a slow healthy start nor report `RUNNING` on a wedged prompt.
5. **Mid-session file rewrites:** Trigger real Claude Code rewrites/rewinds and verify `ChatFeed`'s new-generation version is the exact `version` stamped into `handover` and forked by B.
