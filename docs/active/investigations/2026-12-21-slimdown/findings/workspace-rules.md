---
status: active
date: 2026-12-21
---
# workspace-rules: which of our rules and checks cause bloat

Paths are relative to W unless absolute. Byte and line counts were measured today at W's HEAD
(app c8f6295d4). Estimates say so.

## Verdict
The checks themselves mostly work; the trouble is that every process here adds and nothing removes.
Three habits drive it: comment every edit, turn every lesson into a new guard, and describe every
subsystem in one ever-growing map. A typical edit loads about 105-120 KB of guidance (about 26-30k
tokens) before any code, more if MAP or a depth doc is opened. The orientation block meant to save
that effort is very probably being truncated away. The word "ratchet" added on 2026-12-09 freezes
the bloat instead of removing it.

## What an agent loads for one edit (bytes of whole files, frontmatter included)

Every session: `~/system/global.md` 3.7K, `CLAUDE.md` 26.3K, `live-app-safety.md` 4.2K (= 34K).
Touching anything under `youcoded/desktop/` adds `youcoded/CLAUDE.md` 3.8K + `desktop/CLAUDE.md`
25.6K (nested CLAUDE.md loads on first read). Then path rules (worked out by matching each rule's
`paths:` globs against the files):

| Edit | Path rules added | Total before code | MAP / depth doc if opened |
|---|---|---|---|
| Chat (ChatView + reducer + test) | 45K: performance 12.1, react-renderer 7.3, chat-reducer 7.0, test-hygiene 5.6, renderer-lists 5.2, narrow-viewport 4.8, code-search 3.1 | ~109K | MAP 167K; chat-reducer.md 47K |
| Native runtime (loop + tool + test) | 42K: performance 12.1, harness-tools 8.8, native-runtime 8.5, evaluator 6.6, test-hygiene 5.6 | ~105K | native-runtime.md 179K |
| IPC/session (handlers, preload, shim, session-manager, test) | 56K: pty-io 12.2, performance 12.1, react-renderer 7.3, ipc-bridge 6.2, test-hygiene, lists, narrow, code-search | ~120K | cc-dependencies.md 153K |

`performance.md` matches ~2,000 files, so nearly every app edit pays 12K for it. `remote-shim.ts`
pulls three renderer UI rules (react-renderer, renderer-lists, narrow-viewport).

A session started in `~/youcoded-dev` and working in a worktree also loads the worktree's copy
(finding 2b), adding ~30K to each total above.

## Findings (biggest first)

### workspace-rules-1: "WHY comment on every non-trivial edit" makes comments into a change log
- kind: comments / agent-friction
- where, every copy found (searched CLAUDE.md, .claude/, docs/, scripts/ui-review, both app CLAUDE.md files, youcoded/docs, ~/system/{global.md,me,tools}):
  - `/home/destin/system/global.md:19` (the source: "a WHY comment at every non-trivial edit is how he follows what changed")
  - `CLAUDE.md:74` ("Annotate non-trivial code edits with a WHY comment")
  - `CLAUDE.md:148` and `.claude/skills/wrap-up/SKILL.md:77,107` (knowledge ladder: "a WHY comment" is where lessons go)
  - `.claude/skills/ui-mockup/SKILL.md:160` (same ladder)
  - `docs/PITFALLS.md:76` (restates it)
  - `.claude/rules/session-strip-motion.md:31` ("dated WHY comment at its edit site")
  - `scripts/ui-review/code-reviewer.md:28` (reviewers check a WHY comment matches; nothing asks whether there are too many)
  - `~/system/me/dev-primer.md:1107,1357` (reference text, not auto-loaded)
  - No copy in `youcoded/CLAUDE.md`, `desktop/CLAUDE.md`, the hooks, or the review-deck templates.
