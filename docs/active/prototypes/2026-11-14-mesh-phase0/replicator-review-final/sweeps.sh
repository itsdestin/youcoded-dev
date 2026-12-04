#!/bin/zsh
P=/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-final
# usage: sweeps.sh <scenario> <rec> <modes...>; each mode like "TEAR=0 POWER=0 FULL=1"
sc=$1; rec=$2; shift 2
for mode in "$@"; do
  env ${=mode} SCEN=$sc REC=$rec SAMPLE=${SAMPLE:-1} TMPD=/tmp/claude-1000 RF_INCLUDE=$P/c1-crash-sweep.test.ts TMO=5400 TAILN=100000 $P/run.sh c1 --disableConsoleIntercept 2>&1 | grep "^R10" | sed "s/^R10/RF/" >> $P/scratch/out/sweep-$sc-$rec.log
done
echo DONE >> $P/scratch/out/sweep-$sc-$rec.log
