#!/bin/zsh
# usage: bg.sh <tag> <seed0> <n> <hostile 0|1> <rbias> [steps]
P=/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-6
cd $P && SEED0=$2 NSEEDS=$3 HOSTILE=$4 RBIAS=$5 STEPS=${6:-18} OUTF=$P/scratch/out/$1.txt TRACE=$P/scratch/out/$1.trace TMO=${TMO:-7000} ./run.sh fuzz6 --disableConsoleIntercept > $P/scratch/out/$1.log 2>&1
