#!/usr/bin/env bash
# SessionStart hook: where to look, warnings to act on, and short repo state.
#
# The agent may receive only the first 2 KB of this output, so everything is kept
# under BUDGET bytes, most urgent first. Lists that do not fit are counted, not cut off.

set -euo pipefail
# Even read-only status may refresh Git's index unless optional locks are disabled.
export GIT_OPTIONAL_LOCKS=0

# A hook that dies part-way looks exactly like one with nothing more to say, so say so.
HOOK_FINISHED=0
trap 'rc=$?; [[ $HOOK_FINISHED == 1 ]] || echo "(context-inject stopped early, exit $rc — the summary is INCOMPLETE. Fix the hook before trusting it.)"' EXIT

# Claude Code sets CLAUDE_PROJECT_DIR when running in a project; fallback to cwd
WORKSPACE="${CLAUDE_PROJECT_DIR:-$(pwd)}"

[[ ! -d "$WORKSPACE" ]] && exit 0

BUDGET=2000
# Byte length (the warning marks are multi-byte).
blen() { local LC_ALL=C; echo "${#1}"; }

# Startup only reports; it must not mutate or retarget a running session.
INTRO=""
if [[ -f "$WORKSPACE/scripts/workspace-start.mjs" ]]; then
    INTRO='Edits: start with `node scripts/workspace-start.mjs --session <key> [repo…]`, read its reorientation report and changed guidance, use its paths. Uncommitted guidance is a proposal, not automatically authoritative.'$'\n'
fi
if [[ -f "$WORKSPACE/docs/MAP.md" ]]; then
    INTRO+='Where to look: `docs/MAP.md` (files, rule and tests per subsystem; names for screens; on-disk state). Planned work: `node scripts/cards.mjs index`.'$'\n'
fi

# Archived repos are read-only on GitHub, so "behind" warnings about them are permanent noise.
ARCHIVED_REPOS=" $(node -e 'try{const r=require(process.argv[1]);console.log(Object.entries(r).filter(([,v])=>v.archived).map(([k])=>k).join(" "))}catch{}' "$WORKSPACE/scripts/workspace-repos.json" 2>/dev/null || true) "

STATE=""
collect_repo_state() {
    local repo_dir="$1" repo_name="$2"
    [[ ! -e "$repo_dir/.git" ]] && return
    if [[ "$ARCHIVED_REPOS" == *" $repo_name "* ]]; then
        STATE+="$repo_name (archived on GitHub, read-only)"$'\n'
        return
    fi
    local branch dirty_count behind fetched_at line
    branch=$(git -C "$repo_dir" branch --show-current 2>/dev/null || echo "detached")
    dirty_count=$(git -C "$repo_dir" status --porcelain 2>/dev/null | wc -l | tr -d ' ' || echo 0)
    # Counted against the cached ref (no fetch here), so its age is always printed:
    # a stale ref reports 0 behind, which reads as "current".
    behind=$(git -C "$repo_dir" rev-list --count 'HEAD..@{u}' 2>/dev/null || echo "0")
    fetched_at=$(git -C "$repo_dir" log -1 --format=%cr '@{u}' 2>/dev/null || echo "")
    line="$repo_name (on \`$branch\`)"
    [[ "$behind" =~ ^[0-9]+$ && "$behind" -gt 0 ]] && line+=", ⚠ ${behind} commits behind its upstream"
    [[ -n "$fetched_at" ]] && line+=", upstream last seen: $fetched_at"
    [[ "$dirty_count" != "0" ]] && line+=", ${dirty_count} uncommitted"
    STATE+="$line"$'\n'
}

# Warnings, most urgent first: commits on this disk only, then uncommitted files, then clutter.
LOCAL_ONLY=()
DIRTY=()
CLUTTER=()
PUSHED=()
WT_TOTAL=0

SUB_REPOS=()
# One repo list, shared with setup.sh; the typed one is only a fallback if node cannot read it.
REPO_LIST=$(node -e 'try{console.log(Object.keys(require(process.argv[1])).filter(k=>k!=="workspace").join(" "))}catch{}' "$WORKSPACE/scripts/workspace-repos.json" 2>/dev/null || true)
[[ -n "$REPO_LIST" ]] || REPO_LIST="youcoded youcoded-core youcoded-admin wecoded-themes wecoded-marketplace"
read -r -a REPO_NAMES <<< "$REPO_LIST"
for candidate in "${REPO_NAMES[@]}"; do
    [[ -e "$WORKSPACE/$candidate/.git" ]] && SUB_REPOS+=("$candidate")
