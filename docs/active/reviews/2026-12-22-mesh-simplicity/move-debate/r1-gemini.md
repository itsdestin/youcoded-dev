Here is the simplest protocol and state machine designed from [PROBLEM.md](file:///home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/gemini/debate/PROBLEM.md) alone.

---

### 1. Core Data Model (Clock-Free, Deterministic)

Every device keeps three append-only, signed logs, replicated lazily via relay or Wi-Fi:

1. **Membership Log (per person):** `ADD_DEVICE(id, pubkey)` and `REMOVE_DEVICE(id)`, signed by an existing non-removed device. Removal is permanent.
2. **Control Log (per chat):**
   - Ownership entries:
     - `CREATE(epoch=1, owner, settings)`
     - `CLAIM(epoch=e+1, owner=B, prev_hash, base_head, settings, ticket)` — normal move, embedding a `HandoffTicket` signed by the owner of `prev_hash` at epoch `e`.
     - `TAKEOVER(epoch, owner, prev_hash, base_head, settings)` — explicit "Continue here", signed by `owner` with no ticket.
   - Settings update entry: `SET_SETTINGS(owner_entry_hash, seq, settings)` — signed only by the owner of that ownership entry, with monotonic `seq` starting at 1.
   - **Deterministic winner rule:** Ignore entries with invalid signatures, `CLAIM`s with an invalid ticket, or ownership entries whose `owner` is in `removed_devices`. Among remaining ownership entries, the unique winner is the maximum by:
     `(epoch, kind == CLAIM, entry_hash)`
     No wall clocks are used. Any two devices with the same entries compute the exact same owner and settings. Active settings are the highest `seq` `SET_SETTINGS` for the winning entry (or the winning entry's own `settings` if none).
3. **Store (per chat):** A hash-chained tree of signed entries, each naming `(parent_hash, owner_entry_hash, op, payload)`. Three record operations:
   - `APPEND(lines[])` — new complete JSONL lines appended by Claude Code.
   - `SNAPSHOT(full_lines[])` — full file content recorded whenever Claude Code rewrites or rotates the file.
   - `USER_SENT(msg_id, text)` — written by the owner immediately before feeding a prompt to Claude Code.
   - **Main chat vs. second versions:** The main chat is the chain from genesis to the winning owner's latest store entry (passing through its `base_head`). To materialize the JSONL file at hash `H`, walk back from `H` to the nearest `SNAPSHOT` (or genesis) and replay subsequent `APPEND` entries. Any store leaf not an ancestor of the winning head is deterministically shown as a **labelled second version** (e.g., *"Saved version from Device A"*).

---

### 2. Counts: States, Messages, and Timers

**Per-chat device states (6):**
1. `IDLE` — Not running the chat; follows the winning owner.
2. `RUNNING` — Winning owner of epoch `e`, Claude Code running. Holds one local boolean, `turn_in_progress`.
3. `PREPARING` — Owner A checking B's readiness while A's process stays running (idle) and new prompts are held.
4. `HANDING_OFF` — Owner A stopping its process, sealing `H_end`, and awaiting B's `CLAIM` or `MoveDeclined` (persisted on disk).
5. `UNCERTAIN` — `T_HANDOFF` expired after A sent a ticket; A stays stopped, tells the user B's status is unknown, and offers "Continue here" (persisted on disk).
6. `STARTING` — Target B syncing to `H_end` (or `H_local`), materializing the file, and starting Claude Code before writing `CLAIM` or `TAKEOVER`.

**Protocol messages (11):**
1. `MoveRequest(chat_id, expected_epoch, target)` — Asker → Owner.
2. `MovePrepare(chat_id, epoch, attempt, head, settings)` — Owner → Target.
3. `MoveReady(chat_id, epoch, attempt)` — Target → Owner.
4. `HandoffTicket(chat_id, epoch, attempt, from, to, head, settings)` — Signed by Owner → Target.
5. `MoveDeclined(chat_id, epoch, attempt, sender, reason)` — Signed by Target → Owner (preflight or start failure), or Owner → Asker (move refused).
6. `SendMessage(chat_id, msg_id, text)` — Any device → Owner.
7. `MessageAck(chat_id, msg_id, status, epoch)` — Owner → Sender (`ACCEPTED` or `QUEUED_FOR_MOVE`).
8. `StopTurn(chat_id, epoch)` — Any device → Owner.
9. `UpdateSettings(chat_id, expected_epoch, settings)` — Any device → Owner.
10. `Heartbeat(chat_id, epoch, state, busy, head)` — Owner → Watchers (UI truth only).
11. `Sync(chat_id, membership[], control[], store[], want)` — Any ↔ Any (carries the 9 signed log record types listed in Section 1).

**Timers (6 — all local monotonic durations; zero timers enforce safety):**
1. `T_PREPARE` (10 s) — Bounds preflight wait on A (and initial request acknowledgment on remote asker C).
2. `T_STOP` (5 s) — Graceful exit wait before `SIGKILL` (and post-stop flush settle).
3. `T_START` (65 s) — Bounds store sync + Claude Code startup (1–60 s) on B.
4. `T_HANDOFF` (75 s, strictly `> T_START`) — Bounds A's wait in `HANDING_OFF` before entering `UNCERTAIN`.
5. `T_WATCH` (15 s) — Freshness threshold for `Heartbeat` ("status unknown") and `MessageAck` ("confirmation unknown").
6. `T_TICK` (5 s) — Periodic heartbeat emission (while watched) and idempotent retransmission of unacked `HandoffTicket`, `SendMessage`, and `Sync`.

---

### 3. Who Decides and Writes What, in What Order

**Single rule of authority:** During a normal move at epoch `e`, **current owner A is the sole coordinator**. Every move attempt gets a durable per-epoch counter `attempt` on A (`move_id = (e, attempt)`), never reused.

#### Normal move (all three askers: A, B, or C)
- **Initiation:** If B or C asks, it sends `MoveRequest(chat_id, expected_epoch=e, target=B)` to A. If A asks, it triggers locally.
- **Gate on A:** A rejects with `MoveDeclined` if A is not in `RUNNING`, `expected_epoch != e`, `turn_in_progress == true` (keeps P5 without an extra draining state), or `target == A`.
- **Phase 1 — Preflight (A still running, prompts held):**
  1. A increments durable `attempt`, enters `PREPARING`, stops feeding new prompts to Claude Code, and sends `MovePrepare(e, attempt, H_now, S)` to B (`T_PREPARE`).
  2. B stays `IDLE`, verifies `e` matches its winning epoch, checks Claude Code availability, target folder, and exact support for settings `S`, and pulls store entries up to `H_now` via `Sync`.
  3. If ready, B sends `MoveReady(e, attempt)`. If not (or if B knows a newer epoch), B persists `(e, attempt)` in `rejected_moves` and sends signed `MoveDeclined(e, attempt)` (or `Sync` with the newer epoch).
- **Phase 2 — Freeze and seal on A (strict disk/process order):**
  4. On `MoveReady(e, attempt)`, A persists `HANDING_OFF(e, attempt, to=B, ticket_sent=false)` to disk (`fsync`).
  5. A sends graceful shutdown to Claude Code and calls `waitpid` (`SIGKILL` after `T_STOP`, still waiting for `waitpid`). The child is now dead; no process can write the file.
  6. A reads the active JSONL file to EOF, appends any final `APPEND`/`SNAPSHOT` to its store (`fsync`), yielding exact head `H_end`.
  7. A persists `ticket_sent=true, head=H_end` to disk (`fsync`) — the write-ahead commit point.
  8. A pushes store entries up to `H_end` via `Sync` and sends signed `HandoffTicket(e, attempt, from=A, to=B, head=H_end, settings=S)` to B, starting `T_HANDOFF` (retransmitting both on `T_TICK`).
- **Phase 3 — Start and commit on B (strict order):**
  9. B checks ticket signature, `e == current_epoch`, and `(e, attempt) ∉ rejected_moves`. Enters `STARTING` (`T_START`).
  10. B syncs store to `H_end`, materializes the JSONL file, persists `LocalChatBinding(chat_id, epoch=e+1, active_file_path, ...)` (`fsync`), spawns Claude Code with exact settings `S`, persists `(child_pid, child_start_time)`, and waits for Claude Code to become ready.
  11. **Commit point:** Only *after* Claude Code is running cleanly, B writes and signs `CLAIM(epoch=e+1, owner=B, prev_hash, base_head=H_end, settings=S, ticket)` to its local control log (`fsync`), enters `RUNNING(e+1)`, broadcasts `CLAIM` via `Sync`, and starts emitting `Heartbeat`.
  12. A receives `CLAIM(e+1)`, clears `HANDING_OFF`, enters `IDLE`, and forwards any held messages to B. Asker C sees `CLAIM(e+1)` + B's `Heartbeat` and displays "Running on B".

#### Failed start
- **During `PREPARING`:** `T_PREPARE` expires or `MoveDeclined` arrives. A never stopped Claude Code; A returns to `RUNNING`, processes held prompts, and reports the failure to the asker.
- **During `STARTING` on B** (sync fails, startup crashes, or `T_START` expires): B kills/reaps its child, persists `(e, attempt)` to `rejected_moves` (`fsync`), sends signed `MoveDeclined(e, attempt, reason)` to A, and returns to `IDLE`. B will forever refuse that ticket even if resent.
- **On A receiving signed `MoveDeclined(e, attempt)` from B:** Because B durably promised never to claim `(e, attempt)`, A safely clears `HANDING_OFF`, restarts Claude Code on `H_end` (still epoch `e`), returns to `RUNNING`, processes held prompts, and reports the failure.

#### Either device dying at every step
- **A dies before persisting `ticket_sent=true`:** On restart, A sees `ticket_sent=false`, kills/reaps any orphaned child via `LocalChatBinding`, ingests the file to EOF, and safely returns to `RUNNING(e)`. No ticket left A.
- **A dies at or after persisting `ticket_sent=true`:** On restart, A sees `ticket_sent=true` and **must not** start Claude Code. It re-pushes `H_end` and resends the exact same `HandoffTicket(e, attempt)` under `T_HANDOFF`. If A stays dead permanently, B still completes `CLAIM(e+1)` as soon as `H_end` is reachable (from relay or peers); if `H_end` never reached the relay, B's `T_START` expires, B declines, and any device can run "Continue here".
- **B dies before writing `CLAIM(e+1)`:** B never fed prompts to Claude Code. On restart, B kills/reaps any orphaned child from `LocalChatBinding`, sees no `CLAIM` and no rejection, and either handles A's resent ticket or declines. If B stays dead, A hits `T_HANDOFF` → `UNCERTAIN`.
- **B dies after persisting `CLAIM(e+1)` before broadcasting:** On restart, B sees it owns `e+1`, reaps any orphan, broadcasts `CLAIM(e+1)`, and freshly starts Claude Code on `H_end`. (If startup now fails, B reports the error truthfully via `Heartbeat(state=IDLE)` / UI and can still hand off to another device.) If B stays dead, A hits `UNCERTAIN` and the user can take it back.
- **B dies after persisting `rejected_moves` before sending `MoveDeclined`:** On restart, A's resent ticket causes B to immediately resend `MoveDeclined`. If B stays dead, A hits `UNCERTAIN`.

#### "Continue here" with old device off, and later returning
- Offered whenever the winning owner has no fresh `Heartbeat` (past `T_WATCH`), is removed, or A is in `UNCERTAIN`. Always requires explicit confirmation of a warning naming the active permission settings and possible split, and carries `expected_epoch`. Works with zero other devices reachable.
- Target D enters `STARTING`, materializes its latest local head `H_local`, and starts Claude Code with its latest known settings `S`. If startup fails, D writes nothing and stays `IDLE`.
- Once running, D writes `TAKEOVER(epoch=new_epoch, owner=D, prev_hash, base_head=H_local, settings=S)` (`fsync`) and enters `RUNNING`. `new_epoch` is `winner.epoch + 1`, **except** if D itself is in `UNCERTAIN` at `winner.epoch`, where `new_epoch = winner.epoch + 2` so it strictly beats any `CLAIM(winner.epoch + 1)` the missing target might have written.
- **When old device A later returns:** Upon syncing `TAKEOVER`, A sees a higher winning entry, immediately stops accepting prompts, stops/reaps Claude Code (`SIGTERM` → `T_STOP` → `SIGKILL` → `waitpid`), ingests any remaining lines under its old `owner_entry_hash`, syncs them, and transitions to `IDLE`. Any turns on A after `H_local` appear automatically as a labelled second version. If two offline devices both ran "Continue here" at the same epoch, the tie-breaker `(epoch, kind==CLAIM, entry_hash)` picks one winner on reconnect; the loser stops and its turns become a labelled second version.

#### Straight back again (A → B → A)
- Move 1 advances epoch `1 → 2` (`CLAIM(2)` on B). Move 2 advances `2 → 3` (`CLAIM(3)` on A). Every message carries `epoch` (and `attempt`); any late/duplicated message from Move 1 has `epoch=1 != 3` and is dropped. Returning to A materializes the file strictly from Move 2's `H_end`, never reusing A's stale epoch-1 file.

#### Stopped messages & late lines
- **Stopped messages:** When the user taps Stop (locally or via `StopTurn`), A interrupts Claude Code while keeping `turn_in_progress = true` until Claude Code finishes stopping and flushes (up to `T_STOP`). Because A already wrote `USER_SENT(msg_id, text)` to the store before feeding the prompt, the user's sent message is guaranteed to be in `H_end` even if Claude Code omits an interrupted turn from its JSONL.
- **Late lines:** Impossible in a normal move because A reaps Claude Code (`waitpid`) and reads the file to EOF *before* sealing `H_end`, and B cannot start until it has `H_end`.

#### Messages typed during a move
- Typing device X assigns a UUID `msg_id`, saves the message in a durable local Outbox ("Sending..."), and sends `SendMessage(chat_id, msg_id, text)` to the winning owner (retrying on `T_TICK`).
- In `RUNNING`, the owner checks whether `msg_id` is already in `USER_SENT` along the winning chain (preventing doubling). If not, it appends `USER_SENT(msg_id, text)` (`fsync`), feeds the prompt to Claude Code, sets `turn_in_progress = true`, and replies `MessageAck(ACCEPTED)`. Only then does X show "Sent".
- In `PREPARING`, `HANDING_OFF`, or `UNCERTAIN`, the owner **never** feeds prompts to Claude Code (state-gated, never timer-gated!). It holds them and replies `MessageAck(QUEUED_FOR_MOVE)`. When the move finishes, A forwards held messages and X retries its Outbox to B; `msg_id` deduplication guarantees exact-once delivery. If no `MessageAck` arrives within `T_WATCH`, X honestly displays *"Status unknown — will retry"*.

#### App restart & which file belongs to a chat
- Each device stores a durable `LocalChatBinding(chat_id, epoch, active_file_path, known_session_ids, last_offset, prefix_hash, child_pid, child_start_time)` written **before** spawning Claude Code.
- Never guess files by directory scan or modification time. Track file rotations from the child's stdout session ID and/or OS inspection of `.jsonl` files opened by `child_pid`, immediately updating `LocalChatBinding`. If file length shrinks, `prefix_hash` changes, or the file rotates, emit a `SNAPSHOT` store entry instead of `APPEND`.
- On restart: first kill/reap any surviving process matching `(child_pid, child_start_time)`, ingest `active_file_path` to EOF, then recover from the persisted state (`RUNNING` restarts fresh from store head; `HANDING_OFF` with `ticket_sent=false` resumes `RUNNING`; `HANDING_OFF` with `ticket_sent=true` or `UNCERTAIN` stays stopped and resends the ticket; `STARTING` cleans up to `IDLE` unless `CLAIM`/`TAKEOVER` was already committed).

#### Removed device
- On seeing `REMOVE_DEVICE(R)`, every device permanently marks `R` revoked, stops encrypting new messages to `R`, ignores all protocol messages from `R`, and excludes `R` from winning ownership.
- If `R` was the current owner, all remaining devices show *"Owner device removed — tap Continue here"*.
- Historical store entries signed by `R` remain valid **only** if they are hash-verified ancestors of an entry signed by a non-removed device (or were already stored locally before `REMOVE_DEVICE(R)`), preventing a thief from injecting new history while preserving past chats.

#### Clocks wrong
- Zero wall-clock timestamps appear in any log entry, conflict resolution rule, or state transition. All timeouts use local monotonic clocks. Clocks being years wrong or jumping backward has no effect on safety, ownership, settings, or UI freshness.

---

### 4. Walkthrough of Every Failure Listed in PROBLEM.md

1. **Turns lost at end of move (behind copy):** *Can't happen.* `H_end` is sealed after A's child exits and is named in `HandoffTicket`; B must sync to `H_end` before starting.
2. **Stopped message lost after move:** *Can't happen for what the person sent.* `USER_SENT` is persisted before feeding Claude Code, and `turn_in_progress` blocks moves until the stop settles. *(Admitted nuance: if Claude Code itself discards an aborted turn from its JSONL, the prompt survives in our store/UI, though Claude Code's own resumed context only sees what it wrote to JSONL.)*
3. **Old "chat ends here" dropped newer turns:** *Can't happen.* `H_end` is bound inside a signed `HandoffTicket(epoch, attempt)`; B rejects any ticket whose `epoch != current_epoch`.
4. **Two devices ran (stale button or slow device):** *Stale button can't happen* (requests and "Continue here" check `expected_epoch`). *Slow device can't auto-split* (no timer ever triggers failover or resumes A after `ticket_sent`). *(Admitted residual case: if A is merely slow/partitioned beyond `T_WATCH` and the user manually confirms "Continue here" on B, both briefly run until A hears `TAKEOVER` and stops, keeping A's extra turns as a second version.)*
5. **"Moved" reported, chat ran nowhere:** *Can't happen.* B commits `CLAIM` only after Claude Code starts, and watchers show "Running on B" only with `CLAIM` plus a fresh `Heartbeat`.
6. **Chat given to disappeared device couldn't be taken back:** *Can't happen.* `T_PREPARE` aborts before A stops; `T_HANDOFF` moves A to `UNCERTAIN`, where "Continue here" writes `TAKEOVER(e+2)` (outranking any `CLAIM(e+1)`), and any third device can also take over.
7. **Old device's closing lines arrived after new started:** *Can't happen in a normal move.* A waits for `waitpid` and ingests EOF before sealing `H_end`. *(In offline "Continue here", late closing lines from A belong to A's superseded branch and appear as a labelled second version.)*
8. **After restart, followed wrong file or none:** *Prevented by `LocalChatBinding`.* *(Admitted residual edge case: if Claude Code silently opens a new file without emitting a session ID and the app crashes before fd-tracking records it, that rotation could be missed on restart.)*
9. **Pause on sending expired during slow move:** *Can't happen.* Sending is gated strictly on state (`RUNNING`), never on a timer.
10. **App killed at each step of a move:** *Handled at every step* via write-ahead persistence (`LocalChatBinding`, `ticket_sent`, `rejected_moves`, `CLAIM`) and orphan reaping on boot.
11. **Straight back (A → B → A) used Move 1's leftovers:** *Can't happen.* Every move bumps `epoch`, every retry bumps `attempt`, stale messages are dropped, and A materializes fresh from `H_end`.

---

### 5. Invariants for a Random Simulator

Under arbitrary message drops, delays, reordering, duplication, device crashes/restarts, partitions, clock jumps, slow/failing Claude Code starts, file rewrites, and device removals, assert at every step (and on quiescence):

1. **No reachable split-brain (P2):** No two mutually reachable, synced devices simultaneously run Claude Code for the same chat; at most one device ever runs or appends store entries for a given `owner_entry_hash`.
2. **Single valid claim per epoch:** For any ownership entry at epoch `e`, at most one valid `CLAIM(e+1)` is ever produced.
3. **Log determinism & clock independence:** Any two non-removed devices with the same set of valid log entries compute identical winning owner, settings, main chat, and secondary versions, regardless of arrival order or wall clocks.
4. **No lost or doubled content (P1):** Once synced, every `MessageAck(ACCEPTED)` prompt and every finished AI reply appears at least once across `{main chat} ∪ {labelled second versions}`, and at most once in the main chat.
5. **Exact normal-move continuity:** Every `CLAIM(e+1)` has `base_head` containing all `USER_SENT` and finished turns from epoch `e` (no missing tail, no lines appended under epoch `e` after `base_head`).
6. **No slip during move:** No device in `PREPARING`, `HANDING_OFF`, or `UNCERTAIN` ever feeds a prompt to Claude Code.
7. **No cut-off reply on move (P5):** While the owner is alive and reachable, no move transition kills Claude Code while `turn_in_progress == true`.
8. **Exact settings preservation (P6):** Every `CLAIM` matches the ticket's settings verbatim, and every running child process uses the winning control-log settings.
9. **Truthful UI (P4):** "Running on X" implies X is winning owner and was alive within `T_WATCH` real time; "Sent" implies `USER_SENT(msg_id)` is in the store; "Moved" never appears before `CLAIM` is committed.
10. **Bounded waits & no stuck chat (P3, P7):** Every `PREPARING`, `HANDING_OFF`, and `STARTING` state exits within its timer; after healing with any healthy non-removed device (or local "Continue here"), the chat can reach `RUNNING`.
11. **Revocation finality:** After `REMOVE_DEVICE(R)` propagates, `R` is never the winning owner and no newly signed entry from `R` is accepted.
12. **File isolation:** No two chats on one device share an `active_file_path`, and no orphaned child process survives restart recovery.

---

### 6. Three Weakest Points of This Design

1. **Black-box coupling to Claude Code's files and stops:** Because we cannot modify Claude Code, detecting silent file rotations depends on stdout/open-fd tracking (vulnerable to a narrow crash window before `LocalChatBinding` updates), file rewrites force full `SNAPSHOT` entries that bloat the store on large chats, and if Claude Code discards an interrupted turn from its JSONL, our `USER_SENT` entry preserves the prompt for the human UI but not inside Claude Code's resumed LLM context.
2. **The `UNCERTAIN` recovery friction after `ticket_sent`:** Without a trusted server, once A persists `ticket_sent=true`, if B vanishes before replying—or if A dies after sending the ticket before `H_end` reaches the relay—A cannot safely auto-resume. The user must wait `T_HANDOFF` (75 s) and manually confirm "Continue here" (with a split warning) even when B never actually started.
3. **Serverless device-removal race:** Because any non-removed device can sign `REMOVE_DEVICE` with no root authority or server, a stolen *unlocked* device `R` that still holds its signing key can race a legitimate `REMOVE_DEVICE(R)` by signing `REMOVE_DEVICE(A)` before an offline device `D` syncs. When `D` receives both revocations, it cannot resolve which is legitimate without introducing either a separate root/recovery key or manual local confirmation on `D`.
