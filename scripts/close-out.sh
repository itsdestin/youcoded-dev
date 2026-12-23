#!/usr/bin/env bash
# Close-out report for a merged branch. READ-ONLY — it changes nothing, and it
# ALWAYS EXITS 0. It is advisory; do not gate anything on its exit code.
#
# Usage: bash scripts/close-out.sh <branch> [<repo-dir>]
#   e.g. bash scripts/close-out.sh feat/games-arcade-shell youcoded
#        bash scripts/close-out.sh docs/my-branch workspace   # youcoded-dev itself
#
# WHY: closing out the games arcade on 2026-08-31 took eleven steps across two
# repos and the workspace, and several were nearly missed and recovered only by
# re-reading CLAUDE.md mid-task. The generic finishing-a-development-branch skill
# covers the git half and none of the workspace half. This prints the whole
# checklist with an answer beside each line.
#
# Every check is scoped to the branch you name. A workspace-wide version of the
# docs checks was tried and rejected: it produced 78 warnings on its first run,
# including a live-but-never-pushed branch and a file path that looked like one.
#
# Contract section: feature-flow design §4
set -uo pipefail

BRANCH="${1:-}"
REPO="${2:-youcoded}"
WORKSPACE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
[[ -z "$BRANCH" ]] && { echo "usage: bash scripts/close-out.sh <branch> [<repo-dir>]"; exit 0; }
# `workspace` / `.` mean youcoded-dev itself, which is a normal close-out target:
# this workspace's own docs, rules and scripts ship on branches like any sub-repo.
case "$REPO" in
  workspace|.|youcoded-dev) REPO_DIR="$WORKSPACE"; REPO="workspace" ;;
  # An absolute path is taken as-is. Only the guard test uses it (it needs a throwaway
  # repo of its own, so its assertions never depend on this machine's checkouts), but a
  # sub-repo name resolved against $WORKSPACE silently became "$WORKSPACE//tmp/..." and
  # reported "no git repo" — a wrong answer where a plain path was meant.
  /*)                       REPO_DIR="$REPO"; REPO="$(basename "$REPO")" ;;
  *)                        REPO_DIR="$WORKSPACE/$REPO" ;;
esac
[[ -e "$REPO_DIR/.git" ]] || { echo "close-out: no git repo at $REPO_DIR"; exit 0; }
# Where contracts are looked for. Overridable so the test can point it at a temp folder.
DOCS_DIR="${CLOSE_OUT_DOCS:-$WORKSPACE/docs}"

pass() { printf '  \033[32mOK\033[0m   %s\n' "$1"; }
fail() { printf '  \033[31mTODO\033[0m %s\n' "$1"; FAILED=$((FAILED+1)); }
note() { printf '  --   %s\n' "$1"; }
FAILED=0

echo "Close-out: $BRANCH in $REPO"
echo
echo "Git"

git -C "$REPO_DIR" fetch origin --quiet 2>/dev/null

SHA=$(git -C "$REPO_DIR" rev-parse --verify -q "origin/$BRANCH" 2>/dev/null \
   || git -C "$REPO_DIR" rev-parse --verify -q "$BRANCH" 2>/dev/null || true)
BASE=$(git -C "$REPO_DIR" symbolic-ref -q --short refs/remotes/origin/HEAD 2>/dev/null || echo origin/master)

# The DEFAULT BRANCH is never a close-out target, and saying so has to come before
# the merged/not-merged split. `master` is trivially an ancestor of `origin/master`,
# so it lands in post-merge mode and the report reads: delete the remote branch,
# delete the local branch, remove the worktree — pointed at master and at the main
# checkout. The wrap-up skill tells sessions to finish every TODO the script prints,
# so those three lines are a destructive instruction with a green tick beside them.
# It happened on 2026-09-03: a session that had worked directly on master ran
# `close-out.sh master workspace` and got exactly that. Refuse instead.
if [[ "$BRANCH" == "${BASE#origin/}" || "origin/$BRANCH" == "$BASE" ]]; then
  note "$BRANCH IS the default branch of $REPO — there is nothing to close out."
  note "A session that worked directly on it has no branch to delete, no worktree"
  note "to remove and no dead name to fix. Run this against a FEATURE branch, or"
  note "skip the git half entirely and do the docs/cards hygiene by hand."
  exit 0
fi

# Did this exact commit get its one full check? WHY (2026-12-19): everyday runs no longer open every
# screen, so a forgotten final check would otherwise leave no trace. A warning, not a refusal.
if [[ "$REPO" == youcoded && -n "$SHA" ]] \
  && git -C "$REPO_DIR" diff --name-only "$BASE...$SHA" 2>/dev/null | grep '^desktop/' >/dev/null \
  && ! node "$(dirname "${BASH_SOURCE[0]}")/lib/check-passes.mjs" has final "$(git -C "$REPO_DIR" rev-parse "$SHA")" 2>/dev/null; then
  note "no FINAL PASS is on record for this commit (kept 7 days on this computer): run scripts/verify.sh --final before it merges."
fi

# TWO MODES, because "close out" does not always mean "merged".
# Destin routinely says wrap up / close out meaning "do the docs and workspace
# hygiene" while the PR stays open for a fresh session to review. Reporting
# "delete the branch" then would be actively wrong advice, so the script asks
# whether the work landed FIRST and changes what it checks accordingly.
MERGED=no

# UNCOMMITTED WORK ON THE BRANCH'S OWN WORKTREE (card #22 item e). WHY: "the branch tip is an
# ancestor of base" is also true when the branch never got a single commit (its tip IS the base
# commit) while the whole implementation sits uncommitted or untracked in its worktree. The old
# report then said "the work landed" and the wrap-up skill's next lines suggested deleting the
# worktree and branch — it recurred four times (2026-10-06 .. 2026-10-18), each time caught only
# because the session happened to notice. A merge verdict is about COMMITS; edits that were never
# committed cannot have landed, so a dirty worktree always overrides the "landed" wording below.
# --untracked-files=all so a brand-new file counts; ignored files (node_modules) do not.
DIRTY_WT=""; DIRTY_COUNT=0
while read -r _p; do
  [[ -n "$_p" && "$(git -C "$_p" branch --show-current 2>/dev/null)" == "$BRANCH" ]] || continue
  _n=$(git -C "$_p" status --porcelain --untracked-files=all 2>/dev/null | wc -l | tr -d ' ')
  if [[ "${_n:-0}" -gt 0 ]]; then DIRTY_WT="$_p"; DIRTY_COUNT="$_n"; break; fi
done < <(git -C "$REPO_DIR" worktree list --porcelain 2>/dev/null | sed -n 's/^worktree //p')
dirty_warning() {
  _tip=$(git -C "$REPO_DIR" rev-parse --short "$SHA" 2>/dev/null)
  if [[ "$(git -C "$REPO_DIR" rev-parse "$SHA" 2>/dev/null)" == "$(git -C "$REPO_DIR" rev-parse "$BASE" 2>/dev/null)" ]]; then
    fail "NOTHING LANDED from the uncommitted work — the branch tip $_tip equals the base commit (a branch with no commits of its own, or one already fast-forwarded), and $DIRTY_COUNT file(s) in $DIRTY_WT are UNCOMMITTED or untracked. That work exists only in that folder. UNCOMMITTED WORK HERE: DO NOT delete this worktree or branch; commit and push it first."
  else
    fail "UNCOMMITTED WORK HERE — $DIRTY_COUNT file(s) in $DIRTY_WT are uncommitted or untracked, so they did not land with the branch. DO NOT delete this worktree or branch; commit and push them first."
  fi
}

if [[ -n "$SHA" ]]; then
  if git -C "$REPO_DIR" merge-base --is-ancestor "$SHA" "$BASE" 2>/dev/null; then
    if [[ -n "$DIRTY_WT" ]]; then dirty_warning; else pass "the branch tip is an ancestor of $BASE — the work landed"; fi
    MERGED=yes
  else
    note "not merged into $BASE yet — PRE-MERGE close-out. Branch, worktree and"
    note "dead-name checks are SKIPPED: they would all tell you to delete things"
    note "you still need. Docs and workspace hygiene below still apply."
    # Would it merge? `git merge-tree --write-tree` (git >= 2.38) does the merge in memory
    # and exits 1 on a conflict, naming the files. WHY (2026-09-05): two of five branches
    # answered "ready to merge?" with a clean verify and then conflicted on ROADMAP.md at
    # merge time, twice, because master had moved. The question belongs on this report,
    # not in a throwaway worktree the merging session has to build to find out.
    if MT=$(git -C "$REPO_DIR" merge-tree --write-tree --name-only "$BASE" "$SHA" 2>/dev/null); then
      pass "merges cleanly into $BASE as of now (git merge-tree)"
    else
      CONFLICTS=$(printf '%s\n' "$MT" | sed -n '2,$p' | tr '\n' ' ')
      fail "would CONFLICT with $BASE in: ${CONFLICTS:-(see git merge-tree)} — merge $BASE into the branch and resolve before asking to merge"
    fi
  fi
else
  # No ref anywhere is NOT evidence of a close-out: a branch that merged and was
  # cleaned up looks IDENTICAL to one that was never pushed, or whose name you
  # mistyped. Assuming the good one printed an all-green report for a branch that
  # never existed. There is a real answer available instead of a guess — a merge
  # commit on $BASE names the branch it merged, so look for one before
  # concluding anything.
  #
  # TWO subject shapes, and the pattern must match BOTH. GitHub's is
  # "Merge pull request #N from owner/<branch>", which ends at the branch name;
  # a local `git merge --no-ff <branch>` writes "Merge branch '<branch>'", where
  # the name is QUOTED and may be followed by " into <x>". The old pattern was
  # "/<branch>$" — GitHub-only — so a branch merged locally and pushed (the
  # workflow CLAUDE.md actually prescribes: "merge means merge AND push", no PR
  # required) reported as "never pushed — nobody else can review this branch
  # yet". That is the same misleading-message failure the 2026-09-03 fix below
  # was for, on the other axis; hit again 2026-09-04.
  #
  # The trailing boundary is also what keeps a branch from matching a LONGER one
  # that starts with its name (fix/resume vs fix/resume-cc-brand-icon).
  #
  # WHY the LEADING side accepts whitespace and start-of-subject too (2026-09-10):
  # it used to be (/|'), which only ever matched GitHub's own "Merge pull request
  # #1 from itsdestin/<branch>". A plain `git merge --no-ff <branch>` writes
  # "Merge <branch>" with a SPACE in front, so every hand-merged branch fell
  # through to "never pushed — nobody else can review this branch yet", which is
  # the exact misleading message the two fixes above were for. Not hypothetical:
  # master's own history here carries subjects of the form "Merge session/<name>",
  # and three branches merged on 2026-09-10 all reported never-pushed minutes
  # after landing.
  MERGE_COMMIT=$(git -C "$REPO_DIR" log "$BASE" --merges --grep="(^|[[:space:]/'])$BRANCH([[:space:]']|\$)" \
                 --extended-regexp --format=%h -1 2>/dev/null || true)
  # WHY a second lookup by BRANCH rather than by words (2026-09-16): the grep above
  # only ever finds a merge whose subject still names the branch. A message rewritten
  # by hand to describe the feature for Destin (the voice merge, 2026-09-05) drops the
  # name, and the script then called a fully merged, fully pushed branch "never pushed".
  # GitHub keeps the branch → PR → merge commit link regardless of wording, and `gh`
  # answers it in one call; it fails fast (no network needed) on a repo whose origin
  # is not on GitHub, which is what the test fixtures use. The merge commit it names
  # must still be an ancestor of $BASE, or it is somebody else's history.
  if [[ -z "$MERGE_COMMIT" ]] && command -v gh >/dev/null 2>&1; then
    PR_SHA=$(cd "$REPO_DIR" && gh pr list --state merged --head "$BRANCH" --limit 1 \
             --json mergeCommit --jq '.[0].mergeCommit.oid // empty' 2>/dev/null || true)
    if [[ -n "$PR_SHA" ]] && git -C "$REPO_DIR" merge-base --is-ancestor "$PR_SHA" "$BASE" 2>/dev/null; then
      MERGE_COMMIT=$(git -C "$REPO_DIR" rev-parse --short "$PR_SHA")
    fi
  fi
  if [[ -n "$MERGE_COMMIT" ]]; then
    pass "no ref left, and $BASE carries the merge commit $MERGE_COMMIT for it — the work landed"
    MERGED=yes
  else
    # Before crying "never pushed", check whether the branch simply lives in a
    # DIFFERENT repo. `$REPO` defaults to youcoded, and the wrap-up skill runs this
    # on every branch a session touched — including the workspace's own docs
    # branches, which are the common case for wrap-up. Without this the script
    # reported a merged branch as "never pushed — nobody else can review this
    # branch yet", which reads as lost work and invites a session to redo it
    # (observed 2026-09-03).
    ELSEWHERE=""
    # WHY read scripts/workspace-repos.json (X-2): one repo list for every script; the typed list is a fallback.
    _list=$(node -e 'try{console.log(Object.keys(require(process.argv[1])).join(" "))}catch{}' "$WORKSPACE/scripts/workspace-repos.json" 2>/dev/null || true)
    [[ -n "$_list" ]] || _list="workspace youcoded youcoded-core youcoded-admin wecoded-themes wecoded-marketplace"
    read -r -a _cands <<< "$_list"
    for _cand in "${_cands[@]}"; do
      [[ "$_cand" == "$REPO" ]] && continue
      if [[ "$_cand" == workspace ]]; then _dir="$WORKSPACE"; else _dir="$WORKSPACE/$_cand"; fi
      [[ -e "$_dir/.git" ]] || continue
      _base=$(git -C "$_dir" symbolic-ref -q --short refs/remotes/origin/HEAD 2>/dev/null || echo origin/master)
      if git -C "$_dir" rev-parse --verify -q "origin/$BRANCH" >/dev/null 2>&1 \
         || git -C "$_dir" rev-parse --verify -q "$BRANCH" >/dev/null 2>&1 \
         || [[ -n $(git -C "$_dir" log "$_base" --merges --grep="(/|')$BRANCH('|\$)" --extended-regexp --format=%h -1 2>/dev/null) ]]; then
        ELSEWHERE="$_cand"; break
      fi
    done
    if [[ -n "$ELSEWHERE" ]]; then
      fail "$BRANCH is not in $REPO — it is in $ELSEWHERE. Re-run: bash scripts/close-out.sh $BRANCH $ELSEWHERE"
    else
      fail "no ref for $BRANCH anywhere, and no merge commit for it on $BASE — never pushed, or the name is wrong"
    fi
    MERGED=unknown
  fi
fi

# EDIT LOCK (refactor phase R0). WHY: the remote-access refactor moves four "door" files
# onto a new layout, and git cannot carry an edit into a file that no longer exists there, so
# a branch that edits them and merges mid-refactor costs a hand redo. The lock was a promise
# in a handoff doc; this makes it a report line. Lock file: docs/active/locks/*.json (schema in
# phase4.json). An empty `paths` list or no file = no lock. It is a fail (TODO), not a note:
# it is the same kind of finding as the merge-conflict line above, "do not ask to merge yet".
# The script still exits 0, like everything here. Branches of the refactor itself are exempt.
# CLOSE_OUT_LOCKS lets the test point at a throwaway folder.
LOCK_DIR="${CLOSE_OUT_LOCKS:-$WORKSPACE/docs/active/locks}"
if [[ "$MERGED" != yes && -n "$SHA" && -d "$LOCK_DIR" ]] && command -v python3 >/dev/null 2>&1; then
  for _lock in "$LOCK_DIR"/*.json; do
    [[ -f "$_lock" ]] || continue
    _touched=$(git -C "$REPO_DIR" diff --name-only "$BASE...$SHA" 2>/dev/null || true)
    _hit=$(printf '%s\n' "$_touched" | python3 -c '
import sys, json, fnmatch
lock = json.load(open(sys.argv[1])); repo, branch = sys.argv[2], sys.argv[3]
paths = lock.get("paths") or []
if not paths or lock.get("repo", "youcoded") != repo: sys.exit(0)
if any(fnmatch.fnmatch(branch, g) for g in lock.get("exemptBranches") or []): sys.exit(0)
hits = [f for f in sys.stdin.read().split("\n") if f and any(f == p or (p.endswith("/") and f.startswith(p)) for p in paths)]
if hits:
    print(lock.get("phase", "?") + "|" + lock.get("since", "?") + "|" + lock.get("handoff", "") + "|" + " ".join(hits))
' "$_lock" "$REPO" "$BRANCH" 2>/dev/null || true)
    if [[ -n "$_hit" ]]; then
      IFS='|' read -r _phase _since _handoff _files <<<"$_hit"
      fail "EDIT LOCK: this branch changes files that are frozen during refactor phase $_phase (since $_since): $_files"
      note "  DO NOT MERGE during the lock. This branch will be rewritten onto the new layout after R2 —"
      note "  see ${_handoff:-docs/active/handoffs/2026-09-24-one-core-START-HERE.md}. Lock file: ${_lock#"$WORKSPACE"/}"
    fi
  done
fi

# "No remote ref" has TWO opposite causes — pushed-and-deleted (done) or
# never-pushed (very much not done) — and this script cannot tell them apart on
# its own. Printing a green "deleted" for both is exactly the misleading message
# the workspace's error standard forbids, so the merge result above decides.
if [[ "$MERGED" == yes ]]; then
  if git -C "$REPO_DIR" ls-remote --exit-code --heads origin "$BRANCH" >/dev/null 2>&1; then
    fail "remote branch still exists — git push origin --delete $BRANCH"
  else
    pass "remote branch deleted (the work is on $BASE, so it was pushed and cleaned up)"
  fi

  # WHY the DIRTY_WT branch: never print a delete command next to uncommitted work (card #22 e).
  if [[ -n "$DIRTY_WT" ]]; then
    note "local branch and worktree: KEEP — see the UNCOMMITTED WORK line above; deleting them would destroy the only copy"
  else
  git -C "$REPO_DIR" show-ref --verify -q "refs/heads/$BRANCH" \
    && fail "local branch still exists — git branch -D $BRANCH  (-D, not -d: --no-ff merges leave the tip non-ancestral)" \
    || pass "local branch deleted"

  WT=$(git -C "$REPO_DIR" worktree list --porcelain | sed -n 's/^worktree //p' \
       | while read -r p; do
           [[ "$(git -C "$p" branch --show-current 2>/dev/null)" == "$BRANCH" ]] && echo "$p"
         done)
  if [[ -n "$WT" ]]; then
    fail "worktree still registered at $WT — git worktree remove '$WT'"
  else
    pass "no worktree left on this branch"
  fi
  fi

  for d in "$WORKSPACE"/worktrees/*/; do
    [[ -d "$d" && ! -e "${d%/}/.git" ]] || continue
    # A GROUPING directory is not a leftover. CLAUDE.md's own session flow nests
    # worktrees as worktrees/sessions/<name>/, so worktrees/sessions/ itself has
    # no .git, and this scan named it every time the last session inside it
    # finished. A session "finishing every line it reports" would have deleted a
    # directory holding four other sessions' live worktrees (seen 2026-09-07).
    # A plain glob loop, not `compgen -G`: an unmatched glob stays literal here,
    # so the -e test is what decides, and it needs no shell option set either way.
    nested_worktree=0
    for kid in "${d%/}"/*/.git; do
      [[ -e "$kid" ]] && { nested_worktree=1; break; }
    done
    [[ $nested_worktree == 1 ]] && continue
    fail "unregistered leftover directory: ${d%/}"
  done
  # This loop only ever looks at $BRANCH's own worktree. For every OTHER accumulated
  # worktree (this workspace's, and every component repo's), `node scripts/prune-worktrees.mjs`
  # is the dry-run tool that reports which ones are actually safe to delete.
  note "other worktrees: node scripts/prune-worktrees.mjs (dry run; --apply <key> needs Destin naming the exact ones)"
  # GitHub deletes a merged pull request's branch on its own (delete-branch-on-merge, all repos, 2026-11-10);
  # a branch that landed another way (cherry-pick, folded into a different branch) is the one still to delete.
  note "remote branch: deleted automatically when its PR merged; delete by hand only if it landed another way"
else
  if git -C "$REPO_DIR" ls-remote --exit-code --heads origin "$BRANCH" >/dev/null 2>&1; then
    pass "pushed to origin — a reviewer can see it"
  elif [[ -n "${ELSEWHERE:-}" ]]; then
    # The line above already said which repo it is in. Repeating "never pushed"
    # here would contradict it, and that contradiction is what made the wrong
    # answer convincing in the first place.
    note "not asking whether it was pushed — it is not this repo's branch"
  else
    fail "never pushed — nobody else can review this branch yet"
  fi
fi

echo
echo "Contract"
# The contract is the definition of done for a feature (docs/archive/specs/2026-09-01-feature-flow-design.md).
# It names its branch, so this is the ONLY lookup — no "branch" field, no contract, and the
# note below says so rather than guessing which deck folder this work came from.
# Fix: a fixed-string match on `"branch": "$BRANCH"` missed a contract written without the
# space after the colon (`"branch":"$BRANCH"`, still valid JSON) — a contract could sit right
# there and this would still say "no contract names this branch". Match the colon loosely
# instead. $BRANCH can contain "/" and "." — a "." in the regex also matches a literal "."
# so that alone is harmless, but escape every regex metacharacter anyway so the intent reads
# honestly as "escaped for regex use", not "happens to work".
BRANCH_RE=$(printf '%s' "$BRANCH" | sed 's/[.[\*^$]/\\&/g')
CONTRACTS=$(rg -l --glob '*.contract.json' -e "\"branch\"[[:space:]]*:[[:space:]]*\"$BRANCH_RE\"" "$DOCS_DIR" 2>/dev/null || true)
# Walkthrough flow (rethink round 9): a feature with a `<feature>.walkthrough.json` naming this
# branch and NO contract beside it is gated by `walkthrough-check` instead (found here, run below).
# A folder that still has a signed contract keeps the old path above, untouched.
WALKTHROUGHS=""
for w in $(rg -l --glob '*.walkthrough.json' -e "\"branch\"[[:space:]]*:[[:space:]]*\"$BRANCH_RE\"" "$DOCS_DIR" 2>/dev/null || true); do
  ls "$(dirname "$w")"/*.contract.json >/dev/null 2>&1 || WALKTHROUGHS+="$w"$'\n'
done
WALKTHROUGHS="${WALKTHROUGHS%$'\n'}"
# Hands-off route (Destin, 2026-11-18, "do all of this without me ... I just want to see it at the very end"): there is no before-build deck, so
# the ONE growing deck that carries "hands_off" and names this branch is gated by the same command, which reads it as a hands-off deck.
for h in $(rg -l --glob '*.json' --glob '!*.answers*' --glob '!*.as-built.*' -e '"hands_off"' "$DOCS_DIR" 2>/dev/null || true); do
  rg -q -e "\"branch\"[[:space:]]*:[[:space:]]*\"$BRANCH_RE\"" "$h" 2>/dev/null && WALKTHROUGHS+="${WALKTHROUGHS:+$'\n'}$h"
done
if [[ -z "$CONTRACTS" && -z "$WALKTHROUGHS" ]]; then
  note "no contract or walkthrough names this branch — the feature flow was not used, or the spec has no \"branch\""
else
  while IFS= read -r c; do
    # WHY: a branch with a walkthrough but no contract reaches here with CONTRACTS empty; the
    # here-string still yields one empty line, which ran contract-check '' and printed a false TODO.
    [[ -z "$c" ]] && continue
    REL="${c#"$WORKSPACE"/}"
    # contract-check owns every fact (does it hold, was it signed, was acceptance submitted):
    # exit 1 + problems on stderr when it does not hold; otherwise `ok:` / `todo:` lines
    # that are relayed here verbatim, so this script never reads an answers file itself.
    if OUT=$(python3 "$WORKSPACE/scripts/ui-review/review-cards.py" contract-check "$c" 2>&1); then
      while IFS= read -r line; do
        case "$line" in
          ok:\ *)   pass "${line#ok: } — $REL" ;;
          todo:\ *) fail "${line#todo: }" ;;
          *)        note "$line" ;;
        esac
      done <<<"$OUT"
    else
      fail "contract does not hold — $REL:"
      echo "$OUT" | sed 's/^/       /'
    fi
  done <<<"$CONTRACTS"
fi
# The walkthrough gate: exit 1 + reasons on stderr when unfinished; `ok:` / `note:` lines when done.
# WHY `fail` (a TODO) and not an exit: close-out only reports, like every other check here.
while IFS= read -r w; do
  [[ -z "$w" ]] && continue
  REL="${w#"$WORKSPACE"/}"
  if OUT=$(python3 "$WORKSPACE/scripts/ui-review/review-cards.py" walkthrough-check "$w" 2>&1); then
    while IFS= read -r line; do
      case "$line" in
        ok:\ *) pass "${line#ok: } — $REL" ;;
        *)      note "${line#note: }" ;;
      esac
    done <<<"$OUT"
  else
    fail "walkthrough not finished — $REL:"
    echo "$OUT" | sed 's/^/       /'
  fi
done <<<"$WALKTHROUGHS"

echo
echo "Docs"

# Scoped to THIS branch. A doc naming a branch that no longer exists holds
# commands that error instead of answering, and claims that read as current.
DEAD=""
PENDING=""
# WHY a doc is flagged only when BOTH this checkout and origin's default branch still
# name the branch (2026-09-17). Either copy alone misleads:
#   - this checkout alone: the shared checkout can sit hundreds of commits behind, and
#     reported Plan B's plan as a TODO after the merge had already archived it;
#   - origin alone: a session that fixed the doc on its own not-yet-merged branch would
#     be told to fix it again.
# A doc fixed here but still on origin is reported as waiting for that merge.
# Without an origin ref (a test fixture, an offline clone) this checkout decides alone.
git -C "$WORKSPACE" fetch origin --quiet 2>/dev/null || true
WS_BASE=$(git -C "$WORKSPACE" symbolic-ref -q --short refs/remotes/origin/HEAD 2>/dev/null || echo origin/master)
if [[ "$MERGED" == yes ]]; then
  # git grep, not rg: the CI runner has no ripgrep, and an empty LOCAL there made
  # every doc read as "fixed in this checkout" (caught by this file's own guard,
  # 2026-09-18). --untracked so a doc written but not yet committed still counts.
  LOCAL=$(git -C "$WORKSPACE" grep -l --untracked -F "$BRANCH" -- docs/active 2>/dev/null \
    | sed "s|^|$WORKSPACE/|" | sort || true)
  if git -C "$WORKSPACE" rev-parse --verify -q "$WS_BASE" >/dev/null 2>&1; then
    REMOTE=$(git -C "$WORKSPACE" grep -l -F "$BRANCH" "$WS_BASE" -- docs/active 2>/dev/null \
      | sed "s|^$WS_BASE:|$WORKSPACE/|" | sort || true)
    DEAD=$(comm -12 <(printf '%s\n' "$LOCAL") <(printf '%s\n' "$REMOTE") | sed '/^$/d')
    PENDING=$(comm -13 <(printf '%s\n' "$LOCAL") <(printf '%s\n' "$REMOTE") | sed '/^$/d')
  else
    DEAD=$LOCAL
  fi
fi
if [[ -n "$PENDING" ]]; then
  note "still named on $WS_BASE but not in this checkout (fixed on this branch? it lands when the branch merges):"
  echo "$PENDING" | sed "s|^$WORKSPACE/|       |"
fi
if [[ "$MERGED" != yes ]]; then
  note "docs naming this branch are FINE while it is unmerged — check skipped"
fi
if [[ -n "$DEAD" ]]; then
  fail "these still name the branch — commands in them will error, not answer:"
  echo "$DEAD" | sed "s|^$WORKSPACE/|       |"
elif [[ "$MERGED" == yes ]]; then
  pass "no live doc names the branch"
fi

# Also scoped: only docs that mention the branch AND are marked shipped. The
# unscoped version reports the same handful of unrelated files on every run.
if [[ -n "$DEAD" ]]; then
  SHIPPED=$(echo "$DEAD" | tr '\n' '\0' | xargs -0 rg -l '^status: shipped' 2>/dev/null || true)
  if [[ -n "$SHIPPED" ]]; then
    fail "marked shipped, names this branch, still under docs/active/ — move to docs/archive/:"
    echo "$SHIPPED" | sed "s|^$WORKSPACE/|       |"
  fi
fi

ALL_SHIPPED=$(rg -l '^status: shipped' "$WORKSPACE/docs/active" 2>/dev/null | wc -l)
[[ "$ALL_SHIPPED" -gt 0 ]] && note "($ALL_SHIPPED doc(s) marked shipped are still in docs/active/ overall — not necessarily yours)"

echo
echo "Workspace hygiene"
# WHY (2026-09-23): the SHARED youcoded-dev checkout accumulated ~200 untracked files
# (design reviews, investigations, plans) that exist only on this laptop — invisible to
# any other machine or session, and gone if the disk fails. Nothing else catches this at
# close-out. Non-blocking (note, not fail): it's a heads-up for whoever left them, not a
# gate on this branch. CLOSE_OUT_WORKSPACE lets the test point this at a disposable repo
# instead of asserting on this machine's real clutter.
UNTRACKED_ROOT="${CLOSE_OUT_WORKSPACE:-$WORKSPACE}"
if [[ -e "$UNTRACKED_ROOT/.git" ]]; then
  UNTRACKED=$(git -C "$UNTRACKED_ROOT" status --porcelain --untracked-files=all -- docs scripts 2>/dev/null \
    | sed -n 's/^?? //p' | sort)
  UCOUNT=$(printf '%s\n' "$UNTRACKED" | sed '/^$/d' | wc -l | tr -d ' ')
  if [[ "$UCOUNT" -gt 0 ]]; then
    note "WARNING: $UCOUNT untracked file(s) under docs/ and scripts/ in the shared checkout — only on this machine:"
    printf '%s\n' "$UNTRACKED" | sed '/^$/d' | head -5 | sed 's/^/       /'
    [[ "$UCOUNT" -gt 5 ]] && note "  …and $((UCOUNT - 5)) more."
    note "move them into your branch (git add) or ask Destin before ending the session"
  fi
fi

# WHY single quotes around the inner placeholder: nested double quotes ended the string early,
# so bash read `<commit or PR>` as a redirect from a file named "commit" and never printed the note.
# WHY look the card up (2026-10-15, cards replaced the roadmap): a card records its branch as
# `branch: <id>-<slug>`, so the note can name the exact command; when no card names this branch
# (a session/... branch, or work filed before cards) it says how to find the id instead.
CARD_FILE=$(grep -lxF "branch: $BRANCH" "$WORKSPACE"/cards/*.md 2>/dev/null | head -1 || true)
CARD_ID=$(sed -n 's/^id: *//p' "$CARD_FILE" 2>/dev/null | head -1 || true)
if [[ -n "$CARD_ID" ]]; then
  note "card: close #$CARD_ID in the SAME session — node scripts/cards.mjs close $CARD_ID --ref '<commit or PR>' (stage → merged, adds the docs/shipped.md line)"
