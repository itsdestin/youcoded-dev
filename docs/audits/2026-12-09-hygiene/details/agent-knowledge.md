# agent-knowledge findings
Scope: workspace /home/destin/youcoded-dev/worktrees/sessions/codebase-hygiene-audit (app at dc756d92e). Read fully: CLAUDE.md, rules pty-io, ipc-bridge, chat-reducer, react-renderer, native-permissions (first half), performance (first third), youcoded/CLAUDE.md, README rules. Sampled by constants/names: sync-spaces, conversations, prereq-installer, native-runtime. Not read: MAP.md (12.8k words), workspace-workflows (6.7k), 15 other rules.
~50 behavioural claims checked against code (SAFE_ATOMIC_LEN=56, ECHO_TIMEOUT 12000, FLOW_HIGH 1M, 120 ms bounce, CLAUDE* env deletes, 8 s retry, 150 ms submit delay, REJECT_ON_NOT_OK, 10 dev:* channels, PAGE_TURNS 30/2 MB, partialBytes Buffer, subagent 5 s poll, kickScan/settleByParent, SPINNER_RE/COUNTER_RE, showCaptionButtons, destination-out, watchBudget/120 s poll, 25 s/300 s conversation timers, ast-grep/test guard names). All held. Behavioural-claim accuracy is high; the problems are elsewhere.

