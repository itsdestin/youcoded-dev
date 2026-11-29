// D1 (item 1): hostile H forks chat V with forged lines; A and B copy it; A's replicator folder is wiped; A recovers it.
// Question: how do the forged lines look to B after A's recovery? how many versions/copies after repeated wipes?
import * as nodePath from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createRoot, createFork, repWorld, wireId, lineSet, deriveForkId, snap, restore, down, view, dirSize, countDirs, type World } from './h6';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('D1', () => {
  it('forged lines of a hostile fork come back as a version written by an honest device', async () => {
    w = await repWorld(['A', 'B', 'H'], { discoveryMs: 600_000, bound: true }); const world = w; const V = await createRoot(world, 'A');
     await world.append('A', V, lineSet(5, 'real')); await world.settle(); await world.elapse(60_000, 10_000, true);
    const sA = nodePath.join(world.dirs.A, '..', 'd6-sA'); snap(world, 'A', sA); // A before the forged version exists
    const p = 3; const F = await createFork(world, 'H', V, p, 'fork:1');
    const r = await world.append('H', F, lineSet(4, 'FORGED', 3)); console.log('H append', r.result);
    await world.elapse(120_000, 10_000, true);
    console.log('before wipe A', JSON.stringify(await view(world, 'A'))); console.log('before wipe B', JSON.stringify(await view(world, 'B')));
    for (let k = 1; k <= Number(process.env.WIPES ?? 3); k++) {
      await down(world, 'A'); restore(world, 'A', sA, ['replicator']); await world.restart('A'); // replicator folder put back to before F
      await world.elapse(300_000, 15_000, true);
      console.log(`after wipe ${k} A counters`, JSON.stringify(world.devs.A.rep.counters()));
      console.log(`after wipe ${k} A`, JSON.stringify(await view(world, 'A'))); console.log(`after wipe ${k} B`, JSON.stringify(await view(world, 'B')));
      console.log(`A store dirs ${countDirs(nodePath.join(world.dirs.A, 'store'))} bytes ${dirSize(nodePath.join(world.dirs.A, 'store'))}`);
    }
  }, 600_000);
});
