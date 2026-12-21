# Workspace workflow reference

Read only the section needed for the task. `CLAUDE.md` is the operating core; this reference retains detailed recipes and incident explanations moved out of the always-loaded context. Runtime capabilities and user authorization take precedence over assumptions in a recipe. Command hooks mentioned here refer to Claude Code unless explicitly identified as native.

### Git, worktrees, and shipping

**Start in an isolated session workspace before working.** Use `workspace-start` below, not a manual `git pull` in shared checkouts. It fetches published workspace authority on every invocation and prints the complete private reorientation report path. New workspace worktrees start from that immutable fetched commit; resumed session and component worktrees preserve unfinished branches, indexes and files. Read the report, changed guidance, `.claude/rules/`, `docs/MAP.md`, and scripts from the returned worktree before proceeding. The report is factual inventory, not a semantic interpretation; explain material meaning yourself. Uncommitted guidance is labeled as a proposal and does not automatically override committed guidance.

**Do not manually repair shared checkouts just to start work.** `workspace-start` may guardedly fast-forward shared `youcoded-dev` master when it proves a clean or unrelated dirty state is preserved. Overlaps, divergence, patch-equivalent/unique local commits, exact incoming copies without sufficient proof, unsupported types, collisions and uncertain state remain review-only, with private evidence and an isolated candidate where feasible. A candidate—even a clean textual one—is not applied or semantically approved. Resumed branches are never integrated automatically, and no startup action commits or pushes.

**Use isolated worktrees for every development edit, including docs and small fixes.** Read instructions and run scripts from the returned workspace; use its absolute paths with file tools. Never edit shared files first and copy whole files into a newer branch afterward. Existing manually created worktrees can stay in use; do not migrate their unfinished work automatically.

**Parallelize when possible.** Quality and speed are equally important. When building new features or making significant changes, you should endeavor to parallelize as much work as possible without sacrificing quality of the final product. Sequential work is fine when one task requires the prior completion of another, but we prefer parallelization when practical.

**Never link a worktree's `node_modules` to the main checkout — `workspace-start` already copies it with `cp -al` (hardlinks) when it creates the worktree.** You normally don't run this step yourself; the startup output lists it as `deps: …`. The rules below govern what you may then DO with that hardlinked copy. On Windows, `git worktree remove` AND `npm ci` both follow `node_modules` junctions and will wipe the **main checkout's** deps; delete the junction first (`cmd //c "rmdir <path>"`, never `rm -rf`). **A POSIX symlink is no safer** (verified 2026-08-13): Gradle's `bundleWebUi` transitively runs `npm ci`, which followed the symlink and emptied the shared copy across six worktrees at once — so don't run Gradle or `build-web-ui.sh` in a linked worktree either (`-x bundleWebUi` if you must). A symlink ALSO makes `verify.sh` lie: Vite resolves the real path, sees it outside the worktree root, and fails suites at load with `Denied ID …?inline` — 2 suites silently never ran while the summary said "1 check failed". `cp -al` is near-instant, costs almost no disk, and has none of these failure modes — but it is not hazard-free: hardlinks SHARE THE INODE, so a tool that writes IN PLACE inside a worktree's `node_modules` edits every tree linked to it (one file was found on 7 links in 2026-08-27). Before running anything that patches a dependency, confirm it renames rather than writes in place. Full note: `docs/PITFALLS.md` → Cross-repo invariants.

**A dependency added to master after the shared checkout's last install is absent from a worktree's hardlinked `node_modules`** (three sessions on 2026-09-11: `Failed to resolve import "dompurify"`). `workspace-start` closes the gap itself, on creation AND on every resume (listed after `deps:`): it fetches missing required packages and this machine's native binaries, replaces packages a MAJOR version behind the lockfile (2026-09-16: `typescript` 5.9 vs 6 broke `tsc`), and links missing `node_modules/.bin` commands (`tsgo`, `oxlint`). Minor/patch drift is left alone. After merging master mid-session, re-run `workspace-start` with the same key, or `node scripts/fill-missing-deps.mjs <worktree>/youcoded/desktop`. Never `npm install` for this — it writes `node_modules/.package-lock.json` in place through the shared inode (`docs/PITFALLS.md` → Worktrees); both paths `npm pack` + `tar` into a fresh directory instead.

**Stage filenames, never a directory.** `git add docs/active` is not an explicit path — it swept seven files from two other live sessions into a commit (2026-08-31). Read `git diff --cached --name-only` before every commit (`docs/PITFALLS.md` → Staging).

**Standing authorization: make regular checkpoint commits and backup pushes of this session's own approved work to its feature branches, without asking.** Commit useful increments and push at meaningful checkpoints and before pausing or handing off, not only at the end. Do not wait for final verification or merge approval; label unfinished checkpoints and accurately report failing or unrun checks. Honor an explicit request to keep work local. Read-only investigations do not gain permission to create edits or publish other sessions' work.

**Before every push, secrets-scan all outgoing commits in public and private repos.** Check the destination and the full commit range not yet on that destination branch; for a new branch, include every commit it would newly publish. Scan intermediate versions too: a secret added and later deleted still exists in Git history. If the scan fails or cannot run, do not push; report the blocker without repeating secret values. Fix or review findings before retrying, never bypass the check. Verify the remote branch reaches the checkpoint before calling it backed up; if offline or rejected, retain the work and report it as local-only. A backup push is not merge/release approval and does not authorize amend/reset, force-pushes, destructive operations, publishing other sessions' work or writing to the default branch.

