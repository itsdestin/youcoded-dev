#!/bin/zsh
# usage: bg.sh <tag> <seed0> <chunks> <chunk size>  (env: NH NHOST HOSTILE RBIAS STEPS)
P=/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-10
tag=$1; s0=$2; chunks=$3; sz=$4
for ((i=0;i<chunks;i++)); do
  SEED0=$((s0+i*sz)) NSEEDS=$sz OUTF=$P/scratch/out/$tag.txt R10_INCLUDE=$P/fuzz10.test.ts TMO=3000 TAILN=3 $P/run.sh fuzz10 --disableConsoleIntercept >> $P/scratch/out/$tag.log 2>&1
done
echo DONE >> $P/scratch/out/$tag.txt
