// T1: ONE device loses its replicator folder (store intact), peers fine. Root copy on that device = orphan at start before peers re-teach. Duplicate chat?
import * as nodePath from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, snap, restore, down, viewAll, rec, type World } from './h7';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('T1', () => {
  it('single device replicator wipe', async () => {
    w = await repWorld(['A', 'B', 'C'], { discoveryMs: 600_000, bound: true }); const world = w;
    const victim = process.env.VICTIM ?? 'B';
    const s0 = nodePath.join(world.dirs.A, '..', 't1-s0'); snap(world, victim, s0, ['replicator']);
    const V = await createRoot(world, 'A'); const r = await world.append('A', V, lineSet(6, 'saved')); console.log('append', r.result); await world.settle(); await world.elapse(60_000, 10_000, true);
    await viewAll(world, ['A', 'B', 'C']);
    for (let k = 0; k < Number(process.env.WIPES ?? 1); k++) {
      await down(world, victim); restore(world, victim, s0, ['replicator']); await world.restart(victim);
      await world.elapse(600_000, 15_000, true);
      console.log('--- after wipe', k + 1);
      await viewAll(world, ['A', 'B', 'C']); console.log('recovered on A/B/C', JSON.stringify([rec(world, 'A'), rec(world, 'B'), rec(world, 'C')]));
    }
    const r2 = await world.append('A', V, lineSet(2, 'more')); console.log('append2', r2.result); await world.elapse(300_000, 15_000, true); await viewAll(world, ['A', 'B', 'C']);
  }, 300_000);
});
