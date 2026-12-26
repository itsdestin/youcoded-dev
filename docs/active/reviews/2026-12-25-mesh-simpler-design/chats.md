---
status: active
---
# Mesh chats: the smallest design

**Recommendation:** rebuild the storage, copying and "which copy is it" core around numbered runs. Simplify moving in place. Mostly leave watching alone. I ran no tests or builds. The "after" sizes are estimates from reading.

Paths are relative to `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/`.

## 1. How it works now

The running program writes its own transcript. `chat-feed.ts` copies that into a signed, hash-chained store, and the replicator spreads it. Signed control entries say who runs the chat. Each takeover creates a second stored version and often a second transcript, so later code must work out which copy an entry means (`entry-copy.ts:110-131`, `become-host.ts:129-262`).

- **Size:** about 19,000 lines, including roughly 2,000 in `service.ts` and 699 in `mesh-remote-chats.ts`.
- **Timers and limits:** about 85-90 constants.
- **Journals:** about 20 kinds of on-disk record. How far a copy got is kept in about 6 places.
- **States:** 21 move refusals (`move-chat.ts:23`), 7 move message roles (`:27`), 7 watch states, and about 20 overlapping per-chat Maps and Sets in `service.ts`.

## 2. Target design

**One append-only log per chat, made of numbered runs.** A run is `{n, owner, parent run, from line L, hash at L, reason}`, and only its owner appends to it.

- **One operation replaces many.** These all become "start run n+1 from line L":
  - hand-over and Continue here
  - a rewritten transcript, or Claude Code's new file after a resume
  - a restored backup
- **Second versions come free.** Lines of the old run past L are the second version. A device never merges two histories.
- **Order rule:** the highest run wins. On a tie, a pressed Continue here beats a hand-over, then a fixed id decides (see part 6).

| Question | Answer |
|---|---|
| Per-line signatures, signed heads, witness records | Drop. They let one device prove lines to a third, which trusted devices don't need. |
| Hash chain | Keep one running hash per run, to detect a mismatch. |
| Fork handling, self-fork repair | Drop. A device whose log is behind or different starts a new run. |
| Checkpoints, high-water files, scrub | Drop. Fsync, cut a torn tail on open, refetch damage from a peer. |
| Asides | Keep one: set a damaged file aside once. |
| Two copies on the running device | Keep. The runtime owns its file, and Claude Code deletes old chats and starts new files. Other devices keep only the log. |

**On disk per chat:** `runs.json`, one log file per run, and a rebuildable index. Control entries (title, tags, close, delete) stay.

**Messages:** `have(chat, run, lines, hash)`, `want(from)`, `lines`, plus the move's `give`, `ready`, `yours`.

**Modules:** `log`, `copy`, `runs` (who owns it, what is a second version), `feed`, `move`, `watch`.

**Three chat kinds, one path:** each gets an adapter with three functions: read new lines, write a resumable file, find the reply end. Antigravity's rule that its files are never rewritten lives in its adapter.

## 3. Files, before → after

| Part | Verdict | Lines |
|---|---|---|
| `store/` | Rebuild. Delete recovery, highwater, checkpoint, marks, fork, most of asides | 4,460 → 1,300 |
| `replicator/` | Rebuild. Delete signed-heads, own-record, selffork, forks, repair, compare. Keep pacing: newest first, small pieces | 3,590 → 900 |
| `control/decide.ts`, `combine*.ts`, `host-change.ts`, `entry-copy.ts`, `become-host.ts` | Rebuild on runs | 1,490 → 600 |
| `chat-feed.ts` | Simplify: no generations or lanes | 713 → 400 |
| `move-chat.ts`, `move-follow.ts`, `presses.ts` | Simplify in place, same protocol | 980 → 650 |
| `version-*` | Simplify | 776 → 400 |
| `service.ts`, chat half | One state object per chat | 2,000 → 1,000 |
| `watch/`, `open-watch.ts`, `new-chat.ts`, `real-prompt.ts`, `mesh-remote-chats.ts` | Leave | unchanged |

`chat-fold.ts` and most of `chat-read.ts`'s copy picking also go. The total falls from about 19,000 to 9,000-10,000.

