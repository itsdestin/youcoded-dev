#!/bin/zsh
# usage: ./run.sh <test-name-filter> [vitest args]   (env TMO, TAILN, R10_INCLUDE)
D=/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop
cd $D && HOME=/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-10/scratch/home VITE_CONFIG_NATIVE_IGNORE_WARNING=true timeout ${TMO:-580} node_modules/.bin/vitest run --config /home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-10/vitest.r10.config.ts "$@" 2>&1 | grep -v "^$" | tail -${TAILN:-60}