| # | class | conf | path:line | what's wrong | evidence | fix |
|---|---|---|---|---|---|---|
| 1 | STALE | High | CLAUDE.md:~34 (Cross-Repo Relationships) | Says the remaining youcoded-core retirement is "shipping in 1.3.1". App is already v1.3.4 stable / 1.4.0-beta.33. Plan docs/active/plans/2026-04-21-deprecate-youcoded-core.md is still `status: active` with 90 unchecked vs 53 checked boxes. | `git -C youcoded tag` -> v1.3.4, 1.4.0-beta.33; youcoded/desktop/package.json 1.3.0 (local only). `rg youcoded-core youcoded/desktop/src youcoded/app/src` still hits 27 files (types.ts:981 source union, theme types, skill-registry.json). | Verify which branches remain; either finish and archive the plan, or reword CLAUDE.md to "remaining cleanup tracked in plan X" with no release number. Same wording in .claude/rules/youcoded-toolkit.md:19. |
| 2 | CONTRADICTION | High | youcoded/CLAUDE.md "Cross-platform protocol parity" vs .claude/rules/ipc-bridge.md:39 and docs/PITFALLS.md:18 | The app's own CLAUDE.md and PITFALLS list TWO shim-parity exceptions (window, android); ipc-bridge rule says FIVE (adds voice.sendAudio, voice.micAccess, voice namespace). Code rule is the accurate one (remote-shim-refusals.test.ts). An agent reading PITFALLS would "fix" the missing voice API in the shim. | rg output above; ipc-bridge.md:39-40. | One home: ipc-bridge.md. PITFALLS and youcoded/CLAUDE.md say "see ipc-bridge rule for the closed exception list". |
| 3 | CONTRADICTION | Medium | CLAUDE.md "Local build & test" (-x bundleWebUi) vs ipc-bridge.md:52 vs youcoded/CLAUDE.md "Build and release" | CLAUDE.md tells agents to run gradle with `-x bundleWebUi`; ipc-bridge says never bypass it without running build-web-ui.sh; youcoded/CLAUDE.md says it "auto-runs so a stale bundle can no longer ship". True only if scoped (tests vs APK) but nothing says so. | the three lines. | Add "(tests only; never for an APK)" in one place and link. |
| 4 | CONTRADICTION | Medium | CLAUDE.md:55-56 + "Ending a Session" vs ~/system/global.md:45 and CLAUDE.md "never end a turn suggesting it" | Three phases for the same decision: global says ask "ready to merge?" once he says nearly done; CLAUDE.md says merge only on explicit instruction and never suggest; Ending a Session says "wrap up" = land everything (2026-12-04 quote). Reconcilable but a model must weigh three statements. | CLAUDE.md:56, :138; global.md:45. | State the merge trigger once (ending-a-session paragraph), reference it from the other two. |
| 5 | CONTRADICTION | Medium | .claude/rules/README.md ("≤600 words") vs 20 rules | The convention is violated by 20 rules (audit-anchors lists them: performance 1430, pty-io 1368, native-permissions 772, worker-backend 790, react-renderer 745, engine-local-models 740, landing-page 727 ...). Rule's own text says overflow moves to depth docs. | `node scripts/audit-anchors.mjs` output. Note some are just over (ipc-bridge 601, registries 602, status-bar 604, narrow-viewport 606): trivial. | Trim the 7 that are >700; raise the budget or ignore the near-misses. |
| 6 | STALE | Medium | .claude/rules/live-app-safety.md:24,42,67 | Windows-isms (`Get-Process`, Task Manager, `AppData/Roaming/youcoded/`, `Local Storage/leveldb`) on a Linux-only machine (global.md machine notes, `/opt/YouCoded/youcoded` in same file). Harmless but the always-eager rule carries wrong-OS paths. | rg Get-Process live-app-safety.md. | Say "OS equivalent"; use `~/.config/youcoded` path. |
| 7 | STALE | Medium | .claude/rules/live-app-safety.md:55 | Refers to the "existing 'Pushing to master green-lights closing the dev server' rule"; it now lives only in docs/workspace-workflows.md:81 (CLAUDE.md compresses it to one line). | rg "green-lights closing". | Replace with a path. |
| 8 | STALE/WRONG | Medium | .claude/rules/performance.md rule 1 | Cites `refreshTurns` as a hot-path blocking example next to `conversation-store list()`; `refreshTurns` now exists only in main/chatsearch-index/refresh-core.ts and index-store.ts, not the conversation store. Example may mislead which file to look in. | `rg refreshTurns src/main -l`. | Name the file. |
| 9 | STALE | Medium | docs/superpowers/ in workspace vs youcoded/CLAUDE.md "Don't create docs/superpowers trees here" | Workspace still holds docs/superpowers/{plans,specs} (e.g. plans/2026-07-13-custom-session-tags-plan-b-ui.md) outside docs/archive, contradicting lifecycle rule (active/ -> archive/). Not verified whether those are shipped. | `ls docs/superpowers`. | Archive or delete if shipped. |
| 10 | NOISE | High | CLAUDE.md throughout (see bloat) | Incident narratives and dated quotes in always-loaded file ("Destin, 2026-12-04: ..."; "that list can come back EMPTY ... and the loop"; "ARCHIVED 2026-09-20 ... v1.2.4 installs"). | CLAUDE.md "Local build & test", "Ending a Session", "Cross-Repo". | See bloat table. |
| 11 | NOISE | Medium | rules pty-io.md header/bullets; react-renderer.md; performance.md | Dated incident detail inside rules ("CI 2026-10-14: Linux 6.17 kept ~5 KB; macOS drops..."; "a 200 MB flood lost ~75% ... 150-580 ms ... 80 MB"; "shipped twice: 516411a5, 1f68a7f0"; "7,000 tests"; "two rules did this for months ... ~1,400 words" in rules README). Rules say "invariant, why in 1 sentence". | pty-io.md:62-63, react-renderer.md overlays, README.md. | Keep the invariant + one-line why; move numbers to youcoded/docs/pty-io.md. |
| 12 | DUPLICATE | Medium | (see duplication list) | Same rules in CLAUDE.md, PITFALLS, workflows, MAP. | see below. | one home each. |

