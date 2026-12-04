#!/bin/zsh
# usage: sweepmode.sh <scen> <rec> <tear> <power> <full> <sample>
P=/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-10
env TEAR=$3 POWER=$4 FULL=$5 SCEN=$1 REC=$2 SAMPLE=$6 TMPD=/tmp/claude-1000/-home-destin-youcoded-dev/1d94ee8c-71e6-4c05-afdb-68b45dbe9211/scratchpad R10_INCLUDE=$P/c1-crash-sweep.test.ts TMO=5400 TAILN=100000 $P/run.sh c1 --disableConsoleIntercept 2>&1 | grep "^R10" >> $P/scratch/out/sweep-$1-$2.log
