---
status: draft
date: 2026-12-21
---
# Plan: codebase slimdown (awaiting Destin's approval)

Evidence: `docs/active/investigations/2026-12-21-slimdown/FINDINGS.md`. Branch `session/codebase-slimdown` in each repo.

## Moves
1. **Stop the cause.** Replace the WHY-comment rule in every copy; cut MAP to entry points; fix the session-start
   block; delete ast-grep rules that only pin past edits; bring oversized rules down.
2. **Delete what does nothing.** Unused bridge chains, test-only functions, dead stages, finished design rounds.
3. **One owner per job.** Bridge calls, comment tools, safe file writer, per-chat state, repeated forms and toolbars.
4. **Stop losing work.** FINDINGS section 3.
5. **Trim comments** area by area, in commits separate from logic.
6. **Tests:** build on #865. Add the App.tsx scenario test before touching App.tsx. Port its 39 missing cases first.
7. **Split the big files (card #60)**, deleting before moving.

## Order
- **A. Now:** the 1,338 app files no waiting branch touches (210k of 358k lines), plus move 1.
- **B. After #865:** chat engine (native-session-host, harness-session). Waiting branches change it by only ~165 lines; port them.
- **C. After Pages and Mesh:** App.tsx, preload, remote-shim, ipc-handlers.
Before each batch: refetch and recompute which files are touched.

## Batch rules
One Sonnet writer per non-overlapping area, own scratch worktree, back onto the session branch. A reviewer that did not
write it. Lead reads risky diffs. Tests cover today's behaviour first; removed tests are listed below with the reason.

## Progress
Stage 1 done. Nothing built.

## Tests removed
None yet.
