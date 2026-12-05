---
status: active
date: 2026-12-05
---

# Mesh: independent re-checks on the merged build (waves 5 to 7)

Three fresh, read-only reviewers re-ran the earlier reviews against the merged
`session/64-mesh-sync-build` code, because the first reviewers' harnesses no longer
fitted the fixed APIs. Each wrote a new harness beside the old one. Fixes were made
by separate builders and the harnesses re-run by the integration builder.
App head after all fixes: `4042732e2`; `verify.sh --full` passed
(`scratch/verify-20261205-012511-2945212`, 27,406 tests).

## Super-host path (`prototypes/2026-11-14-mesh-phase0/superhost-path-recheck`)

- Ack replay (b4, b4b) and ack from a non-keeper (b5, b5b): stopped. The ack binds
  offer id, group, SHA-256 of the exact frame, offerer and acker.
- Relay rewrites the group (b6, t1, t8): stopped; nothing lost after the path heals.
- NEW, no attacker needed: project-files sync deadlocked when two devices both had
  chunks to send (`files/project.ts` held the project queue across the wait for the
  peer's ack). Fixed: local work inside the queue, the wait outside. The existing
  waiting-for-super-host status now also covers frames addressed to the keeper.
- After fixes: t8 6/6, t6 8/8.
- Noted, not changed: with relay holding off, a frame for everyone that only some
  devices took is reported stored; the others catch up by the heal table (delay up to
  about 30 s for project files, no loss).

## Combine rule (`.../combine-recheck`)

- Earlier findings F1, M1, F4-grinding, L1, L2, D1, D2: stopped.
- NEW N1 (honest devices): a copy rewritten after being absorbed was hidden under the
  old verdict. N2: rollback verdict never voided. N3: "prefix" judged by claimed
  numbers on the reading side. Forged raw relation (X1) or lying own-claim (X3) could
  hide another device's copy.
- Fix: the chat list hides a specific version only when THIS device has compared the
  two copies from lines it holds (chain value at the absorbed length, and the
  absorbed head equals the claimed head). Confirmations persist in
  `confirmed-pairs.json` so an evicted duplicate stays hidden. Claims and relations
  are hints only. The host writes a fresh claim when its copy no longer matches.
- After fixes: hide-fuzz, 3,000 seeds (2,113 histories) per mode: 0 hidden counted
  lines in honest, rewrite, rollback, hostile and forge modes (before: 559 / 474 /
  190 in the three non-honest modes). The 6 LOSS-asserting cases in `wiring.test.ts`
  now fail as intended (hidden = 0).
- Still open, by decision (card #305): at the decision level a forged relation or
  lying claim still marks a copy `loser` (changes which copy is "main" or causes
  "checking"); 4 cases in `ported.test.ts` fail by design. Audit: no consumer discards
  or stops carrying bytes on `loser`. Deny-listed-only lines (incl. `tag`, `pr-link`)
  of a hidden duplicate are not shown.

## Joining two sets (`.../joinsets-recheck`)

- Earlier findings 1 to 7: stopped (no move without a yes; no secret to a device
  that said no, never answered, or was removed; kill at each of 11 switch steps ends
  in one set).
- NEW 1: the wake-up question could list only familiar devices (self-signed set of
  one). Fixed: such a `moved` is ignored; names come from the companion's own roster;
  the data lists who stays behind.
- NEW 2: kill between saving the yes and logging it stranded the companion. Fixed:
  asked again.
- NEW 3: two different pairs crossing swapped the groups and reported success.
  Fixed with a `join-in` roster entry: a set taking a join in does not send devices
  out. Residual: exact simultaneity inside the propagation window can still end as
  two valid, owner-approved sets with the existing notice (a two-party commit was
  judged too much machinery).
- NEW 4: joiner removed while a companion waits. Fixed: question withdrawn, existing
  left-in-old-set notice, gateway ends.
- Gateway now ends after 400 days.
- After fixes: 49 of 50; the one "failure" (r01 R1b) is the attack no longer getting
  a prompt.
- Left for the screens: a joiner killed before its switch is prepared stays in the
  host's list as "has not joined yet" (counted in `activeDevices`).

## Test-suite causes found in these waves

- Replicator test world: virtual clock fired the next timer before the previous
  timer's real work finished (60 MiB-under-jitter failure was a test fault; a product
  test now sends a big line over a slow, duplicating relay).
- Crash sweep: 6 to 15 minutes to under 2 s (status asked of an already-crashed device).
- `link.ts`: two real 2 s retries moved to the injected timer.
- CPU-budget helper counts user time only.
- NOT explained: two storage F4 tests once saw an empty let-go under heavy swap
  (assertions now print what the sweep kept and why); "two hostile roster devices"
  spreads 125 to 160 virtual seconds between runs (bound restored to 220);
  the join kill sweep tolerates up to 8 fewer file operations than calibration.

## "Continue here" engine (`.../takeover-review`), added later the same day

Scope: `mesh/{become-host,transcript-place,new-chat}.ts`, `Replicator.startOver`, the
set-of-one rule, host summaries. App head after fixes `ab5ba8802`; `verify.sh --full`
passed (`scratch/verify-20261205-152951-3920244`, 27,458 tests).

- Held: path safety (19 traversal shapes, hostile project paths), kill at every file
  operation of the transcript write, session-id rewrite fuzz, summaries, feed after a
  lost feed folder.
- HIGH: "Start this chat over" skipped the leftover when a peer merely claimed the
  same head. Fixed: the leftover is always kept and shown or hidden only by local
  content comparison, after the fresh copy has been quiet for 30 s.
- MEDIUM: "Continue in a new chat" journaled and froze before copying; a line it
  could not rewrite left it half-made. Fixed: dry pass first; byte-level rewrite; a
  top-level id named twice is refused by name.
- MEDIUM: after A to B to C to B, B resumed its own older file. Fixed: a differing,
  read-only or torn file is never replaced; the chat is placed beside it under a fresh
  file name (lines verbatim), journaled first; `hostStatus.beside` carries
  `nameDiffersFromLines` and `lineSessionId`.
- MEDIUM: the in-use guard failed open with no app bridge. Fixed: unknown = in use.
- Found by the full check, not the reviewer: a kill between creating the takeover
  child version and writing the placement journal let the feed read the old file
  first at restart (two generations). Fixed: journal first; recovery before the feed.
- Accepted: a write by an outside program in the microseconds between the last scan
  and the rename can be lost.
- UNPROVEN, needs a dev instance: whether the assistant resumes a file whose name
  differs from the session id inside its lines (the beside case), and whether a
  "new chat" copy resumes.
- Not built: the app-side resume call (IPC/renderer); screens.

## Test reliability (later the same day)

- Storage sweep: a slow-but-alive anchor answered just after the fixed 2 s wait, so
  the sweep skipped the let-go (safe, misleading name). `waitForAnswers` now waits
  up to three more waits for a device that said it is an anchor.
- Join kill sweep: background link saves were counted; now excluded, crash points
  fixed at 25 (joiner) and 19 (companion), tolerance removed.
- Mesh tests left about 300,000 temp folders in /tmp (filled a 61 GB tmpfs).
  `tests/setup-mesh-temp-cleanup.ts` removes them per file; `temp-cleanup.test.ts`
  guards it.
- "Two hostile roster devices" spread (125 to 160 virtual s) comes from real-time
  races in the test world; bound 175 from about 60 runs. Not made deterministic.
