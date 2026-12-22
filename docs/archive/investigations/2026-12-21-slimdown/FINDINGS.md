---
status: shipped
date: 2026-12-21
topic: Why the YouCoded codebase keeps growing, what can safely go, and where it can fail
---
# Codebase slimdown: findings

25 read-only reviewers, app at c8f6295d4. The lead re-read the code behind the major findings. Nothing was run in
the app; line counts marked ~ are estimates. Details: `findings/`. Five files (engine-tools, dev-tooling, worker,
phones-ci, x-prior-status) are held outside this public repo until the weaknesses they describe are fixed.
Plan: `docs/archive/plans/2026-12-21-codebase-slimdown.md`.

## 1. Why it keeps growing (21 Aug to 21 Dec)
| | Aug | Dec | Added | Share |
|---|---|---|---|---|
| App code | 90k | 226k | 136k | 30% |
| App comments | 46k | 125k | 79k | 17% |
| Tests (code) | 66k | 287k | 221k | 48% |
| Workbench | 4k | 25k | 20.5k | 5% |

- Most app growth is real features: feature merges are 56% of net lines. Copy-paste is not the cause.
- Fixes add: of 1,216 fix commits, 81% add net code and 6% remove it. Fixes bring 2.6 test lines per app line.
- Earlier reviews found the right things and removed almost nothing: 360 app lines in September, 213 in December.
- Rules of ours that cause it: "WHY comment at every non-trivial edit" (about 7,100 WHY markers; it is in global.md,
  CLAUDE.md, PITFALLS and three skills or briefs); a new guard per lesson (193 ast-grep rules, 9.4k lines); lessons
  appended to MAP (31 KB in September, 167 KB now) and rules, never compacted.
- The per-file line limit was deleted in November. About 45 comments still cite it; the files it scattered are ~1% of growth.

## 2. Largest safe reductions
| What | Lines | Confidence |
|---|---|---|
| Comments that fail the standard | ~47,000 of 127k (35-39% sampled; grading could move it 10 points) | medium |
| Tests, through PR #865 | ~88,000 | high |
| Finished design rounds and mockups in the workbench | ~10,700 | medium-high |
| Bridge: 309 calls written identically in preload and remote-shim, plus generated names | ~1,200 | medium |
| Unused bridge chains, test-only functions, dead prune stage, dead stuck-check, ReportReviewButton | ~1,600 | high |
| Comment tools written once per file format, and again in the Claude Code script | ~600 | medium-high |
| Recorded test output from deleted code | ~2,100 | medium |
| Three new-session forms, two game room clients, two file toolbars, two settings bodies | ~500 | high on duplication |

App code realistically falls about 5,000-8,000 lines (2-4%). There is no hidden 20%.

## 3. Where it can fail or lose work
1. An unreadable settings file is treated as empty and saved over (`native-home.ts` mutateJson, `saved-folders.ts`,
   `claude-code-registry.ts` readInstalledPlugins, `pages-store.ts` readData, `secrets-store.ts`).
2. A page whose save is refused shows nothing (`PageHost.tsx` flush ignores the result).
3. The project instructions/memory editor drops typed text on Esc and overwrites newer changes.
4. Continuing one conversation on two offline devices: the longer file wins, the other side's turns vanish from view.
5. Taking over a chat ignores a running skill turn or manual Summarise (`entry.running` not set).
6. One bad queue file disables queued messages for every Claude Code chat.
7. The Claude Code version check accepts only 2.1.x (`session-manager.ts:160`): 2.2 would silently turn off controls and the queue.
Of ~131 sampled empty catches, ~123 were harmless. The baseline has not shrunk (1,270 to 1,271).

## 4. What makes changes hard for an agent
Six changes traced (`findings/x-change-traces.md`). Each needs only 1,200-2,500 lines of code. Guidance costs more:
8,800 words always loaded, 5,000-7,700 from path rules, ~23,000 more for any visible change. A new channel touches 8 files.
The failures are silent lists: a tool missing from a card table, a saved field missing from a merge rule, a bridge
method outside the checked types (`window.claude` hides ~30 real mismatches behind ~410 casts).
The session-start "Where things are" block is cut to a 2 KB preview (confirmed in the lead's own session), while
CLAUDE.md tells agents they have already read it.

## 5. Tests
After #865 the suite is mostly real: of 66 random files, 54 catch a real break, 2 only read source text.
Missing: nothing creates or closes a chat through App.tsx, switches its model or presses its shortcuts.
24 ast-grep rules name App.tsx and would pass silently once code moves out.

## 6. Comments
293 blocks graded: by lines, 29% keep, 67% shorten, 3% delete, 1% wrong. Blocks of 7+ lines hold ~29,500 of the removable lines.
Text that checks depend on: `benign:` reasons, `@vitest-environment`, `@ts-`, `GENERATED-*`, "Pinned by" names, two test slice markers.

## 7. Checked and left alone
242 flat main files (prefixes already group them); specialists as a second turn loop (they reuse `send()`); Claude Code
transcript readers (one parser, nine narrow readers); `*-channel-types` files; old saved-data readers in general.

## 8. Not reached
Askpass, MCP client, most of Office internals, voice, KDE helper, most of chatsearch, iPhone Swift screens and box code,
marketplace plugin scripts, perf-lab, most rule bodies. Each findings file lists its own gaps.
