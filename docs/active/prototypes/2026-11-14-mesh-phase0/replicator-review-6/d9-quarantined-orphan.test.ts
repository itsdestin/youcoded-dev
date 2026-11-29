// D9 (item 1 / 6a): an orphan copy that the store has quarantined (set aside as damaged). Does recovery try it at every start, forever? what does the chat's status say?
import * as nodePath from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { createRoot, createFork, repWorld, lineSet, snap, restore, down, view, type World } from './h6';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('D9', () => {
  it('quarantined orphan', async () => {
    w = await repWorld(['A', 'B', 'H'], { discoveryMs: 600_000, bound: true }); const world = w;
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(5, 'real')); await world.settle(); await world.elapse(60_000, 10_000, true);
    const sA = nodePath.join(world.dirs.A, '..', 'd9-sA'); snap(world, 'A', sA);
    const F = await createFork(world, 'H', V, 3, 'fork:1'); await world.append('H', F, lineSet(4, 'FORGED', 3)); await world.elapse(120_000, 10_000, true);
    const lf = await world.local('A', F); const r = await world.devs.A.store.setAsideDamaged(lf).catch((e: Error) => 'ERR ' + e.message); console.log('setAsideDamaged', JSON.stringify(r));
    for (let k = 1; k <= 3; k++) {
      await down(world, 'A'); restore(world, 'A', sA, ['replicator']); await world.restart('A'); await world.elapse(300_000, 15_000, true);
      const st = await world.devs.A.rep.status(V); console.log(`start ${k}: A counters`, JSON.stringify(world.devs.A.rep.counters()), 'status V', st.state, st.reason, 'unlisted', (st as any).unlistedCopies);
      console.log('  A view', JSON.stringify(await view(world, 'A')).slice(0, 500));
    }
  }, 300_000);
});
