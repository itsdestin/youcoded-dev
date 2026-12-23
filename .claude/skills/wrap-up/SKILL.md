---
name: wrap-up
description: Use when Destin says "wrap up", "wrap this up", "close out this session", "let's finish up", "we're done", "anything to improve?", or asks what this session taught us about the workspace.
---

# /wrap-up — turn this session into a better workspace

A session is the only thing that knows where the workspace failed it; once the transcript
closes, that knowledge is gone. Two prior retrospectives proved the failure mode: findings
written down, never closed, rediscovered twice.

**This is a PROCESS, not a report generator.** Within an authorized editing session,
every recommendation ends **applied**, **a card** (`cards/` — the idea-intake skill), or
**dropped with a reason**. For a read-only session,
report the recommendation and ask before recording or applying it; wrap-up does not widen
what Destin authorized.

Retrospective first, while the session is fresh. Branch-state reporting and close-out
(Step 6) are a checklist that survives a tired session; honest self-replay is not.

## What "better" means here

Two goals. Rank findings by how much they serve these, and name which one each serves.

1. **The next session spends fewer tokens reaching the same place.** Every sweep, `rg`,
   file read and wrong turn this session made because something was unwritten — or written
   where you did not look — is the raw material. A finding that does not reduce future
   exploration is probably not worth the words it costs.
2. **More of the work happens without a session deciding to do it, and what Destin wants
   is written down once.** A check, script, hook or test executes; a paragraph only asks
   to be honored. A preference he had to state twice is a defect, not a note.

**Quantify or qualify each finding where you honestly can** — wasted calls, minutes,
tokens, repeat sessions. Never invent one. A real number is what makes findings rankable.

**Prefer subtracting.** Deleting an unread paragraph beats adding a read one, and
consolidating overlapping tooling or docs beats adding beside them. Each wrap-up names one
thing it deleted or merged — or says plainly it looked and found none.

## Step 1 — read the ledger, then replay this session

```bash
tail -n 80 docs/wrap-ups.md      # what recent sessions found, and where it landed
```

**A finding already in there is the important one.** Recurrence means the previous fix did
not execute — do not re-file it, move it UP the ladder in Step 3 and say that it recurred.

Then answer these. Be specific: "the docs were unclear" is not an answer, "`CLAUDE.md` said
X and the code did Y" is.

1. **What context did you load in with?** Which rules fired, which should have and did not,
   what did the session-start hook tell you, what did you have to be told twice?
2. **What did you have to search for?** Every sweep that existed only because something was
   unwritten, or written somewhere you did not look. Where did you look first?
3. **What tooling did you use, and for what?** Including anything reconstructed from memory
   or from reading `CLAUDE.md` mid-task.
4. **What went wrong, and what would have caught it earlier?** Wrong turns, wasted calls, a
   claim you retracted, a command that failed because of this environment.
5. **What did Destin say that is filed nowhere?** Product ideas, priorities, a reaction to a
   design, "next time do X" — these leak exactly like findings do; five of his ideas once sat
   unpushed on one machine. A preference goes to `~/system/` or a rule; a product idea to
   a card (idea-intake skill), in his words, this session.

## Step 2 — verify before you recommend

**A recommendation about a document is a claim about that document.** Check it, paste what
the check returned: "`CLAUDE.md` doesn't say X" → `rg -n 'X' CLAUDE.md` first; "there's no
rule for Y" → `ls .claude/rules/` and `rg -l Y .claude/rules/`; "this doc is stale" → verify
against the CODE and cite it.

An unchecked memory of a document is how a workspace acquires a *wrong* rule, which is worse
than a missing one — rules auto-inject and are believed.

## Step 3 — place each finding on the knowledge ladder

**a pinning test > a clearer name or type > a short comment the code needs > a path-scoped rule in
`.claude/rules/` > the lazy doc the rule points to.** The first executes; the rest ask.
An ast-grep rule only when no test or type can hold the line and the mistake has really recurred.

