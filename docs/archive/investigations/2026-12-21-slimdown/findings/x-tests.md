---
status: active
date: 2026-12-21
---
# x-tests: the test suite as it will be after PR #865

Checkout read: `worktrees/sessions/test-suite-rethink/youcoded` @ 1d03372ef. Nothing run (no tests, no app). Paths below are under its `desktop/` unless said otherwise.

## 1. Verdict
The rewritten suite is mostly real: in a random 66-file sample about 9 in 10 files drive real product code and would fail on a real break, and none only re-tests its own mock. Two things still make a restructure expensive: dozens of tests (and 24 ast-grep rules on App.tsx alone) are tied to file names, source text or private member names, and App.tsx itself is rendered by only about six test files. #865 is not ready: draft, conflicting with master, 471 commits behind. It should be landed, and the file-bound tests converted, before any big move.

## What #865 changes (measured: `git diff --numstat -M <merge-base> HEAD`)
- 1,090 files, +81,141 / −163,157. `desktop/tests` 880 files (+76,574 / −160,717); colocated tests 31 (+364 / −2,061); **`desktop/src` 145 files (+2,372 / −259)**; `.github` 12 (+1,348); `desktop/scripts` 1 (+327).
- It is not tests only. The src part includes the Install-on-Start feature (App.tsx +197, `claude-install-watcher.ts`, `ClaudeInstall.tsx`, `install-on-start.ts`, `claude-first-run-seed.ts`), new screens for the screenshot tool, and small bug fixes.
- Test files 1,596 → 1,427; test lines (`*.test.*` + Kotlin `*Test.kt`) 333,904 → 245,856 (−26%). Master has since grown to 357,513 / 1,694 files. The plan file (dated 11-09) still says ~9%; later rebuild waves did more.
- New shape: scenario files named after what a person does; 60 shared helper files (5,200 lines) in `tests/helpers/`; 43 personal-page tests moved out of the normal run; guards against wording/style pins (`no-sentence-pins`) and fixed sleeps (`test-waits`); real-app walk-through (`.github/real-app/walkthrough/walkthrough.mjs`, 779 lines), morning engine check, daily outside-services check.
- **Ready?** No. `mergeable: CONFLICTING`; `git merge-tree` against origin/master gives 65 conflicts (16 content, 49 modify/delete; 57 of them in tests). PR checks on the old head: 21 pass, 6 skipped, 1 fail (CodeQL).
- **Left** (plan "Where things stand"): walk-through steps not built (build a Page, long task in background, sync between two copies, phone screens); the morning and daily checks only run once on master; youcoded must merge before youcoded-admin (the release gate reads its workflow). Plan says walk-through 19/20 (first-chat failure waiting on a fix that this branch's Install-on-Start appears to address; not verified).
- **Conflicts with an app refactor:** content conflicts already in App.tsx and `provider-registry.ts`; 137 files are changed on both sides since the merge-base, including harness-session, native-session-host, ipc-handlers, main, preload, remote-server, session-manager, App, ChatView, InputBar. Any refactor commit landed before #865 makes this worse.

## 2. Findings, biggest first

### x-tests-1: Land #865 before any restructure; it is drifting fast
- Kind: agent-friction. Where: PR itsdestin/youcoded#865.
- Today: 471 commits behind, 65 conflicts, 49 of them "one side deleted/merged the file, the other edited it": each of master's edits must be re-applied by hand into a scenario file. Master added 98 test files in the old shape since the merge-base.
- Simpler: resolve and merge (with the owner's word) as the first step of the plan; freeze large moves until then.
- Lines: −88k test lines on the branch as measured above (against the merge-base; less after re-absorbing master).
- Could break: a master test silently dropped during conflict resolution. Check by listing the `it(` names master added since the merge-base and finding each.
- User notices: the Install-on-Start change is in the same PR and is visible; its after-walkthrough deck is answered (`install-on-start.walkthrough.after2`).
- Disproof tried: re-ran merge-tree on current origin/master; asked GitHub (`mergeable`).
- Confidence: high.

### x-tests-2: Tests that read a specific source file break on a pure move. They set the build order
- Kind: tests. Convert or delete these **before** splitting the file they name (same commit at latest).
- **App.tsx** (all lines opened): `closed-session-state:26`, `command-drawer-slash-filter:95-99` (exact JSX/useState text), `desktop-place:79-80` (exact expression), `model-switch-session-label:12-24` (slices 600–2,500 characters after a `const x = useCallback(` anchor), `remote-place:102-106` (slices between two strings), `session-selected-channel:50`, `setting-row-authority:94` (per-file counts), `transcript-event-surface-parity:85-92`. Plus **24 ast-grep rules** (x-tests-3).
- **native-session-host.ts:** `native-host-session:382-385` (every `assembleSystemPrompt(` must have `gitSnapshot` within 400 chars), `main-blocking-calls:133` + `main-blocking-calls.allowlist.json` (613 lines keyed by file + function, 118 files), `per-chat-maps-guard:16` (lists field names per file, incl. session-manager, session-live, session-screens, session-record).
- **harness-session.ts:** `format-bytes-guard:29` (file list). Its real coupling is x-tests-4.
- **Bridge** (file reads found by scan; read the line before editing):
  - preload.ts: buddy-zoom, capabilities, generate-preload-channels:68 (**comment markers `// >>> GENERATED-CHANNELS`**), hitch-preload and hitch-switch (run the file in a vm), hitch-recorder-wiring, mock-shim-window:18, remote-browser-bridge, remote-channel-parity, session-selected-channel, update-install-ipc.
  - remote-shim.ts: android-host-channels, hitch-recorder-wiring, install-timeout, ios-shell, mock-shim-window:22, remote-browser-bridge, remote-browser-refusals:133 (slices `applyResponse` to first `\n}\n`), remote-channel-parity, remote-phone-findings, session-selected-channel, terminal-device-rule, update-install-ipc.
  - remote-server.ts: capabilities, channel-table-rules, hitch-recorder-wiring, remote-browser-refusals, remote-channel-parity, remote-phone-findings, rocm-prereqs.
  - ipc-handlers.ts: channel-table-rules, commenting-on-a-document, first-run-launch, models-channels, remote-channel-parity, rocm-prereqs. backend-contract.ts: device-table, hitch-recorder-wiring, remote-channel-parity, session-selected-channel. `ios-shell` also slices Swift/Kotlin between two neighbouring function names (reordering breaks it).
  - `session-publish-coverage` (25 file-name literals), `channel-table-rules` (12).
- **main.ts / headless-boot:** app-restart:191, chatgpt-sign-in:1069-1085 (statement order), close-request-manager, first-run-launch, hitch-recorder-wiring (call order), linux-window-helper:442, office-frame-guard, office-protocol, perf-marks-placement (order), tools-bin-on-startup-path, ios-mesh-ready, ios-shell, keep-awake-while-working.
- **Settings:** SettingsPanel.test:174, ios-shell:275 (slices `function AndroidSettings` → `function DesktopSettings`), openrouter-key-request, settings-drawer-mac-clearance, setting-row-authority.
- **File saving:** installing-an-update:522 (slices up to the **comment `// ─── Attempt record`**), main-blocking-calls allowlist, no-youcoded-core-guard and ime-enter-guard (file lists).
- **globals.css** (12 files; only matters if the stylesheet is split): MarkdownContent.test, animation-css-budget, animation-frame-budget, brand-colour-adjust, brand-colour-modes, code-block-holds-real-height, drawer-card-glass, ios-long-press, phone-menu-release-speed, reduced-effects-animations, settings-drawer-mac-clearance, terminal-device-rule.
- Also `scripts/verify.sh:232-306` picks extra tests by grepping test text for source file names/`'src'`; after moves, a test can stop being selected in the everyday run without failing.
- Simpler: assert behaviour, or move the invariant to an ast-grep rule keyed on a directory glob. About 20 files are text-only (delete/convert outright): after-pack-permissions, android-host-channels, buddy-title-guard, editor-keyboard-clearance, electron-fuses-config, enter-to-confirm-authority, ime-enter-guard, index-html-version-check, install-timeout, model-switch-session-label, no-window-open-guard, no-youcoded-core-guard, office-engine-download, per-chat-maps-guard, permission-timeout-margins, single-version-source, startup-load-weight, tools-bin-on-startup-path, update-install-ipc, wheel-scroll-stays-native (1,345 lines total; scan-based; several are config or security checks worth keeping).
- Lines: ~1k net (estimate: half of the 1,345 text-only lines plus the App.tsx pins, ~300).
- Could break: losing the only guard of a real rule; the plan's `source-reader-verdicts.tsv` records which were kept on purpose. User notices nothing.
- Why so: each pins a fix that had no cheap behaviour test. Disproof: opened the matched lines for App.tsx, host, main order checks; scan results for the rest may include a file that reads the path for a non-text purpose.
- Confidence: high for App/host list; medium for completeness elsewhere (a path built from variables is invisible to the scan).

### x-tests-3: ast-grep rules scoped to one file pass silently once code leaves it
- Kind: reliability. Where: `scripts/ast-grep/rules/` (193 rules): App.tsx 24, SettingsPanel 7, main.ts 5, remote-server 5, ChatView 4, HeaderBar 3 (counted from each rule's `files:`).
- Today: `check.sh` (~line 456) fails only when a named file no longer **exists**. If App.tsx stays but its code moves to hooks, a "must not contain X" rule matches nothing and reports OK.
- Simpler: widen `files:` to the directory the code moves into, in the same commit as the move; for each moved block run its rule's fixture against the new file.
- Lines: 0. User notices: nothing. Disproof: read the dead-path check; it tests existence only. Did not open the 24 rules to see which are require-style (those would fail loudly).
- Confidence: high on the mechanism.

### x-tests-4: harness-session and host tests reach into private members
- Kind: tests / agent-friction. Where: `tests/harness-session*.test.ts`, `tests/native-*.test.ts`.
- Today: `(s as any).history` (54 uses), `.abort`, `.window`, `.live`, `.queueDelivery`, `.shownImages`, `.entryReady`, `._contextUsedTokens`, `.modelFactory`, `.maybeCompact`; harness-session-tools and harness-session have ~40 such casts each, compaction 32. Splitting state into collaborators breaks these although behaviour is unchanged, and `as any` means the type checker will not point at them.
- Simpler: before splitting, give the test helpers (`tests/helpers/harness-turn.ts`, `native-host.ts`) accessors and route the casts through them, so one place changes.
- Lines: ~0. User notices nothing. Disproof: counted `as any).<name>` only in those files.
- Confidence: high.

### x-tests-5: A restructure of App.tsx has almost no net
- Kind: tests. Where: `src/renderer/App.tsx` (5,388 lines).
- Today: the files that import/render it: app-close-request-prompt, focus-composer-after-switch, hook-event-transcript-ordering, busy-app-render-budget, app-welcome-back-gating, buddy-linux-migration (+ `helpers/busy-app.tsx`). They cover the quit prompt, composer focus, one event-ordering bug, redraw counts and the welcome-back chat.
- I found no App-level test for: creating a chat from the form, closing a chat, resuming from the list (only through welcome-back), switching model (only text pins), Ctrl+` / Ctrl+O / Shift+Tab permission cycle, receiving/handing off a chat between windows, remote reconnect choosing a place (text pin), dismissal of first-run. Saved journeys (`tests/journeys/`, run by `verify.sh --final` on a fake backend) cover first conversation, permission approve, resume, switch model; the release walk-through covers more but only at release.
- Simpler: one scenario file on the existing `helpers/busy-app.tsx` harness: create → send → switch → model → Ctrl+`/Ctrl+O → close → resume. Write it first.
- Lines: +~300 (estimate). Disproof: searched all tests for imports of renderer/App and for those key names inside those files; a component-level test may cover a handler after extraction, not today.
- Confidence: medium-high.

### x-tests-6: Other restructure gaps
- Kind: tests.
- `main.ts` (2,157 lines) is never executed by any test (only read as text); `preload.ts` (2,721) only partly, run in a vm by the hitch tests. A split of either is protected by the type checker, parity text tests and the nightly app launch only.
- Bridge: of 562 channel names found in `backend-contract.ts`/`types.ts`, 103 appear nowhere in any test (name or constant): whole `social:*`, most `browser:*`, `buddy:*`, `sync:setup:*`, `syncspaces:*` project actions, `session-naming:*`. Being named elsewhere is not proof of behaviour coverage, so this is a floor.
- `ipc/native.ts`, `headless-boot.ts`, `claude-queue-plugin.ts` have no direct test import.
- Host and session public methods are well exercised: 11 of 77 host methods (e.g. submitAdminPassword, inputAdmission, startupAction) and 4 of 25 session methods are never called by name in tests.
- Settings and file saving are comparatively well covered: only 4 small main-process modules that write files lack a direct test import.
- Confidence: medium (name-based counting).

### x-tests-7: The developer-only evaluator has more test than code
- Kind: reduce. Where: `tests/harness-eval*`, `tests/harness-review*` (14 files).
- Today: 6,803 test lines for `src/main/harness/eval/` (4,241 lines, not shipped); the largest test in the suite is `harness-eval-orchestrator.test.ts` (1,990). They run with the app's tests.
- Simpler: keep spend caps, key handling, not-shipped and one end-to-end dry run; delete case-registry and grading-detail tests; run the rest only when `eval/` or `test-engine/` changes (as personal pages now do).
- Lines: ~−4,500 (estimate: keep about a third). Could break: the evaluator spending money wrongly or grading wrongly. User notices nothing. Disproof: tests also import `test-engine/harness-eval.mjs`, so the 4,241 understates the code by that script; did not read all 14.
- Confidence: medium-low.

### x-tests-8: Small cuts seen in the sample
- Kind: reduce. `tests/stand-in-summary.test.ts` (56 lines) repeats `conversation-summary.test.ts:213-233` (same two functions, same cases): delete (high). `tests/session-selected-channel.test.ts` (45): five regexes over five files: replace with one behaviour case or a rule (high). `handoff-timing-contract.test.ts` third case pins the constants' values (delete that case, high).
- Lines: ~−110.

## Sample classification (66 of 1,374 app test files, seed 1221; personal pages excluded)
Judged from header, case names, first assertions and imports, not every line; no mutation checking.

| Class | Count | Files |
|---|---|---|
| Catches a real break in the app (or website) | 54 | all others |
| Real, but a small single element (owner's "test the bigger thing" rule; little or nothing bigger covers it today) | 4 | search-providers-load-failure, vote-counts-load-failure, theme-build-button, solo-new-best-flappy |
| Only checks source contains text | 2 | session-selected-channel, android-shell (the only everyday guard of Android fixes: keep) |
| Duplicates another | 1 | stand-in-summary |
| Guards developer tooling or other tests, not the app | 5 | no-sentence-pins, test-waits, ci-policy, harness-eval-cases, harness-eval-openrouter-factory |
| Re-tests its own mock | 0 | none seen |

Partly text inside otherwise real files: after-pack-permissions (1 of 2), ios-long-press (1 case reads CSS), plan-usage (also greps shipped scripts for a legal rule; reasonable).

## Test-to-code by area
`*.test.*` lines vs `src` lines, personal pages excluded; each test file assigned to the area it imports most (approximate).

| Area | code | test | ratio |
|---|---|---|---|
| renderer/components | 117,063 | 44,813 | 0.38 |
| renderer other (includes ~68k dev workbench) | 61,685 | 21,377 | 0.35 |
| main, loose files | 59,736 | 44,356 | 0.74 |
| harness | 42,644 | 36,707 | 0.86 |
| renderer/state | 20,524 | 27,781 | **1.35** |
| shared | 17,788 | 3,918 | 0.22 |
| main/ipc / engine / doc-comments | 8,988 / 8,021 / 7,823 | 4,934 / 4,538 / 3,707 | 0.55 / 0.57 / 0.47 |
| providers / conversations / office | 6,446 / 6,420 / 5,675 | 5,489 / 6,270 / 4,784 | 0.85 / 0.98 / 0.84 |
| artifacts / git | 5,136 / 1,091 | 5,444 / 1,253 | **1.06 / 1.15** |
| sync-spaces / sync / voice / models / pages | 4,716 / 3,141 / 2,440 / 4,524 / 4,145 | 2,770 / 1,358 / 1,450 / 3,291 / 3,047 | 0.43–0.74 |
| scripts/CI/text (no src import) | — | 10,467 | — |
| **Total** | 388,381 | 237,754 | 0.61 (≈0.74 without the workbench) |

Speed, for "everyday checks must be extremely fast": the PR's CI shards took about 4 minutes each (4 Ubuntu shards). Local timing not measured. Median test file 114 lines; 7 over 1,000.

## 3. Checked and dropped
- "Tests are padding because they are long": the largest sampled (editor-frame-relay 905, engine-process 738) are many distinct behaviours; the plan's own review reached the same.
- `linux-window-helper`, `relay`/`askpass`/`statusline` tests read files but **execute** them: not text checks.
- `hitch-switch` reads `preload.ts` but runs it in a vm: real behaviour (still path-bound).
- `harness-eval-openrouter-factory` looks like a duplicate of `ai-providers`: its header explains the evaluator builds its own handle. Not a duplicate.
- 56 socket files named `\\.\pipe\claude-desktop-hooks-test-*` in that checkout's `desktop/`: all dated 12-12, current test uses a temp dir on Linux/Mac; leftovers, not a current leak.
- Security tests forced into the walk-through: the owner said no (Q-6); they remain in code.

## 4. Comments (45 comment blocks drawn at random from the 66 sample files; 478 blocks there; 22,534 of 240,983 test lines are comments)
Rough shares: keep ~50%, shorten ~25%, delete ~25%, wrong: none verified.
- Keep: `permission-questions-reach-the-app:194` (session id leaks into nested processes); `html-viewer-stale-content:115` (jsdom cannot observe thumbnail visibility); `download-manifest:188` (backfill must not overwrite a live download).
- Shorten: `harness-bash-shell-detect:1` (history of zero coverage); `CodeCommentsRail:124` (review ids and task numbers around one real point); `doc-comments-json-sidecar-fixture-parity:122` (review ticket story).
- Delete: `ProjectHero.test:193` and `:290` (dated history of where a button used to be); `transcript-mirror:215` ("equal-size case").

## 5. Features that may cost more than they are worth
None for users. For developers: the paid harness evaluator carries ~11k lines of code plus tests (x-tests-7); trimming its tests costs a user nothing.

## 6. Coverage
- Read fully: BRIEF, the plan, `session-selected-channel.test.ts`, `check.sh` dead-path section.
- Partly: all answers files (first 12k characters; D-decks and three question decks, not every walkthrough answer); 66 sample files (headers, case names, first assertions, imports); matched lines of the file-reading tests; area/coupling/channel numbers from scripts.
- Not read: Android/Kotlin and iOS tests, `wecoded-marketplace` worker tests, the walk-through script beyond step names, the what-changed/shoot tooling on the youcoded-dev side, previous review's test file (`tests-1of1.md`; its "sync setup handlers untested" still matches the 103-channel list: carried: review 2026-11-18 tests-1of1).