- today: the rule keys on "I edited", not on "the code cannot show this". Measured in `desktop/src`: 123,297 comment lines of 373,660 (33%); 7,136 `WHY` markers; ~31,200 lines sit in comment blocks that start at a WHY; 4,641 comment lines carry a date and 1,320 a card/plan/review number (tests add 1,915 and 604). Added in the month since 2026-11-21: 33,378 lines, 9,125 of them comments (27%), 1,405 WHY markers.
- simpler: replace all copies with the brief's standard, stated once in CLAUDE.md: comment only what the code cannot show; no dates, card numbers or history; what changed goes in the commit message and the report to Destin. Ladder: drop "WHY comment" as a destination for lessons unless it passes that test.
- net lines: rule text about -8. Stops roughly 2-3k new comment lines a month (estimate: a third of last month's 9,125). Removing existing ones is the comment sweep, not counted here.
- could break: nothing at runtime. Destin loses in-code change notes (he does not read code, but the global rule is his stated preference).
- user notices: nothing. NEEDS DESTIN'S YES (global.md is his).
- why it is so: global.md, for a non-developer owner.
- disproof tried: checked whether something else drives it (lint or check requiring comments). Only three narrow ones do: `benign:` reasons (113), "settle" comments (`tests/test-waits.test.ts:23-27`), allowlist reasons. None explains 7,000 WHYs.
- confidence: high on the rule and counts; medium on the monthly saving.

### workspace-rules-2: the session-start orientation block is 45 KB and very likely never reaches the agent
- kind: agent-friction / reliability
- where: `.claude/hooks/context-inject.sh:251-311` (MAP block); `CLAUDE.md:5`
- today: the hook printed 44,689 bytes when run in W today: MAP index 14.0K, hot paths 15.4K, on-disk state 7.8K, worktrees 3.1K. Its comment (line 260) says ~7.7 KB. Claude Code caps hook stdout at 10,000 characters; over that it saves a file and injects the path plus ~2,000 characters of preview. The first 2,000 characters are project state only; "Where things are" is not in them. CLAUDE.md:5 tells agents to open MAP only when the block is missing.
- simpler: delete the MAP block from the hook (~60 lines of hook plus its tests) and have CLAUDE.md say "search MAP.md". If an index is wanted, print only subsystem name -> first file and keep the whole output under 8K.
- net lines: about -200 with tests (estimate from the 502-line test file; not counted case by case).
- could break: nothing the agent currently receives, if the cap holds.
- why: added 2026-08-28 at 7.7K; MAP then grew 30.7K -> 167K (measured with git on 2026-09-01 vs today).
- disproof tried: could not read a transcript (~/.claude is off limits). The cap is from the docs page (fetched via a summarising helper; the hooks page was truncated, so the exact wording is unverified). The lead should open one recent transcript or `claude` session and look for "Full output saved to" on SessionStart.
- confidence: medium-high.

### workspace-rules-2b: worktree work loads CLAUDE.md and the safety rule twice
- kind: agent-friction
- where: `CLAUDE.md`, `.claude/rules/live-app-safety.md` (main checkout copy + worktree copy)
- today: observed in this review: after a write under `W`, the harness injected `W/CLAUDE.md` (26K) and `W/.claude/rules/live-app-safety.md` (4K) although the `/home/destin/youcoded-dev` copies were loaded at session start. All development happens in such worktrees (CLAUDE.md "Before any development edit"). The two copies can also differ by branch.
- simpler: shrink both (finding 7) so the duplicate is cheap; or move session worktrees outside the workspace folder; or check whether Claude Code's `claudeMdExcludes` setting can skip `worktrees/**/CLAUDE.md` (not verified).
- net: 0 lines; saves ~30K per session.
- could break: excluding would hide a branch's guidance edits from the session making them.
- disproof tried: none beyond the observation; whether path rules also load from both trees is unverified.
- confidence: high that it happened here; medium on the remedy.

### workspace-rules-3: MAP.md is 167 KB of prose in table cells
- kind: agent-friction
- where: `docs/MAP.md` (230 lines; single rows up to 7.9 KB)
- today: 86 subsystem rows; the "Entry points" column alone is 82K, "Guard tests" 35K, depth docs 10K; hot paths + on-disk state 24K. 115 dates. A search hit returns a multi-thousand-character line; a full read is ~40k tokens (over Claude Code's 25k Read limit).
- simpler: row = name, 1-3 entry paths with at most a few words, rule, depth doc. Delete the Guard tests column (guards are found with `rg <module> tests/`; rules already list theirs). Delete parenthetical explanations; they belong in the file header.
- net: ~-125 KB (estimate: 86 rows x ~350 bytes = 30K, plus ~12K trimmed lookup tables, vs 167K).
- could break: `audit-anchors` path count drops; `context-inject.sh` parser and `scripts/close-out.sh` expect the 5-column shape, adjust together. Some parentheticals are real warnings (e.g. "the log is NOT under the app folder"): keep those, one clause.
- disproof tried: MAP is consulted (hook comment: 39 of 55 sessions), so keep the file, cut the cells.
- confidence: high.

### workspace-rules-4: PR #865 will turn a third of the guidance's test references into dead links
- kind: agent-friction
- where: `docs/MAP.md`, `.claude/rules/*.md`, `scripts/ast-grep/rules/*.yml` vs `origin/session/test-suite-rethink` (c34146ae3)
- today: of the test files named that exist now, gone on that branch: MAP 117 of 369, rules 83 of 216, ast-grep notes 19 of 57 (script: path regex against `git ls-tree` of the branch). Rule `verify: test:` anchors and MAP paths are checked by workspace CI, which would go red.
- simpler: do finding 3 (drop the guard column) and finding 5 (drop `note:` blocks) as part of landing #865 rather than repointing ~220 references.
- net: included in 3 and 5.
- could break: a rule's "Guard:" line becomes unfindable; repoint only rule `verify:` anchors.
- disproof tried: names may only have moved (the branch merges tests into feature files), which is still a dead reference. Workspace half of #865 not checked for fixes; `git diff origin/master...origin/session/test-suite-rethink` in the app repo shows no MAP change, and the workspace branch of that name may hold one. Lead should check.
- confidence: medium.

### workspace-rules-5: 193 ast-grep rules, most pinning one past fix in one named file
- kind: reduce / agent-friction / tests
- where: `scripts/ast-grep/` (193 rules, 9,427 lines, 436 KB; 261 fixtures, 2,481 lines; `check.sh` 691 lines)
- today: 183 of 193 were created in 2026-09, mostly a mechanical port of source-reading tests (Plan B). 138 name only specific files; about 100 include a "this file must contain X" branch (change detectors); `session-strip-*` 21, `arcade-*` 13, `chrome-root-*` 8. 180 KB of the 436 KB is `note:` history about the retired test (156 rules mention it). In `check.sh` 459 of 691 lines are comments, mostly a dated changelog of the expected violation count, including rules since retired (lines 62-67, 372-374).
- did they fire usefully: a few yes. Commit history and wrap-ups show real catches (atomic tmp name; a violation from app PR #296; hand-rolled FieldError; status-strip; a leaked Connect 4 term). Against that, 50 of 207 commits touching `rules/` are upkeep (retarget, exempt, "accepts new name", "red on master"), e.g. 2026-09-29..10-04 retargeted eight after a refactor, and `docs/workspace-workflows.md:64-69` documents that app + rule PRs deadlock red. This search is by commit words, so catches fixed before commit are invisible.
- simpler: keep the bug-class rules that apply to any file (atomic-write, iframe sandbox, web security, no hardcoded error, z-index, no hand-rolled Dialog/Toast/SettingRow primitives, test-file-url, blocking patterns). Delete rules that freeze a single component's look or one past edit (session-strip-*, chrome-root-select-none-*, arcade leftovers, app-*-startup call sites, `*-present` twins). Delete every `note:` block and the check.sh changelog; replace the expected total with "each fixture fires at least once per rule".
- net: estimate -5,500 lines: notes ~3,000 (180 KB at ~60 B/line), check.sh ~-400, ~80 narrow rules + fixtures ~-2,500 (80 x (~30 non-note lines)). Which 80 must be picked rule by rule.
- could break: a deleted pin's regression can return. All are invisible-to-types behaviours, so decide per family with `git log` for that file.
- user notices: nothing by itself.
- why: replacing tests that read source with AST checks was a real gain; the port kept every assertion 1:1 and its history.
- disproof tried: read `check.sh` passes, five rules and the workflows doc; the fixture-fires design is sound and stays.
- confidence: high on notes/changelog; medium on which rules to delete.

### workspace-rules-6: "every lesson becomes a guard or a rule" has no exit
- kind: agent-friction / tests
- where: `CLAUDE.md:148`; `wrap-up/SKILL.md:75-93`; `docs/PITFALLS.md:5` ("every entry names a guard"); `.claude/rules/README.md:48-50`; `test-suite-hygiene.md` "A guard you did not break…"
- today: each session end is asked to place findings on a ladder whose top two rungs create files (test, ast-grep rule + fixture + counter bump). Nothing asks whether an existing guard can be removed or whether the lesson is worth anything. The result is finding 5, ~100 source-scanning test files (20k lines) that `verify.sh` appends to every related run (measured with its own grep), and 1,498 test files.
- simpler: one sentence replacing the ladder: "Fix the code so the mistake cannot happen; add a test only for behaviour a user would notice; otherwise write nothing." Add to wrap-up: a rule or guard may be deleted when its subject is gone or it only pins one line.
- net: ~-30 lines of guidance; prevents growth.
- could break: fewer pins on new fixes.
- disproof tried: test-suite-hygiene already restricts new source-text guards ("needs a reason a rule cannot express"), but that redirects them to ast-grep rather than stopping them.
- confidence: medium (causal claim).

### workspace-rules-7: rule files are over budget and the ratchet locks that in
- kind: agent-friction  (carried: hygiene 2026-12-09, proposed fix 7, still open)
- where: `.claude/rules/*.md`, `scripts/word-budget-baseline.json`, `scripts/audit-anchors.mjs:402-412`
- today: 18 of 38 rules exceed 600 words (audit output); performance 1,429, pty-io 1,368. `CLAUDE.md` 3,755 words against the script's own 1,800 target, and grew from 2,823 on 2026-10-15. The baseline freezes each file at its oversize, so the only pressure is "don't grow"; agents meet that by squeezing sentences into denser ones.
- simpler: trim rules to invariants + guard (cut incident narration into the depth doc or delete), starting with performance, pty-io, react-renderer, landing-page, native-permissions, worker-backend. CLAUDE.md: cut "About This Project" (561 words) to 3 lines + VISION link, move git/worktree recipes (615) and deck workflow (486) to workflows.md / feature-flow.md (both already hold them), Android paragraph (~200) to android-runtime.md. Then delete the baseline file and ratchet; the 600 limit can be a plain failure.
- net: estimate -30 to -40 KB of loaded guidance (CLAUDE.md 26K->12K; six worst rules halved ~ -25K).
- could break: a dropped caveat gets relearned. Behaviour claims were ~50/50 accurate on 2026-12-09, so trim by relevance, not by doubt.
- user notices: Destin may notice agents behaving differently; show before/after.
- confidence: high.

### workspace-rules-8: desktop/CLAUDE.md (25.6 KB) is a second map plus feature manuals
- kind: agent-friction
- where: `youcoded/desktop/CLAUDE.md`
- today: loads on any desktop file read. "Key Concepts" 6.9K (a per-module list duplicating MAP), arcade 3.5K, theming 3.4K, npm commands incl. allowScripts 3.2K, chat data flow 2.9K, keyboard table 2.3K.
- simpler: keep Node/browser boundary, verify commands, the four chat event sources (~5 KB). Move arcade, theming, keyboard, remote to their rules or depth docs.
- net: ~-20 KB per desktop session (estimate from section sizes above).
- could break: links from hygiene-check (it checks paths in this file); PR #865 edits 10 lines of it, so rebase after.
- confidence: high.

### workspace-rules-9: the doc audit reports false failures from a session worktree
- kind: reliability
- where: `scripts/audit-anchors.mjs:997-1004` (with `subRepoRoot`, :143-177)
- today: run in W it prints `FAIL rule globs matching nothing: ios-runtime **/ios/**` although `W/youcoded/desktop/src/main/headless/ios-*.ts` exist. The glob check lists files from the resolved shared checkout, which the run itself says is 1,315 commits behind, not the worktree's own repo (anchors and MAP paths do use `baseFor`). The footer says "confirmed drift; fix now".
- simpler: build the tracked-file list per repo with `baseFor`.
- net: ~0.
- could break: nothing. disproof tried: ran with `--root W`, same result.
- confidence: high on the false FAIL; medium on the cause (read the call, not `listTrackedFiles`).

### workspace-rules-10: the stale-notes check rewards history comments
- kind: comments
- where: `youcoded/desktop/scripts/hygiene-check.mjs:46` and `:299`
- today: a comment naming a missing file passes if the same line says retired/deleted/replaces/removed/no longer. So the cheapest way to make the check green is to add history words instead of deleting the line. 1,806 comment lines in `desktop/src` contain such words (most are not path mentions; no causal count made).
- simpler: drop the exemption; delete the dead reference.
- net: small; estimate unknown (the check prints a `skipped` count the lead can read).
- could break: check goes red until those lines are removed.
- confidence: medium.

### workspace-rules-11: allow/baseline lists, several kept twice
- kind: reduce
- where: `scripts/silent-catch-baseline.json` (1,698 lines), `tests/main-blocking-calls.allowlist.json` (619), `scripts/hygiene-allowlist.json` (38), `knip-baseline.json`, `scripts/word-budget-baseline.json`, four exemption tables duplicated as rule `ignores:` (`check.sh` `EXEMPTION_TABLES` plus a pass to compare them)
- today: the silent-catch check runs twice (verify step and `tests/no-new-silent-catches.test.ts`). `no-hand-rolled-setting-row-toggle.yml:61,63` lists the same file twice. `verify.sh` prints it as a separate line, the suite runs it again.
- simpler: one home per exemption (delete the rule or the test, not both); drop the verify step for silent catches; drop word-budget baseline (finding 7). Keep silent-catch, blocking-calls and knip ceilings: they shrink and guard real bug classes.
- net: estimate -200 lines (compare pass, duplicate tables).
- confidence: medium.

## Delete first (in order)
1. The WHY-on-every-edit wording, all eight places (after Destin's yes).
2. MAP block in `context-inject.sh` (after confirming truncation).
3. MAP guard column and parentheticals, before #865 lands.
4. ast-grep `note:` blocks and the check.sh changelog (zero behaviour risk).
5. Oversize prose: CLAUDE.md, desktop/CLAUDE.md, six largest rules; then the word ratchet.
6. Narrow single-file ast-grep rules, family by family.

## Checked and dropped
- `verify.sh` (631 lines): long but each selection branch cites a real miss; two modes are sound. Trim comments only.
- `glob-guard.py` (704 lines): measured 0 false positives, unrelated to app bloat.
- `instructions-log.sh`: tiny, harmless (its open question looks answered; could go).
- Fixture requirement ("every rule must fire"): right design; keep.
- Oxlint design ratchet (`--max-warnings 497`): prevents real drift, costs one line.
- knip ceilings: 5-line file, useful.
- Scripts with no referrer (`deck/importer.py`, `design-check/*`, `boxes.py`): basename search only, Python imports would not show; not reported.
- hygiene-audit contradictions (1.3.1 retirement wording): fixed in current CLAUDE.md.

## Comments (scripts and hooks; ~60 read beside code)
Keep ~35%, shorten ~40%, delete ~22%, wrong ~3% (judgment estimate).
- Keep: `glob-guard.py:31` (fails open, why); `audit-anchors.mjs:110` (why not compare with upstream); `context-inject.sh` pipefail note on stale worktrees.
- Shorten: `verify.sh:1-25` header (history of why it exists); `context-inject.sh` "WHY collapsing" 12 lines -> 2; `audit-anchors.mjs:148-163` -> 3 lines.
- Delete: `verify.sh:356` and `:536` ("close-session friction, proposal 18", "final review F57" tags); the `check.sh` expected-count changelog.
- Wrong: `context-inject.sh:260` "~7.7 KB" (now ~37 KB for that block); `verify.sh:10` "~600 test files" (1,498); `verify.sh:4` "CLAUDE.md prescribes five separate checks" (it no longer does).

## Features that may cost more than they are worth
- `scripts/perf-lab` is 307 files, more than half of the ~121k lines of workspace scripts. It is in active use (changed today); worth a separate look, not judged here.
- The per-file word ratchet (finding 7): losing it loses nothing once files are within 600 words.

## Coverage
- Full: `.claude/settings.json`, `context-inject.sh`, `verify.sh`, `desktop/CLAUDE.md`, `youcoded/CLAUDE.md`, `test-suite-hygiene.md`, `rules/README.md`, the 12-09 hygiene README.
- Partly: `audit-anchors.mjs`, `check.sh`, ~6 ast-grep rules (all 193 measured by script), MAP (measured, few rows read), wrap-up skill, workflows doc, hygiene-check, silent-catch-check.
- Not read: the other ~30 rules' bodies (so no per-rule accuracy claims), review-deck code, shoot code, perf-lab, promo, idea-intake/ui-review/ui-mockup skills, `commands/audit.md`, PITFALLS beyond its head, 2026-11-18 review files (only located; `guidance-core.md` not compared finding by finding).
