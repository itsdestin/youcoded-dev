Review 5 harness (independent, read-only on the app checkout). Everything drives the REAL replicator through the project's in-memory world (tests/mesh/replicator-world.ts) as transport only; oracle and schedule generator are my own (fuzz5.test.ts, oracle.ts).
Imports use the absolute checkout path D=/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop. Needs node_modules (symlink to D/node_modules; never npm install).
Run a test:  ./run.sh <name-pattern> --disableConsoleIntercept      (vitest.r5.config.ts includes this folder's *.test.ts; 580 s timeout, TMO=<s> to change)
Directed tests (each prints its evidence):
  d1-orphan      second version orphaned by (replicator-folder restore of a peer) + (whole-profile restore of the writer): acknowledged lines listed by no device
  d2-standoff    seed-203433-class standoff: loud, bounded (frames per quiet hour), loses nothing
  d3-replay-loop hostile roster device: unsigned claim of more lines + replayed genuine batch makes an honest device ask/answer at full speed forever
  d4-push        writer's first saved line after a self-fork is not pushed (stale pushedThrough): peers say in-sync with fewer lines
  d5-cap         announcement cap across restart and across two hostile devices
  r4-*           review 4's repros re-run unchanged against d13a17f85
Random schedules:  SEED0=<n> NSEEDS=<k> NDEV=2|3 RBIAS=<0..1 restore bias> STEPS=<n> OUTF=<abs file> TRACE=<abs file> [DUMP=1] [PROBE=1] [CHAOS=0] ./run.sh fuzz5 --disableConsoleIntercept
  oracle: O1 acknowledged line held in a LISTED version somewhere (O1b: bytes still on disk but unlisted), O2 no duplicate, O3 healed: nothing faulted/stuck, writer can write, O4/O5 in-sync devices hold identical bytes and equal counts, O7 an hour of quiet changes neither disk nor counters.
  ops: append, snapshot of ANY device, restore of ANY device (whole / store / replicator / store+witness), restart (graceful / kill), offline/online, relay chaos (drop/dup/delay of live frames), time.
Mutation: mut/ is a COPY of src/main/mesh + tests/mesh (never the checkout); mutants5.json (35 textual mutants); MUTDIR=mut python3 mutate5.py ; results in out2/mut-log.txt
fixcheck/: another copy with ONE patch in receive.ts to show the suggested direction for d3 (d3fix.test.ts), not applied to the checkout.
