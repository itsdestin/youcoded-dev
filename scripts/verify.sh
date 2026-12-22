#!/usr/bin/env bash
# One command, one verdict: "is this change safe to ship?"
#
# WHY THIS EXISTS: CLAUDE.md prescribes five separate checks (tsc --noEmit,
# vitest, knip, eslint, ast-grep) across two directories, and none of them had an npm
# script or a shared entry point. Every session typed them slightly differently
# and "verified" meant whatever that session happened to remember to run. This
# makes it one command with one exit code.
#
# The second reason is cost. `npm test` is ~600 test files; a two-file change
# does not need all of them. This runs `vitest related` on the files you
# actually touched, which is the difference between ~10s and ~2min per loop.
#
# Usage (add a checkout at the end: a path holding desktop/, or a worktree name):
#   bash scripts/verify.sh                      # WHILE WORKING: quick checks + related tests
#   bash scripts/verify.sh --screens a,b/c      # … plus the screens you are changing
#   bash scripts/verify.sh --retry-failed       # … plus only what the last run here failed
#   bash scripts/verify.sh --final              # BEFORE MERGING, once, on the committed, pushed code:
#                                               #   all screens, click paths, and GitHub's full tests
#   bash scripts/verify.sh --final --full       # the same with the full tests run here (GitHub is down)
#   --fresh ignores saved passes · --base <ref> compares elsewhere · --dry-run prints the plan
# Exit: 0 passed · 1 failed · 3 NOT FINISHED (nothing proven: waiting on GitHub, overloaded, not committed)
# Run --final and --full in the background: they may wait their turn (one heavy check at a time).
#
# WHY two modes (2026-12-19, docs/active/plans/2026-12-19-lighter-checks.md): every run used to open
# all ~800 screens and often the whole suite; several sessions at once overloaded the computer.
#
# SCOPE, stated rather than implied — this covers youcoded/desktop ONLY:
#   * Android (./gradlew test) is NOT run. 18 Kotlin test files, no changed-file
#     mapping to drive them from. A green run here says nothing about Android.
#   * The marketplace worker has its own CI (wecoded-marketplace/.github/) and is
#     not run here either.
#   * `tsc --noEmit` runs TWICE: desktop/tsconfig.json (src/**) and
#     desktop/tsconfig.tests.json (the test tree). Until 2026-09-02 only the
#     first existed and nothing type-checked a single test file. The second one
#     still EXCLUDES the files that were already failing when it was introduced
#     — the count is printed on every run so the debt cannot go quiet.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Checks step aside for the person using the computer (low CPU and disk priority, inherited by every test, build and
# browser this starts). WHY: scripts/lib/background-priority.mjs. YC_FULL_PRIORITY=1 opts out.
if [ "${YC_FULL_PRIORITY:-}" != "1" ] && [ "$(ps -o nice= -p $$ 2>/dev/null | tr -d ' ')" -lt 10 ] 2>/dev/null; then
  renice -n 10 -p $$ >/dev/null 2>&1 || true
  command -v ionice >/dev/null 2>&1 && ionice -c2 -n7 -p $$ >/dev/null 2>&1 || true
fi

TARGET=""
FULL=0
FINAL=0
RETRY=0
FRESH=()
SCREEN_NAMES=()
DRY=0
BASE=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --full) FULL=1; shift ;;
    --final) FINAL=1; shift ;;
    --retry-failed) RETRY=1; shift ;;
    --fresh) FRESH=(--fresh); shift ;;
    --screens) IFS=', ' read -r -a SCREEN_NAMES <<<"${2:-}"; [[ ${#SCREEN_NAMES[@]} -gt 0 ]] || { echo "error: --screens needs names (node scripts/shoot/shoot.mjs --list)" >&2; exit 2; }; shift 2 ;;
    --dry-run) DRY=1; shift ;;
    --base) BASE="${2:-}"; shift 2 ;;
    -h|--help) sed -n '2,32p' "${BASH_SOURCE[0]}" | sed 's/^# \?//'; exit 0 ;;
    -*) echo "error: unknown flag '$1'" >&2; exit 2 ;;
    *) TARGET="$1"; shift ;;
  esac
done

# Checkout resolution mirrors run-workbench.sh so the three launchers take the
# same argument. Keep them in sync if either changes.
if [[ -z "$TARGET" ]]; then
  CHECKOUT="$ROOT/youcoded"
elif [[ -d "$TARGET/desktop" ]]; then
  CHECKOUT="$(cd "$TARGET" && pwd)"
elif [[ -d "$ROOT/worktrees/$TARGET/desktop" ]]; then
  CHECKOUT="$ROOT/worktrees/$TARGET"
else
  echo "error: no checkout found for '$TARGET'" >&2
  echo "  expected a path containing desktop/, or a worktree under $ROOT/worktrees/" >&2
  # A youcoded-dev worktree has no worktrees/ dir of its own, so name lookup
  # cannot work from one. Say so rather than leaving the empty listing to explain itself.
  [[ -d "$ROOT/worktrees" ]] || echo "  ($ROOT has no worktrees/ — run this from the main workspace, or pass a full path.)" >&2
  exit 2
fi

DESKTOP="$CHECKOUT/desktop"
# A youcoded-dev *worktree* has no sub-repo clones (they are gitignored, so they
# live only in the main workspace). Say that instead of failing on node_modules.
[[ -d "$DESKTOP" ]] || {
  echo "error: $DESKTOP does not exist." >&2
  echo "  If you are running this from a youcoded-dev worktree, it has no sub-repo" >&2
  echo "  clones — pass an explicit checkout path, or run it from $HOME/youcoded-dev." >&2
  exit 2
}
[[ -d "$DESKTOP/node_modules" ]] || {
  echo "error: $DESKTOP/node_modules is missing — run 'cd $DESKTOP && npm ci' first" >&2
  exit 2
}

