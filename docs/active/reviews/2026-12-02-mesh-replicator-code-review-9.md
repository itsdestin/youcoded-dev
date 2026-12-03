# Replicator review 9 (independent, read-only), session/64-mesh-sync-build @ 18fd7c44b

Harness, tests, outputs and the mutant list: `docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-9/` (bulky output and every copy of app source are under its `scratch/`, which must stay out of version control). Nothing in the app checkout was edited or committed and no `npm install` was run. I ran vitest from `desktop/` with my own config (`vitest.r9.config.ts`). The project's `replicator-world.ts` is imported by path as transport only (in-memory relay, real Link, real crypto, real store). All assertions and the schedule generator are mine (the generator is adapted from my review-8 one; its oracles are re-read for this round). Relay numbers were read from `wecoded-marketplace/worker/src/mesh/protocol.ts` and `relay-room.ts`.

## Verdict

**NOT SAFE to build the rest of the feature on yet, but narrowly.** Review 8's two big problems (the relay cut-off and the flooding of serving) are fixed in the cases I could build. The new record rule (item 4) held against every attack I tried except one. In 1,700 randomised schedules I found **no quiet wrong answer**: no acknowledged line vanished, no two in-sync devices held different bytes, nobody ended in an unnamed state that did not move.

What stops me from saying SAFE:

1. **The root-cause fix for the permanent `diverged-from-own-signed-head` is not crash-safe (F1).** The store gets the refilled lines first and the writer's record follows afterwards. A process death between the two leaves exactly the old permanent state: the chat on that writer device says `diverged-from-own-signed-head` and refuses every write, two hours of virtual time later still. It is loud, but it has no exit, and review 8's condition 4 asked for an exit.

Everything else I found is loud, bounded and minor, but two items should be fixed with it (F2, F5).

## Findings, most severe first

### F1 (high, loud, permanent without an exit; narrow window): crash between store refill and the own record
What a user experiences: on the device that writes a chat, after a restore and a refill from the other devices, if the app is killed (or power fails) in the instant between the lines being saved and the record being updated, then at the next start that chat can never be written to from that device again. The status shows `diverged` / `diverged-from-own-signed-head`. All other devices hold the same bytes. Nothing is lost; the device simply cannot continue its own chat. Quiet or loud: loud, with no way out.
Reproduction: `d2-crash-before-record.test.ts` (the crash is emulated by making `ownRefilled` do nothing, then restarting over the same folders, which is the state a kill at that point leaves). `crash=true`: after 30 virtual minutes and again after 2 more hours the status is `diverged diverged-from-own-signed-head` and `append refused writer-diverged-from-own-signed-head`. `crash=false` (control): `in-sync`, append saved. Mutant M3 (record update removed) is killed by this test, which shows it pins the refill path but not the crash window.
Why: `receive.ts` calls `ctx.ownRefilled` only after `store.append` returned. The record that is left names a different history at a lower count, which the gate cannot tell from a real two-histories case.
Direction (small): raise the record BEFORE the store append (to the signed head the batch carries; a crash then leaves "record above store", which is the loud but self-healing `refilling` state), or give the state an exit.

### F2 (medium, loud, self-recovering): hostile askers can still get an honest device cut off once, because answers are never refused by the budget
What a user experiences: while many hostile devices ask at once, the honest device's connection is closed by the relay and reconnects after about a second; frames in that second are lost and resent later.
Reproduction: `d4-flood-relay.test.ts` with `NHOSTS=14 CHATS=30`: `A relay {"closes":1}`, `lastClose byOp {"pass":301}` (A alone sent 301 passes in 10 s); B still got 30/30 chats. With 3 hostile and with 7 hostile: 0 closes, B got 60/60 and 40/40 chats. Cause (read from code): answers use `budget.spend()` which is never refused, and each asker starts with 12 answer tokens (`ansTokens: 12`, above its cap of 8), so 14 askers can force a burst of about 170 answers at once on top of the device's own traffic. After the burst each asker is held to its share (about 3 answers a second in total), so I did not find a repeating loop. I did not reach the 15-hostile case with more than one run, and the 13/14-hostile setup needed a different time-stepping than the project's `settle` (settle timed out at 60 s with 15 devices; harness limit, not a finding).
Also: the builder's test "a reconnect of all sixteen devices at once ... closes nobody" FAILED once in my 8-file baseline run (the machine load average was 8 to 13; the failure text was cut off by my filter) and PASSED when run alone (243 s). I could not reproduce the failure, so I call it unexplained, not a product fault.

