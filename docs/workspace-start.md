# Isolated development sessions

Use `node scripts/workspace-start.mjs --session <stable-key> [component-repo…]` instead of
running setup/pull in the shared checkout before every task. The workspace worktree is always
created implicitly; pass names such as `youcoded`, never `youcoded-dev`. This is developer
tooling, not a requirement for ordinary chats or non-Git document work.

```bash
node scripts/workspace-start.mjs --session 2026-09-05-example youcoded
# Resume, including previously added components:
node scripts/workspace-start.mjs --session 2026-09-05-example
# Add another component without disturbing existing work:
node scripts/workspace-start.mjs --session 2026-09-05-example wecoded-marketplace
```

The assistant runs these commands, not Destin. Pick a unique lowercase key once per
session/task (letters, digits, hyphens; maximum 64 characters); retain it in the handoff.
Keys are identifiers, not authentication: two callers using the same key request the same
work. Independent sessions must use different keys. `--json` returns paths, branches and
created/resumed status. `--root <path>` accepts the primary workspace or one of its linked
worktrees. Default root is the workspace containing the script, not the shell's cwd.

## What it does

- Requires a tracked regular `scripts/workspace-repos.json` at the requested workspace root,
  with `workspace` configured for `master`, then resolves and validates the primary workspace
  through Git's worktree registry before creating directories, locks, fetching or changing refs.
- Fetches the workspace's published `origin/master` on every invocation with bounded waiting,
  then inventories incoming/local commits and staged, unstaged and nonignored untracked work.
- Creates `worktrees/sessions/<key>` for workspace docs and tooling, on `session/<key>`, from
  the immutable fetched commit. A fresh session stops if current workspace guidance could not
  be fetched, even if a cached remote ref exists.
- Nests selected component worktrees at their familiar names inside that workspace. A newly
  requested component is fetched and created from its configured default; a recorded component
  resumes on its own branch, untouched.
- Refreshes each requested component's **shared** checkout (`~/youcoded-dev/<name>`), on both
  creation and resume. The shared clone is fetched, and its checked-out branch is fast-forwarded
  only when it is on the configured branch, clean, free of an in-progress Git operation, and a
  strict ancestor of the fetched remote. Anything else — local commits, a dirty tree, a detached
  or foreign branch — is reported and left alone. This never touches session worktrees, which sit
  on their own branches.
- Uses `scripts/workspace-repos.json` for names/defaults, shared with `setup.sh`.
- Records each successful worktree in `<git-common-dir>/youcoded-sessions/<key>.json` and reuses
  it without pulling, resetting or changing its branch, index or files. Workspace reorientation
  still fetches on resume, but it only reports how the preserved session differs from fetched
  authority; it never integrates into the session branch. An existing session can therefore
  resume offline with freshness explicitly `unknown`. Adding a component still requires that
  component's fetch to succeed.

Read the complete reorientation report, changed guidance and instructions **from the returned
workspace** before proceeding. Published committed guidance is the current authority;
uncommitted guidance is separately labeled as a proposal and does not automatically override
it. The report supplies factual paths, commits and diffs—the agent remains responsible for
reading them and explaining their meaning rather than treating the briefing as a semantic
summary. Use absolute paths in Read/Edit/Write and give helpers those paths. A subprocess cannot
retarget the current conversation's file-tool root or change its parent shell's directory.
Existing manual worktrees remain valid; do not copy their entire files into a new session to
adopt this tool.

## Automatic and review-only actions

The shared `youcoded-dev` checkout is eligible for the full reorientation update described
below; resumed session worktrees are never touched. Shared **component** checkouts get the
narrower refresh above — a strict fast-forward or nothing, with no candidate, snapshot or
conflict machinery.

A component's shared checkout is not merely a cache. Its working tree is read as data (the
analytics skill reads built-in themes and `analytics-salt.ts` straight off it) and it is the
hardlink source for every new `node_modules`, so letting it sit stale silently serves old files.
On 2026-09-20 the shared `youcoded` clone was found 511 commits behind for exactly this reason. When shared `master` is behind fetched `origin/master`,
startup automatically fast-forwards only if preflight, private snapshot and final recheck prove
that the checkout is clean or that unrelated dirty contents, modes and staged/unstaged state
remain preserved. Repository hooks are disabled through a private hooks directory for workspace
and component fetches, recovery-ref creation, and worktree/fast-forward ref updates; user Git
configuration is not rewritten. It never stashes, cleans, resets, commits or pushes.

Overlaps, divergence or unique local commits, patch-equivalent commits, exact incoming copies,
wrong branches, active Git operations, ignored/untracked collisions, symlink/gitlink or other
unsupported types, component-root collisions, and state changed during preparation are
review-only. The shared checkout is left in place. Where supported, the report points to an
isolated standalone candidate; even a clean textual candidate requires semantic review and is
not applied. Conflicts stay in that private candidate. A failed Git update is reported with the
actual resulting state and is never automatically rolled back over possible concurrent edits.