# A SYMLINKED node_modules is not a supported shape, and it used to fail
# silently: Vite resolved through the link to the main checkout, its file guard
# denied the resulting path, and ~60 suites died at import with
# `Denied ID .../github-dark.css?inline` while the summary said only "tests
# failed". vitest.config.ts now allows the resolved directory, so the suites run
# — but the OTHER hazard is unfixable from here and worse: `npm ci` and Gradle's
# bundleWebUi follow the link and empty the MAIN checkout's node_modules for
# every worktree at once (workspace CLAUDE.md, verified 2026-08-13). Say so
# loudly rather than letting a green run imply the setup is fine.
if [[ -L "$DESKTOP/node_modules" ]]; then
  echo "WARNING: $DESKTOP/node_modules is a SYMLINK to $(readlink "$DESKTOP/node_modules")" >&2
  echo "         Tests will run, but do NOT run 'npm ci' or any Gradle task in this" >&2
  echo "         checkout — both follow the link and wipe the shared copy." >&2
  echo "         Replace it with a hardlink farm:" >&2
  echo "           rm '$DESKTOP/node_modules' && cp -al <main-checkout>/desktop/node_modules '$DESKTOP/node_modules'" >&2
  echo "" >&2
fi

# WHY (2026-09-23): a worktree whose node_modules was hardlinked from a STALE shared
# checkout failed here as "oxlint: command not found" and a TS5095 tsconfig error — neither
# says "your dependencies are older than this branch". Name the missing packages up front.
MISSING_DEPS=$(cd "$DESKTOP" && node -e '
  const p = require("./package.json"); const fs = require("fs");
  const names = Object.keys({ ...p.dependencies, ...p.devDependencies });
  console.log(names.filter((n) => !fs.existsSync("node_modules/" + n)).join(" "));' 2>/dev/null || true)
if [[ -n "$MISSING_DEPS" ]]; then
  echo "WARNING: node_modules is older than package.json — missing: $MISSING_DEPS" >&2
  echo "         Failures below are likely that, not your change. Provision this worktree with" >&2
  echo "         workspace-start, or run 'npm ci' in $DESKTOP if its node_modules is its own." >&2
  echo "" >&2
fi

# Default base ref: prefer origin/master over the local master.
#
# WHY this order (2026-09-07): workspace-start.mjs creates every session branch
# from a FRESHLY-FETCHED origin/master, but the shared checkout's local `master`
# ref is only as current as its last pull — it has been 100+ commits behind.
# Diffing `master...HEAD` (three dots, merge-base) against that stale ref sweeps
# every upstream commit that landed since into "changed files," and if any of
# them touched desktop/package.json the BROAD_RE below trips and a two-file edit
# pays for the FULL suite. origin/master is the ref the branch actually forked
# from, so it is the only honest base. Fall back to local master only when there
# is no origin/master (an offline clone with no remote ref).
if [[ -z "$BASE" ]]; then
  if git -C "$CHECKOUT" rev-parse --verify --quiet origin/master >/dev/null; then
    BASE="origin/master"
  else
    BASE="master"
  fi
fi

if [[ $FINAL -eq 1 && $RETRY -eq 1 ]]; then echo "error: --final always checks everything; use --retry-failed while fixing" >&2; exit 2; fi
if [[ $FINAL -eq 1 && $DRY -eq 0 ]]; then
  git -C "$CHECKOUT" fetch -q origin 2>/dev/null || echo "NOTE  could not reach GitHub to refresh $BASE"
  LOCAL_FLAG=(); [[ $FULL -eq 1 ]] && LOCAL_FLAG=(--local)
  if ! WHY_NOT="$(node "$ROOT/scripts/lib/verify-final.mjs" ready "$CHECKOUT" "$BASE" "${LOCAL_FLAG[@]}" 2>&1)"; then
    echo "NOT FINISHED — the final check has not run:"; echo "$WHY_NOT"; exit 3
  fi
  FINAL_SHA="$(git -C "$CHECKOUT" rev-parse HEAD)"
fi

# ---------- what changed ----------
#
# Three sources, because a branch mid-work has changes in all three states and
# missing any one of them silently under-tests:
#   1. committed on this branch    (BASE...HEAD — three dots = since merge-base)
#   2. staged + unstaged vs HEAD
#   3. untracked but not ignored
changed_files() {
  git -C "$CHECKOUT" diff --name-only --diff-filter=ACMR "$BASE...HEAD" 2>/dev/null
  git -C "$CHECKOUT" diff --name-only --diff-filter=ACMR HEAD 2>/dev/null
  git -C "$CHECKOUT" ls-files --others --exclude-standard 2>/dev/null
}

mapfile -t CHANGED < <(changed_files | sort -u | grep '^desktop/' || true)

# ---------- someone else changing the same files ----------
#
# WHY (2026-10-03 wrap-up): two sessions built the same Windows setup change in parallel; one
# merged first and the other found out only at merge time — hours of duplicate work and a
# rebuilt branch. Warn as soon as master has new commits touching files this branch changed.
# Advisory only: it never fails the run, and a failed fetch (offline) just skips it.
if [[ "$BASE" == "origin/master" && ${#CHANGED[@]} -gt 0 && -n "${CHANGED[0]}" ]]; then
  timeout 15 git -C "$CHECKOUT" fetch -q origin master 2>/dev/null || true
  OVERLAP="$(git -C "$CHECKOUT" log --oneline --no-merges "HEAD..origin/master" -- "${CHANGED[@]}" 2>/dev/null | head -8)"
  if [[ -n "$OVERLAP" ]]; then
    echo "NOTE  master has new commits touching files this branch changed — merge it in and check for duplicate work:"
    sed 's/^/        /' <<<"$OVERLAP"
  fi
fi

# Files whose change invalidates the affected-test mapping itself. `vitest
# related` walks the import graph from a source file; it cannot know that
# editing vitest.config.ts or a shared mock changes the meaning of every test.
# Touch one of these and the only honest answer is the full suite — which GitHub runs on every
# proposed change, so while working this only says so (2026-12-19: one package.json edit used to
# make every later run on that branch a full one).
BROAD_RE='^desktop/(vitest\.config\.ts|vite\.config\.ts|tsconfig\.json|package(-lock)?\.json|tests/(global-setup|setup-dom)\.ts|tests/__mocks__/)'

RUN_FULL=$FULL
BROAD_HIT=""
if [[ $RUN_FULL -eq 0 ]]; then
  for f in "${CHANGED[@]:-}"; do
    if [[ "$f" =~ $BROAD_RE ]]; then BROAD_HIT="$f"; break; fi
  done
fi

# Paths handed to `vitest related` must be relative to desktop/, since that is
# vitest's cwd. Test files are passed through too — vitest accepts them and runs
# them directly, which is what you want when the diff only touched a test.
REL=()
for f in "${CHANGED[@]:-}"; do
  [[ "$f" =~ \.(ts|tsx|js|jsx)$ ]] || continue
  REL+=("${f#desktop/}")
done

# Tests that read a changed or DELETED non-code file by name. `vitest related`
# follows imports only, and the lists above skip deletions entirely, so a test
# that does readFileSync('…/review-roster.json') is invisible to both. 2026-09-23:
# deleting desktop/test-engine/review-roster.json printed "tests: none" here, then
# 26 harness-eval tests went red on the PR's Linux CI.
mapfile -t GONE_OR_DATA < <(
  { git -C "$CHECKOUT" diff --name-only --diff-filter=D "$BASE...HEAD" 2>/dev/null
    git -C "$CHECKOUT" diff --name-only --diff-filter=D HEAD 2>/dev/null
    printf '%s\n' "${CHANGED[@]:-}" | grep -vE '\.(ts|tsx|js|jsx)$'
  } | grep '^desktop/' | grep -vE '^desktop/(tests|src)/.*\.(snap|md)$' | sort -u || true)
DATA_TESTS=()
for f in "${GONE_OR_DATA[@]:-}"; do
  [[ -n "$f" ]] || continue
  # The stem too (a test may spell it `review-roster\.json` in a regex), but only
  # when it is long enough not to match half the suite ("index", "main").
  base=$(basename "$f"); stem=${base%.*}; pats=(-e "$base"); (( ${#stem} >= 8 )) && pats+=(-e "$stem")
  while IFS= read -r t; do [[ -n "$t" ]] && DATA_TESTS+=("$t"); done < <(cd "$DESKTOP" && grep -rlF "${pats[@]}" tests --include='*.test.ts' --include='*.test.tsx' 2>/dev/null || true)
done
# A source file a test READS AS TEXT (fs.readFileSync of 'src/main/bootstrap.ts', then runs or scans it) is not in the
# test's import graph, so `vitest related` never picks the test. WHY (2026-11-30): a bootstrap.ts change passed here
# while keychain-launch.test.ts, which reads bootstrap.ts that way, went red on CI. Matches "<dir>/<file>" (e.g.
# "main/bootstrap.ts") or a join's "'main', 'bootstrap.ts'" in either quote style, so a bare name like "index.ts" selects nothing extra.
for f in "${CHANGED[@]:-}"; do
  [[ "$f" =~ ^desktop/src/.*\.(ts|tsx)$ ]] || continue
  frag="$(basename "$(dirname "$f")")/$(basename "$f")"
  while IFS= read -r t; do [[ -n "$t" ]] && DATA_TESTS+=("$t"); done < <(cd "$DESKTOP" && grep -rlF -e "$frag" -e "'$(basename "$(dirname "$f")")', '$(basename "$f")'" \
    -e "\"$(basename "$(dirname "$f")")\", \"$(basename "$f")\"" tests --include='*.test.ts' --include='*.test.tsx' 2>/dev/null || true)
done
if [[ ${#DATA_TESTS[@]} -gt 0 ]]; then
  mapfile -t DATA_TESTS < <(printf '%s\n' "${DATA_TESTS[@]}" | sort -u)
  REL+=("${DATA_TESTS[@]}")
fi

# WHY (card #15 b): CHANGED above keeps only `desktop/` paths, so an edit OUTSIDE desktop/ that
# desktop tests read at runtime — the Android manifest, a Kotlin file, build.gradle.kts, a CI workflow —
# printed "tests: none" here while the same tests failed on CI. Select the tests that name the changed
# (or deleted) file, the same way DATA_TESTS does for desktop data files. Kotlin/Gradle files under app/
# are also read by tests that scan the whole Android source tree by directory (no file name in the test),
# so any app/ change additionally selects tests that spell that tree, and a .github/ change those that
# read workflows. Known blind spot: a test that reads a non-desktop file only through a directory walk
# not matching these spellings; a --full run covers it.
mapfile -t OUTSIDE < <(
  { git -C "$CHECKOUT" diff --name-only --diff-filter=ACMRD "$BASE...HEAD" 2>/dev/null
    git -C "$CHECKOUT" diff --name-only --diff-filter=ACMRD HEAD 2>/dev/null
    git -C "$CHECKOUT" ls-files --others --exclude-standard 2>/dev/null
  } | grep -v '^desktop/' | grep -v '^$' | sort -u || true)
OUTSIDE_TESTS=()
if [[ $RUN_FULL -eq 0 ]]; then
  for f in "${OUTSIDE[@]:-}"; do
    [[ -n "$f" ]] || continue
    base=$(basename "$f"); stem=${base%.*}; pats=(-e "$base"); (( ${#stem} >= 8 )) && pats+=(-e "$stem")
    # WHY (review 2026-11-10): a changed README.md / CHANGELOG.md / package.json selected every desktop test that merely
    # MENTIONS that name (15 of ~1200 in a measured fixture) — noise that hides the real selection. For names this
    # generic, match the path fragment (parent dir + name; a root-level file by its full path "./name") instead.
    # Second pattern: the SEGMENTED spelling (join(root, 'docs', 'README.md'), join(ROOT, 'worker', 'package.json')),
    # which the literal "parent/name" misses — a test reading the file that way was silently not selected.
    # Timing was measured too: 200 changed non-desktop files plan in ~1.3 s total, so no batching is needed.
    case "$base" in
      README*|CHANGELOG*|LICENSE*|NOTICE*|CONTRIBUTING*|package.json|package-lock.json|tsconfig*.json|index.*|.gitignore|.gitattributes)
        par=$(basename "$(dirname "$f")")
        if [[ "$par" == "." ]]; then pats=(-e "\.\./$base" -e "'\.\.', *[\"']$base") ; else pats=(-e "$par/$base" -e "[\"']$par[\"'], *[\"']$base[\"']"); fi ;;
    esac
    case "$f" in
      app/*)     pats+=(-e "'app', *'src'" -e "\.\./app" -e "app/src") ;;
      .github/*) pats+=(-e "\.github") ;;
    esac
    while IFS= read -r t; do [[ -n "$t" ]] && OUTSIDE_TESTS+=("$t"); done < <(cd "$DESKTOP" && grep -rlE "${pats[@]}" tests --include='*.test.ts' --include='*.test.tsx' 2>/dev/null || true)
  done
  if [[ ${#OUTSIDE_TESTS[@]} -gt 0 ]]; then
    mapfile -t OUTSIDE_TESTS < <(printf '%s\n' "${OUTSIDE_TESTS[@]}" | sort -u)
    REL+=("${OUTSIDE_TESTS[@]}")
  fi
fi

# Source-scanning guards — the `*-authority` suites and their relatives — read
# the source tree at RUNTIME (guard-scope, or their own join(__dirname,'..','src')).
# `vitest related` walks the IMPORT graph, so it can never relate one of them to a
# file you changed: they are invisible to every partial run, while being exactly
# the guards a new edit is most likely to trip. They are also cheap to run
# (27 files took ~1.2s when first measured; 53 files by 2026-09-23 — recounted
# with this same grep from desktop/, run time not re-measured), so every
# related run gets them appended.
# 2026-08-28: a `text-[13px]` passed a green verify.sh twice and turned CI red on
# all three platforms — type-scale-authority.test.ts had never been run.
SCANNERS=()
if [[ $RUN_FULL -eq 0 && ${#REL[@]} -gt 0 ]]; then
  mapfile -t SCANNERS < <(cd "$DESKTOP" && grep -rlE "helpers/guard-scope|'\.\.', *'src'" tests --include='*.test.ts' --include='*.test.tsx' 2>/dev/null | sort || true)
  REL+=("${SCANNERS[@]:-}")
fi

# Performance traps, on every related run. WHY (perf plan 2026-11-27, Phase 4): a per-event folder walk shipped three
# times in three different files (youcoded#803, #808 and the record's live source); each lives OUTSIDE the trap's
# import graph often enough (ipc-handlers.ts, transcript watchers) that `vitest related` would skip the test that
# catches it. create-runtime.test.ts counts folder listings while chats stream; main-blocking-calls.test.ts is the
# blocking-call ratchet. Together ~1.5 s.
PERF_TRAPS=(tests/create-runtime.test.ts tests/main-blocking-calls.test.ts)
if [[ $RUN_FULL -eq 0 && ${#REL[@]} -gt 0 ]]; then
  for t in "${PERF_TRAPS[@]}"; do [[ -f "$DESKTOP/$t" ]] && REL+=("$t"); done
fi

# ---------- run the checks, in parallel ----------
#
# tsc, vitest, knip and eslint are independent and each takes tens of seconds,
# so they run concurrently into separate logs and are reported in a fixed order
# afterwards. Interleaving their stdout would make the output unreadable.
LOGDIR="$(mktemp -d)"

# Anything that can change what a screen shows. Deliberately wide, because an unneeded
# screen check now costs seconds: an identical built app reuses its saved pass.
# So: everything under desktop/ except tests (click paths do count) and documents. A list of "renderer" files
# missed real inputs (the app's pages import a few src/main files; postcss.config.js), and a miss here would
# record a final pass for screens nobody opened.
SCREEN_RE='^desktop/(tests/journeys/|([^t]|t[^e]|te[^s]|tes[^t]|test[^s]|tests[^/]).*)'
SCREENS_CHANGED=0
# Deleted files too: removing a screen's registration or a component is as able to break a screen as editing it.
printf '%s\n' "${CHANGED[@]:-}" "${GONE_OR_DATA[@]:-}" | grep -E "$SCREEN_RE" | grep -v '\.md$' >/dev/null && SCREENS_CHANGED=1
# Documents only: GitHub runs no tests for such a change, and that is right.
DOCS_ONLY=()
[[ ${#CHANGED[@]} -eq 0 && ${#GONE_OR_DATA[@]} -eq 0 && ${#OUTSIDE[@]} -gt 0 ]] && ! printf '%s\n' "${OUTSIDE[@]}" | grep -v '^docs/' >/dev/null && DOCS_ONLY=(--docs-only)

# --retry-failed: what the last run of THIS checkout failed, from the list it left beside its logs.
RETRY_TESTS=(); RETRY_JOURNEYS=(); RETRY_ALL=" "
if [[ $RETRY -eq 1 ]]; then
  LAST=""
  while IFS= read -r d; do [[ "$(cat "$d/checkout" 2>/dev/null)" == "$CHECKOUT" ]] && { LAST="$d"; break; }; done < <(ls -1dt "$ROOT"/scratch/verify-*/ 2>/dev/null)
  if [[ -z "$LAST" ]]; then echo "error: no earlier run of $CHECKOUT to retry — run verify.sh first" >&2; exit 2; fi
  while IFS=$'\t' read -r kind name; do
    # "*" = that check failed or gave no result without naming anything, so all of it runs again.
    [[ "$kind $name" == 'tests *full' ]] && { RUN_FULL=1; RETRY_ALL+="tests "; continue; }
    [[ "$name" == '*' ]] && { RETRY_ALL+="$kind "; continue; }
    case "$kind" in tests) RETRY_TESTS+=("$name") ;; screens) SCREEN_NAMES+=("$name") ;; journeys) RETRY_JOURNEYS+=("$name") ;; esac
  done < <(cat "${LAST%/}/failed.tsv" 2>/dev/null)
  if [[ "$RETRY_ALL" == *" tests "* ]]; then RETRY_TESTS=(); else REL=("${RETRY_TESTS[@]}"); fi
  echo "retrying from ${LAST%/}: ${#RETRY_TESTS[@]} test file(s), ${#SCREEN_NAMES[@]} screen(s), ${#RETRY_JOURNEYS[@]} click path(s)$([[ "$RETRY_ALL" != ' ' ]] && echo "; in full:$RETRY_ALL"); quick checks always run"
fi
# The machine's load when the checks start and when they end, said in the summary.
# WHY (close-session friction, proposal 18): a load failure read as a code failure until someone
# thought to check how busy the machine was (load 36–49 on 32 threads in that round).
load_now() { awk '{print $1}' /proc/loadavg 2>/dev/null || echo '?'; }
THREADS="$(nproc 2>/dev/null || echo '?')"
# Related tests take a quarter of the computer, not all of it. WHY (2026-12-19): vitest starts one worker per
# thread, so three sessions' related tests alone asked for 96 threads of 32. The full suite gets every
# thread, because it runs alone (it waits its turn).
WORKERS=4; [[ "$THREADS" =~ ^[0-9]+$ ]] && WORKERS=$(( THREADS / 4 > 2 ? THREADS / 4 : 2 ))
LOAD_START="$(load_now)"
# Kept ONLY on a green run. A failing run moves its logs somewhere durable
# below, because the transcript tail is 25 lines and a flake is unreportable
# without the rest — on 2026-09-02 two tests failed here, passed on a re-run,
# and their NAMES were gone with the temp dir before anyone could file them.
trap 'rm -rf "$LOGDIR"' EXIT

declare -A PID LABEL
# Cut off (a timeout, a closed session)? Stop the checks too. WHY (2026-12-19): they used to carry on
# unseen — a screen check left running after an outage was a large part of one overload.
# The whole family, listed before anything is signalled: npx and bash start helpers that do not stop
# when their parent does (a code scan of this session's outlived its run by minutes).
family() { local p; for p in "$@"; do echo "$p"; family $(pgrep -P "$p" 2>/dev/null); done; }
stop_all() { local all=(); [[ ${#PID[@]} -gt 0 ]] && all=($(family "${PID[@]}")); [[ ${#all[@]} -gt 0 ]] && kill "${all[@]}" 2>/dev/null; exit "$1"; }
trap 'stop_all 143' TERM; trap 'stop_all 130' INT; trap 'stop_all 129' HUP
start() { # start <key> <label> <cmd...>
  local key="$1" label="$2"; shift 2
  LABEL[$key]="$label"
  ( cd "$DESKTOP" && exec "$@" ) >"$LOGDIR/$key.log" 2>&1 &
  PID[$key]=$!
}

echo "verify: $CHECKOUT (base $BASE)"
if [[ $FULL -eq 1 ]]; then
  echo "  tests: FULL suite (--full)"
elif [[ ${#REL[@]} -eq 0 ]]; then
  echo "  tests: none — no changed TS/JS files under desktop/"
else
  echo "  tests: related to ${#CHANGED[@]} changed file(s) + ${#SCANNERS[@]} source-scanning guards${DATA_TESTS:+ + ${#DATA_TESTS[@]} naming a changed/deleted data file}${OUTSIDE_TESTS:+ + ${#OUTSIDE_TESTS[@]} reading a changed file outside desktop/}"
fi
[[ -n "$BROAD_HIT" && $FULL -eq 0 ]] && echo "  NOTE: $BROAD_HIT can affect every test. Related tests run here; GitHub runs the full suite."
if [[ $FINAL -eq 1 ]]; then
  echo "  mode: FINAL — $([[ $SCREENS_CHANGED -eq 1 ]] && echo 'all screens and click paths' || echo 'no screens: nothing this branch changed can affect one'); full tests $([[ $FULL -eq 1 ]] && echo 'here' || echo 'on GitHub')"
else
  echo "  mode: working — left for --final: $([[ $SCREENS_CHANGED -eq 1 ]] && echo 'opening every screen, click paths, ')the full test suite on GitHub"
fi
echo ""

# WHY the changed-file grep calls below consume the whole pipe instead of -q:
# an early match on a large diff gives printf SIGPIPE under pipefail, silently
# skipping screen/journey gates. scripts/verify.test.mjs pins the large-diff case.
# --dry-run prints the resolved plan and stops. Mirrors run-dev.sh's flag, and it
# is how the changed-file detection above gets exercised without paying for a run.
if [[ $DRY -eq 1 ]]; then
  echo "would run:"
  echo "  npx tsgo --noEmit -p tsconfig.json"
  echo "  npx tsgo --noEmit -p tsconfig.tests.json"
  echo "  npm run knip"
  echo "  npm run lint"
  grep -q '"lint:design"' "$DESKTOP/package.json" && echo "  npm run lint:design"
  if [[ $RUN_FULL -eq 1 ]]; then
    echo "  npx vitest run"
  elif [[ ${#REL[@]} -gt 0 ]]; then
    printf '  npx vitest %s --run --maxWorkers=%s%s\n' "$([[ ${#RETRY_TESTS[@]} -gt 0 ]] && echo run || echo related)" "$WORKERS" "$(printf ' %s' "${REL[@]}")"
  fi
  [[ -f "$DESKTOP/scripts/hygiene-check.mjs" ]] && echo "  node scripts/hygiene-check.mjs (stale notes)"
  echo "  bash $ROOT/scripts/ast-grep/check.sh $DESKTOP/src"
  [[ ${#SCREEN_NAMES[@]} -gt 0 && $FINAL -eq 0 ]] && echo "  node $ROOT/scripts/shoot/shoot.mjs --check ${SCREEN_NAMES[*]}"
  if [[ $FINAL -eq 1 ]]; then
    [[ $SCREENS_CHANGED -eq 1 ]] && echo "  node $ROOT/scripts/shoot/shoot.mjs --check (every screen)"
    [[ $SCREENS_CHANGED -eq 1 ]] && echo "  node $ROOT/scripts/shoot/journeys.mjs (click paths)"
    [[ $FULL -eq 0 ]] && echo "  GitHub's full test result for this commit"
  fi
  exit 0
fi

# WHY tsgo (TypeScript 7's native compiler) instead of tsc: measured 2026-09-14,
# the two trees take ~1.3s + ~1.9s under tsgo against ~11s + ~16s under tsc,
# with identical verdicts. The BUILD still compiles with tsc (TypeScript 6), and
# CI runs that build, so an emit-only divergence between the compilers is still
# caught before release. Checkouts that predate tsgo fall back to tsc.
TSC=tsc
[[ -x "$DESKTOP/node_modules/.bin/tsgo" ]] && TSC=tsgo

start types "types ($TSC --noEmit)" npx "$TSC" --noEmit -p tsconfig.json
# The test tree is its own TS project (different module resolution, allowJs for
# the .mjs orchestrator). Separate check so a failure names which tree broke.
# Older checkouts have no tsconfig.tests.json; skip rather than fail on them.
if [[ -f "$DESKTOP/tsconfig.tests.json" ]]; then
  TESTS_EXCLUDED=$(grep -cE '^ *"tests/.*\.tsx?"' "$DESKTOP/tsconfig.tests.json" || true)
  start testtypes "types in tests/ ($TSC --noEmit, ${TESTS_EXCLUDED} file(s) still excluded)" \
    npx "$TSC" --noEmit -p tsconfig.tests.json
fi
start knip  "dead code (knip)"     npm run knip --silent
# oxlint is the bug gate, not a style gate — it catches the classes tsc/knip
# structurally cannot (conditional React hooks, floating promises in main,
# runtime imports of undeclared packages). Rule set + the measured cost of every
# deferred rule: desktop/.oxlintrc.json (it replaced eslint.config.mjs 2026-09-14).
start lint  "lint (oxlint)"        npm run lint --silent
# The design-system lint is a RATCHET (2026-09-16): its npm script carries
# `--max-warnings <count measured that day>`, so it fails only when a change
# ADDS a raw colour / arbitrary value / restyled primitive. Until then it had
# zero callers and the count drifted 539 → 542 unseen. Skipped, not failed, on
# a checkout that predates the script.
if grep -q '"lint:design"' "$DESKTOP/package.json"; then
  start design "design lint (oxlint --max-warnings ratchet)" npm run lint:design --silent
fi

if [[ $RUN_FULL -eq 1 ]]; then
  start tests "tests (full suite, here)" node "$ROOT/scripts/lib/heavy-line.mjs" run --label "full tests" -- npx vitest run
elif [[ ${#RETRY_TESTS[@]} -gt 0 ]]; then
  start tests "tests (only what failed last time)" npx vitest run --maxWorkers="$WORKERS" "${REL[@]}"
elif [[ ${#REL[@]} -gt 0 ]]; then
  # Not npx: it joins the file list into ONE argument, and Linux refuses one over 128 KB, so a very large branch ran no tests.
  start tests "tests (related)" node node_modules/vitest/vitest.mjs related --run --maxWorkers="$WORKERS" "${REL[@]}"
fi

# ast-grep runs against the checkout being verified, NOT the main one — a
# worktree's source is the whole point of passing a checkout argument.
# Silent-failure check (R-1, Destin 2026-11-18): refuses any NEW catch that swallows a failure without a
# written "// benign: <reason>"; the old ones sit on a list that may only shrink. Same check runs in the
# vitest suite (tests/no-new-silent-catches.test.ts); this line names it in the summary. Skipped on a
# checkout that predates the script.
if [[ -f "$DESKTOP/scripts/silent-catch-check.mjs" ]]; then
  start silentcatch "silent catches (R-1 frozen list)" node scripts/silent-catch-check.mjs "$DESKTOP/src"
fi
# Stale-notes check (hygiene audit 2026-12-09): a file path or "Pinned by <test>" named in a code comment, a dead
# markdown link or backticked path in the app repo's docs, and a hook script that reads a ~/.claude file nothing
# writes must each resolve. Exceptions live in desktop/scripts/hygiene-allowlist.json, each with a reason.
# Skipped on a checkout that predates the script.
if [[ -f "$DESKTOP/scripts/hygiene-check.mjs" ]]; then
  start hygiene "stale notes (comment paths, md links, hook files)" node scripts/hygiene-check.mjs
fi
start invariants "invariants (ast-grep)" bash "$ROOT/scripts/ast-grep/check.sh" "$DESKTOP/src"

# Screens: open every screen in the list once, in the photo-only build, and fail
# on any that does not show (scripts/shoot/, spec 2026-09-24-shoot-and-explore).
# WHY only on renderer changes: nothing else can move a screen, and the check
# builds the app and starts browsers (~5 s for Settings, measured 2026-09-25).
# It compares no pictures, so run-to-run image differences cannot fail it.
# Skipped, not failed, without Chrome or on a checkout older than the screen list.
# Only in --final (or for the screens named with --screens): see the two modes at the top.
HAVE_SCREENS=0
[[ -f "$DESKTOP/src/renderer/dev/workbench/screens/index.ts" ]] && command -v google-chrome-stable >/dev/null 2>&1 && HAVE_SCREENS=1
WANT_SCREENS=""
if [[ $FINAL -eq 1 ]]; then [[ $SCREENS_CHANGED -eq 1 ]] && WANT_SCREENS=all
elif [[ "$RETRY_ALL" == *" screens "* ]]; then WANT_SCREENS=all
elif [[ ${#SCREEN_NAMES[@]} -gt 0 ]]; then WANT_SCREENS=named; fi
if [[ -n "$WANT_SCREENS" && $HAVE_SCREENS -eq 0 ]]; then
  # Was a silent skip; an answer must never hide a check it could not do.
  start screens "screens open (shoot --check)" bash -c 'echo "cannot check screens here: Chrome, or the list of screens in this checkout, is missing"; exit 3'
elif [[ "$WANT_SCREENS" == all ]]; then
  start screens "every screen opens (shoot --check)" node "$ROOT/scripts/shoot/shoot.mjs" --check "${FRESH[@]}" --worktree "$CHECKOUT" --out "$LOGDIR/shoot"
elif [[ "$WANT_SCREENS" == named ]]; then
  start screens "named screens open (${#SCREEN_NAMES[@]}, NOT every screen)" node "$ROOT/scripts/shoot/shoot.mjs" --check "${SCREEN_NAMES[@]}" --worktree "$CHECKOUT" --out "$LOGDIR/shoot"
fi

# Journeys: the saved paths through the app (desktop/tests/journeys/) — first conversation,
# a permission ask, theme, model switch, resume, marketplace install, project — each ending in
# a check of the result. WHY in verify and not "on request": a check nobody runs goes stale
# (Destin, 2026-09-26, choosing this over a manual list). ~8 s. A renamed button fails one with
# the step and label named; fix that line in the journey in the same change.
if [[ -d "$DESKTOP/tests/journeys" ]] \
  && [[ ( $FINAL -eq 1 && $SCREENS_CHANGED -eq 1 ) || ${#RETRY_JOURNEYS[@]} -gt 0 || "$RETRY_ALL" == *" journeys "* ]] \
  && ! command -v google-chrome-stable >/dev/null 2>&1; then
  start journeys "journeys (click paths)" bash -c 'echo "cannot try the click paths here: Chrome is missing"; exit 75'
elif [[ -d "$DESKTOP/tests/journeys" ]] \
  && [[ ( $FINAL -eq 1 && $SCREENS_CHANGED -eq 1 ) || ${#RETRY_JOURNEYS[@]} -gt 0 || "$RETRY_ALL" == *" journeys "* ]]; then
  start journeys "journeys (click paths)" node "$ROOT/scripts/shoot/journeys.mjs" "${RETRY_JOURNEYS[@]}" "${FRESH[@]}" --worktree "$CHECKOUT"
fi

# GitHub's full test run for exactly this commit, read while the screens are checked.
if [[ $FINAL -eq 1 && $FULL -eq 0 ]]; then
  start github "full tests on GitHub" node "$ROOT/scripts/lib/verify-final.mjs" github "$CHECKOUT" "${DOCS_ONLY[@]}"
fi

# Every check's full log is kept, passing or failing, in one folder named on the FAIL line itself.
# WHY (marketplace-detail friction, proposal 3): only failed checks' logs were kept, and their folder
# was printed once, after the summary — a session that read just the PASS/FAIL lines never saw it,
# and a one-off full-suite failure could not be named afterwards. A passing run's log matters too:
# it is what you compare a later failure against.
KEEP="$ROOT/scratch/verify-$(date +%Y%m%d-%H%M%S)-$$"
mkdir -p "$KEEP" 2>/dev/null || KEEP=""
# WHY pruned (final review F57): one folder per run, passing runs included, piled up in scratch/
# forever. The newest 10 are kept — enough to compare a failure with the runs before it — and
# this run's own folder is never among those removed (it is the newest, and skipped by name).
if [[ -n "$KEEP" ]]; then
  ls -1dt "$ROOT"/scratch/verify-*/ 2>/dev/null | tail -n +11 | while IFS= read -r old; do
    [[ "${old%/}" == "$KEEP" ]] || rm -rf -- "${old%/}"
  done
fi

[[ -n "$KEEP" ]] && { printf '%s' "$CHECKOUT" >"$KEEP/checkout"; : >"$KEEP/failed.tsv"; }

# What --retry-failed repeats when a check named nothing: exactly what that check was asked to do, no more.
whole() {
  if [[ "$1" == screens && "$WANT_SCREENS" == named ]]; then printf 'screens\t%s\n' "${SCREEN_NAMES[@]}"
  elif [[ "$1" == journeys && ${#RETRY_JOURNEYS[@]} -gt 0 ]]; then printf 'journeys\t%s\n' "${RETRY_JOURNEYS[@]}"
  elif [[ "$1" == tests && $RUN_FULL -eq 1 ]]; then printf 'tests\t*full\n'
  elif [[ "$1" == tests && ${#RETRY_TESTS[@]} -gt 0 ]]; then printf 'tests\t%s\n' "${RETRY_TESTS[@]}"
  else printf '%s\t*\n' "$1"; fi
}
FAILED=0
UNPROVEN=0
FAILED_KEYS=()
# Quick checks first: they are ready while a heavy one may still be waiting its turn.
for key in types testtypes knip lint design invariants silentcatch hygiene tests journeys screens github; do
  [[ -n "${PID[$key]:-}" ]] || continue
  # Say who is ahead while a heavy check waits; its own log is not shown until it ends.
  case "$key" in tests|journeys|screens) tail -n +1 -s 2 -f --pid="${PID[$key]}" "$LOGDIR/$key.log" 2>/dev/null | grep --line-buffered '^\[line\]' & ;; esac
  wait "${PID[$key]}"; rc=$?
  unset "PID[$key]"   # finished: its number may be reused, so a later cut-off must not signal it
  [[ -n "$KEEP" ]] && cp "$LOGDIR/$key.log" "$KEEP/$key.log" 2>/dev/null
  if [[ $rc -eq 0 ]]; then
    printf 'PASS  %s\n' "${LABEL[$key]}"
    case "$key" in screens|journeys) grep '^REUSED' "$LOGDIR/$key.log" | sed 's/^/      /' ;; github) sed 's/^/      /' "$LOGDIR/$key.log" ;; esac
  elif [[ ( $rc -eq 3 && $key =~ ^(github|screens)$ ) || ( $rc -eq 75 && $key =~ ^(tests|screens|journeys)$ ) ]]; then
    # Neither a pass nor a fault in the code: overloaded, stopped, or GitHub has no answer yet.
    UNPROVEN=$((UNPROVEN + 1))
    [[ -n "$KEEP" && "$key" != github ]] && whole "$key" >>"$KEEP/failed.tsv"
    printf 'NO RESULT  %s\n' "${LABEL[$key]}"; tail -4 "$LOGDIR/$key.log" | sed 's/^/      /'
  else
    FAILED=$((FAILED + 1))
    printf 'FAIL  %s%s\n' "${LABEL[$key]}" "${KEEP:+  — full log: $KEEP/$key.log}"
    # Last 25 lines: enough for a tsc error list or a vitest failure summary
    # without dumping a full suite run into the transcript.
    sed 's/^/      /' "$LOGDIR/$key.log" | tail -25
    FAILED_KEYS+=("$key")
    case "$key" in tests) what=files ;; screens|journeys) what=$key ;; *) what="" ;; esac
    if [[ -n "$KEEP" && -n "$what" ]]; then
      names="$(node "$ROOT/scripts/lib/verify-rerun.mjs" "$what" "$LOGDIR/$key.log" 2>/dev/null | sed '/^$/d')"
      # A crash names nothing: "*" makes --retry-failed run the whole check, not quietly skip it.
      { [[ -n "$names" ]] && printf '%s\n' "$names" | sed "s#^#$key\t#" || whole "$key"; } >>"$KEEP/failed.tsv"
    fi
    # A failed test run: rerun just its failed files, alone, and say what that showed
    # (scripts/lib/verify-rerun.mjs). The check stays FAILED either way.
    if [[ $key == tests ]]; then
      mapfile -t RERUN < <(node "$ROOT/scripts/lib/verify-rerun.mjs" files "$LOGDIR/tests.log" 2>/dev/null)
      if [[ ${#RERUN[@]} -gt 0 && ${#RERUN[@]} -le 20 ]]; then
        echo "      rerunning the ${#RERUN[@]} failed file(s) alone (load now $(load_now) on $THREADS threads)…"
        ( cd "$DESKTOP" && npx vitest run --maxWorkers="$WORKERS" "${RERUN[@]}" ) >"$LOGDIR/tests-alone.log" 2>&1
        [[ -n "$KEEP" ]] && cp "$LOGDIR/tests-alone.log" "$KEEP/tests-alone.log" 2>/dev/null
        node "$ROOT/scripts/lib/verify-rerun.mjs" verdict "$LOGDIR/tests.log" "$LOGDIR/tests-alone.log" | sed 's/^/      /'
      fi
    fi
  fi
done

# The logs live on after the EXIT trap deletes $LOGDIR (a path to a deleted file is worse than none).
if [[ -n "$KEEP" ]]; then
  echo ""
  echo "full logs (every check): $KEEP"
fi

echo ""
echo "machine load: $LOAD_START at the start, $(load_now) at the end, on $THREADS threads (1-minute load average)"
if [[ $FAILED -eq 0 && $UNPROVEN -gt 0 ]]; then
  echo "NOT FINISHED — nothing failed, but $UNPROVEN check(s) gave no result. This is not a pass; run the same command again."
  exit 3
elif [[ $FAILED -eq 0 && $FINAL -eq 1 ]]; then
  # The code must still be what was checked: an edit or commit made meanwhile was not covered.
  if [[ "$(git -C "$CHECKOUT" rev-parse HEAD)" != "$FINAL_SHA" || -n "$(git -C "$CHECKOUT" status --porcelain)" ]]; then
    echo "NOT FINISHED — the code changed while it was being checked. Commit, push and run --final again."; exit 3
  fi
  node "$ROOT/scripts/lib/check-passes.mjs" record final "$FINAL_SHA"
  echo "FINAL PASS — commit ${FINAL_SHA:0:9} passed everything. A new commit needs a new final check."
  echo "   Not covered: Android beyond GitHub's own checks, marketplace worker."
elif [[ $FAILED -eq 0 ]]; then
  echo "OK — the working checks passed. Before merging: commit, push, open a draft PR, then verify.sh --final."
  [[ $RUN_FULL -eq 0 && ${#REL[@]} -eq 0 ]] && echo "   NOTE: no test ran. Nothing changed under desktop/."
  echo "   Not covered: Android (./gradlew test), marketplace worker."
else
  echo "$FAILED check(s) failed. After the fix, verify.sh --retry-failed repeats only what failed."
  # WHY: this is the one moment every session is guaranteed to see a failing
  # test, and running a script loads no path-scoped rule. Destin's standing
  # rule (2026-09-17): fix failing/flaky tests on sight, never file them.
  [[ " ${FAILED_KEYS[*]} " == *" tests "* ]] && echo "   A failing or flaky test is fixed now, even if it predates this change — not filed as a work item. See CLAUDE.md → Local build & test."
fi
exit $(( FAILED > 0 ? 1 : 0 ))