**Push with `bash scripts/safe-push.sh [<repo-path>] [<remote>]`** (workspace or any component worktree). It scans exactly the commits the remote lacks (`HEAD --not --remotes=<remote>`, so intermediate versions and brand-new branches are covered) with `gitleaks git --redact --no-banner -l warn --log-opts=<range>`, and pushes the current branch only if that scan exits 0. It pushes nothing, exit non-zero, when gitleaks is missing, errors or is given a bad flag, or finds anything; it also refuses master/main, a detached HEAD and every option (no force, delete or refspec). Do not hand-roll `gitleaks … ; git push`. Tests: `node --test scripts/safe-push.test.mjs`. A raw `git push` is still covered on Destin's machine by the per-repo gitleaks pre-push hook from `~/system/tools/gitleaks-scan.sh`; this script is the explicit path.

**"Merge" means merge AND push.** Don't stop at a local merge.

**Clean up worktrees and branches after merging to master.** Once a feature branch is fully merged and pushed, remove its worktree and delete the branch **both remotely and locally**:
```bash
git worktree remove <path>
git push origin --delete <branch>   # skip if GitHub's PR auto-delete already removed it
git branch -D <branch>              # -D (not -d) because --no-ff merges leave the tip non-ancestral
```
**`gh pr merge --delete-branch` ends in `fatal: '<default>' is already used by worktree` in every
repo here, and THE MERGE STILL SUCCEEDED** — gh merges server-side, then tries to check the default
branch out locally, which fails because the main checkout already holds it (3/3 merges, 2026-09-03).
Confirm with `git log --oneline origin/master -1`, then do the cleanup above by hand; do not re-run
the merge.
Verify the commit landed on the remote default first: `git merge-base --is-ancestor <sha> origin/master` must exit 0 (a stale local `master` is not the authority). Leaving stale worktrees or branches around accumulates cruft and confuses future sessions about what's in-flight and what's already shipped.

**Finding which OLD worktrees (not just the one you just merged) are safe to delete is `scripts/prune-worktrees.mjs`.** Checking any one worktree by hand takes several commands per repo it touches — is it clean, is it merged, is anything still using it — which is exactly why ~60 piled up here unpruned (2026-09-23). The script does that check for every registered worktree in this repo and every component repo:

```bash
node scripts/prune-worktrees.mjs                          # dry run — reports only, changes NOTHING
node scripts/prune-worktrees.mjs --exclude <this-session-key>   # also treat a session as in-use
node scripts/prune-worktrees.mjs --apply <key> [<key> ...] # deletes ONLY the exact names given
```

**Merged worktrees now clean themselves up (2026-10-08).** Cleanup used to happen only when a branch merged, so sessions that never merge *themselves* — before/after snapshots, helper sessions whose work landed through another branch, research — piled up to ~100 GB and filled the disk. `workspace-start` now runs `prune-worktrees.mjs --sweep` at every session start (excluding the session starting). It removes only SAFE worktrees (rules below) idle 3+ days by commit/checkout history whose only leftovers are regenerable tool output — `scratch/verify-*`, `scratch/journeys`, `scratch/shoot*`, `scratch/readme-shots*`, `scratch/runs`, logs and pictures under `scratch/`, `.dev-instances`, `.gradle`, `desktop/release`, and (since 2026-11-10) a review deck's `preview/` folder, `*.serve-port` and `*.workbench.log` files, the downloaded `office-addon/`/`office-build/` and the Worker's `.wrangler/`; a merged worktree holding any other ignored file is kept and named. WHY the 2026-11-10 additions: the work inventory found 11 merged worktrees kept alive for weeks by exactly those files. **GitHub now deletes a pull request's branch when it merges** (delete-branch-on-merge, switched on in all five repos 2026-11-10), so after a merge only the local branch and worktree are left to remove; a branch that landed by cherry-pick or through another branch still needs `git push origin --delete` by hand. Folders that are unmerged or have unsaved changes are **never** deleted automatically — once untouched for 2+ weeks they are listed at session start, and the assistant asks Destin whether to keep them. `YOUCODED_NO_WORKTREE_SWEEP=1` turns the sweep off. A session's own worktree cannot be removed while the session runs (its process lives inside it), so wrap-up only has to leave it clean, committed and pushed; the next sweep takes it once merged.

A worktree is SAFE only when its `git status` is clean, every change on its branch is already in origin's default branch (by ancestry, or by patch content via `git cherry`, so rebase- and cherry-pick-landed branches count), and no running process has its working directory inside it (Linux only — `/proc/*/cwd`; elsewhere it says so and refuses unless `--skip-process-check`). A **session** (`worktrees/sessions/<key>/`, which can hold this workspace's own worktree plus one nested worktree per component repo) is safe only when every worktree inside it is safe — one dirty component worktree makes the whole session not-safe, even if the workspace-level part looks clean. Older standalone worktrees at `worktrees/<name>` are checked the same way, alone. The dry run also lists: worktrees git has registered but whose directory is already gone (`git worktree prune` fixes those), unregistered leftover directories under `worktrees/` that are not any repo's worktree, and — per safe candidate — any ignored file `git worktree remove` would destroy (a `scratch/` folder, a stray `.env`) after filtering out directories npm/vite/tsc regenerate on their own (`node_modules`, `dist`, `.vite`, etc.).

