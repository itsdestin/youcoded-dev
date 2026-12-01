#!/bin/zsh
P=/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-8
T=$(cat $P/scratch/tests.txt)
cat $P/scratch/mutids.txt | xargs -P 5 -I{} sh -c "python3 $P/mutate8.py {} $T >> $P/scratch/out/mutants.log 2>&1"
echo ALLDONE >> $P/scratch/out/mutants.log