Dependencies for a configured component are provisioned automatically at creation as a
**hardlink farm** (`cp -al`) from the source checkout — currently `youcoded/desktop/node_modules`.
The startup output lists what was linked as `deps: <path> (hardlinked|copied)`, then any top-up:
missing required packages and this machine's native binaries are fetched, packages a major version
behind the lockfile are replaced (the old directory is renamed away and removed, never written into),
and missing `node_modules/.bin` commands are linked. A resumed session gets the same top-up of its
existing `node_modules`; a component with no installed deps provisions nothing. The dependency safety rules in
`docs/PITFALLS.md` → Worktrees still apply to these hardlinked copies (hardlinks share inodes, so a
dependency patcher must replace files rather than write in place; do not run `npm ci` /
`bundleWebUi` against them). No shared source files, staged edits, local commits or untracked files
are cleaned up. Git's remote refs and worktree metadata do change.

## Reports, recovery and cleanup

Every invocation writes a unique run directory under `<git-common-dir>/youcoded-sync/` containing
a complete machine-readable `report.json`, a concise `report.md` briefing, complete diff evidence
and, when relevant, `snapshot/` and `candidate/`. The private parent and evidence directories are
owner-only mode 0700; report, diff, snapshot and candidate evidence files are mode 0600. The
intentional exceptions are the candidate's owner-executable `git-safe.mjs` wrapper and files
whose modes Git manages inside its standalone private repository. These private files are outside
the checkout; there is no mutable “latest” link. **Retention is automatic** (they once filled the
disk: 1,415 runs, 122 GB, 2026-12-09): each run, under the lock and before its own work, deletes run
folders that are both outside the newest 10 and older than 3 days, together with their
`refs/youcoded-sync/<run-id>` (and such refs past 3 days whose folder is already gone), and removes
every older run's `candidate/repo/` checkout once it has gone an hour unused (made, or last worked in through `git-safe.mjs`); a candidate that fails part-way removes its own checkout at once, keeping that candidate's `candidate.json`, `inputs/`
and `result.patch` (its merged result, conflicts included). Folders not named like a run id are
never touched; the outcome is `report.maintenance`. The candidate checkout borrows the shared object
store through `objects/info/alternates` instead of copying history, so it costs about the size of
the tracked files; with under 20 GB free it is skipped (`candidate.json` status `skipped-low-disk`)
and the report says why. `report.guidance` directly lists every guidance path from shared/session incoming
and local commits plus working changes, with scope, rename origin where applicable, reversible
unusual-path encoding fields, and authority exactly `committed` or `uncommitted-proposal`.
General untracked inventory records metadata, not file contents. A
snapshot retains the original HEAD through `refs/youcoded-sync/<run-id>`, the raw index, patches,
and affected path bytes/types/modes. Its recovery instructions are for inspected, deliberate
recovery only—never an automatic rollback or permission to overwrite newer edits.

Two different cooperative locks have different scope:

- `<git-common-dir>/youcoded-sync.lock` coordinates workspace fetch/report/update between
  startup and `workspace-sync.sh`. It does not stop arbitrary editors. Contention reports
  `busy` with freshness `unknown`; inspect `owner.json` and whether that process is still active.
- `<git-common-dir>/youcoded-sessions/<key>.lock` prevents simultaneous provisioning for one
  session key. It does not lock that session's files after startup.

Neither stale-looking lock is automatically removed: diagnose ownership before deliberate
removal. Missing/foreign paths, changed branches, malformed manifests and branch collisions
stop rather than overwrite or silently adopt work. A failure after one repository succeeds
preserves and records it; retry the same key after fixing the reported problem. A crash between
Git creation and recording the entry can leave an unrecorded worktree: inspect it manually;
the next call refuses the collision.

Missing source repositories require explicit installation through `setup.sh`.
`workspace-sync.sh` is the maintenance compatibility entry point to the same preservation and
report policy used automatically by startup, not a second repair implementation.

Cleanup stays deliberate and follows the existing merged-branch rules. Remove nested component
worktrees before their containing workspace. Never force-remove unfinished work. The manifest
is an ownership record, and cleanup (`prune-worktrees.mjs`, including the start-of-session sweep) deletes a session's
manifest together with its worktrees. If a recorded folder is gone but every copy of its session branch is already in the repo's
default branch (nothing could be lost), resuming the key forgets the stale entry and recreates that worktree fresh
(`status: recreated`); if the branch holds commits the default branch lacks, startup still refuses with "Missing recorded
worktree". The sweep also names any idle (1+ day) folder whose work exists only on this computer: uncommitted files, or commits no
remote has.

## Limits

This is isolation of working copies, **not a sandbox or write barrier**. Agents can still
explicitly write to shared paths, and Git worktrees share repository metadata. Native and
Claude Code sessions are not automatically relaunched here. OS restrictions, app integration,
write guards and a new merge command are separate work.

## Verification

`node --test scripts/workspace-sync.test.mjs scripts/workspace-start.test.mjs scripts/workspace-drift-guards.test.mjs .claude/hooks/context-inject.test.mjs`
uses disposable local bare remotes, not live project repositories or network services. It
exercises reports and permissions, safe/review-only actions, recovery/candidates, fresh and
offline starts, dirty shared state, resume, multiple sessions, components, locks, collisions
and failure paths. Harness evaluation was offered and declined by Destin; it is not part of
this verification.