### F3 (low-medium, loud-ish): a session for a big line is dropped by the 30 s stall timer while its parts are still going out, so a re-ask starts a second stream
What a user experiences: a chat with a line of 30 to 60 MiB (a pasted image) arrives, but 2 to 4 times slower than it should (60 to 120 virtual seconds instead of about 26), with hundreds of `part-out-of-order` restarts on the receiver. It does complete; I did not find a livelock.
Reproduction: `d3-biglines.test.ts` (60 MiB, 2 devices: finished at 120 s, `serve-stalled` 2, `part-out-of-order` 230; 60 MiB with 3 devices: 60 s and 211; 3 lines of 30 MiB: 100 s, 250 and 120). Cause: `armSession` releases a session after 30 s without an ack even while `pumping` (the parts loop in `sendBatch` does not check the session), so the next ask passes the `old?.pumping` guard (the session is gone) and a second stream is queued behind the first. The new guard (mutant M5) is pinned and works for asks that arrive before the release.

### F4 (low, local view only): a damaged longer unlisted copy hides a healthy shorter one
Reproduction: `d6-view-damaged-candidate.test.ts`: two unlisted copies, X1 (5 lines) and X2 = X1 + 2 lines; with X2 reported damaged from line 1 the view shows only X2 (7 lines) and hides X1. Listed covers got the "good lines" rule this round; the "prefix of a longer unlisted copy" step (`inLonger`) did not. The bytes stay on disk; only the derived list is wrong.

### F5 (test gaps, not product faults)
Mutants of this round's guards that no test kills (table below): link hold pacing (M8), link fetch pacing (M9), ack pacing (M14), the unconditional `spend` of passes (M15), the serve queue pick (M16, review 8 condition 5 asked for it), the division of the serving budget among askers (M6b) and the equal-count re-point of the own record (M3b).

## What I tried that held

