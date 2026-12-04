#!/bin/zsh
P=/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-10
T="tests/mesh src/main/mesh/replicator"
python3 -c "import json;print('\n'.join(m['id'] for m in json.load(open('$P/mutants10.json'))))" > $P/scratch/mutids.txt
(echo BASE; cat $P/scratch/mutids.txt) | xargs -P ${PAR:-2} -I{} sh -c "python3 $P/mutate10.py {} $T >> $P/scratch/out/mutants.log 2>&1"
echo ALLDONE >> $P/scratch/out/mutants.log