## Duplication (3+ files)
- Hardlinked node_modules / never symlink / cp -al: CLAUDE.md, docs/PITFALLS.md (Worktrees), docs/workspace-workflows.md. Home: PITFALLS Worktrees; CLAUDE.md keeps one sentence "never symlink node_modules; see PITFALLS".
- "Merge means merge AND push": global.md, CLAUDE.md, workspace-workflows.md, PITFALLS.md (4 files). Home: global.md (applies everywhere); workspace keeps only the app-specific cleanup.
- Secrets scan before push: global.md, CLAUDE.md, workspace-workflows.md. Home: tools/git.md + one line.
- wrangler deploy is CI-driven: CLAUDE.md, workflows, worker-backend rule. Home: worker-backend rule.
- WHY-comment requirement: global.md, CLAUDE.md, MAP, PITFALLS, session-strip-motion. Home: CLAUDE.md "Code standards" only.
- IPC parity exceptions: youcoded/CLAUDE.md, PITFALLS, ipc-bridge (and they disagree, #2).
- Git "one workstream = one branch", "stage explicit paths", "push every branch": global.md and CLAUDE.md both state; Home: global.md.

## CLAUDE.md bloat (3,769 words, 174 long lines; baseline <200 lines but lines here are paragraphs, so word count matters)
Section words, and what can move to on-demand docs:
- About This Project: 561. Vision paragraph (~190 words) duplicates docs/vision/VISION.md; Destin-bio paragraph duplicates global.md "Who Destin is". Keep ~120. Save ~400.
- Git/worktrees/shipping: 617. Recipe-like (workspace-start narrative, hardlink details, merge exceptions, gh pr merge failure note) already in workspace-workflows. Keep ~250. Save ~350.
- New Features & UI/UX: 389 + checks menu + questions deck 111 + UI review 84 + demo 58 + A/B 55 + workbench 60 (~760 total): feature-flow.md and review-deck.md already hold this. Keep ~150. Save ~600.
- Local build & test: 272, of which Android paragraph (~190) is a diary of a changing environment ("the loop"). Replace with "run `ls ... ` to check, then see docs/build-and-release.md". Save ~200.
- Where Knowledge Lives (272) + Subsystem References (132) + Keeping Docs Accurate (74): the table and ladder partly duplicate rules/README; keep ladder + table, drop card-close/notice recipe (~100 words) to workflows. Save ~200.
- Ending a Session: 153; quote and procedure to wrap-up skill. Save ~80.
- Cross-Repo: youcoded-core paragraph 120 -> 30. Save ~90.
- Investigation discipline 226: rg flag trivia, "Claude Code's login-shell workarounds" — trim ~100.
Estimated total saving ~1,800-2,000 words (3,769 -> ~1,800).

## Over-budget rules: what to trim
- performance (1430): the 6-class table (~120) duplicates the plan doc; each rule's "Why" anecdote and incident numbers -> investigation docs. Target 700.
- pty-io (1368): output-flow-control section is ~600 words of mechanism (thresholds, drop timers, per-window consumers); move to youcoded/docs/pty-io.md, keep four invariants and guards. Target 650.
- native-permissions (772), worker-backend (790), react-renderer (745; theme contrast + CSP + header bar are separate topics, split by path), engine-local-models (740), landing-page (727): drop Why prose where a Guard test exists.
- Near misses (ipc-bridge 601, registries 602, status-bar 604, narrow-viewport 606, chat-reducer 627, live-app-safety 628, review-deck 628, test-suite-hygiene 618): leave or raise limit to 650.

## Pending-framed-as-done / done-framed-as-pending
- #1 above (1.3.1, plan still "active").
- rules/worker-backend.md:33 "pre-1.3.1 app ... Phones on 1.3.1-1.3.3": historical version ranges; OK as data, but app is at 1.3.4+, fine.
- youcoded/CLAUDE.md "the roadmap was retired 2026-10-15" and MAP.md:35 "replaced the roadmap 2026-10-15": dead-roadmap history in current-state docs; drop.
- `.claude/rules/youcoded-toolkit.md` is a whole path-scoped rule (156 words) for an archived read-only repo plus 4 verify anchors into youcoded-core; consider deleting and keeping the PITFALLS line.

## Patterns
- Guidance grows by incident: each lesson added with date + numbers, never compacted. Word budgets are checked but not enforced (20 over).
- Same rule restated in global.md, CLAUDE.md, workflows and PITFALLS; they drift (parity exceptions: 2 vs 5).
- The mechanical checker verifies existence, not meaning, so counts and "only X" claims survive code changes only by luck (here they mostly did: guards are named in the rules, which works).
- Windows-era phrasing survives on a Linux-only machine.
## Tooling ideas
- Make audit-anchors fail (not warn) on word budget with a ratchet allowlist that may only shrink (as main-blocking-calls does).
- Add a "claim count" anchor kind: `{"count": N, "of": regex, "in": path}` for statements like "TEN types today", "five exceptions".
- Lint for dated incident phrases ("2026-" plus number units) in CLAUDE.md.
- Check that plans with `status: active` whose target release has shipped (tag exists) get flagged.
- Duplicate-sentence detector across CLAUDE.md/PITFALLS/workflows (shingle overlap).
