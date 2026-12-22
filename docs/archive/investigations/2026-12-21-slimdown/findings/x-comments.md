---
status: active
date: 2026-12-21
---
# x-comments: comments in youcoded/desktop/src (sampled)

## 1. Verdict
Comments are mostly TRUE and often valuable, but far too long. About a third of all source lines are comment
(127,087 full-comment lines in 393,028 lines of non-test source, plus 3,239 trailing comments). The fault is not
empty narration (about 3% of comment lines) but essays: a real warning wrapped in history, dates, who asked,
review/deck ids and a retelling of the old bug. Applying the brief's standard would remove about 37% of comment
lines (about 47,000; 12% of non-test source) with no behaviour change. The one reliability-shaped problem is
doc comments left sitting on the wrong function.

## Method
`/tmp/claude-1000/s/809788581094/scratchpad/xc/{sample,show,est,noise}.js` (scratch; may not survive a reboot).
TypeScript parser finds comment ranges; a block = contiguous lines that are only comment. Strata = area × size
(1-2, 3-6, 7+ lines), 21 cells, allocation by comment lines (min 6), seed 20261221 (mulberry32), 293 blocks /
1,895 lines. I added a seventh area, renderer/other, so totals extrapolate. Each block read beside the next
4-5 code lines. Ranges are 95% bootstrap of SAMPLING only. They do not include my judgment: the "shorten to N"
targets are estimates and another grader could easily land ±10 points on lines removed. "Wrong" means
checked for obvious staleness; I did NOT verify each claim against behaviour, so wrong/stale is a floor.

## Grades (percent; keep / shorten / delete / wrong)
| Area | n | blocks in pop. | comment lines | BY BLOCKS | BY LINES | lines removed |
|---|---|---|---|---|---|---|
| ALL | 293 | 34,713 | 127,087 | 56/37/7/0 | 29/67/3/1 | 37% [35-39] ≈ 47,000 |
| main/harness | 43 | 4,009 | 19,086 | 34/57/7/2 | 16/77/1/6 | 41% [35-46] ≈ 7,800 |
| main/other | 91 | 11,667 | 41,315 | 67/28/6/0 | 38/59/3/0 | 29% [24-33] ≈ 12,100 |
| renderer/components | 79 | 10,249 | 36,012 | 61/38/2/0 | 28/70/2/0 | 40% [36-44] ≈ 14,500 |
| renderer/state+hooks | 25 | 2,980 | 10,899 | 61/29/9/0 | 32/66/2/0 | 35% [28-42] ≈ 3,800 |
| shared | 19 | 2,270 | 7,451 | 47/33/20/0 | 29/64/7/0 | 40% [28-53] ≈ 3,000 |
| dev/workbench | 18 | 1,754 | 6,601 | 20/54/26/0 | 15/76/9/0 | 54% [43-65] ≈ 3,600 |
| renderer/other | 18 | 1,784 | 5,723 | 44/47/10/0 | 21/77/3/0 | 44% [36-53] ≈ 2,500 |

95% ranges on the ALL row: blocks keep 51-61, shorten 33-41, delete 3-11; lines keep 25-33, shorten 63-71,
delete 1-4, wrong 0-2. The small areas (n≈20) have wide ranges; do not rank them against each other.

By size (all areas): 1-2 lines: 18,711 blocks, ~3,800 lines removable. 3-6: 11,336 blocks, ~14,000.
7+: 4,666 blocks, ~29,500. **13% of the blocks hold 62% of the removable lines.**

## 2. Findings

**x-comments-1. Long blocks bury one warning in history.** comments. 7+ line blocks, everywhere. Today: 2 of
124 sampled were fine as is. Simpler: state the constraint only, ≤3-4 lines (more for security/protocol).
Net: ≈29,500 lines from 7+ blocks alone (estimate: stratified sample). Break risk: an agent compressing drops
the warning; do it per subsystem with a reviewer told to check that each removed block's constraint survives,
and verify "code bytes unchanged ignoring comments" mechanically. Also conflicts with the in-flight branches
(64, 267, 232, 378, 90). User notices: nothing; Destin does: he follows changes through these comments
(global.md), so tell him. Why it is so: CLAUDE.md/global.md require a WHY at every non-trivial edit, with no
limit and nothing that removes old ones. Disproof tried: read code under each; protocol/security blocks
(askpass-server.ts:30, bash-secret-paths.ts:1, remote-origin.ts:1) do carry real limits, still 35-55% history.
Confidence: high on direction, medium on the number.

