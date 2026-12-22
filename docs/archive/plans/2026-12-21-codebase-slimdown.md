---
status: shipped
date: 2026-12-21
---
# Plan: codebase slimdown (approved 2026-12-21)

Evidence: `docs/archive/investigations/2026-12-21-slimdown/FINDINGS.md`. Branch `session/codebase-slimdown` in each repo.

## Moves
1. **Stop the cause.** Replace the WHY-comment rule in every copy; cut MAP to entry points; fix the session-start
   block; delete ast-grep rules that only pin past edits; bring oversized rules down.
2. **Delete what does nothing.** Unused bridge chains, test-only functions, dead stages, finished design rounds.
3. **One owner per job.** Bridge calls, comment tools, safe file writer, per-chat state, repeated forms and toolbars.
4. **Stop losing work.** FINDINGS section 3.
5. **Trim comments** area by area, in commits separate from logic.
6. **Tests:** this branch lands before the test rebuild (#865; Destin's order). It keeps today's tests plus the ones it adds, App.tsx scenario tests first. #865 then rebuilds on top.
7. **Split the big files (card #60)**, deleting before moving.

## Decisions (Destin, 2026-12-21; deck `docs/archive/design/2026-12-21-slimdown/`)
- All seven moves approved. Big files are split now, not after Pages and Mesh.
- New comment rule approved for every copy. `~/system/global.md` changes when this branch merges, so copies never disagree.
- Own small branches now: made-up home details in public code; marketplace report alerts.
- Full Auto: no patch here. The checker gets rebuilt: card #380.
- Code that only serves versions before 1.3.3 goes.
- Remove: old design rounds, Luna switches, theme options that do nothing. The Home page leaves the app repo.
- Skill share link and QR code (keep Publish) and star reviews: remove both. No overlap with Pages, Mesh or marketplace work.
  Keep the reviews' word filter (comments use it) and the stored rows.
- Visible fixes: all six. A page save must not be refused in the first place, rather than only being reported.

## Order
1. Dead code, design rounds, pre-1.3.3 repairs, Luna.
2. Reliability fixes and the six visible fixes.
3. One owner per job.
4. Big files: scenario tests first, then delete, then split.
5. Comments, area by area, after the logic in that area is done.
6. Guidance: MAP, ast-grep rules, session-start block.
Port waiting branches' edits by checking `git merge-tree` against each before and after a batch.

## Batch rules
One Sonnet writer per non-overlapping area, own scratch worktree, back onto the session branch. A reviewer that did not
write it. Lead reads risky diffs. Tests cover today's behaviour first; removed tests are listed below with the reason.

## Progress
| Part | State | Lines (all kinds) |
|---|---|---|
| Report alerts (own branch) | merged and live, marketplace #145 | |
| Star reviews | on the branch, reviewed | -800 |
| Luna tools (workspace) | on the branch | -2,605 |
| Shorter map (13,800 to 3,150 words), 15 rules, session-start report (45 KB to 2 KB) | on the branch, reviewed | -780 |
| Dead engine code, Luna switches | on the branch, reviewed | -1,756 |
| Damaged files and page saves (5 MB page limit) | on the branch, reviewed twice | +580 |
| Home details (youcoded #880, already on this branch) | done; Destin: merge it with the whole cleanup, not before. Needs a merge commit, not a squash (site-deploy.yml reads 202eda32b); then check the live site | |
| Dead screens and design rounds | on the branch, reviewed | -13,000 |
| Pre-1.3.3 repairs | on the branch, reviewed | -4,500 |
| Host fixes (takeover, queue, version check, close) | on the branch, reviewed twice | +300 |
| Unused bridge channels | on the branch, reviewed | -2,300 |
| Bridge written once, share link and review channels, buddy screenshot | on the branch, reviewed | |
| Chat host split (5,943 to 2,222 lines, five modules) | on the branch, reviewed | -2,200 |
| One new-chat form, memory editor protection; one set of document comment tools | on the branch, reviewed | |
| harness-session.ts (4,794 to 2,872 lines) and four modules | on the branch, reviewed | -1,550 |
| Models, providers and first-run setup | on the branch, reviewed | |
| Everyday-path tests for App.tsx | on the branch, all pass | |
| Sync and conversations | on the branch, reviewed | the undo of a half-finished sync is its own item, #384 |
| Home page moved to the private home repo (branch session/home-page), Maple House in its place | on the branch, reviewed | -11,700 |
| Main-process shell: one launch list for computer and phone, main.ts 2,111 to 850, ipc-handlers.ts 2,703 to 1,362, downloads give up when stalled | on the branch, reviewed | -2,100 |
| Settings screens (SettingsPanel 2,916 to 160); App.tsx (5,241 to 2,831) | on the branch | one list of settings for every device; code-shape rules 190 to 163 |
| Sync, build and phones, own agent runtime | on the branch, reviewed | the undo of an interrupted sync was dropped: it lost text three times in review. Needs its own project |
| Chat state and workbench; feature folders; rest of the main process (comments -11,000) | on the branch, reviewed | |
| All screen components, hooks, styles, themes, games (comments) | on the branch, reviewed | |
| Chat screen (SessionStrip 2,940 to 694, its drag rules split per file) | on the branch, reviewed; 64 random drags land the same as before, touch and mouse sweeps clean | |
| Damaged-file notice for every saved file; browser settings and favorites protected | on the branch | |
| Unused names: 530 removed, `noUnusedLocals` on; 230 unneeded exports dropped, the knip baseline and its script deleted, any unused export now fails | on the branch, types and 4,598 tests pass | |
| Test and leftover app comments (1,360 files, about -20,500 lines net) | on the branch, proven comment-only | |
| Final checks, pictures, deck, four fresh reviewers, five older problems and the stuck-drag freeze | done; `verify.sh --final` passed at youcoded 955153f43 | |

Left on purpose: the remote search-order list (lets a broken search service be dropped without a release); three word
splitters (permission code, waits for #380); the replay, fill and Kotlin golden files (live tests compare against them).
The chat repair at launch (slug-repair, 1,051 lines): it still fixes chats started in a plain terminal. Moving it into the
scanner was built, found to risk hiding messages, and reverted; its tests stayed.
Waiting: native-session-host leftovers (engine-core-9, -10) after the host fixes; skill share link after bridge and screens.

## Tests removed
- Marketplace: tests of the deleted review routes, star averages and review-text rules. Export and deletion of stored reviews gained a test.
- Engine: tests of the Luna switches, the prune stage, the cost log line and `appendReview`; each went with its code.
- Screens: tests of deleted mock-ups, the stuck classifier, the preview-only Remote access stages, theme icon and cursor options.
- Pre-1.3.3: tests of each deleted repair (lease folder, phantom records, symlinks, theme layout, skills config, old phone page).
- Sync: 8 cases in `sync-error-classifier.test.ts` for GitHub messages that can no longer arrive; two home-isolation files' 7 cases became 4 covering the same.
- Comments margin: the narrow-rail case (that rail was never drawn).
- Chat screen: tests of the unused Claude send path and its type overloads.
- Slow tests: the streamed-list test redraws a quarter as often and gained two cases; proven by breaking the code seven ways.

## Left undone

- Not split: engine-manager, chatgpt-auth, remote-server, ModelPicker (card #60).
- Interrupted sync: card #384, `docs/active/specs/2026-12-22-interrupted-sync.md`. Permission checker: card #380.
- Shown to Destin and not picked: the phone file editor's title is cut short; a failed Git stage or commit shows nothing.
- `youcoded/docs/readme/home.webp` still shows the old Home page.