else
  note "card: close the card for this work in the SAME session — node scripts/cards.mjs close <id> --ref '<commit or PR>' (find the id with node scripts/cards.mjs index; stage → merged, adds the docs/shipped.md line)"
fi
note "docs/MAP.md: does the merged subsystem have a row and a hot path? 'no rule' is an answer; 'no row' is not"
note "archived docs: repoint cross-links that still point at docs/active/"
# WHY (2026-10-03, Office close-out): the build plan's "Not in this plan" list (four designed
# features) was about to be archived with nothing on the roadmap — a future session reading the
# archived spec would assume they exist. Deferred work must be filed first (as cards, since 2026-10-15).
note "archiving a plan/spec: file every deferred item (\"Not in this plan\", \"later\", \"follow-up\") as a card first (idea-intake skill)"

echo
echo "Deploy"
if [[ "$REPO" == "wecoded-marketplace" ]]; then
  note "merging to master AUTO-DEPLOYS the Cloudflare Worker via .github/workflows/worker-deploy.yml"
  note "never run wrangler deploy by hand"
else
  note "no auto-deploy on merge for $REPO"
fi

echo
echo "Verify"
note "bash scripts/verify.sh              (desktop only — Android and worker need their own commands)"
note "node scripts/audit-anchors.mjs      (docs, rules, MAP, budgets)"

echo
if [[ "$MERGED" == unknown ]]; then
  echo "Nothing here is evidence of a close-out — no ref and no merge commit for $BRANCH."
  echo "Confirm the branch name before reading any line above as done."
elif [[ $FAILED -eq 0 ]]; then
  echo "Nothing mechanical outstanding. The '--' lines still need a human."
else
  echo "$FAILED mechanical item(s) outstanding. The '--' lines still need a human."
fi
exit 0