**There is no manual "apply all"** (the sweep above is the only automatic removal, and only for the narrowest class). `--apply` always requires naming each session key or path; it re-checks that exact target is still safe immediately before removing it, in case something changed since the dry run. It removes nested component worktrees before the workspace-level one (removing the parent first would try to delete directories another repo still has registered inside it), runs `git branch -D` on the local branch in each repo, deletes the branch on `origin` if one exists there, and never passes `--force` to `git worktree remove` — a candidate that is genuinely safe never needs it, and `--force` is exactly what would let a race condition slip through. **Freed disk space can be smaller than `du` suggests**: a component's `node_modules` is hardlinked with the shared checkout (`cp -al`, see above), so deleting a worktree's copy does not free those shared inodes (observed once: `du` said 13.7 GB, disk actually freed 5 GB).

**A red check on the PR is yours until proven otherwise.** Master is protected on
`build (ubuntu-latest)` (2026-09-16), so a red Linux check stops the merge: open the failed
job's log (`gh run view <id> --log-failed`), find the `FAIL` lines, and fix them on the branch.
Windows and macOS run on master and nightly, not on PRs; a red there after your merge is
still yours the same day. Never re-run a red job hoping it goes green without reading it. To prove Windows and macOS before
merging, `gh workflow run desktop-ci.yml --ref <branch>` (a dispatch runs all three; a PR runs Linux
only). `--log-failed` is EMPTY while a run is still in progress — wait for it to finish.

**A workspace PR that adds an ast-grep rule goes RED until the app PR that satisfies it is on
master — merge the app PR first.** The workspace's "Anchors and invariants" job scans the app's
`master`, not your app branch, so a rule and the fix it guards, opened as a pair, fail with
exactly the violations the fix removes (youcoded-dev#152 / youcoded#534, 2026-09-18: 11
"violations", all already fixed on the app branch). Merge the app PR, re-run the workspace job,
then merge. Prove a new rule against a real file with `bash scripts/ast-grep/prove-rule.sh
<rule-id> <file>` — by hand it failed silently twice in one session (wrong binary name; a
relative path never matches a `files:` glob).

