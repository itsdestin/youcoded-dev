---
status: active
date: 2026-12-21
---
# x-growth: why youcoded grew, 2026-08-21 → 12-21

Method: `git log fe5146641..origin/master` (3652d4412). 555 first-parent merges and 4,641 non-merge commits, diffed with `-U0`, each +/- line classed code/comment/blank by prefix, `desktop/src` + `desktop/tests` only unless said. Merge totals reconcile with the lead's snapshot: app code **+136k**, comments **+79k**, tests **+221k**, workbench **+20.5k** (457k together). Scripts: `/tmp/claude-1000/s/809788581094/scratchpad/xg/{m,c,a,b,d}.py`.

## 1. Verdict
Most of the growth is real new capability (new-feature merges = 56% of all net lines; 25 merges hold 53% of app code). The excess is in what travels with each line: about 1.1–1.3 test lines and 0.4–0.6 comment lines per app line in features, and about twice the test ratio in fix batches. Fixes almost always add. Nothing built in these four months to shrink the code shrank it by more than a fraction of a day's growth; the one large real deletion was the Android second backend (-19.7k Kotlin). Dead code is *not* a significant cause.

## 2. Where the growth came from

### By month (merge attribution)
| Month | app | comment | tests | workbench | feature merges | fix/perf batches | design | refactor | tooling |
|---|---|---|---|---|---|---|---|---|---|
| Aug21–Sep21 | 41.4k | 33.9k | 67.1k | 8.9k | 89k | 54k | 4k | 2k | 1k |
| Sep21–Oct21 | 55.6k | 27.2k | 91.3k | 8.8k | 105k | 51k | 10k | 15k | 3k |
| Oct21–Nov21 | 16.8k | 8.5k | 25.3k | 0.7k | 6k | 38k | 3k | 0 | 4k |
| Nov21–Dec21 | 22.5k | 9.5k | 37.5k | 2.1k | 54k | 16k | 0 | 0 | 2k |
| Total | 136k | 79k | 221k | 20.5k | **255k (56%)** | **158k (35%)** | 17k (4%) | 17k (4%) | 10k (2%) |

(Right-hand columns are all four line kinds together. Top 104 merges labelled by hand from title/branch, the other ~450 by commit prefixes; batches mix feature and fix, so ±10 points between those two.)

By commit prefix instead (finer, but 1,580 commits have no prefix): `feat` 60k app / 32k comment / 70k test; `fix` 25k / 22k / 66k; no prefix 45k / 20k / 69k; `perf` 5k / 4k / 10k; `refactor` (62 commits) **-0.3k** / +0.3k / +2k.

Not in the desktop figures: Android/iOS native code net **-7.3k** (-19.7k in 0f1e46051, "phone runs the desktop backend", partly offset by iOS and others).

### Top 25 new-feature merges (net lines)
| merge | feature | app | comment | tests | wb |
|---|---|---|---|---|---|
| 3652d4412 | Antigravity (Google) provider | 10125 | 3553 | 18619 | 176 |
| 1e8031f7a | Document comments (+Word/Excel) | 9723 | 6348 | 11048 | 477 |
| 9620a1c30 | Local engine upgrades (branch includes other work) | 5776 | 5068 | 9250 | 417 |
| 9cce328c9 | Error states + specialists + buddy (mixed branch) | 5638 | 3719 | 7573 | 1562 |
| 0bfbea36c | Office editing | 6154 | 2600 | 7660 | 121 |
| 4e43f9a26 | Pages home-device connection | 2222 | 894 | 7822 | 5164 |
| 4b7db8a9e | Admin password card | 2365 | 1759 | 3589 | 18 |
| 62c1f1820 | Specialists 1c | 2569 | 1786 | 3150 | 215 |
| eac33bb80 | The Browser | 4270 | 878 | 1681 | 98 |
| 0cacff56f | Games arcade | 2609 | 1709 | 2199 | 140 |
| dfd6f62c2 | iPhone app | 2150 | 991 | 3182 | 284 |
| a00cb6916 | Claude controls + FIFO queue | 2859 | 189 | 2674 | 7 |
| 3b759931d | Past-chat references | 1211 | 787 | 1577 | 1667 |
| 94560b839 | Thinking & Effort | 2133 | 910 | 1880 | 17 |
| 7e6aafa24 | Conversation handoff | 1835 | 231 | 2568 | 54 |
| c3b48bc3d | Automatic updates | 1338 | 511 | 1784 | 46 |
| cbc793a6f | Pages phase 2 | 1519 | 665 | 968 | 154 |
| 407f31d02 | Models on external drives | 1292 | 510 | 1376 | 19 |
| 14782429d | Native compaction | 1019 | 245 | 1893 | 13 |
| 7bec761fb | Welcome back (reopen sessions) | 629 | 534 | 1364 | 29 |
| 76fcae264 | Marketplace overhaul | 501 | 473 | 1099 | 393 |
| 74f0f4f87 | Pages phase 1 | 1336 | 504 | 186 | 351 |
| d6514eeeb | Phone layout | 1397 | 702 | 259 | 12 |
| a7e67b0be | Workflows + session messages | 1295 | 322 | 623 | 24 |
| 5ddb0a0f2 | Background Bash | 769 | 388 | 889 | 17 |
| **sum** | | **72.7k** | **36.3k** | **94.9k** | **11.5k** |

