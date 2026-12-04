# Replicator review 10 (independent, read-only), session/64-mesh-sync-build @ f57f04a7b

Harness, tests, outputs and the mutant list: `docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-10/` (bulky output and every copy of app source are under its `scratch/`, which must stay out of version control). Nothing in the app checkout was edited or committed, no `npm install` was run. I ran vitest from `desktop/` with my own config (`vitest.r10.config.ts`). The project's `replicator-world.ts` (in-memory relay with the real relay's close/refuse rules, real Link, real crypto, real store) is imported by path as transport only; every scenario, the hostile behaviours, the schedule generator and all oracles are mine. Relay numbers were checked against `relay-limits.ts` (10 s / 300 / 100), which review 9 had already matched to the worker's `protocol.ts` / `relay-room.ts`.

## Verdict

**SAFE to build the rest of the feature on, narrowly, with one follow-up I would fix before the status screens are built on top of it (F1).**

I could not produce a quiet wrong answer. In about 1,850 randomised schedules (hostile devices that forge, lie about heads, echo an honest device's head, flood; restores of every combination of store, replicator folder and witness; kills; dropped, duplicated and delayed frames; offline spells), plus about 1,100 injected crashes, torn writes, power losses and full disks around the writer's own record, the refill, the self-fork and ordinary appends, no acknowledged line vanished, no two "in-sync" copies differed, no honest device was cut off by the relay, and every end state was either in sync or a named state. Review 9's blocker (the crash between store and own record) is closed, and the new start-time exit did what it is for and did not lose or hide anything in any form I could build.

What is left:

1. **F1 (medium, bounded, not loud): four hostile paired devices can freeze an honest device's catch-up for as long as they keep flooding, and its status says only "pulling".** One, two or three hostile devices cannot. It ends by itself after the flood stops. It is not a quiet *wrong* answer (nothing is shown that is false), but it is a long stall with no named reason, in a design whose rule is "named statuses instead of silent stalls". Cheap to fix (see below). If you read your own condition ("quiet") as covering an unnamed stall, treat my verdict as NOT SAFE until F1 is fixed; the precise condition is under "Conditions".
2. **F2 (low, test gaps):** the new exit is only pinned by one old test; several parts of its rule and the queue's fairness can be removed without any test noticing (mutant table). Behaviour I measured is right; the guards are not protected.
3. **F3 (low): the new exit lets ONE hostile device trigger the re-point** (it only has to send a one-frame heads list that echoes the store's head). I judged what that costs: nothing is lost (it equals the already-accepted whole-profile-restore case that the self-fork backstop handles), so I do not count it as a blocker. It is an unproven claim being used as proof, and I say so plainly.
4. **F4 (low): my own test runs wrote into the real `~/.claude/desktop.log`** (see "What I did that I should disclose"). The product is not at fault; my harness config did not redirect HOME until partway through.

## Findings, most severe first

### F1 (medium, bounded by the attacker, status not loud): an honest device's catch-up can be starved by four hostile devices
What a user experiences: a device that has to ASK for chats (it came back after losing its copies, or a late device) while four or more of its paired devices keep sending valid requests that they never acknowledge: for as long as that continues, none of the chats arrives. The chats all show `pulling` with no reason. After the flood stops, the chats finish in about 2.5 to 3 minutes. Inside a very long flood (20 minutes) the device got through after about 14 minutes (it did not stay starved for ever, and I do not know why it broke through; the queue's 120 s expiry and the hostile devices' own pacing are my guess, not something I proved).
Reproduction: `d4-flood-table.test.ts` with `CLEAR=1 PRE=12 CFGS=4:valid:link` (the relay's held copies are dropped so the honest device must ask; four hostile devices ask for the 30 chats about 20 times a second each, valid hashes, no acknowledgements; they start 60 s before the honest device). Honest device chats held, every 15 s for 300 s: **0/30 at every mark**; status census at +120 s and +240 s: `{"pulling": 30}`. Same with `CFGS=14:valid:link`: 0/30 for 300 s. With **1, 2 or 3** hostile devices (same test): 30/30 by 45 s, 90 s and 75 s. With `PH=80`: 0/30 until about 840 s, then 21/30 and 30/30 (`d4f.log`). The honest device is never cut off (relay closes 0), live lines are not delayed (see the live-lag run below).
Why (read from `serve.ts`): all four serving places are taken by hostile sessions that are only released by the 30 s stall timer. When one is released, `serveNext` takes the FIRST waiting entry that "may start now". A hostile device that just lost a session has older queued entries (kept alive by its constant repeats, which refresh in place and keep their position) than the honest device's, and it holds fewer than its share (the share is 1 once anyone waits), so it takes the place back. The honest device's entry is always behind. This is the case the deleted "fewest sessions first" tie-break could not have helped (two devices at zero sessions tie, and first come wins), so the builder's reasoning in the comment is right that the deleted line was unreachable, but the comment's conclusion ("fairness among waiting askers is still guaranteed by the share rule") holds only while fewer than four devices compete. With 2 or 3 hostile devices the share rule is enough, which is exactly what my 2 and 3 runs show.
Quiet or loud: not wrong, not named. Exit: yes, it ends when the flood stops; no user action helps while it lasts.
Direction: when a place frees, give it to the waiting device that was served LONGEST AGO (not the oldest entry), and have a waiting device whose entry is older than N seconds show a named reason ("waiting for another device's turn") instead of bare `pulling`.

### F2 (low, test gaps in this round's guards): see the mutant table
The exit's rule has three conditions the builder describes (a device that has sent complete heads since this start; holds exactly the store's head; none holds more or another history). Only one old test (`replicator-mutants`: "a store holding OTHER lines at the recorded count is refused by name") catches "the exit always fires" or "no agreeing device needed". Nothing catches: removing the veto (three variants survive), counting devices whose heads are incomplete or not "ok" (N5, N5b: re-run alone, still survives), re-pointing during a mere status look (N6), picking the LAST eligible waiting asker instead of the first (N13), merging the two kinds of kept answer (N15), the size bounds of the kept-answer table (N8, N8b) or its clearing at stop (N9). Most of these are behaviourally harmless today (the writer's peer check right below the exit refuses on the same claims while they are fresh, under 10 minutes; heads completeness is checked per process so the "since this start" comparison can never be false), but the veto does matter for claims older than 10 minutes and for claims discounted after the unbacked window, and N13 is exactly the fairness the verdict above depends on.
Also: one builder test failed once under heavy load while I ran the mutants (`replicator-review5.test.ts` "the space probe ... one fixed file whatever number of chats are failing": it failed in the N5b mutant run and passed in the same mutant run alone, and passes in the baseline), and `link.test.ts` "replay state and the save counter are written (state first, counter second)" failed in the first mutant run (N1) in 118 ms together with five tests that are about N1. I did not reproduce either alone against unmutated code, so I call them load flakes, not faults; repo rule says to fix a flaky test when found, so they are listed for the builder.

### F3 (low, a claim is used as proof): one hostile device can trigger the new re-point
Questions asked of me and the answers:
- **What counts as "answered" and as "holds the store's head"?** A device counts as having answered when it has sent a complete heads list since this process started (`headsComplete`), and as holding exactly the store's head when its entry for the chat says state `ok`, the same count and the same chain value as the store. Both are CLAIMS in a frame; nothing is signed. A hostile paired device can send a one-page list (`of: 1`) that echoes the store's head, and that is enough: nobody else needs to have answered, and the honest devices that hold the real newer lines are ignored if they have not answered yet (an unanswered device is skipped, not counted against).
- **Can ONE hostile device (or the relay) trigger it while honest devices holding the writer's real newer lines have not answered?** Yes. `d1-repoint-attack.test.ts` mode `echo-honest-away`: the own record names history X at 10 lines (the replicator folder was restored), the store holds history Y (12 lines), the honest devices B and C (holding X) are away, one stopped-replicator roster device sends six forged heads frames echoing the store's head. Result: status `in-sync`, counter `own-record-rederived-from-peers`, the writer appends (`saved`), and it signs a line on top of Y. With the same setup and no echo (control) the writer refuses with `diverged-from-own-signed-head` until B and C return.
- **Does the writer then sign on top of an older history while newer acknowledged lines exist elsewhere, and are those lines kept?** Yes it signs on top (that is the same thing a whole-profile restore already does, accepted since review 3), and **every line stayed kept**: when B and C returned, both histories ended listed on all three devices (X1..X10 under the chat, Y7..Y13 under a second version, both `in-sync`), nothing GONE, nothing only in the unlisted view. Same result with B and C holding five more lines than the record (`EXTRA=5`: X up to 15), and with B and C online and answering first (then B's and C's claims make the writer refuse with `behind-peer-holds-more` and the ordinary self-fork runs; no re-point is needed). The control without any echo ends the same way. So the exit does not hide or drop lines; what it changes is when the writer may write, and a hostile device can make that happen earlier than it should.
- **Does the re-point defeat detection of a writer that really signed two histories?** Not in anything I built: the detection is the peers' signed lines arriving and conflicting (`nak-not-a-prefix-at-writer`, `writer-self-fork`), which does not use the record. In the fuzz, a new operation overwrites the writer's record with a random chain value at a random count (the state an older build or a crash would leave): `REPOINT fired` on an honest device 15 times in 250 seeds (`fD`), with every oracle clean.
- **Crash during the re-point:** `saveOwnHead` writes two files; a kill between leaves one new and one old record; `effective` takes the higher count, which is the store head, and a kill before either leaves the old state that the same exit handles again. Covered by the sweep over every file operation of scenario R with the record naming another history (see run counts: 0 failures).
- **Relay replays of old genuinely signed frames:** heads frames are claims, so a replay is the same as a hostile device saying it; signed batch replays cannot move the record because the chain is checked from the writer's own store before the record is raised (`receive.ts`).
Quiet or loud: the re-point is counted (`own-record-rederived-from-peers`) and the status calls itself `in-sync`. Exit: the self-fork backstop. It would be stronger if the claim were backed (for example require a signed ack of that head from the agreeing device, which exists: `onAck` verifies signatures), but that is a design choice, not a blocker.

### F4 / disclosure: my own harness wrote into the real `~/.claude/desktop.log`
`desktop/src/main/logger.ts` appends warnings to `~/.claude/desktop.log`, and my vitest config (copied from review 9's, which has the same flaw) did not redirect HOME, so my runs appended `couldn't ...` warning lines (their text names `/tmp/rep-A-...` test folders and "injected crash") to the file the running app also appends to. This is an append of a line at a time (the app reopens the file for each line), I read no secrets and changed nothing else, but it is a touch on a file the live app uses. I found it at about the half-way point and set `HOME` to my own folder in `run.sh` and `mutate10.py` from then on. The lines I added are recognisable by `pid` values of my vitest processes and by the `/tmp/rep-` paths; the app trims the log on every launch.

## Other things I checked, with results

**Item 1 (own record raised before the store takes refilled lines): holds.**
- The record is raised only after the chain over the lines has been checked from the writer's own store and the batch's signed head has been verified against the writer's key (`receiveLines`), so a replay of an old genuinely signed batch of another history fails the chain check before the raise and cannot move the record.
- A failure of the append itself after the raise (disk full, and so on) leaves the record above the store: the existing `refilling` / `own-newer-lines-missing` state, which refuses writes and heals as lines arrive. No quiet state.
- Crash and full-disk sweeps with my own scenarios and oracle (`c1-crash-sweep.test.ts`; **a bug of mine invalidated my first set**: the folder I gave the shim for unlinked files was on another file system than the world's folders (EXDEV on every overwrite), so the writer failed its own operations; I found it because the self-fork scenario showed an empty writer, threw those results away and re-ran everything with the shim folder next to the world's, `scratch/out/old-invalid/` keeps the invalid logs):
  - R: store alone restored to 6 of 11 lines, then refilled from two peers, the record in three states: names 11 (equal), names 8 on the same history (lower), names 7 with another chain value (other history).
  - S: whole profile restored to 6 lines, 3 new lines signed offline, peers hold 11, the two histories meet and the self-fork runs (201 file operations, 85 allocations in the clean run).
  - T: ordinary appends (two batches of two lines) after a restart (41 operations).
  - Fault modes: kill at every operation k, the same with the Nth write torn in half, the same with power loss (unsynced writes lost, unsynced renames and unlinks undone, unsynced overwrites reverted, in-place overwrites reverted), and full disk from the k-th allocation on (also with torn writes).
  - Oracles after the restart over the same folders with the real file system: every acknowledged line in a listed version somewhere; no two in-sync copies with different bytes; every non-in-sync end state named (diverged, faulted, stuck, stale, repairing); the writer can write again and the line propagates. **0 failures** in every mode listed in the run counts. Every run's fault fired (counted).

**Item 3 (answers kept for later): holds, with one remark.**
- Memory bound: the table is bounded by `serveLimits.total` (4096) and `perPeer` (512), and entries are one per asker, chat and kind. 14 hostile devices sending requests for distinct random chat ids (`14:random`): `answer-delayed` 4,800 to 5,100, then `want-rate-limited` and `answer-delay-full` 8,500 to 14,900 (asks dropped once the table was full), heap growth not measurable beyond noise (negative after garbage collection, 73 MB at the worst across runs that include the test's own allocations), the table drained after the flood (the next 800 virtual seconds changed nothing).
- Nothing kept for ever: each entry's retry timer ends when the entry is answered or the process stops; `stop()` clears the table (read in code; no test pins it: mutant N9 survives).
- Forgetting at stop does not leave a chat unknown: `14:random` and `3:random` with the answering device killed and restarted 45 s into the flood (`RESTARTA=3`): the other device ended with 30/30 chats in sync in both (the answerer's start asks everyone for heads and re-announces to a device that asks, and `hello()` clears the asker's "asked once" memory on reconnect).
- A remark, not a finding: when the table is full of hostile entries (needs 8 or more hostile devices, since each is held to 512), an honest asker whose answer has to wait (because the connection's message budget is spent) is dropped (`answer-delay-full`) and re-asks later for wants; an announcement ask is repeated only on the next reconnect. In my runs the honest device's asks did not need to wait (its own tokens were there), so I did not see a chat lost; I did not build the case where the budget itself is spent by hostile traffic at the same moment.
- Ordering does not starve live lines, acks or heads: `LIVE=1`, `14:valid` and `14:random`, the writer appends one line every 15 s during the flood: lag at the honest device 0 lines at every check, worst 4 lines in between; relay closes 0, holds refused 0. Answers use at most their own share (6 per second in total) of the connection's budget.

**Item 4 (a part going out is progress): holds.** The pulling is done by the sender, not the asker: a hostile asker cannot slow the parts, only withhold acknowledgements. A session is released 30 s after the last part or ack, so a slow or silent asker holds a place at most about 30 s per request, and repeating the request is held to its share. The only way to keep a place longer is a very long line (each part counts), which ends when the line ends (and is paced by the per-asker byte allowance). The effect on honest askers is F1 above; the question "one device or many" is answered there: four.

**Item 5 (`unlistedView`, longer copy covers a shorter only for its good lines): holds** by the fuzz oracle (U3: no view entry is a prefix of a listed copy; no acked line only in the view) and by mutants N12/N19 (the second is killed by four tests; the first, removing the good-lines test from the prefix step, was killed or not as listed below).

**Item 6 (fairness among waiting askers):** see F1. The deleted guard really was unreachable; the guarantee claimed in its place is not given with four or more competing devices.

**Item 7 (test side and unhandled rejections): counts established; product side read.**
- `tests/mesh` directory: 37 files; the filter `tests/mesh` also matches `tests/mesh-rig` (2 files, 20 skipped tests), so the builder's "tests/mesh 461 passed" is that directory (I count 462 passed, 2 skipped, 0 failed, in 37 files; the rig tests are skipped by default). Earlier rounds' "mesh suites about 1,119" counted `src/main/mesh` (store, crypto, replicator core: 32 files, 670 tests, 669 passed, 1 skipped) as well. Together I get 71 files, 1,154 tests, **1,131 passed, 23 skipped, 0 failed**; the skipped count (23) equals the builder's earlier "23 skipped" and passed went from 1,117 to 1,131. No test file was deleted or renamed in this round (`git diff --diff-filter=DR 18fd7c44b..f57f04a7b` is empty).
- Product side: the three new `.catch` handlers cannot write or drop data: a timer or start that fires after `stop()` meets a closed store and throws; the throw is swallowed (disk-full timer) or reported only when not stopped (the other two). Remark: the disk-full backoff timer's `.catch(() => undefined)` swallows ALL errors, including ones that are not "the device stopped" (the other two timers check `#stopped` and report otherwise). Removing the catch on the want-retry timer (N20) is not noticed by any test either.

## Run counts

- Randomised schedules (hostile roster devices: forks, forged lines, lying heads, lying naks and acks, want floods, forged roots, **new this round: echo of an honest device's head**; restores of store / replicator / witness / announcements; kills; chaos; offline spells), real replicator, relay rules on: **1,850 seeds**, in profiles
  - fA: seeds 100001-100600, 3 honest + 2 hostile, 22 steps, restore bias 0.5 (600 seeds, 12 chunks of 50): 0 failures.
  - fB: 200001-200400, 4 honest + 3 hostile, 22 steps, bias 0.3 (400 seeds): 2 flagged (200274, 200352).
  - fC: 300001-300600, 3 honest + 1 hostile, 18 steps, bias 0.15 (600 seeds): 1 flagged (300209).
  - fD: 400001-400250, 3 honest + 2 hostile, 22 steps, bias 0.3, **plus a new operation that overwrites the writer's record with a random chain value at a random count before a restart** (250 seeds; `own-record-rederived-from-peers` fired on honest devices 15 times, the record was garbage 26 times): 1 flagged (400071).
  - Flagged seeds: all four are `stuck own-newer-lines-missing`, with my oracle having recorded "restore of the writer's store destroyed the last copy of N lines" (`lost 1`, `lost 2`, `lost 6` in the logs). I re-ran 200274, 300209 and 400071 alone: each reproduces, identically, and is that same accepted loud state (owner decision since review 6). 200352 was not re-run alone (its log shows `restore A store lost 2`). **No other oracle fired in 1,850 seeds** (no lost acked line, no duplicate, no forged line in the writer's chat, no in-sync-with-different-bytes, no honest device cut off by the relay, no quiet stall, no quiet-hour growth).
  - Not run: seed 10496's original failure and the 40-minute CPU spin (seeds 504401-504800, bias 0.5).
- Directed tests (own): `d1-repoint-attack` (modes echo / control x honest away / honest online; plus the `EXTRA=5` variant): all end with every line of both histories listed; `d4-flood-table`: configurations 14:random and 14:valid through the link and raw (raw bypasses the hostile's own pacing), 1/2/3/4/14 valid, 14 and 3 random with a restart, live-line lag, a 20-minute flood; the results quoted above.
- Crash / disk-full sweeps (valid set): see the table.
| scenario-record | mode | sample | runs | fault fired | bad |
|---|---|---|---|---|---|
| R-lower | {"tear":false,"power":false,"full":false} | 1 | 23 | 23 | 0 |
| R-lower | {"tear":false,"power":false,"full":true} | 1 | 10 | 10 | 0 |
| R-lower | {"tear":false,"power":true,"full":false} | 1 | 23 | 23 | 0 |
| R-lower | {"tear":true,"power":false,"full":false} | 1 | 23 | 23 | 0 |
| R-lower | {"tear":true,"power":false,"full":true} | 1 | 10 | 10 | 0 |
| R-lower | {"tear":true,"power":true,"full":false} | 1 | 23 | 23 | 0 |
| R-otherhist | {"tear":false,"power":false,"full":false} | 1 | 23 | 23 | 0 |
| R-otherhist | {"tear":false,"power":false,"full":true} | 1 | 10 | 10 | 0 |
| R-otherhist | {"tear":false,"power":true,"full":false} | 1 | 23 | 23 | 0 |
| R-otherhist | {"tear":true,"power":false,"full":false} | 1 | 23 | 23 | 0 |
| R-otherhist | {"tear":true,"power":false,"full":true} | 1 | 10 | 10 | 0 |
| R-otherhist | {"tear":true,"power":true,"full":false} | 1 | 23 | 23 | 0 |
| R-same | {"tear":false,"power":false,"full":false} | 1 | 13 | 13 | 0 |
| R-same | {"tear":false,"power":false,"full":true} | 1 | 6 | 6 | 0 |
| R-same | {"tear":false,"power":true,"full":false} | 1 | 13 | 13 | 0 |
| R-same | {"tear":true,"power":false,"full":false} | 1 | 13 | 13 | 0 |
| R-same | {"tear":true,"power":false,"full":true} | 1 | 6 | 6 | 0 |
| R-same | {"tear":true,"power":true,"full":false} | 1 | 13 | 13 | 0 |
| S-same | {"tear":false,"power":false,"full":false} | 1 | 201 | 201 | 0 |
| S-same | {"tear":false,"power":false,"full":true} | 1 | 85 | 85 | 0 |
| S-same | {"tear":false,"power":true,"full":false} | 2 | 101 | 101 | 0 |
| S-same | {"tear":true,"power":false,"full":false} | 2 | 101 | 101 | 0 |
| S-same | {"tear":true,"power":false,"full":true} | 2 | 43 | 43 | 0 |
| S-same | {"tear":true,"power":true,"full":false} | 3 | 67 | 67 | 0 |
| T-same | {"tear":false,"power":false,"full":false} | 1 | 41 | 41 | 0 |
| T-same | {"tear":false,"power":false,"full":true} | 1 | 18 | 18 | 0 |
| T-same | {"tear":false,"power":true,"full":false} | 1 | 41 | 41 | 0 |
| T-same | {"tear":true,"power":false,"full":false} | 1 | 41 | 41 | 0 |
| T-same | {"tear":true,"power":false,"full":true} | 1 | 18 | 18 | 0 |
| T-same | {"tear":true,"power":true,"full":false} | 1 | 41 | 41 | 0 |
| total | | | 1086 | | |
- Mutation: 25 mutants of this round's guards plus the unmutated baseline, each against the builder's full `tests/mesh` (37 files) and `src/main/mesh/replicator` tests (2 files): 39 files, 487 tests, **baseline: 487 passed, 7 skipped, 0 failed** (the 7 skipped are the gated large catch-up sizes; the rig files are not in this config). Two or three mutants at a time, each in its own hardlinked copy of `src`, `node_modules` read-only.
- Machine: load average 9 to 27 for most of the run, then 100+ for about 8 minutes because of other programs on the machine (a 3D program and a browser), 30 to 60 after. A mutant "kill" by a single failing test that has nothing to do with the mutant (N5b) was re-run alone against the same mutant and survived (see F2); I did not blame load for anything without a re-run.

## Mutants

Method note: the full-suite run for N8, N8b, N9 and N10 was ruined by the machine sleeping and then a load over 100 (hung at 0 percent CPU, then 8 to 12 unrelated tests failing); I discarded it and re-ran those four, plus an unmutated baseline, against the four relevant files (`replicator-catchup`, `-review5`, `-review6`, `-hostile`: baseline 59 passed, 1 skipped). The table uses that run for those four and the full-suite run for the rest. Kills by tests unrelated to the mutant (the `link.test.ts` state-file pair alongside N1) came from the loaded full-suite runs; each mutant listed as killed also has at least one directly relevant failing test, except where noted.

| id | change | result | killed by |
|---|---|---|---|
| N1-record-after-append | record raised AFTER the store append again (review 9 order) | KILLED | link.test.ts, replicator-review2.test.ts, replicator-review4.test.ts, replicator-review6.test.ts, replicator-selffork.test.ts (6 tests) |
| N2-exit-always | exit always fires (no peer test) | KILLED | replicator-mutants.test.ts (1 tests) |
| N3-no-veto | no veto at all (more lines / other chain value) | SURVIVED |  |
| N3b-no-veto-equal-count | no veto for another chain value at equal count | SURVIVED |  |
| N3c-no-veto-more-lines | no veto for a device holding more lines | SURVIVED |  |
| N4-no-agree-needed | exit needs no agreeing device | KILLED | replicator-mutants.test.ts (1 tests) |
| N5-stale-answers | heads need not be complete / since start | SURVIVED |  |
| N5b-state-not-checked | state of the claim not checked | SURVIVED (killed once by an unrelated load flake; re-run alone survived) | replicator-review5.test.ts (1 tests) |
| N6-repoint-on-status | re-point also on a status look | SURVIVED |  |
| N7-answer-no-wait | answers never wait | KILLED | replicator-catchup.test.ts, replicator-review5.test.ts (4 tests) |
| N7b-answer-ignores-budget | answers ignore the message budget | KILLED | replicator-catchup.test.ts (1 tests) |
| N8-delay-unbounded | kept answers unbounded | SURVIVED |  |
| N8b-delay-no-peer-cap | no per-asker cap on kept answers | SURVIVED |  |
| N9-no-forget-at-stop | kept answers not forgotten at stop | SURVIVED |  |
| N10-start-tokens-12 | new asker starts with 12 tokens | KILLED | replicator-catchup.test.ts (1 tests) |
| N11-no-part-progress | a part going out is not progress | KILLED | replicator-catchup.test.ts (1 tests) |
| N12-view-prefix-no-good | unlisted prefix step ignores good-lines | KILLED | replicator-unlisted.test.ts (1 tests) |
| N13-queue-pick-last | serve queue picks the LAST eligible asker | SURVIVED |  |
| N14-delay-key-per-peer | kept answers keyed per asker only | KILLED | replicator-catchup.test.ts (1 tests) |
| N15-delay-kind-merged | intro and want kept answers merged | SURVIVED |  |
| N16-delay-drops-intro | kept answer for an announcement ask is dropped | KILLED | replicator-catchup.test.ts (1 tests) |
| N17-delay-timer-sends-without-room | kept answer sent without waiting for room | KILLED | replicator-catchup.test.ts (2 tests) |
| N18-delay-no-tokens-spend | kept answer does not spend a token | KILLED | replicator-catchup.test.ts (2 tests) |
| N19-view-damaged-good | unlisted good-lines ignores repair mark | KILLED | replicator-review2.test.ts, replicator-review4.test.ts, replicator-selffork.test.ts (4 tests) |
| N20-reconsider-catch-removed | catch on want-retry timer removed | SURVIVED |  |

## What I did not cover

- Seed 10496's original failure and the 40-minute CPU spin: not attempted.
- A hostile relay beyond the world's drop / duplicate / delay / offline switches: no selective withholding or reordering by content. In particular, "the relay lets only one device through" is tested only as "the others are offline".
- The real relay, the real link on a network, Android.
- Crash sweeps cover the writer device only (kill points on one device while the others stay alive); I did not sweep kills on a peer while it serves or while the writer refills.
- Sweeps for scenario S use every other or every third operation for the torn-write and power-loss modes (sample 2 to 3), every operation for kill-only and full-disk; R and T use every operation in every mode.
- 16-device sets with 15 hostile devices: the largest set I flooded was 16 (honest A and B plus 14 hostile); I did not run a 15-hostile set (A alone cannot be observed from another honest device).
- The case where hostile traffic spends the connection's message budget at the same time as an announcement ask is made (see the remark under item 3).
- Whole-profile restore of an honest non-writer device mid-flood; large-line starvation (10 to 60 MiB lines with several askers at once; review 9's F3 area, which the part-progress change touches).

## Review 9's blockers

1. **Crash between store refill and own record (F1 of review 9): closed.** The record is raised first (read in `receive.ts`); a kill between leaves the healing `refilling` state; sweeps over every file operation in kill, torn, power-loss and full-disk modes end `in-sync` and writable in every run (table above). The new start-time exit also heals the state an older build may have left.
2. **Relay cut-off by answers (F2 of review 9): closed in what I built.** `14:valid` and `14:random`, link and raw: relay closes 0, holds refused 0 for the honest device; live lag 0.
3. **Test survivors (F5 of review 9):** queue pick (N13) and the new rule's parts remain unpinned; the link pacing survivors from review 9 were not re-run by me (the builder says they are pinned now; I did not mutate them).
4. **F3 and F4 of review 9 (big-line stall, damaged unlisted copy):** the part-progress change and the good-lines rule are in; the damaged-copy mutant (N19) is killed, the prefix-step mutant (N12) is in the table.

## Conditions

SAFE as given. Before the status screens are built on top, or if you treat an unnamed multi-minute stall as a blocker, make these two changes, each with a test that fails without it:
1. Fairness (F1): when a serving place frees, give it to the waiting device served longest ago (not the oldest queued entry); and a request that has waited more than a minute shows a named reason (`waiting for another device's turn`) instead of bare `pulling`. A test: four devices that ask continuously and never acknowledge, one honest device that asks late; the honest device must finish its chats within a bounded time (I would use 2 minutes), and a mutant that picks the last eligible waiting asker must fail it.
2. Pin the exit's rule (F2/F3): one test each for "a device that has not sent complete heads does not count", "a device holding more lines or another history at the same count stops the re-point (also when its claim is older than 10 minutes)", "a status look never writes the record", and, if you want the claim backed, a test that a bare claim does not re-point when no signed ack of that head exists.

Smaller follow-ups: make the disk-full backoff timer report non-stop errors like the other two; fix the two load-sensitive tests named in F2; stop the review harness (mine and the builder's world) from writing into the real `desktop.log` by redirecting HOME in the shared test config.
