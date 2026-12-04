# Mesh host-change rules: independent test (2026-12-04)

Target: `scratch/64-hostchanges` @ `dd47c5cd3`, `desktop/src/main/mesh/control/` (`decide.ts`, `entries.ts`, `notices.ts`, `roster-view.ts`, `fold.ts`).
Tester: did not write the rules; wrote its own generator and oracle from design 2.1 / 2.6 / 2.7 / 5.4 / 6.2. Nothing in the code checkout was edited.

## Verdict

**A rule fails.** Two real defects in `decide`, both about WHICH version is "the chat". Everything else held.

| # | What fails | Found by | Severity |
|---|---|---|---|
| F1 | Three (or more) devices taking over the same host at the same time, all disagreeing, are shown as TWO versions. One version silently disappears, and one version ends up with two "winning" hosts. | directed D1 + fuzzer (128 of 56,000 histories) | High for the case, rare in life |
| F2 | The chat's identity jumps between versions. (a) Which of two versions gets the chat's own name flips when someone takes over one side. (b) "Delete this chat" is stored as "the main version", and is read later as whatever is main then. A delete can end up hiding the content the user never saw while the content they deleted comes back. | directed D3 + D8 + fuzzer (323 of 56,000 histories) | High for the case, rare in life |
| F3 | Two small wrong notices (see below). | fuzzer (about 650 histories) | Low |
| F4 | A very long chain of takeovers (about 3,000 in a row) makes `decide` crash ("stack too deep"). | scale test | Low (needs a hostile or absurd history) |

Not failures: two devices holding the same entries always give the same answer (0 differences), the host never changes by itself, delete/restore rules, void rules for removed devices, no finished reply ever loses its version, `decide` never reads the clock.

## What a user would see

- F1: Desktop, Phone and Laptop all tap "Continue here" while none can reach another. When they meet, the list says "two versions", not three. The third device's chat is merged into one of the other two lists: its host looks wrong and its replies are not offered as a separate version. Nothing is deleted from disk, but the app no longer shows it as its own chat.
- F2a: Two devices continued a chat separately (two versions). Later one of them (or a third device) continues its own side again. The version that carries "the chat" name can swap sides. Whatever was pinned to "the chat" (talk-only, a delete) now points at the other conversation.
- F2b: Phone deletes a chat. Before it has heard about Laptop's separate copy, Laptop's copy arrives. After they meet the Phone's conversation is back in the list as "second version" and Laptop's conversation (which the Phone user never saw) is the one marked deleted and later cleaned up after 30 days. This breaks the design's "a delete never affects a version it did not name" and "a deleted chat stays deleted".
- F3a: the old host A is shown "This chat continued on Phone..." for a takeover that lost the race (naming the loser, not the winner).
- F3b: a device that is the CURRENT host is shown "X just took over this chat" about itself, after it re-took its own chain through a removed device's entry.
- F4: one chat's row cannot be drawn on any device that holds the long chain.

## Minimal histories (real signed entries, all reproduced alone)

Written as `device kind (cites)`. Files: `directed.test.ts` (D1, D3, D8, D9); fuzzer output in `out5/`.

**F1 (D1).** A claims (4 lines). B, C, D each take over, all citing only A's claim. Relations B-C, B-D, C-D all say "different". Expected 3 live versions; decide returns 2. Fuzzer shape: "version X has 2 winning host entries" (seed 301272, 26 entries, shrunk). Cause in `decide.ts` ~259-306: clusters are named `rootVersionId(chat, cl.minRoot)`. Every fork of one claim has the same root, so two non-main clusters get the SAME id and overwrite each other in `versions` / `entryVersion`.

**F2a (D8).** A claims. B and C take over (cite the claim). A relation says "different". Now E takes over the version that does not hold the chat name. In 6 of 35 variants of that takeover the other side takes the chat name. Cause: `decide.ts` line ~259 sorts clusters by `minRoot` and then by the CURRENT winning entry's id; both forks have the same root, so the current winner's id (which changes with every new entry on that side) decides who is "the chat".

**F2b (D3).** Two claims by two devices (A and B), 4 lines each, neither cites the other. The device with the HIGHER-id claim deletes (version = null, citing only its own claim). A relation (different) arrives. The deleter's conversation is live; the other one is deleted. 277 histories of 48,000 (and 46 of 8,000 in the second roster rule) hit this in the fuzzer through a longer route (two clusters, a delete seen by only one side). Cause: `deleted`/`talk-only` carry `version: null` = "main" and `verOf` reads it at decide time (`canonVersion(null)` -> chat id), not as "what the deleter saw".