- A code shape? → an ast-grep rule in `scripts/ast-grep/`, not a sentence.
- Mechanically checkable about the workspace itself? → a check in
  `scripts/audit-anchors.mjs` with a unit test, shown red before green.
- A repeated multi-step sequence? → a script in `scripts/`, or a command in
  `.claude/commands/`. A command executes; a paragraph asks.
- Knowledge about specific files? → a **path-scoped** rule, `paths:` globs starting `**/`
  so it fires inside worktrees.
- Something Destin wants everywhere? → `~/system/global.md` or `~/system/me/`, not memory.
- Only if none fit does it become prose, in the narrowest scope still read — never a new
  always-loaded doc.

## Step 4 — the output

A numbered list, ordered by friction removed. Per item, three short lines:

1. **What to change** — the concrete edit, file named.
2. **Why, in plain terms** — no jargon: what went wrong this session, what a future session
   will experience differently, and the cost where you measured it.
3. **Where it lands** — `applied now` / `card` / `dropped: <reason>`.

Say "nothing worth changing" when that is honest — inventing recommendations to fill a list
poisons the ones that matter. A short session can end here.

## Step 5 — land them, on the session's branch

When edits are authorized, retrospective changes stay on the same session branches as the work and follow the standing checkpoint-backup authorization below. Wrap-up does not expand a read-only task:

- Sub-repo edits (a pinning test, a clearer name, a corrected comment) → the session's feature
  branch in that repo.
- Workspace edits (rules, scripts, `docs/`, `cards/`, this skill) → the session's workspace
  branch, or one worktree off `origin/master` if it has none. **Never commit in the shared
  `youcoded-dev` checkout — a pre-commit hook refuses it.**

Then:

- **Applied:** make the edit, then run `node scripts/audit-anchors.mjs` (budgets and anchors
  are enforced) plus `node --test scripts/*.test.mjs .claude/hooks/*.test.mjs` if you touched
  either. Never report a change as done on the strength of having written it — quote what
  the check returned.
- **The item this chat worked on** (Destin, plan deck Q-4, 2026-10-16): write its progress note —
  `node scripts/cards.mjs progress <id> --done "…" --next "…" --blocked "…"` — and, if the work stops on
  purpose, `node scripts/cards.mjs pause <id> --reason "…"`. A chat that never joined an item joins it now:
  `node scripts/cards.mjs link <id> --branch <its branch> --line "<what it did>"`.
- **Card:** `node scripts/cards.mjs index` first; **dedupe by file or symbol name,
  not by symptom** — searching `flaky` instead of `sync-spaces-engine` filed a duplicate.
  A small finding that an existing card covers goes into that card's text, not a new card;
  otherwise `node scripts/cards.mjs new … --tags dev-workspace` (idea-intake skill), then
  `node scripts/cards.mjs check`.
- **Dropped:** say so in your reply, with the reason. An unrecorded rejection gets re-argued.
- **When editing is authorized:** append this session's entry to `docs/wrap-ups.md` — its header explains the format. In a read-only session, give the retrospective in chat and ask before recording it. The ledger is Step 1 for the next editing session.

## Step 6 — verify checkpoint backups and report the boundary

**Standing authorization: make regular checkpoint commits and backup pushes of this session's own approved work to its feature branches, without asking.** This happens at meaningful checkpoints and before pauses/handoffs, not just at wrap-up; do not wait for final verification or merge approval. Honor an explicit request to keep work local. Wrap-up checks that the latest checkpoint reached the remote and reports any local-only work or unverified checks. A read-only session must not become an editing session because it is ending. Other sessions' work remains report-only, not permission to commit or publish it.

Then sweep for anything else local-only — other sessions leave branches behind, and one
sweep found seven across four repos:

```bash
for r in . youcoded youcoded-core youcoded-admin wecoded-themes wecoded-marketplace; do
  [ -e "$r/.git" ] || continue
  git -C "$r" fetch -q origin
  git -C "$r" for-each-ref --format='%(refname:short)' refs/heads | while read -r b; do
    git -C "$r" for-each-ref --contains "$(git -C "$r" rev-parse "$b")" \
        --format=x refs/remotes | grep -q x || echo "UNPUSHED  $r  $b"
  done
done          # any line printed is work that exists on this disk only
```