**x-comments-2. Doc comments attached to the wrong declaration.** agent-friction/reliability. 83 blocks in
non-test src hold two stacked `/** */` headers (mechanical count). I spot-checked 8 plus 2 from the sample:
9 are misattached or duplicated, 1 (markdown-blocks.ts:75) is arguably a section header. Examples checked:
`native-session-host.ts:5264` (switchModel's and setBinding's docs sit on rememberContextMode, ~160 lines
above switchModel at 5427); `history-rebuild.ts:385` (backfillUnpairedToolCalls' contract sits on
hasUnpairedToolCalls); `artifacts/cas-write.ts:38` (casWrite's doc on acquireLock); also
hook-reconciler.ts:183, session-record.ts:694, useSpecialists.ts:490, theme-engine.ts:167, shared/types.ts:303,
engine-manager.ts:460. Fix: move or delete each (~83 places, ~100-300 lines, estimate). An ast-grep or hygiene
rule "no two consecutive doc comments" stops recurrence. Why: code inserted between a doc and its function.
Confidence: high.

**x-comments-3. Outright noise, safe first pass.** comments. Delete-grade blocks: 7% of blocks, 3% of lines
(≈3,800 lines; range 1-4%): retired-code tombstones (`sync-service.ts:1166`), restatements
(`theme-marketplace-provider.ts:183` "// Download manifest", `plugin-installer.ts:750`), plan labels
(`shared/backend-contract.ts:122`, `dev/workbench/fixtures/pages.ts:380`). Confidence: medium (each is a
judgment; not mechanically detectable).

## Noise that dominates (regex over all 34,713 blocks; a block may match several)
| Kind | blocks | share of comment LINES inside matching blocks |
|---|---|---|
| review / deck / plan / task / § ids | 4,732 (14%) | 24% |
| ISO dates | 4,389 (13%) | 27% |
| history ("used to", "the old", "no longer", "replaced", "before this") | 3,463 (10%) | 21% |
| names who asked (Destin, owner, coordinator) | 1,933 (6%) | 12% |
| pointer into docs/specs | 799 (2%) | 6% |
| card / PR numbers | 686 (2%) | 3% |
| "why this is its own file" / line budget | 174 (0.5%) | 1% (61 lines in src mention a line limit/budget) |
Any of date/name/card/review-id/history: 25% of blocks, 45% of comment lines. These are lines IN such blocks,
not removable lines. Card numbers and why-own-file are minor; history plus ids plus dates is the bulk. Repeated
explanation (same fact at two sites) I saw but did not measure. "WHY" appears in 20% of blocks, 31% of lines.

## Warnings a test or name should carry
Already enforced by a test/rule on PR #865's branch, so the comment can shrink to one line:
`pty-worker.js:342` (≤56-byte chunks: pty-worker-writes.test.ts), `shared/bash-grant-shapes.ts:339`
NO_WIDE_RUNG (always-allow-grant-shapes.test.ts), `preload.ts:1405` (ast-grep preload-no-drag-model-decision,
already named in the comment).
A test file there mentions the subject; I did not confirm it asserts the warning: `remote-origin.ts:1` "null
origin must be allowed" (remote-origin.test.ts), `native-session-host.ts:133` display-event set
(native-host-helpers.test.ts), `theme-engine.ts:846` sheet order (theme-engine-reduced-custom-css.test.tsx).
Candidates to check or add: `conversations/service.ts:474` (automatic titles must use noteAutomaticTitle; an
ast-grep rule fits), `artifacts/import-file.ts:94` (contain destDir before the existence probe),
`remote-shim.ts:1551` (phone browser must declare remote mode), `ActiveArtifactView.tsx:494` (truncated read
must leave edit mode), `InputBar.tsx:903` (bubble and terminal send use one string), `GitReviewView.tsx:345`
(no staging of conflicted files).

## What depends on comment text (keep or update these)
- `scripts/silent-catch-check.mjs` (run by verify.sh and tests/no-new-silent-catches.test.ts): an empty catch
  passes only with `benign: <reason>` on the line before or inside. 110 matches in src. **A cleanup that drops
  them fails the check** (or worse, someone rewrites the baseline).
- Directives in comments: 65 `@vitest-environment` lines, 25 `@ts-expect-error/ignore`, 1 `@vite-ignore`/
  `__PURE__` match (counted in all of src, tests included). No knip JSDoc tags.
- `scripts/hygiene-check.mjs` check 1: every file path and "Pinned by X" in a comment must exist (70 pinned-by
  blocks; 231 blocks name a .test file). Deleting is safe; rewording a pointer is checked. Whether unused
  hygiene-allowlist entries fail: not checked.
- Markers read by code: `// >>> GENERATED-CHANNELS` / `GENERATED-CAPABILITIES` in preload.ts
  (generate-preload-channels.mjs and its test); generated header of shared/bundled-plugin-pins.ts.
  `tests/workbench-live-esc.test.ts:10` splits on `// Attachment-chip page`; `tests/update-staging.test.ts:210`
  slices to `// ─── Attempt record`. Both files are deleted on PR #865's branch.
- Workspace `scripts/ast-grep/rules`: session-strip-* (several), tear-off, drag-visuals match LINE comments
  as text, so a comment naming a forbidden token trips them; `no-centred-status-paragraph.yml` skips its
  whole-file fallback when a comment quotes the class string. Removing comments can only change the latter
  toward stricter. Others state they ignore comments.
- Doc anchors (`<!-- verify: contains -->`): of 11 anchors into source files, 2 match only comment lines:
  docs/build-and-release.md → `youcoded/scripts/beta-version.mjs` "WHY next PATCH" and →
  `desktop/src/main/update-release-status.ts` "releases/latest". (Only `.md` outside docs/archive scanned.)
- Not searched: Android/Kotlin, marketplace worker.

## Draft replacement rule (71 words)
> Comment only what the code cannot show: why something odd is deliberate, what breaks if it is simplified, an
> outside system's quirk, a hidden limit. Present tense, at most three lines (more only for a security boundary
> or protocol). No dates, names, card or review numbers, history or narration; history goes in the commit
> message. Prefer a test or a clearer name. Update the existing comment; never stack a second one.

