#!/bin/zsh
P=/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-10
NH=4 NHOST=3 RBIAS=0.3 STEPS=22 SEED0=200274 NSEEDS=1 OUTF=$P/scratch/out/rerun.txt R10_INCLUDE=$P/fuzz10.test.ts TMO=900 TAILN=3 $P/run.sh fuzz10 --disableConsoleIntercept >> $P/scratch/out/rerun.log 2>&1
RECGARBAGE=1 NH=3 NHOST=2 RBIAS=0.3 STEPS=22 SEED0=400071 NSEEDS=1 OUTF=$P/scratch/out/rerun.txt R10_INCLUDE=$P/fuzz10.test.ts TMO=900 TAILN=3 $P/run.sh fuzz10 --disableConsoleIntercept >> $P/scratch/out/rerun.log 2>&1
NH=3 NHOST=1 RBIAS=0.15 STEPS=18 SEED0=300209 NSEEDS=1 OUTF=$P/scratch/out/rerun.txt R10_INCLUDE=$P/fuzz10.test.ts TMO=900 TAILN=3 $P/run.sh fuzz10 --disableConsoleIntercept >> $P/scratch/out/rerun.log 2>&1
echo DONE >> $P/scratch/out/rerun.txt