**Ask whether the COMMITS are on the server, never whether the branch has an upstream.**
The obvious test — `%(upstream:track)` empty means unpushed — is wrong, and it was in this
file until 2026-09-10. `git push origin <branch>` without `-u` pushes the work and sets no
tracking link, so a perfectly backed-up branch reports as unpushed forever. Measured that
day: **77 branches across three repos flagged, and every single one was already on the
server, byte-identical.** A cry-wolf sweep is worse than no sweep — a genuinely unpushed
branch is invisible in 77 false alarms, which is the exact failure the sweep exists to
prevent. `--contains` asks the only question that matters: can the server reach this commit?

**Committed is not the same as saved.** That same sweep found zero branches with unpushed
commits and ~100 **uncommitted** files across eight worktrees. No push rule reaches those;
only committing does. Check them too, and report rather than commit another session's
in-flight work under your authorship:

```bash
git worktree list --porcelain | sed -n 's/^worktree //p' | while read -r w; do
  n=$(git -C "$w" status --porcelain 2>/dev/null | wc -l)
  [ "$n" -gt 0 ] && echo "$n uncommitted  $w"
done
```

**Leave this session's worktrees clean** — committed and pushed, or deliberately discarded with Destin's OK. Deck previews, `.serve-port` files, the Office add-on download and `.wrangler/` state do not count as unsaved work (the sweep treats them as regenerable since 2026-11-10); a note, plan or answers file does, so commit it or move it where it belongs. A record-only change (archive docs, deck answers, wrap-up entries, cards) may be landed without asking (CLAUDE.md, 2026-11-09). Session start sweeps merged, clean worktrees idle 3+ days automatically (`docs/workspace-workflows.md` → Git, worktrees, and shipping); a dirty one is never swept and sits on disk until someone decides, which is how ~100 GB piled up by 2026-10-08. For a fuller inventory across every OLD worktree, `node scripts/prune-worktrees.mjs` reports which are safe to delete — dry run only; never run its `--apply` without Destin naming the exact ones.

**Before every push, secrets-scan all outgoing commits, including intermediate versions, in public and private repos.** A later deletion does not remove a secret from history. If the scan fails or cannot run, do not push; report the blocker without secret values. Check the destination and verify the remote reaches the checkpoint afterward; an offline or rejected push remains local-only. See `docs/workspace-workflows.md` → Git, worktrees, and shipping. Checkpoint permission does not authorize merges, releases, amend/reset, force-pushes, destructive operations, publishing other sessions' work or writing to the default branch.

Then run the close-out check per branch — read-only, always exits 0, and it detects whether
the branch landed and checks accordingly:

```bash
bash scripts/close-out.sh <branch> [<repo>]     # repo: a sub-repo name, or `workspace`
```

**Address every line within the authorized scope; report the rest.** A `TODO` is not permission to edit or ship beyond the task. A `--` line is a judgement it
deliberately refuses to make — make it only with evidence: close the card **if the work actually
shipped** (`node scripts/cards.mjs close <id> --ref "<commit or PR>"`, then archive its
report); give the subsystem a `docs/MAP.md` row
("no rule" is an answer, "no row" is not); move `status: shipped` docs to `docs/archive/`
and repoint cross-links — but a doc describing work still in review stays in `docs/active/`,
or it goes invisible to the reviewing session.

**Then land this session's work (Destin, 2026-12-04: "wrap up" means nothing of the session is left open).** Every branch this session wrote — app, workspace, admin — goes through a fresh reviewer that did not write it, a draft pull request, `scripts/verify.sh --final` (app changes; it includes GitHub's tests), the merge, `close-out.sh`, and removal of its worktrees and branches. Exceptions, each reported with its reason: a visible change Destin has not seen and approved (show it), a red check you cannot fix, and other sessions' work (report only). End with what landed, what was proven, and anything that could not land and why.

**You run the commands, not Destin.** Never end a turn handing him something to type.
