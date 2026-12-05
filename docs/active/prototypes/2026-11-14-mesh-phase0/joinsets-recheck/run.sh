#!/usr/bin/env bash
# usage: run.sh <test file or pattern> ; runs the integrate checkout's vitest (read-only use) with this folder's config.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; DESK="${JS_DESKTOP:-/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/integrate/desktop}"
cd "$DESK"
exec ./node_modules/.bin/vitest run --config "$HERE/vitest.config.ts" "$@"