The rule lives in both CLAUDE.md (workspace) and ~/system/global.md; both say "at every non-trivial edit" /
"Annotate non-trivial code edits". Changing only one keeps the old habit. Destin reads changes through these
comments, so this needs his yes; his plain-language record of a change would move to commit/PR text.
A limit that is not checked will drift: consider a hygiene check for new dates/card ids in comments and for
new blocks over ~8 lines (ratchet, like silent catches).

## 3. Checked and dropped
- "Most comments are narration": no, delete-grade is ~3% of lines.
- Security/protocol essays (askpass, secret paths, origin check): the facts are load-bearing; shorten, never delete.
- Stacked headers as harmless section titles: only 1 of 10 checked looked like that.
- Line-limit leftovers as a major noise source: about 1% of lines (already known).

## 4. Examples
Keep: `pty-worker.js:342` (ConPTY truncation); `dev-tools.ts:470` (stdin EPIPE would kill the app);
`engine/engine-acquisition.ts:172` (never adopt a half-unpacked engine).
Shorten: `bash-secret-paths.ts:1` 36→18; `remote-origin.ts:1` 32→14; `FlappyGame.tsx:83` 21→5.
Delete: `sync-service.ts:1166`; `theme-marketplace-provider.ts:183`; `dev/workbench/fixtures/pages.ts:380`.
Wrong/misplaced: `native-session-host.ts:5264`; `history-rebuild.ts:385` (both from the sample);
`cas-write.ts:38` (from the stacked-header check).

## 5. Features that may cost more than they are worth
None.

## 6. Coverage
293 sampled blocks read with a few lines of code each; no file read in full. Trailing comments (3,239), test
files under src, Kotlin, marketplace and workspace scripts not graded. Workbench compare/registry.tsx appears
in the dev sample though candidates there may be deleted with their design round.
