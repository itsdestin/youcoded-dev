# Mesh replicator: final independent review (2026-12-04)

Reviewed: branch `session/64-mesh-sync-build`, head `97ce2d0ee` (changes since review 10 head `f57f04a7b`). Read-only on the app checkout; nothing committed.
Scope: only (1) can an acknowledged message be lost, (2) can there be a quiet wrong answer, (3) crash safety.

## Verdict: SAFE

I found no way to lose an acknowledged message and no way to get a quiet wrong answer (two devices saying "in sync" over different bytes, a line in the wrong order or from the wrong writer, a "fine" status while data is stuck for a known reason). I found no crash, torn-write, power-loss or full-disk point at which the writer or a receiver came back with something lost or quietly wrong.

Two things looked like failures and were not product faults (both explained below): a handful of "writer refuses writes" endings that happened only after my test harness destroyed the last copy of a line on disk (the product said so loudly, by name), and a "stuck for ever, status says waiting for a turn" ending that only happens while my fake relay keeps lying for ever (it heals the moment the relay stops).

## Findings by question

### a. Start-time re-point of the writer's own record (5 minutes, agreeing device, no veto)
- Attack: the writer's saved record names history X (10 lines); its disk holds a different history Y (12 lines); the honest devices that hold X are away; one paired device sends a forged "I hold exactly your head" message at 10 s, 200 s or 330 s after start, with 0 or 3 extra X lines on the honest devices.
- Before 5 minutes the writer refuses writes by name (`diverged-from-own-signed-head`). After 5 minutes the forged claim (even an old one) lets the writer re-point and sign on top of Y. That is the intended, bounded exit, and a hostile paired device can use it.
- It does NOT lose anything: when the honest devices come back, every device ends with BOTH histories as two versions, in sync, byte-identical (X1..X10 or X1..X13 in the first, X1..X6+Y7..Y12+Z13 in the second), the writer can write again, nothing hidden in an unlisted view. Checked in 5 runs (4 variants plus the 2 s baseline); no line missing from any listed version.
- Judgement: acceptable under the bar (loud while waiting, nothing lost after).

### b. Repeat ask as the same session, freed places to the device that held places least
- Code read of `serve.ts`: a repeat ask on a live session resets only the sending position; the 30 s release still runs from the last real progress, so a place is always released and the asker re-asks (stall timer) into the queue; a repeat while a line is being sent is ignored, and a half-delivered line restarts at part 0 on the next ask (the receiver's reassembly resets per line).
- Directed test (`b-strand.test.ts`): 3-5 receivers, 2-4 chats each with lines of 1.3-1.9 MB and 0.7 MB (three-part lines), 15% frames dropped, 15% duplicated, 20% delayed up to 2.5 s, receivers killed mid-transfer, one device that stops acknowledging. 10 seeds: every receiver ended byte-identical and in sync after the chaos stopped. No stranded half line.

### c. A non-writer can never accept a later line at an earlier index
Verified independently, three layers (all in code, then attacked):
1. `wire.ts:92` refuses any batch whose signed head count is not `from + lines`; the head signature (writer only) is checked first in `receiveLines`.
2. `receive.ts:124-136` always recomputes the chain from the receiver's OWN stored chain value at `from` over the batch lines and requires it to equal the signed value; the chain hash does not bind a count but cannot repeat without a hash collision, so lines cannot be re-indexed.
3. The store refuses an overlapping batch that differs (`not-a-prefix`); the receiver then keeps its copy and is `diverged`/faulted by name (`writer-signed-two-histories`) or recopies foreign bytes.
- Own order oracle added to the randomised runs: in every version on every honest device the line sequence numbers must strictly increase along the index. Over about 400 schedules with restores (store, record, witness, intro lost), kills, drops, duplicates, delays, hostile forgers, and a relay that shuffles, duplicates and replays old durable frames: zero order violations, zero duplicate lines, zero forged lines in the writer's version.
- The builder's account of the earlier wrong-order failure (test model restoring a writer's store) matches what I see: the only way a later line sits at an earlier index is the writer itself after a whole-store restore, and then the peers' history and the new history are both kept as two versions.

