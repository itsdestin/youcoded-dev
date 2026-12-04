#!/bin/zsh
P=/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-10
# usage: sweeps.sh <scenario> <rec> ; runs kill, tear, power(+tear), full
sc=$1; rec=${2:-same}
for mode in "TEAR=0 POWER=0 FULL=0" "TEAR=1 POWER=0 FULL=0" "TEAR=0 POWER=1 FULL=0" "TEAR=1 POWER=1 FULL=0" "TEAR=0 POWER=0 FULL=1" "TEAR=1 POWER=0 FULL=1"; do
  env ${=mode} SCEN=$sc REC=$rec SAMPLE=${SAMPLE:-1} TMPD=/tmp/claude-1000/-home-destin-youcoded-dev/1d94ee8c-71e6-4c05-afdb-68b45dbe9211/scratchpad R10_INCLUDE=$P/c1-crash-sweep.test.ts TMO=3000 TAILN=100000 $P/run.sh c1 --disableConsoleIntercept 2>&1 | grep "^R10" >> $P/scratch/out/sweep-$sc-$rec.log
done
echo DONE >> $P/scratch/out/sweep-$sc-$rec.log
