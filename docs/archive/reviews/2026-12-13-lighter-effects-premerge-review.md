# Pre-merge review — lighter effects (card #351), branch session/cpu-drawing-perf

Reviewer: fresh agent. Scope: app repo full diff vs origin/master (new work after f7461b7 read closely: dim-only CSS fix, ReduceEffectsRow, ThemeScreen, LighterEffectsOffer, tests), workspace diff excluding docs/active/design/** (scripts/perf-lab/*, rules, MAP). Earlier findings (2026-12-12 review) not repeated. Nothing was fixed or committed.

## Merge check (throwaway worktrees under the scratchpad, removed afterwards)
- Workspace: merge of origin/master into the branch is CLEAN (no conflicts).
- App (youcoded): merge of origin/master is CLEAN (only auto-merge of remote-shim.ts).
- verify.sh on the merged app checkout (full copy of node_modules; hardlinks impossible, /tmp is another filesystem), run with a 590 s cap:
  PASS types, PASS types in tests, PASS tests (related), PASS knip, PASS lint, PASS design lint, PASS ast-grep invariants, PASS silent catches, PASS stale notes.
  NOT FINISHED: "screens open (shoot --check)" and "journeys" were still running when the cap hit (exit 124). Not a failure, not a pass. Earlier run on the session branch had 362 "Script not found" in shoot --check (old F6); still unconfirmed whether that is pre-existing. Needs one uncapped run before merge.

## Findings (most severe first)
- F1 — docs/MAP.md:19 — the Chat & transcript row still says `STREAM_REDRAW_TARGET_HZ` = 60, owner-decided 2026-10-04; the code is 30 (transcript-batch.ts:163) and performance.md item 9 was updated to 30. MAP is the entry point sessions trust, so it now contradicts the rule. Confirmed with rg.
- F2 — docs/MAP.md (all rows) — the new pieces are not findable from MAP: rg finds no mention of LighterEffectsOffer, drawing-status.ts, ReduceEffectsRow or the performance:drawing channel in MAP.md, PITFALLS.md or .claude/rules (only youcoded/docs/renderer-chrome.md). Also the "Perf lab" row (MAP.md:33) does not mention the light-hardware lane (`--hardware light`, `--cpus`, `--cpu-budget`, `--theme`) and the dev switch `YOUCODED_SOFTWARE_DRAWING=1` is documented only in a main.ts comment (not in docs/local-dev.md or the perf-lab README; rg for both names matches only code, tests and the old review). A later session will not know the lane exists.
- F3 — youcoded/desktop/src/renderer/components/appearance/ReduceEffectsRow.tsx:1-2 and youcoded/desktop/tests/lighter-effects-offer.test.tsx (test title "the Settings switch at the top …") — stale words: the row was moved from "top" to under the message, above the buttons (commit e87348295). WHY comments that lie. The brief asked specifically about "at the top"; these two are the only leftovers (rg over workspace, archive/design excluded, found no others; "Enable reduced effects" and "four pieces" are gone everywhere outside archives).
- F4 — scripts/perf-lab/remote.mjs:72-75 vs lane-run.mjs parseOptions — `--cpus`/`--cpu-budget` are checked on the laptop only as "a number > 0". lane-run requires whole cores and budget 10..cpus*100, and it runs on the remote machine AFTER upload and both builds. `--cpus 2.5` or `--cpu-budget 900` passes the dry run and then fails late, after the long build steps. The comment above the check says "same rules as lane-run.mjs"; they are not. Read both.
- F5 — scripts/perf-lab/launch.mjs (above cpuLimitedCommand, ~line 583) — the existing JSDoc for launchApp (`@param {{binary, appDir, fixture ...}} o`) now sits directly above the new cpuLimitedCommand doc block, so launchApp lost its doc and the old one is orphaned. Cosmetic. Seen in the diff context.
- F6 — youcoded/desktop/src/renderer/components/LighterEffectsOffer.tsx:~47-53 — `onDrawingChanged` calls `ask()` immediately, not behind the first-frame/idle wait that the initial ask uses. A graphics reset in the first seconds could still open the window during start-up. Rare; PLAUSIBLE, not reproduced.
- F7 — scripts/perf-lab/launch.mjs `cpuLimitedCommand` / lane-run `HARDWARE.light` — the "light lane" is `--disable-gpu` plus a total CPU quota of 160% across 4 cores; the code comment says honestly it is optimistic for a single busy thread. Numbers from this lane must not be called "Raspberry Pi" figures in reports; lane-report prints "Hardware: light" only. No code bug; the honest limit is in the code comment but not in the report header. PLAUSIBLE wording risk.

## Checked and found fine
- `YOUCODED_SOFTWARE_DRAWING` (main.ts ~1346): gated by `!app.isPackaged && env === '1'`, same double gate as the devtools port; `disableHardwareAcceleration()` runs at module top before ready. A packaged build cannot be affected.
- Parity of `performance.drawing`: handler in main/ipc/app.ts is `desktopOnly`, claim only when `claim === true` (now unit-tested through the real channel table); preload, remote-shim fixed "graphics chip" answer, mock-shim, contract types present. Android: no handler needed (phones refused by desktopOnly, shim answers locally).
- dim-only CSS: rule now names only the standard `backdrop-filter`; the guard test reads globals.css and asserts no -webkit- twin. Confirmed rule text in diff; not re-run through the production minifier here.
- ReduceEffectsRow is used by both ThemeScreen and the offer (no second copy); ast-grep exemption count matches. Switch acts at once, window stays open, Dismiss closes (test covers it). Re-running the effect when the switch flips only re-asks main, which refuses a second claim.
- Offer idle/rAF cleanup cancels both timers on unmount.
- cpuLimitedCommand: validates cores and budget, spawns `env … systemd-run --scope` which execs in place so the pid is the app; supervised mode refuses cpuLimit; remote theme slug validated by regex and shell-quoted. Theme tar sends devils-garden plus the chosen theme only.
- performance.md item 9 and renderer-chrome.md match the final code (30 fps; solid surfaces; dimOnly offer).

## Not covered
- Screens-open and journeys checks of verify.sh (capped; see above). No runtime launch of a dev instance, no real light-lane run, no production-minifier build of the CSS.
- Android Gradle tests (no Android code changed; not run).

Disagreement with the approved design: none.
