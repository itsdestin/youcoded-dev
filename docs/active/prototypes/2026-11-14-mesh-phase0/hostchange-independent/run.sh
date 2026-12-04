#!/bin/zsh
# usage: HC_FROM=1 HC_TO=500 ./run.sh [file filter]
mkdir -p /tmp/claude-1000
cd /home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop && VITE_CONFIG_NATIVE_IGNORE_WARNING=true timeout ${TMO:-900} node_modules/.bin/vitest run --config /home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/hostchange-independent/vitest.hc.config.ts "$@" 2>&1 | grep -v "^$" | tail -${TAILN:-40}