### Ratios per feature (median of feature merges with ≥200 app lines, n=48)
| Month | tests/app | comment/app | workbench/app |
|---|---|---|---|
| Aug–Sep | 1.16 | 0.58 | 0.07 |
| Sep–Oct | 1.23 | 0.39 | 0.03 |
| Oct–Nov (n=3) | 1.33 | 0.42 | 0.03 |
| Nov–Dec | 0.86 | 0.37 | 0.02 |
| All | 1.15 | 0.42 | 0.04 |

Line-weighted: features 1.31 tests, 0.51 comment, 0.16 wb; fix batches 2.04 tests, 0.67 comment. Comment density fell after September but the stock stayed.

## 3. Findings

### x-growth-1: Tests are half the growth, and fixes buy them at the highest rate
- kind: tests. **carried: PR #865** (do not plan separately).
- where: `youcoded/desktop/tests` (66k → 287k code lines).
- today: +221k = 48% of growth. `fix` commits: 66k test lines for 25k app lines (2.6×); 1,063 of 1,216 fix commits that add app code also add tests. Example of the far end: `home-page-*` + `fake-home-assistant` tests (43 files on #865's tree, ~4.8k lines) test a workbench fixture page that is not shipped (MAP.md:54; see x-growth-5).
- simpler: judged on #865.
- net lines: 0 beyond #865 (-163k/+81k).
- risk / user: n/a. why: feature-flow gates and "every fix gets a regression test". disprove: ratio measured on merge diffs, reconciles with the snapshot. confidence: high.

### x-growth-2: Comments carry project history; 41% of comment lines sit in blocks that cite it
- kind: comments / agent-friction.
- where: all of `desktop/src` non-dev; e.g. `renderer/themes/look-overrides.ts:1`, `main/session-screens.ts:373`, `main/harness/tools/task.ts:213`.
- today: +79k = 17% of growth. Of 117k comment lines (tests and dev excluded), 48k are in blocks mentioning a date, card #, review/finding, deck, Destin, task or contract number; 68k are in 7,270 blocks of 5+ lines. `fix` commits add 0.87 comment lines per app line (features 0.54).
- simpler: keep the reason, drop date/card/review/quote and the retelling.
- net lines: estimate 25–35k. Basis: my 44-block sample (part 4) has 30% keep, 45% shorten, 23% delete; shorten ≈ half, delete = all, weighted toward long blocks, applied to 117k. The 48k regex figure is an upper bound on "affected", not on removable.
- could break: deleting a real warning; the sample shows most history blocks also hold one.
- user notices: nothing. why: CLAUDE.md requires a WHY at every non-trivial edit, and Destin follows changes through them — so keep WHY, cut provenance. disprove: regex hits include legitimate "review" words (e.g. a UI called review); I did not subtract them. confidence: medium.

### x-growth-3: Fixes are additive: the cause is rarely removed
- kind: agent-friction / reduce (a habit, not a single edit).
- evidence: 1,216 `fix` commits touching app code: **81% net add, 6% net delete**, 8% remove nothing at all, 43% add at least 3× what they remove. App code +42.8k / -16.0k (desktop + native); `if (` +5,617 / -1,944; `catch` +878 / -353; comments +28k / -6k. Per fix: 35 added, 13 removed, 23 comment, 53 test lines. Examples of add-only fixes: d1848710c (+105/-0), bdbe9ad33 (+82/-3), fc75e0dc0 (+79/-5).
- share: ~25% of all growth (25k app + 22k comment + 66k test; overlaps x-growth-1 and -2).
- simpler: a fix step that asks "what existing path or state can go?" and reports removed lines; batch reviews that may answer "delete the feature path".
- net lines: none directly.
- user: nothing. why: review findings are handled one at a time, each with its own guard, comment and test. disprove: an additive fix is often correct (a missing case is missing code); I did not read the diffs of a sample to separate the two, so this counts shape, not quality. confidence: high for the numbers, low for how much was avoidable.

### x-growth-4: Cleanups and reviews removed almost nothing, and the reviews' own follow-ups added
- kind: reduce.
- 2026-09-16 simplification (phases 1a–3): app **-360**, comments **-174**, tests **+1.8k**. Only 1b deleted much (-710 app, -651 comment, ad2b709b6); 2 and 3 *added* app lines (+214, +137) because they built things (timers that run only while listened to, 88f286a1b; one settings module with backup-and-repair, f1bb55dd6). In the next 13 days: +28k app, +17k comment, +39k test. The removal came back within hours.
- 2026-11-18 review: follow-ups are all additive (round4 +341 app/+1.8k test 0a70a9449; rv-cleanup-registry +171; rv-hidden-failures +123). The 3 weeks after (53 merges): +4.5k app, +2.4k comment, +7.6k test. I found no net-deleting merge from it.
- 2026-12-09 hygiene (f00811fd9): app **-213**, comments **-96** (867 added, 963 removed: a rewrite, not a cut). The next 11 days: +19.8k app.
- Refactors that added lines: "one core" (f0b243fac, +2.4k app, +1.3k comment, +10.9k test) reads as a refactor but its commits split `feat` +2.35k, `fix` +1.4k, `refactor` +0.2k (phone parity was the point). All 62 `refactor` commits net -0.3k app.
- net lines: none directly; it says a slimdown needs deletions named up front and a measured net-line gate. confidence: high (phase figures), medium (that no 11-18 follow-up deleted; checked by branch/title search).

### x-growth-5: A hand-installed personal page lives in the app repo (also reported by dev-tooling)
- kind: reduce.
- where: `desktop/src/renderer/dev/workbench/fixtures/home-assistant-page*.ts` (25 files, 5.8k lines), `fake-home-assistant.ts`, `tests/home-page*`.
- today: MAP.md:54 says "a hand-installed page, not shipped in the app"; the page is one HTML string assembled from parts split "so neither file outgrows the line budget". It is a third of the 20.5k workbench growth (6.6k lines of HA fixtures by my count).
- simpler: move page, fake house and its tests to the page's own project or the marketplace; keep a small demo page for screenshots.
- net lines: ~-11k from this repo (5.8k + fake + ~4.8k tests, measured with wc; tests overlap #865).
- could break: shoot screens `pages/page/page-home*`, `fixtures/pages.ts:20`, mock-shim knobs. user: nothing (the installed page is a copy on disk). why: review decks had to show the real page. disprove: searched src/tests/scripts for the constant; only the workbench imports it. Destin decides where it lives. confidence: high (facts), medium (move).

### x-growth-6: Files made only because of the deleted line limit
- kind: agent-friction. **carried: known (line limit, brief)**.
- where / measured: ~42 current non-test files whose header gives the budget as the reason, ~5.5k lines: 12 `home-assistant-page-*` fixtures (~2.8k); ~30 app files (~2.7k), e.g. `shared/{app,files,models,native,office,session,sync}-channel-types.ts`, `shared/transcript-event-types.ts`, `main/harness/image-history.ts`, `renderer/components/{SyncDevicesTab,BuddyStyleRow,RemovedProjectsCard,StartupNotices}.tsx`, `renderer/{android-local-bridge,remote-pages-bridge,computer-answers}.ts`.
- simpler: fold the small ones (the channel-type files, the <80-line components/hooks) back when their parent is next touched; delete the budget sentences.
- net lines: ~-200 (headers, import/re-export lines; estimate at ~5 per file). Not a growth cause (about 1%).
- could break: import paths. user: nothing. disprove: excluded false positives (bash.ts output "line budget", github-fork-publish, SkillCard). confidence: medium.

### x-growth-7 (tiny, seen in the sample): two docstrings stacked on the wrong function
- kind: comments. `renderer/remote-shim.ts:744-745`: "Fill one conversation…" sits above `applyPtyCut`, which only draws a terminal cut. Delete line 744 or move it to the fill function. -1 line. confidence: high.

## 4. The five habits behind most of the growth
Shares are of the 457k net desktop lines and overlap.
1. **Building large new subsystems, several a month** — 56% (25 merges = 72.7k of 136k app). Legitimate; the lever is what each one drags along.
2. **A test bill of 1.2 lines per feature line, 2+ per fix line** — 48% (x-growth-1; #865 addresses it).
3. **Every review finding / bug becomes new guard + comment + test, rarely a deletion** — ~25% (x-growth-3).
4. **Comments that record history** — 17% is comments; roughly 6–8% of growth is the removable part (x-growth-2).
5. **A hand-written second world in the workbench** (fake backend ~7.7k lines, screens ~13.8k, fixtures ~11.6k; +20.5k in four months) — 4.5% (x-growth-5). Feature ratio fell from 0.07 to 0.02, so this one is already slowing.

Absent cause: unused code. 7 new files are not imported by non-test source and all look like entry points or a CLI script (checked by name only). 261 new files older than 30 days were touched once (13.8k lines) but are imported. Unused *exports* were not measured (knip not run).

## Checked and dropped
- "Lots of code added then never used": not supported at file level (above).
- "one core was a refactor that bloated": its refactor commits net +204; the rest is features and fixes.
- "Android half doubled the code": the opposite, native code shrank.
- "Comment density still rising": no, feature merges fell 0.58 → 0.37; the stock is the problem.

## Comments (44 random blocks, non-test, non-dev, read with 2 following lines)
Keep 13 (30%), shorten 20 (45%), delete 10 (23%), wrong 1 (2%). Two lines of context is thin; treat as a rough split.
- Keep: `main/terminal-output-router.ts:18` ("REQUIRED: an optional call here once silently did nothing"); `main/engine/engine-manager.ts:1012` (lost-reload race); `main/hitch-recorder.ts:212` (why prune).
- Shorten: `renderer/themes/look-overrides.ts:1` (deck quotes, dates); `main/session-screens.ts:373` (approval provenance around a good cache-safety note); `main/presence-socket.ts:1` (module tour).
- Delete: `main/github-auth.ts:37` ("Constants" banner); `main/sync-setup-handlers.ts:52` ("Find a binary in PATH"); `renderer/components/SyncPanel.tsx:980` (narrates the next call).
- Wrong: `renderer/remote-shim.ts:744` (x-growth-7). Only one found.

## Features that may cost more than they are worth
None judged from history alone. The one candidate is location, not value: the Home Assistant page (x-growth-5).

## Coverage
- Measured: every first-parent merge and non-merge commit in range, desktop src+tests (+ native totals).
- Read: merge titles for ~150 largest; 44 comment blocks; headers of the line-budget files; phase/review merge stats.
- Not done: reading code of the top features for internal duplication; reading fix diffs to judge avoidability; knip/unused exports; worker, marketplace, scripts growth; CSS (excluded from all figures); per-commit classification of the 1,580 unprefixed commits.
- Accuracy limits: comment detection is line-prefix based; merge type labels are judgement calls.
