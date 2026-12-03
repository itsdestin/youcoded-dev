#!/bin/zsh
P=/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/replicator-review-9
T="tests/mesh/replicator-review6.test.ts tests/mesh/replicator-unlisted.test.ts tests/mesh/replicator-catchup.test.ts tests/mesh/replicator-review5.test.ts tests/mesh/relay-limits.test.ts tests/mesh/link.test.ts tests/d1-ownrecord-replay.test.ts tests/d5-record-never-lowered.test.ts tests/d2-crash-before-record.test.ts"
cat $P/scratch/mutids.txt | xargs -P 3 -I{} sh -c "python3 $P/mutate9.py {} $T >> $P/scratch/out/mutants.log 2>&1"
echo ALLDONE >> $P/scratch/out/mutants.log
