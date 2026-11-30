// T11 (item 1): can the "recovered version holds other lines than the copy" refusal (N12) be reached? B recovers root R (6 lines), B (its writer) appends 2 more to R, B's replicator folder is wiped again.
import * as nodePath from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, snap, restore, down, viewAll, rec, type World } from './h7';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('T11', () => {
  it('reach N12', async () => {
    w = await repWorld(['A', 'B', 'C'], { discoveryMs: 600_000, bound: true }); const world = w;
    const s0 = nodePath.join(world.dirs.A, '..', 't11-s0'); snap(world, 'B', s0, ['replicator']);
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(6, 'saved')); await world.settle(); await world.elapse(60_000, 10_000, true);
    await down(world, 'B'); restore(world, 'B', s0, ['replicator']); await world.restart('B'); await world.elapse(600_000, 15_000, true);
    const R = world.devs.B.rep.versions().find((v) => (world.devs.B.rep as any).recoveredVersions().some((x: any) => x.version.equals(v)))!;
    const r = await world.append('B', R, lineSet(2, 'bnew')); console.log('B appends to its recovered chat:', r.result); await world.elapse(300_000, 15_000, true);
    for (let k = 1; k <= 3; k++) {
      await down(world, 'B'); restore(world, 'B', s0, ['replicator']); await world.restart('B'); await world.elapse(900_000, 15_000, true);
      console.log('--- wipe', k, 'B counters', JSON.stringify(Object.fromEntries(Object.entries(world.devs.B.rep.counters()).filter(([x]) => /orphan|recover/.test(x)))));
      await viewAll(world, ['B']);
    }
  }, 300_000);
});