**Cases that cease to exist:**
- diverged, faulted and self-forked chats
- "behind own signed head"
- the 16-rewrite limit
- leftover placed copies in the Resume list
- "which copy does this mean"
- most "still checking" waits

**What is lost:**
- repair of some single-file damage when no other device is reachable
- detection of silent rot in old lines
- protection from a malicious paired device

## 4. Steps

Each step lands alone and ends smaller. `tests/mesh/random-moves-sim.ts` guards all of them; it judges mostly through the public view, so it should survive the rebuild nearly unchanged.

1. **Delete unreachable code:** start-over and leftovers (`service.ts:1554-1574`) and the empty stub (`:1766-1768`). Guard: typecheck and full suite.
2. **Remove the distrust layer:** signed heads, witness records, and the 5-minute "hostile peer" wait (`replicator/replicator.ts`, about `:1255`). Guard: replicator model and crash tests; retire only the hostile-peer ones.
3. **Introduce runs;** self-fork, generations and lanes become "new run". Guard: `chat-feed`, `convergence-fuzz`, `move-chain-keeps-every-turn`.
4. **Put ownership and copy choice on runs.** Guard: `become-host`, `continue-here`, `both-press-at-once`, `decide-fuzz`.
5. **Shrink the store.** Guard: port the crash tests to the run log first.
6. **One per-chat state;** delete the hand-over journal, since the log already says who owns the chat. Guard: `move-table`, `move-together`.
7. **Remove move timers** the earlier steps made pointless.

Step 3 is the point of no easy return. If the simulator isn't clean there, stop: steps 1-2 still stand.

## 5. Risks to re-prove on two real computers

The 12/12 result does not carry over. After steps 4 and 6, repeat:

- 12 moves, both directions, Claude Code and native, then Antigravity
- app killed during a hand-over, on each side
- sleep and wake, and a slow link
- Continue here on both computers while offline
- resume after a restart, then move
- an old backup restored
- first pairing where both computers already have the chat, including GitHub sync history
- a full disk, and a phone holding every chat

**Biggest risk:** first pairing. Two old copies have no common run, so one real comparison must remain: a prefix is absorbed, a difference becomes a second version.

## 6. Would change what the user decided

Nothing necessarily. Two to check:
- The tie rule must honour "first heard wins, the second is told".
- Dropping rot detection slightly weakens "no quiet wrong answers".

## 7. Bugs found by reading (none reproduced)

1. **Stop needing two presses: likely cause, native chats.**
   - `harness/native-session-host.ts` `startTurns` marks the chat busy, then delays the turn. Its own comment says "a Stop in that gap is lost".
   - `runTurns` then awaits `specialistCatalog.ensureFresh`, which widens the gap, plausibly most on the first turn after a restart.
   - `interrupt()` (`harness/harness-session.ts:2332`) sets a flag that `beginTurn` (about `:1359`) clears.
   - **To confirm:** the log added in `bff4e2003` should show `known: true, running: false` on the failed press.
   - **Fix:** record Stop against the claimed turn. This does not explain Claude Code chats.
2. **False reason:** a computer that never answers is reported as `cannot-start` (`move-chat.ts:533-535`).
3. **Syncing can end silently:** after 16 rewrites a chat "is no longer followed" (`chat-feed.ts`, `nextGeneration`). An earlier review says no screen shows this; I didn't recheck.
4. **New messages may stop leaving a device:** the writer refuses its own lines when no device has its missing ones (`replicator/replicator.ts:1280-1350`). `resupply` may rescue it; not traced.
5. **Possible write to the wrong version:** `hostedChild` (`service.ts:1638-1641`) takes the first child without checking it matches the current host entry. Plausible, not proven.

## Not checked

- **Only skimmed:** `replicator/serve.ts`, `directory.ts`, `wire.ts`, most of `receive.ts`; `store/recovery.ts`, `store/control.ts`, half of `store.ts`; `control-log.ts`, `combine*.ts`; `watch/` internals; `version-*`.
- **Not read:** the GitHub sync import, Android, Antigravity internals, the on-screen Stop path.
- **Assumed:** every frame between devices, including copies the relay stores, is authenticated by device. Step 2 depends on this, so verify it first.

### Critical Files for Implementation
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/replicator.ts`
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/store.ts`
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/control/decide.ts`
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/service.ts`
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/tests/mesh/random-moves-sim.ts`
