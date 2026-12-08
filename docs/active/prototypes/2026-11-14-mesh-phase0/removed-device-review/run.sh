#!/usr/bin/env bash
# usage: run.sh <test file> ; runs the REPAIR checkout's vitest (read-only use) with this folder's config. One file at a time.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; DESK="${RD_DESKTOP:-/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/repair/desktop}"
cd "$DESK"
exec ./node_modules/.bin/vitest run --config "$HERE/vitest.config.ts" "$@"