- **Item 4, attack by replay** (`d1-ownrecord-replay.test.ts`, 2 modes): writer restored to 6 lines, wrote a second history to line 10 while the only holder of the first history (signed by the writer before) was away; then store alone rolled back to 6 and the old history's genuine signed batch replayed to it (from a hostile-only source, and with both peers honest). The record is re-pointed to the old history, yet every line of both histories ended held (A7 to A10 and B7 to B10), as two listed versions via the self-fork path (`writer-self-fork`), writer writable, nothing GONE. The record is not the only detector; the peers' signed points and the self-fork backstop catch it.
- **Item 4, record never lowered** (`d5-record-never-lowered.test.ts`): a peer holding only a signed point at 7 serves a store rolled back to 4 while the record names 10: the writer stays `stuck(own-newer-lines-missing ... up to 10)` and refuses to write. Mutant M2 (allow lowering) is killed by it.
- **Item 3**: `d7-claim-window-honest.test.ts`, 340 chats refilled by one honest holder over 420 virtual seconds (past the 5 minute window): no chat was ever shown `stuck` falsely. A device that toggles its claim cannot restart the window (`claimFirst` persists until a batch reaches the claim); a claimer that delivers one line per window does not extend it either (`since` is `claimFirst`-based); sequential claimers each get their own 5 minute window, so the worst case is bounded by the number of claimers times 5 minutes (at most about 75 minutes), then `stuck(... claimed but not delivered by: X ...)`. A restart resets it (accepted). Mutant M4 killed.
- **Item 5**: the "damaged" answer comes from the local store, not from a peer, so a peer cannot forge it; the stale-copy guard is killed by the builder's test (M1) and other paths (`receive`, `checkRepair`) are unchanged and still retire.
- **Item 2, re-ask**: after a lost stream the session is released (stall timer 30 s) or not pumping, so a re-ask always starts a fresh session; the only strand case is F3 (slow, not stuck).
- **Item 1, mirrored numbers**: `relay-limits.ts` 10 s / 300 / 100 equal the relay's `RATE_WINDOW_MS` / `RATE_MAX_MESSAGES` / `RATE_MAX_HOLDS`. Relay's flood counter counts a refused hold again as a message, which the world's model also does. Budget exhaustion delays (retry timers) and never drops: holds wait in the link outbox, fetches and acks wait, asks re-arm.
- **Item 6**: apart from F4, no legitimately held listed copy was hidden (builder's tests plus my fuzz oracle U3 and "acked line listed somewhere").
- **Fuzz oracles**: acked line held somewhere (unless a restore destroyed its last copy); no duplicate lines; no forged line in the writer's root; all-in-sync copies identical; no in-sync-with-nothing; frames per instant under 400 from honest devices; quiet hour changes nothing; every end state in-sync-identical or a named state; honest devices never cut off by the relay (new).

## Run counts

- Randomised schedules (hostile roster devices: forks, forged lines, lying heads/naks/acks, want floods, forged roots; restores of store/replicator/witness; kills; chaos drops/dups/delays; offline spells), real replicator, relay rules on: **1,700 seeds** in 34 chunks of 50: seeds 910001-910600 (3 honest + 1 hostile, 18 steps, restore bias 0.15), 920001-920500 (4 honest + 3 hostile, 22 steps, restore bias 0.3; the last chunks were cut off when I stopped it), 930001-930600 (3 honest + 2 hostile, 18 steps, restore bias 0.5). Result: **0 relay cut-offs of honest devices, 0 duplicate/forged/in-sync-different findings.** 12 seeds reported something: 3 were `world did not settle in 60000 ms` (930134, 920082, 910146); each passed when re-run alone (so: a harness time gate under load, not a product fault; I did not prove it was load, only that it does not reproduce); 9 were `O3` `stuck own-newer-lines-missing` (910025, 910217, 910345, 920212, 920218, 930488 and three more in the range files), where my own oracle recorded that the restore of the writer's store destroyed the last copy of lines (the fuzz log says `lost N`); I re-ran 910025 and 910217 alone, same result. Those are the loud, owner-decision state accepted since review 6.
- Directed tests (each passes or fails as stated above): d1 (2 modes), d2 (2), d3 (3 sizes), d4 (3, 7, 14 hostile; the first 13-hostile attempt timed out in my own settle), d5, d6, d7.
- Mutation: 19 mutants (table), against 9 files in the first pass (replicator-review6, -unlisted, -catchup, -review5, relay-limits, link tests, and my d1, d5, d2), three mutants at a time; M2, M3 and M3b re-run alone against d1, d2, d5 because my first pass shared snapshot folder names between parallel runs (my harness fault, fixed with the process id). The baseline of those 9 files failed once (the 16-device reconnect test, see F2) and passed alone.
- Machine load average 6 to 13 throughout; no run was blamed on load without a passing re-run.

## Mutants

| id | change | result |
|---|---|---|
| M1 stale-retire | remove "damaged answer retires only the current copy" | killed (builder's review6 test) |
| M2 own-lower | allow the record to be lowered by a refill | killed by d5 (first parallel run said survived: my collision; re-run alone: killed) |
| M3 own-off | record never follows a refill | killed (builder's review6 and my d2) |
| M3b equal re-point | no re-point at an equal count with another hash | SURVIVED (no test pins it; d1 ends healed either way) |
| M4 claim window | claimers always count as holders | killed |
| M5 repeat ask | repeat ask while sending starts a second stream | killed |
| M6 asker budget | serving wait always 0 | killed |
| M6b asker share | budget not divided among askers | SURVIVED |
| M7 covered-good | listed copy covers all its lines even if damaged | killed |
| M8 link hold budget | link sends holds without asking the budget | SURVIVED |
| M9 link fetch budget | link fetches without waiting for room | SURVIVED |
| M10 ask rate | asks not rate limited | killed |
| M11 answer rate | answers not limited | killed |
| M12 intro push rate | announcement push not limited | killed |
| M13 intro per version | push once per version removed | killed |
| M14 ack wait | acknowledgement not paced | SURVIVED |
| M15 pass spend | passes not counted in the budget | SURVIVED |
| M16 queue pick | serve queue picks first, not fewest sessions | SURVIVED |
| M17 quarantine cover | candidate covered by any copy | killed |

7 of 19 survive. M16 is condition 5 of review 8, still open. I ran the builder's other replicator test files on none of the survivors, so a survivor here may still be killed elsewhere; I did not check.

## Review 8's six conditions

1. **Rates inside the relay's real limits, link paced, world models close/refuse:** mostly holds. Numbers match the relay; the world closes/refuses by default; 3 and 7 hostile flooders and the builder's 300/1,000-chat tests leave honest devices uncut. Two gaps: 14 hostile askers cut A once (F2), and the link's own pacing is not pinned by any test I ran (M8, M9, M14, M15).
2. **Per-asker budget so flooders leave honest catch-up within seconds:** holds for 3 and 7 hostile (B complete, A uncut); with 14, B completes but A was cut once; dividing the budget among askers is not pinned (M6b).
3. **Claimed-but-not-delivered ends in `stuck`:** holds (M4 killed, no false `stuck` for honest slow delivery).
4. **A writer whose record does not match its store has an exit:** partly. The refill path (seed 600096) is fixed and the record is never lowered, but the crash window (F1) reproduces the permanent state with no exit.
5. **Pin the guards (slot, pace, push gap/rate, queue pick):** partly. C-PACE, push gap and push rate are killed; the slot rule was deleted by design; queue pick (M16) and the link guards survive.
6. **Smaller:** `quarantinedCopies` is set in the chat status and the world's incarnation probe covers 0 to 32 (read in the code; not tested by me).

## Not covered

- Seed 10496's original failure and the 40-minute CPU spin (seeds 504401-504800, bias 0.5): not attempted.
- Crash/kill at every single file operation and full-disk runs: I did NOT do an exhaustive sweep. I covered the two orders around the own record with directed tests (store before record: F1; record before store does not exist in the code) and a crash between the two record files was only reasoned (one record file valid, the other old: `effective` takes the higher count; disagreeing at one count: `effective` null and the store plus the peer gate is used; neither is a permanent refusal). The stale-retire guard was read and tested only through the builder's stale-copy hook.
- A hostile relay beyond the world's drop/duplicate/delay/offline switches (chaos mode in the fuzz): no selective withholding or reordering by content.
- The real relay and real link; Android; more than 14 hostile devices (a 15th); the 16-device reconnect failure (F2) beyond one passing re-run; big-line sizes between 30 and 60 MiB with two askers at once; the builder's full suite on the surviving mutants.

## Conditions for SAFE

1. Fix F1: raise the writer's own record before the store append (or give a record that is below the store and disagrees with it an exit), and add a test that kills the "crash before record" state (d2 `crash=true` must end `in-sync` and writable).
2. F2: count answers against the budget (refuse or delay when the share is spent) and start the per-asker answer tokens at their cap, so 14 askers cannot burst past the relay limit; add a test with at least 13 hostile askers (not through `settle`) with zero closes; explain or fix the one baseline failure of the 16-device reconnect test.
3. Pin the survivors that matter: the link hold/fetch/ack pacing (M8, M9, M14, M15), the queue pick (M16) and the division of serving among askers (M6b), each by a test that fails when the guard is removed.
4. Smaller, not blocking by themselves: stop a serve session from being released by the stall timer while its parts are still being sent (F3); give the `inLonger` step of `unlistedView` the same good-lines rule (F4).
