#!/usr/bin/env bash
# usage: run.sh [test file]   Runs the INTEGRATE checkout's vitest (read-only use) with this folder's config. Cleans its sandbox dirs afterwards.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; DESK="${PR_DESKTOP:-/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/integrate/desktop}"
cd "$DESK"
set +e; ./node_modules/.bin/vitest run --config "$HERE/vitest.config.ts" "$@"; rc=$?
rm -rf "${TMPDIR:-/tmp}"/pr-review-home-* "${TMPDIR:-/tmp}"/pr-review-vite-cache-* "${TMPDIR:-/tmp}"/pr-world-* "${TMPDIR:-/tmp}"/pr-paths-*
exit $rc
