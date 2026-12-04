#!/bin/zsh
# usage: ./run.sh [vitest filter args]   (runs the checkout's vitest from its desktop/, with this folder's config)
cd /home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/storage/desktop && VITE_CONFIG_NATIVE_IGNORE_WARNING=true timeout ${TMO:-1200} node_modules/.bin/vitest run --config /home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/storage-policy-review/vitest.config.ts "$@" 2>&1 | grep -v "^$" | tail -${TAILN:-60}