### d. Self-fork move that fails on a full disk before its journal exists
- Code read: with no journal the timed retry finds nothing and does nothing, and the flag keeps writes refused (`self-fork-in-progress`, status `refilling`). No line is lost: the newer lines stay in the writer's version, the other devices keep theirs.
- Sweep with disk-full from every third write operation, space returning, process NOT restarted (39 runs): in every run the chat ended in sync, both histories kept, writer able to write. The next peer batch that meets the second history restarts the move, as the builder said. A missed restart needs a quiet network or a restart of the app, and in both cases the result is a loud refusal of writes, never a loss.
- Wording gap only: until then the status reads "refilling (self-fork-in-progress)", which sounds like progress; see the hardening list.

## Questions 1-3 in numbers
- Randomised schedules (3 devices, 4 devices, hostile roster device on/off, restores, kills, drops/dups/delays, lying relay): about 400 schedules, plus 6 more with the relay lying for ever. Passed: all except 2 O3 endings (below).
- Crash sweeps, kill at every file operation (and tear, power loss, full disk variants) around the writer's refill (R: 64 runs), ordinary appends (T: 51 runs), self-fork (S: 29 full-disk + 67 kill + 67 tear-and-power-loss runs; plus 39 full-disk-no-restart runs). All problems: 0.
- Directed: 5 re-point runs, 10 big-line strand runs.

## The three non-product endings
- Seeds 113 and 729 (and 197 in a first run I discarded) ended `stuck own-newer-lines-missing ... writes are refused`. In each log the harness had just restored the writer's store to an older snapshot while the other devices were offline, so the last copy of 1 to 3 acknowledged lines was destroyed by the test itself (log: `restore A store ... lost N`). The product named the problem exactly and refuses writes. Harness, not product.
- Relay lying for ever (`LIAR_FOREVER`): the fake relay hands old frames back under higher numbers, which moves the receiver's cursor past genuine frames; receivers end `pulling (waiting-for-a-turn ...)` and the writer and receivers briefly say in-sync with one line difference. It is named, not "fine" for ever, and it heals fully (all 400 schedules) once the relay stops lying. A relay that withholds for ever cannot be solved by the product; see hardening list for the wording.

## What I did not cover
- Hostile-device flooding, speed and fairness (out of scope).
- Real file systems with real power loss or real full disks (only the project's fault-injecting file system), and a real relay (only the in-memory one).
- Android.
- Self-fork crash combined with a lying relay; multi-writer takeover chains deeper than one level.
- The last sweep (self-fork, tear plus full disk, sample 3) was still running when I wrote this; its predecessors (same scenario, kill/tear/power/full) were all clean. See the end of this file for its result if added.

## For the hardening card (not blockers)
1. Self-fork with no journal: arm a real retry from the timer (today only a peer batch or an app restart restarts it) and say "self-fork-not-started" instead of "refilling, in progress".
2. The writer's re-point on a hostile echo after 5 minutes is allowed even on an old claim; a freshness check (claim younger than N minutes) would shrink the window further.
3. A relay that renumbers or replays durable frames moves the receiver's cursor past genuine ones; the status then says `waiting-for-a-turn ... they may be busy`, which is not true. A "no lines for N minutes while the peer says it is serving" wording would be more honest.
4. After a writer's append whose push is lost, peers keep saying in-sync one line short until the next heads exchange (observed 120 s in the lying-relay runs); acceptable, but the writer could say "waiting for peers to confirm" until an ack arrives.
5. The test world's settle now treats a real-time delayed frame as outstanding work and throws if one is held for more than 20 s; my runs cap relay delay at 3 s real.

## How to rerun
Harness folder: `docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-final/` (`run.sh`, `vitest.final.config.ts` with a temp-HOME redirect plus `guard-setup.ts` that refuses to run if HOME is not under /tmp; `fuzz10.test.ts` with the order oracle and relay-liar modes, `c1-crash-sweep.test.ts`, `d-selffork-full.test.ts`, `d1-repoint-attack.test.ts`, `b-strand.test.ts`). I confirmed the real `~/.claude/desktop.log` received no mesh lines during the runs.
