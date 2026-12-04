#!/bin/zsh
# usage: ./run.sh <filter> [vitest args]  (env TMO, TAILN, RF_INCLUDE)
mkdir -p /tmp/claude-1000
cd /home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop && VITE_CONFIG_NATIVE_IGNORE_WARNING=true timeout ${TMO:-580} node_modules/.bin/vitest run --config /home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-final/vitest.final.config.ts "$@" 2>&1 | grep -v "^$" | tail -${TAILN:-60}