**Never chain a merge behind a check, or cleanup behind `gh pr merge`, in one command.** Run the
check, read its output, then merge; read the merge result, then clean up. A guard like
`rg -n 'budget'` matches the FAIL line too and exits 0 — that merged a red audit (youcoded-dev#15,
2026-09-01); a refused merge in a chained command still went on to delete its branch and worktree
(youcoded-dev#24, 2026-09-03).

**Run `bash scripts/close-out.sh <branch> [<repo>]` yourself** — it reports all of the above plus the docs half (live docs still naming the branch, shipped docs still under `docs/active/`, the card to close and the MAP items). Read-only, always exits 0: it says what is left, it does not do it, so address every line within the authorized scope. The `wrap-up` procedure includes it at close-out.

**Pushing to master green-lights closing the dev server.** If you started `bash scripts/run-dev.sh` to verify a change, shut it down (plus any helper Electron processes) once the commit lands on `origin/master`. Don't leave it running unless the user explicitly asks — orphaned Vite servers hold port 5223 and trip up the next session's dev launch.

**Never tell Destin to run `wrangler deploy` manually.** The Cloudflare Worker (`wecoded-marketplace/worker/`) auto-deploys on push to master via `.github/workflows/worker-deploy.yml` — CI runs tests, applies D1 migrations, deploys, and pushes secrets. To ship a Worker change, the workflow is: open a PR → merge to master → CI handles the rest. Same for `[vars]` flips like `CUTOVER_TIMESTAMP` — edit `wrangler.toml`, commit, merge. See `docs/build-and-release.md → Worker (wecoded-marketplace)`.

## Workspace Setup

**Normal session startup:** `node scripts/workspace-start.mjs --session <stable-key> [repo…]`. Choose a unique lowercase session key once, and reuse it on resume. Workspace docs always get their own worktree; add `youcoded` or another component name when needed. The command prints absolute paths and supports `--json`; `--root` accepts the shared workspace or a linked workspace worktree. It fetches workspace `origin/master` on every call; offline resume is allowed with freshness `unknown`, while a fresh workspace requires a successful fetch. Newly requested components retain their own fetch requirement; recorded components resume unchanged. Read the complete report and that worktree's `CLAUDE.md` and `docs/MAP.md` before proceeding. It cannot change this conversation's file-tool root: use absolute paths. Details and recovery: `docs/workspace-start.md`.

**Installation / explicit maintenance only:** `bash setup.sh` clones missing repositories and remains maintenance, not a prerequisite for each session. Startup never stashes, cleans, resets, commits, pushes or deletes unfinished work. It does automatically provision configured dependencies for newly created components as a `cp -al` hardlink farm (or a real copy across filesystems), and lists them as `deps:`; resumed components are not reprovisioned. Follow the hardlink safety rule above.

**Reports and recovery are private and retained.** Every run gets an owner-only directory under `<git-common-dir>/youcoded-sync/`: the parent/evidence directories are mode 0700; the complete machine-readable `report.json`, concise `report.md` briefing, diffs and other evidence files are mode 0600. The candidate's `git-safe.mjs` is intentionally owner-executable, and Git controls internal modes inside its standalone private repository. A guarded update first stores a recovery ref, raw index, patches and affected path state in `snapshot/`; it keeps those backups after success, until automatic retention removes runs outside the newest 10 that are older than 3 days (`docs/workspace-start.md` → Reports, recovery and cleanup). Review-only cases may also contain a standalone `candidate/`, whose layer outcomes and conflicts are evidence—not an applied answer. Recovery is deliberate: inspect the report/current state and never restore automatically over newer edits.

**Locks coordinate, but do not make a filesystem transaction.** `<git-common-dir>/youcoded-sync.lock` is shared by startup and `workspace-sync.sh`; per-session locks/manifests continue to protect provisioning ownership. Neither blocks arbitrary editors and neither is automatically stolen or removed when stale-looking. On contention, inspect the lock's owner metadata/process before deliberate removal. Startup reports workspace freshness as unknown while sync is busy.

**A commit made IN the shared `youcoded-dev` checkout is refused by a pre-commit hook** (`scripts/git-hooks/pre-commit`, installed by `setup.sh`); commit from a linked worktree, which the hook always allows, and push from there. `scripts/workspace-sync.sh` is the explicit-maintenance compatibility entry point to the same preservation policy as startup: it can fast-forward only after capture and preservation checks, otherwise retaining local history/files and reporting review-required. Historical byte matches and patch-equivalent commits are evidence, never authority to discard or reset work. Override, for a commit you genuinely mean to make in the shared checkout: `YOUCODED_ALLOW_MAIN_COMMIT=1 git commit …`.

**Sub-repo code changes go to the relevant sub-repo** (e.g., `youcoded/`, `youcoded-core/`, `wecoded-themes/`, `wecoded-marketplace/`) — open PRs there, push there. Do NOT mix sub-repo code into the workspace repo (`youcoded-dev`).

**Workspace-level artifacts DO get committed + pushed to `youcoded-dev`.** That includes:
- Cross-cutting docs that span multiple sub-repos: `docs/PITFALLS.md`, `docs/registries.md`, `docs/build-and-release.md`, etc. (Single-repo subsystem depth — chat-reducer, android-runtime, shared-ui-architecture, etc. — lives in `youcoded/docs/`, not here.)
- This `CLAUDE.md` and any rule files under `.claude/rules/`.
- Lifecycle documents (specs, plans, investigations, handoffs, prototypes) — the artifacts produced by brainstorming, writing-plans, and similar skills before any sub-repo code changes. In-flight ones live under `docs/active/`; completed/superseded ones under `docs/archive/`. (These replace the old flat `docs/superpowers/` dump.)
- Dev tooling under `scripts/` — `run-dev.sh`, `run-workbench.sh`, `cdp-eval.mjs`, etc.
- The workspace's own `.gitignore`, `setup.sh`, and skill marketplace pointers under `.claude/`.

## Development Workflow

### Choosing a workflow

Choose by the action being requested, not by whether a skill happens to be installed:

| Request | Route |
|---|---|
| Investigate, review, compare or recommend | Read-only findings. Do not run a fix-executing `/audit`, edit files or publish unless Destin also asked for changes. |
| Change code, docs or guidance | Start/resume an isolated session with `workspace-start`; read MAP's rule and guard for the affected area, then verify the changed branch. A correction to docs is still an edit. |
| Design a new YouCoded interface | Follow `.claude/rules/feature-flow.md`: questions and Workbench UI before backend, then approval through review decks. The short route for a clear small UI change requires Destin's agreement; it does not apply to read-only reviews or non-UI doc corrections. |
| Audit workspace guidance | `/audit` is fix-executing maintenance, not the read-only review above. Run it only when edits are authorized, in an isolated session; its command file owns the audit procedure. |
| Wrap up a session | Use `.claude/skills/wrap-up/SKILL.md` to review and account for this session's work. Verify the standing checkpoint backups of this session's approved work; wrap-up does not authorize a merge or expand a read-only task. Report unfinished work and backup blockers. |
| Ship a release | Use `youcoded-admin/skills/release/SKILL.md` for the app release, subject to its own go/no-go. A request to review release readiness is not permission to tag or publish. |
| Ship one major/breaking bug fix without master's unreleased work | Only on Destin's express request: `youcoded-admin/skills/hotfix/SKILL.md` (release lane `release/X.Y.x`, version `X.Y.(Z+1)`), subject to its own go/no-go. Minor bugs go to master and the next feature release. |

If a named skill cannot be invoked in the current runtime, read its repository `SKILL.md` or command instructions and follow the applicable procedure; if neither exists, report the missing procedure rather than improvising approval or shipping steps. **The root `CLAUDE.md` and live-app safety rule win over a conflicting skill or older recipe.** This table routes tasks; it does not grant permission to perform them.

Release builds happen through GitHub Actions CI in the relevant sub-repo. For iterating on desktop changes locally alongside Destin's installed/built app:

```bash
bash scripts/run-dev.sh <branch-or-worktree> --label "Feature Name"
```

**Always pass `--label "<Feature Name>"`** so Destin can tell concurrent dev instances apart; without it the title falls back to the branch name. When another dev instance may be running, also pass a distinct `--offset` **and** `--profile` — a collision SIGKILLs the window. `--dry-run` prints the resolved target/ports/title without launching; `--list` shows registered worktrees. Ports, what's isolated, what's shared (`~/.claude/`), and the caveats: `docs/local-dev.md`.

### New Features & UI/UX Changes

When designing new features or making changes to user-facing app interfaces, the first step should always be to visualize and design the UI/UX of the final feature. Planning sessions should prioritize iterative UI design using the workbench and other tooling to help Destin shape the final user experience of the feature before building backend. When Destin provides final sign-off on the UI/UX design for the feature, the UI/UX should be treated as largely final and backend should be designed around the UI/UX accordingly. The standard every new surface is measured against is `docs/active/design/2026-10-13-ui-design-guide.md` (principles, recipes, the parts documented as they are, open questions, checklist); show him the change as a **review deck** (scripts/ui-review/review-cards.py — one point per step: Before | After with the changed region boxed by the rig, a headline and three cards — What changed / You'll notice / Risk — Yes / No / Other, answers saved to a file and handed to Claude on Submit). Build it, then `preview <spec>` and READ the contact sheet it writes before Destin sees anything, then `serve <spec>` in the background: its exit is the submit signal and it prints every answer. `serve` OPENS NOTHING — put the printed link in chat as the last line of your turn. A deck he has already answered is re-served with `serve --no-build`. Kinds, fields and refusals: `.claude/rules/review-deck.md`, depth in `scripts/ui-review/deck/AUTHORING.md`, starting points in `scripts/ui-review/templates/`. Built from the UI review rig below; never a gallery, a prose page or a chat description (all three were rejected). The flow around the deck — ONE growing deck per feature through Understanding, Design, Before build and After build, then the build stage (technical design → capped review → task breakdown → subagent build) — is `.claude/rules/feature-flow.md`. **This overrides the brainstorming skill's habit of asking in chat:** on a YouCoded feature, its opening questions go on the feature's growing deck; an answer he gives in chat is written onto its card (`answered`), never asked again. **For motion, drag or hover, use a LIVE step** — panes of the running app he can actually operate, one authored candidate each out of `youcoded`'s `compare/registry.tsx` (`serve` boots the worktree's workbench for them). A recording is the wrong tool for a 200 ms animation: four clip steps were rejected on 2026-08-31 as "just rough to compare". `scripts/ui-review/README.md` → "Live panes". **Two context-free subagents review every feature** (decided 2026-09-04): a **UX tester** that gets only a briefing and `scripts/ui-review/tester-kit.md` drives the mockups *before Destin sees the first deck* and the built branch at the end, reporting confusion and over-long copy; a **code reviewer** reads the whole branch for bugs and broken promises; a fresh **grader** writes the verdicts. Briefs: `scripts/ui-review/{ux-tester,code-reviewer,grader,contract-agent}.md`. Destin never opens a review session.

### Asking Destin many questions at once

**Four or more questions that need Destin's input go on a deck, never in a chat message**: the feature's growing deck (`templates/growing.json`), or for a one-off set that belongs to no feature a words-only questions deck (`templates/questions.json`). Then `python3 scripts/ui-review/review-cards.py preview <spec.json>` and READ the contact sheet it writes, then `serve` it in the background: its exit is the submit signal and it prints every answer. It opens nothing — put the printed link in chat as the last line of your turn (Destin, 2026-09-05). A wall of one-liners in chat was rejected on 2026-09-01: it assumes he remembers every item, and some were filed months earlier. Every question is written for someone with **no context**, in plain words, in four parts the builder enforces as fields — **today** (what exists: which part of the app, what it does for the user), **problem** (what goes wrong, as the user experiences it), **proposal** (what would change, as the user would notice it), and **options** (each with `pros` and `cons` **about the user's experience**, at most one marked `recommended`). Yes/No/Don't-know questions say in the proposal what each answer leads to. Questions share one scrolling page unless a page marker starts a new one — split only where the thinking shifts. Fewer than four, or wording-only, still go in chat. Fields, kinds and commands: `.claude/rules/review-deck.md`, depth in `scripts/ui-review/deck/AUTHORING.md`.

### UI Workbench

`bash scripts/run-workbench.sh` boots the **real renderer** in a browser tab (Vite only — no Electron, no PTY) against a fake `window.claude`, on port 5233. Every menu is clickable and stateful, so **new feature UI is built here before its backend exists** — channels with no backend go in `MOCK_ONLY`, which is then the backend to-do list. Toolbar switches scenario (`default`/`empty`/`no-providers`/`refused`/`stress`), fake IPC latency, narrow viewport, and the tool gallery that replaced `?mode=tool-sandbox`. Use `run-dev.sh` instead when you need real event ordering, PTY, or main-process behaviour. **After any change to the mock shim run `node scripts/workbench-boot-check.mjs`** — it loads every registered workbench route headless (16 today) and fails on a console error, and refuses (exit 2) when nothing is serving the port; the unit suite passed while the app crashed at boot three times running. Rule: `.claude/rules/react-renderer.md`; spec: `docs/archive/specs/2026-07-29-ui-workbench-design.md`.

### UI review: shoot, explore, journeys

`node scripts/shoot/shoot.mjs <names|globs|--tag X|--all> [--themes …]` photographs named screens of the practice app (a static photo-only build, free ports, ~77 s for every screen in the two default themes). **Every picture must prove its screen is showing** (its mark on screen, not covered) or it is listed as a miss with the reason — a miss is "unreviewed", never "fine". `--before <branch> --after <worktree>` for a review deck's Before/After; `--contrast` writes `contrast.md`. To act like a user — menus inside menus, hover, drag, a result after a click — `node scripts/shoot/explore.mjs start`, then numbered steps (`--dev` attaches to a `run-dev.sh` window, never the installed app). `scripts/verify.sh --final` runs `shoot --check` (every screen opens; one Escape closes exactly the top layer) and the saved journeys (`youcoded/desktop/tests/journeys/`) on renderer changes. Depth: `scripts/shoot/README.md`. The old sweep (`run-review.sh`, click plans) was retired 2026-09-26.

### Demo clips and the landing page

The public site (`youcoded/docs/index.html`) is built from **recordings of the running renderer**, not drawings: `scripts/ui-review/record.mjs` films one JSON scene (`scripts/ui-review/scenes/`) into a WebM loop + poster, and `bash scripts/ui-review/site-assets.sh <worktree> [--out <dir>]` regenerates every loop, gallery still and the live embed in one go (a desktop release-checklist step). What the demo "model" says is a reply fixture. Any "make a clip of feature X" / "update the website" request starts at `scripts/ui-review/README.md` → "Recording a loop"; the rule `.claude/rules/landing-page.md` auto-loads on the page and the rig. **Destin editing the copy himself** ("let me edit the website") is `python3 scripts/ui-review/site-copy-editor.py serve youcoded/docs/index.html` — the real page, editable in place, Submit writes `edits.md`; background it and put its URL in chat. **Copy rules** (name, voice, banned words, allowed claims): the brand guide `docs/brand/README.md`. The fact sheet is inventory, not copy.

**Promo film: a full draft or final render is Destin's call, every time** (said 2026-09-04 and again 2026-09-09). Iterate with stills (`remotion still … --frame N`) and short partial studies on a deck. **A context-free reviewer on a draft** is for work he won't see soon, or when he asks; when he is reviewing drafts live he told sessions to stop — check the contact sheet and changed frames yourself.

### Asking a page a question, and A/B-ing the answer

`node scripts/ui-probe.mjs <url> [--size WxH]… [--wait '<js>'] [--eval '<js>']… [--shot p.png] [--json]` —
launches its own headless Chrome on a free port, waits for the page's readiness flag, evaluates, screenshots,
reports console errors (`--fail-on-error` makes them an exit code). **Reach for this instead of writing
another CDP script**; one session wrote fifteen throwaway ones in a day. Guard: `scripts/ui-probe.test.mjs`.

`bash scripts/ab-measure.sh <file>… [--prepare '<cmd>'] -- <measurement>` — answers **"did I break this, or
was it already broken?"** by running the same measurement against `HEAD`'s copy of those files and yours.
Restores your files on exit; never touches the index.

`bash scripts/image-churn.sh [--staged] [--revert]` — changed images whose PIXELS match `HEAD`. Any generator
that re-emits images makes these (265 in one deck rebuild) and they bury the image that really changed.

`node scripts/check-doc-commands.mjs [--list] [--local]` — runs the commands in blocks marked
`<!-- runnable -->` (or `<!-- runnable: local -->` for ones needing magick/ffmpeg/Chrome). Marking is opt-in;
CI runs it. Born from a test command that sat wrong in two docs for months and could not start at all.

`scripts/cdp-eval.mjs` is the other half of the first one: it attaches to an **already-running** CDP target by
WebSocket URL — most often the Android WebView over `adb forward` (recipe in its header).

### Local build & test

**While working, run `bash scripts/verify.sh [<worktree>]`.** `tsgo --noEmit` (TypeScript 7's native compiler; the build still uses `tsc`), `vitest related` on the files you changed **plus every source-scanning guard** (the `*-authority` suites read the tree at runtime, so `related` can never reach them — one slipped a banned class past two green runs on 2026-08-28), `knip`, `oxlint` and the ast-grep invariant scan, in parallel on a quarter of the machine's threads. `--screens a,b` also opens the screens you are changing; `--retry-failed` repeats only what the last run failed. It prints what it left for the final check.

**Before a desktop change is done or merged, run `verify.sh --final` once, in the background.** Commit, push and open a DRAFT pull request first (GitHub tests nothing without one). It adds every screen, the click paths, and GitHub's full test result for that exact commit (typically 8 minutes). Three answers: `FINAL PASS` (exit 0), failed (1), `NOT FINISHED` (3: overloaded, cancelled, still running, uncommitted, or master changed the same files). `--final --full` runs the full suite here when GitHub is down. **It covers `youcoded/desktop` only** — Android and worker need their own commands below.

**Heavy checks take turns and reuse passes, machine-wide** (why: up to 7 ran at once and a 2-minute check took 10-28; `docs/active/plans/2026-12-19-lighter-checks.md`). `node scripts/lib/heavy-line.mjs status` shows who is running; a dead or stuck job gives up its turn by itself, so never kill another session's. `YOUCODED_CHECKS_LINE=off` switches the line off. `node scripts/lib/check-passes.mjs report` shows how much ran, was reused and waited.

```bash
# Desktop
cd youcoded/desktop && npm ci && npm run build

# Android (requires Desktop React UI built first)
cd youcoded && ./scripts/build-web-ui.sh && ./gradlew assembleDebug && ./gradlew test

# CHECK FIRST — whether the SDK is here has flipped twice in six days, and every
# version of this comment has been true when written and wrong days later:
#   ls $HOME/.android-sdk/platform-tools /usr/lib/jvm
# absent 2026-09-04 -> present 2026-09-09 (741 tests green) -> absent 2026-09-10,
# the last confirmed by an exhaustive `find / -name platform-tools`. Do not rewrite
# this into an assertion either way; that flip-flop is what cost a session and a
# subagent a false "unverifiable" each, and then cost the next session a false
# "it works".
#
# WHEN PRESENT: ANDROID_HOME is still unset, so name it. Any JDK 21 works;
# /opt/android-studio/jbr has outlived every /usr/lib/jvm one on this machine.
# `-x bundleWebUi` skips the web-UI bundle, which would run npm against the
# worktree's HARDLINKED node_modules and write through to the shared checkout.
# Read the result out of app/build/test-results/**/*.xml, not off the console:
# a second run prints BUILD SUCCESSFUL with "103 tasks up-to-date" and executes
# no tests at all.
#
# WHEN ABSENT: Gradle stops at `SDK location not found` during CONFIGURATION,
# before compiling. Report the Android half as unverified. Kotlin can still be
# compiled file-by-file with the kotlinc inside /opt/android-studio.
cd <worktree>/youcoded && JAVA_HOME=/opt/android-studio/jbr ANDROID_HOME=$HOME/.android-sdk \
  ./gradlew test -x bundleWebUi
```

**`./gradlew test` can report BUILD SUCCESSFUL without running a single test.** Gradle skips
tasks whose inputs have not changed, and prints `N actionable tasks: N up-to-date` — a green
you did not earn. Two agents were caught by it on the same day (2026-09-05): one reported a
cached green as a pass, the other trusted it after editing Kotlin. Force execution, and
confirm from the XML rather than the summary:

```bash
# Really run them. `test` is an umbrella task and does NOT accept --tests;
# name the variant task if you want to filter.
./gradlew testDebugUnitTest -x bundleWebUi --rerun-tasks

# What actually ran — the summary will not tell you.
grep -o 'tests="[0-9]*"' app/build/test-results/testDebugUnitTest/TEST-<Class>.xml
```

Same trap on the desktop side, different shape: **`npx vitest` is not this repo's vitest.**
npx resolves a cached global copy with no jsdom, which dies at `Cannot find package 'jsdom'`
and looks like a broken test rather than a wrong binary. Run one suite with the local
binary, from `desktop/`:

```bash
cd youcoded/desktop && ./node_modules/.bin/vitest run tests/<file>.test.ts
```

See `docs/build-and-release.md` for full build order, release flows, and version bumping rules.

### Harness evals (native agent tools)

**When you change a native harness tool, a prompt/instruction file, or want to compare models, OFFER to run the harness evaluator — then let Destin decide.** `youcoded/desktop/test-engine/harness-eval.mjs --plan <file>` runs a case across a matrix of **code version × instruction file × model**, each cell in its own disposable `os.tmpdir()` fixture, and grades every run twice: free mechanical checks read off the event stream, plus an LLM judge whose every grade must quote the text it scored. `--dry-run` is free and needs no key; `--only <cellId>` is one cell; `--max-spend <usd>` is a hard cap. A real run needs `--key-file` — **the CLI refuses to start if `OPENROUTER_API_KEY` is in its environment**, because that is readable by the models it runs. Measured ~$0.25 a cell, so **never run the paid path unasked**.

Why offer at all: four live rounds found **nine** real defects that 4,500 passing tests did not — Bash returning 27,966 chars from one command, Grep reporting a 500-match cap as a true total, Glob treating `{ts,kt}` as literal text, a provider 402 rendered as `[object Object]`. Unit tests here drive scripted fake models; only a real model spending a real turn exercises the judgment these tools are built for. Rule: `.claude/rules/harness-evaluator.md` (auto-loads on `harness/tools/**` too).

### Measuring prompt-cache reuse (Luna rig)

When a change could move how much input a provider serves from cache (request headers, prompt
order, history rebuild, compaction, resume), measure it on real ChatGPT-plan requests with
`scripts/luna/` — the harness evaluator grades behaviour through OpenRouter and cannot see the
ChatGPT backend's cache. It spends plan quota: ask Destin, state the request cap, and alternate
client order across rounds. Pick the runner by question (plain turns, tool loops, or restart +
compaction); read `scripts/luna/README.md` for the isolation model before the first run.
Deterministic prompt shape stays pinned by unit tests (`prompt-assembly.test.ts`,
`prompt-cache.test.ts`, `chatgpt-model.test.ts`), not by the rig.

## Morning report

Runs on GitHub, not on any computer: `.github/workflows/morning-report.yml`, daily about 13:30 UTC (6:30 a.m. Arizona), or on demand from the Actions tab. `scripts/morning-report.mjs` reads each repo's scheduled workflows from GitHub (one `event=schedule` query per workflow, so pull-request runs cannot hide a daily check), then runs the doc check (`audit-anchors.mjs`) and the cards check. The full report is the run's summary page. A separate job sends the phone message (counts only, high priority when red or when the report could not run) using the `NTFY_TOPIC` secret. A red finding does not fail the run: each failed check already emailed the owner from its own run. Only a crash of the report, or a phone message that could not be sent (such as a missing `NTFY_TOPIC` secret), fails it. Any check that cannot run is yellow, never green; the doc check says when it skipped anchors into the private repo. The default token cannot read private repos: `youcoded-admin` shows yellow "could not check" until the workflow is given a token that can. Device-only things (unsaved work, disk, shared checkouts) are deliberately not here; session start covers them. Try it locally without sending anything: `node scripts/morning-report.mjs`.

## Ending a Session

**When Destin says "wrap up", "close out this session", "let's finish up", "we're done",
or asks what this session taught us — invoke the `wrap-up` skill.** Do not improvise a
summary: the skill is the procedure, and a freehand recap is the failure mode it exists
to replace. It also runs on its own at the end of any substantial session.

It replays what the session actually did — what context loaded, what you had to hunt for
because it was unwritten, which tooling you used and why, where you took a wrong turn —
and turns that friction into workspace changes. Every recommendation ends the session
**applied**, as a card (`cards/` — the idea-intake skill), or **explicitly dropped with a reason**.
A numbered list nobody actions is the failure mode, not the output.

Before saying the docs are current, check the card's **summary, report and progress**,
not just its stage: `progress` and `close` do not rewrite the other fields. Check linked
active reports for superseded instructions; archive dated research, repoint current
links, and preserve separate open findings. Use the master-owned card writer for metadata
(`scripts/cards-master.mjs`, `onMaster`), not branch-local card edits. An anchor pass proves
links/patterns, not that the prose is still true.

**Why it has to be asked for.** No hook can know when a session is finished: `SessionEnd`
fires once the session is already over (Claude cannot think then) and `Stop` fires after
every turn. There is deliberately no tracker — a tracker for this would depend on the
undocumented transcript format and a marker string, and when it broke it would look
exactly like a clean record. A guard that fails silently is worse than none.

**"Wrap up" does not mean "merge".** It usually means the docs and workspace hygiene
while the branch stays open — Destin often has a fresh session review the PR first,
because the session that wrote the code is the worst reviewer of it. Merge only on an
explicit instruction, and never end a turn suggesting it.

**A handoff prompt for a new session goes in plain chat, never a file.** When Destin asks
for a prompt to start a fresh session with, write it as one chat message he can copy —
not a handoff document, not a path (Destin, 2026-09-04). A written handoff doc is still
right when the material is the *record* of a piece of work (`docs/active/handoffs/`); the
prompt that points a new session at that record is chat.

**Handoffs, plans and specs carry only the task's own facts — never workspace guidance.**
A new session loads `CLAUDE.md` and has the same rules, skills and depth docs as the one
writing the handoff, so repeating "use a worktree", "never touch the live app", "run
verify.sh", "don't merge without asking" and the like adds nothing. Worse, a restated
rule is a frozen copy: when the real rule changes, the copy goes stale and competes with
it (Destin, 2026-09-19). Write what only this task knows — its goal, decisions made,
state reached, files involved, open questions, task-specific traps. If a general rule
matters unusually for this task, name it by path in one line rather than restating it.

**Destin does not run commands.** If the wrap-up needs `scripts/close-out.sh`,
`scripts/audit-anchors.mjs` or a test run, YOU run it and act on the output. Never end a
turn by handing him something to type.

The mechanical anchor checker runs daily in CI; `/audit` adds an assistant-led semantic
review and corrections when invoked. The scheduled check does not perform that review.
`wrap-up` captures what only the session that lived through the work knows.

## Keeping Documentation Accurate

This workspace's documentation is intended to be self-verifying. Destin can run `/audit` — it verifies the machine-checkable anchors (`node scripts/audit-anchors.mjs`: rule `verify:` blocks, doc anchors, MAP paths, store budgets), diff-scopes semantic re-verification to what changed since the last report in `docs/audits/`, and **fixes what it finds in the same run** (the report is an audit trail, not a to-do list). `/audit full` re-verifies everything and runs every pinned test; `/audit <subsystem>` scopes to one rule (names = `.claude/rules/*.md` basenames).

- Run before any release (prevents shipping with stale docs)
- Run after major refactors touching IPC, reducer, or runtime
- Unresolved findings live in the latest `docs/audits/` report's `## Residue` section (the only surviving drift ledger — a snapshot, not an accumulator)
- Session-start hook surfaces a reminder if the latest `docs/audits/` report is >60 days old or its `residue:` frontmatter count is non-zero
- The mechanical pass also runs unattended in `.github/workflows/workspace-ci.yml` — on push/PR here, **and daily on a cron**. The cron is the one that matters: anchors point into the sub-repos, so they break when `youcoded` moves, which never triggers a push to this repo

If you notice Claude acting on outdated information, or you mention a file/function Claude doesn't recognize, that's the signal to run `/audit`.