**F3a.** A claims; C takes over (chip, 7 lines); D takes over (host-offline, 0 lines); D relates "prefix" to C. C wins. A (viewer) is shown continued-elsewhere naming D, the loser (C's chip takeover has no row because its tail is "none"). 4 entries. `notices.ts` ~58 does not check `status` of the takeover.

**F3b (D9).** A claims. B takes over (chip). C takes over B (chip) and is then removed with a cut-off that does not include that entry. B (which saw C's takeover before the removal) takes the chat back, citing C's (void) takeover. B's relation settles it. B is host and is shown `lost-race` and owes a `self` tail. Cause: `notices.ts` emits lost-race when the viewer's own takeover is a loser, without checking that the viewer is not now the winner. Also a corner: while the relation is missing, B's chat shows "checking" (pending) because the void takeover does not hide B's older entry; it settles itself once a relation is written.

**F4.** 3,000 takeovers in a line (alternating two devices, each citing the previous): `Maximum call stack size exceeded` (thrown by `rootsOf`, `decide.ts` ~219). 2,500 is fine (77 ms).

## Smallest fixes (suggested, not applied)

1. F1 + F2a: name a non-main version by (root, branch entry), where the branch entry is the id of the first host entry of that line (the takeover that started it), not by the root alone and not by the current winner. When several clusters share a root, sort them by branch entry and give each its own id. A branch entry never changes once written, so the id is stable. (Caveat the builder must check: an absorbed concurrent copy can bring an older branch id into a cluster; the key should be the lowest branch id among the cluster's entries that are not themselves absorbed, and a test with three-way forks is needed.)
2. F2b: resolve `version: null` in `deleted` / `talk-only` / `restored` as "the version(s) containing the host entries in this entry's own causal past" (those entries are fixed for ever), and only as the chat id when there are none. That makes a delete a statement about what its author saw, which is what C-10 says.
3. F3a / F3b: in `noticesFor`, skip `continued-elsewhere` for a takeover whose status is `loser`, and skip `lost-race` when the viewer is the current host.
4. F4: make `rootsOf` iterative with a memo (also removes the hidden quadratic cost, see below).

## Properties and run counts

All from the design text, checked on any entry set (so a failure shrinks to a minimal history). Seeds: 100001-112000, 200001-212000, 300001-312000, 400001-412000 (4 workers, rule `first-admitted`), plus 500001-508000 (4 workers, mutual rule `both`). Total 56,000 histories, 1,505,537 entries (average 27, longest histories over 60 entries: 324). Devices 2-6. Failures reproduced alone from the seed (`HC_FROM=<seed> HC_TO=<seed> ./run.sh hc.test`).

| # | Property | Checks run | Result |
|---|---|---|---|
| 1 | Same set of entries, any order, with duplicates (4 shuffles each with 30% duplicated), same decision (whole decision compared, including the chat row) | 384,000 sets under the real roster, plus the same under 3 stale rosters per history | 0 differences |
| 2 | Never two hosts per version; pending exactly when two valid tips have no relation; host = the longest copy when all relations say prefix; single tip is the host; chat-list row agrees; `minAppVersion` is the highest valid format | 671,746 | 0 failures except the version-id collision (F1: 128 histories) |
| 3 | Host changes only by a takeover (or claim, in histories with several claim authors) or the host's removal. Entry-by-entry growth sweeps, up to 70 steps each | 48,000 sweeps | 0 failures (1 case that is the design's "void is not monotone": a removal whose last entry arrives later) |
| 4 | Delete stays deleted; a delete never affects a version it did not name; restore undoes only deletes in its past of the same version; stays across growth (a delete seen with fewer entries still covers the same host entries with more) | 672,000 static, 48,000 x 3 growth | static 0; growth 277 failures (F2b) |
| 5 | A removed device's entries outside its cut-off change no outcome (void set equals the oracle's on complete sets; dropping the void entries nobody builds on changes nothing) | 672,000 | 0 |
| 6 | `decide` never reads the clock or randomness (Date and Math.random throw while it runs; entry times are random, 20% tiny, 10% far future); every valid release with a finished reply keeps a tail version; owed tails not "waiting" once released | 672,000 decides, 240,000 + 240,000 | 0 |
| 7 | Notice rows exist in 2.7 (plus checking, lost-race); no contradictory pairs (chip+offline, offline+mid-reply, maybe+known behind, removed+online/offline, exclusive rows); lost-race / continued-elsewhere sensible | 237,793 decisions x every member x online/offline/unknown x local lines x app versions | 0 contradictions; F3a 582, F3b 78 |
| 8 | Parked set is exactly the entries with an unknown signer or an unready cause (3 stale rosters) | 672,000 | 0 |

Coverage inside the 48,000 main histories (counts of histories): takeover 36,887; three or more takeovers 18,962; chip 25,878; "continue from here as new version" 4,339; removal 36,371; void entries 35,573; unbacked host entries 2,500; second live version 1,159; tail version 6,884; losing tail 6,756; unfinished tail 578; delete 30,217; restore 25,114; several claim authors 7,491; host removed 80 (thin).

Hostile / big sets (`scale.test.ts`): a chain of summaries is fine up to 30,000 (1.8 s per decide; 12,000 = 0.6 s, 4,000 = 37 ms: grows faster than linearly because `fold.close` and `decide` each build an entries-by-entries table; 100,000 entries would need about 1.25 GB twice). Takeover chain crashes near 3,000 (F4). 30 concurrent forks with all relations written: 3 ms (but see F1: shows 2 versions, expected 30).

Tie-breaks on anything but entry content: found only the one in F2a (current winner's id as the main tie-break; it is entry content but unstable over time). No dependence on arrival order, clock, or map order was found.

## Code versus design: is each difference safe?

1. **No roster replay inside `decide`.** Safe. `decide` takes the roster's answer; the roster verifier is already order-independent. Tested with the real verifier under both mutual-removal rules and with stale rosters (parked entries equal exactly the unknown signers). Note: `decide` is conservative until the removal's last entry has arrived (its owner's entries show void), so a device holding a removal but not that entry shows "checking" for a while. This is per the design's "void is not monotone" and safe in direction.
2. **No re-add of a removed id.** Safe. A re-paired device gets a new id; old entries stay void outside the cut-off. Nothing found.
3. **`version` carried in the body of deleted / talk-only.** Not safe as implemented: `null` is read as "main now" (F2b). Safe if `null` is resolved from what the author had seen (fix 2) or if the writer always names an explicit, stable version id.
4. **Removals first-come.** Safe for `decide` (it only reads which removals stand). Both rules ('first-admitted', 'both') run clean apart from the same four classes.

## Harness corrections made during the run (so no false alarms are reported)

Oracle errors fixed before the counts above: mutual removals (only the standing removal counts), witnesses that the roster discarded, restores are per version (rule 13), a release for a loser tail only counts if `decide` lists that tail, unfinished sets (an entry whose cause is not held is parked, and `decide` then voids a removed device's entries until the cut-off entry arrives: counted as design behaviour, not failure). The roster's removal and witness records come from `roster-view.ts` (the roster component is not the thing under test), and the generator's duties for `role: self` releases and the version named by a delete come from `decide` on the device's own view.

## Not covered

- Line contents are modelled only as token lists (prefix truth for relations); no real runtime files, hashes or segments (`decide` never checks hashes).
- Witness entries: generated, but rarely decisive. `host-removed` takeovers: 80 histories only. Histories longer than about 100 entries: 324. More than 6 devices, and the 16-device roster limit: not run.
- Mutual removal where a removed device's own removal still counts: roster component, not tested here.
- The notice table needs device facts (files, sign-in, folders): only the rows `decide` can produce were tested.
- Rule 11/12 (setting lines aside, copying from a non-member) are device duties, not `decide`: not tested.
- I did not apply or test any fix; suggestions are untested beyond reasoning.

## Files

Folder: `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/hostchange-independent/`
- `hc.ts` (generator, oracle, shrinker), `hc.test.ts` (fuzz driver), `directed.test.ts` (D1-D9), `scale.test.ts`, `vitest.hc.config.ts`, `guard-setup.ts` (refuses to run unless HOME is under /tmp), `run.sh`.
- `out5/` (main run, failures with shrunk histories and explanations; `*.tally` has the counts), `out6/` (rule `both` run).
- Run: `HC_FROM=1 HC_TO=500 ./run.sh hc.test`; directed: `./run.sh directed`.