done

if [[ ${#SUB_REPOS[@]} -gt 0 ]]; then
    for repo in "${SUB_REPOS[@]}"; do
        collect_repo_state "$WORKSPACE/$repo" "$repo"
    done
    # The workspace repo itself drifts too.
    collect_repo_state "$WORKSPACE" "youcoded-dev (workspace)"

    # Ask git for worktrees; directory names follow no convention.
    for repo in "${SUB_REPOS[@]}"; do
        # Ask the remote for the default branch: not every repo uses master.
        repo_base=$(git -C "$WORKSPACE/$repo" symbolic-ref -q --short refs/remotes/origin/HEAD 2>/dev/null || echo "origin/master")
        while IFS= read -r wt_path; do
            [[ "$wt_path" == "$WORKSPACE/$repo" ]] && continue
            wt_name=${wt_path#"$WORKSPACE/worktrees/"}
            [[ "$wt_name" == "$wt_path" ]] && wt_name=$(basename "$wt_path")
            wt_name=${wt_name#sessions/}
            WT_TOTAL=$((WT_TOTAL + 1))
            # A registered worktree whose directory is gone makes every git call exit 128.
            if [[ ! -d "$wt_path" ]]; then
                CLUTTER+=("⚠ $wt_name [$repo] registered but its directory is gone; run \`git -C $repo worktree prune\`")
                continue
            fi
            wt_branch=$(git -C "$wt_path" branch --show-current 2>/dev/null || echo "detached")
            # `|| echo`: with pipefail one failing git would end the whole hook.
            wt_dirty=$(git -C "$wt_path" status --porcelain 2>/dev/null | wc -l | tr -d ' ' || echo 0)
            wt_ahead=$(git -C "$wt_path" rev-list --count "$repo_base..HEAD" 2>/dev/null || echo "?")
            # Ahead of master is not unpushed: a push without -u sets no upstream. Ask
            # whether any remote can reach the commits.
            wt_unpushed=$(git -C "$wt_path" rev-list --count HEAD --not --remotes 2>/dev/null || echo 0)
            note=""
            [[ "$wt_ahead" == "?" ]] && note="cannot compare against $repo_base"
            [[ "$wt_dirty" != "0" ]] && note+="${note:+, }${wt_dirty} uncommitted file(s)"
            if [[ "$wt_unpushed" != "0" ]]; then
                LOCAL_ONLY+=("⚠ $wt_name [$repo: ${wt_branch:-detached}] ${note:+$note; }${wt_unpushed} commit(s) EXIST ONLY HERE, push")
            elif [[ "$wt_dirty" != "0" ]]; then
                DIRTY+=("⚠ $wt_name [$repo: ${wt_branch:-detached}] $note")
            elif [[ "$wt_ahead" != "0" ]]; then
                PUSHED+=("${wt_branch:-$wt_name (detached)}")
            fi
        done < <(git -C "$WORKSPACE/$repo" worktree list --porcelain 2>/dev/null | sed -n 's/^worktree //p')
    done

    # Leftovers from a removal. A folder that only groups worktrees is not one.
    if [[ -d "$WORKSPACE/worktrees" ]]; then
        for wt_dir in "$WORKSPACE"/worktrees/*/; do
            [[ -d "$wt_dir" && ! -e "${wt_dir%/}/.git" ]] || continue
            compgen -G "${wt_dir}*/.git" >/dev/null && continue
            compgen -G "${wt_dir}*/*/.git" >/dev/null && continue
            CLUTTER+=("⚠ $(basename "${wt_dir%/}") has no .git: unregistered leftover")
        done
    fi
elif [[ -d "$WORKSPACE/.git" ]]; then
    collect_repo_state "$WORKSPACE" "$(basename "$WORKSPACE")"
fi

# --- Staleness detection ---
# Newest real report in docs/audits/: warns when over 60 days old or `residue:` is non-zero.
AUDIT=""
AUDITS_DIR="$WORKSPACE/docs/audits"
if [[ -d "$AUDITS_DIR" ]]; then
    # Newest by name is not always the newest report: `scope: baseline` files are skipped.
    LATEST_AUDIT="$(ls "$AUDITS_DIR"/[0-9]*.md 2>/dev/null | sort -r | while IFS= read -r f; do
        sed -n '2,/^---$/p' "$f" | grep -qE '^scope: *baseline' && continue
        printf '%s\n' "$f"; break
    done)"
    if [[ -n "$LATEST_AUDIT" ]]; then
        AUDIT_CTIME=$(git -C "$WORKSPACE" log -1 --format=%ct -- "${LATEST_AUDIT#$WORKSPACE/}" 2>/dev/null || true)
        [[ -z "$AUDIT_CTIME" ]] && AUDIT_CTIME=$(stat -c %Y "$LATEST_AUDIT" 2>/dev/null || stat -f %m "$LATEST_AUDIT" 2>/dev/null || echo "")
        if [[ -n "$AUDIT_CTIME" ]]; then
            NOW_EPOCH=$(date +%s)
            AUDIT_AGE_DAYS=$(( (NOW_EPOCH - AUDIT_CTIME) / 86400 ))
            if [[ $AUDIT_AGE_DAYS -gt 60 ]]; then
                AUDIT+="⚠ Audit staleness: Latest audit ($(basename "$LATEST_AUDIT")) is ${AUDIT_AGE_DAYS} days old; run \`/audit\`."$'\n'
            fi
        fi
        # residue: N in the report frontmatter = findings awaiting action
        RESIDUE=$(grep -m1 -E '^residue: *[0-9]+' "$LATEST_AUDIT" | grep -oE '[0-9]+' || true)
        if [[ -n "$RESIDUE" && "$RESIDUE" -gt 0 ]] 2>/dev/null; then
            AUDIT+="⚠ Unapplied audit findings: ${RESIDUE} open item(s) in docs/audits/$(basename "$LATEST_AUDIT") (## Residue)."$'\n'
        fi
    fi
fi

# --- Print, within budget ---
out="$INTRO"
[[ -n "$AUDIT" ]] && out+="$AUDIT"
[[ -n "$STATE" ]] && out+="## Shared checkouts (cached refs: never answer about the app from them)"$'\n'"$STATE"
if [[ ${#SUB_REPOS[@]} -gt 0 ]]; then
    # The [@]+ form: bash 3.2 (macOS) calls an empty array "unbound" under set -u.
    warnings=(${LOCAL_ONLY[@]+"${LOCAL_ONLY[@]}"} ${DIRTY[@]+"${DIRTY[@]}"} ${CLUTTER[@]+"${CLUTTER[@]}"})
    out+="### Active worktrees"$'\n'
    if [[ $WT_TOTAL -eq 0 && ${#CLUTTER[@]} -eq 0 ]]; then
        out+="(none)"$'\n'
    else
        out+="${WT_TOTAL} registered; ${#LOCAL_ONLY[@]} with commits only on this disk, ${#DIRTY[@]} with uncommitted files, ${#PUSHED[@]} pushed and unmerged (\`git -C <repo> worktree list\`)."$'\n'
    fi
    shown=0
    for w in ${warnings[@]+"${warnings[@]}"}; do
        [[ -n "$w" ]] || continue
        # 60 bytes stay free for the "more" line.
        (( $(blen "$out$w") + 60 < BUDGET )) || break
        out+="$w"$'\n'
        shown=$((shown + 1))
    done
    rest=$(( ${#LOCAL_ONLY[@]} + ${#DIRTY[@]} + ${#CLUTTER[@]} - shown ))
    if (( rest > 0 )); then
        out+="+ $rest more warning(s) not shown."$'\n'
    elif [[ ${#PUSHED[@]} -gt 0 ]]; then
        # Branch names help find earlier work; printed only when they all fit.
        names="Pushed, unmerged: $(IFS=,; echo "${PUSHED[*]}" | sed 's/,/, /g')"
        (( $(blen "$out$names") < BUDGET )) && out+="$names"$'\n'
    fi
fi
printf '%s' "$out"

HOOK_FINISHED=1
exit 0
