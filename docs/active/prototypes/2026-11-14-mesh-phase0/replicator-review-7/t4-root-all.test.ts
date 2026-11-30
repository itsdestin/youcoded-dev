// T4: every device's replicator folder lost, stores intact; B holds a PREFIX (4 of 6 lines), A and C all 6, (C optional identical). How many chats? Is the short one misleading? Then more wipes, then new appends.
import * as nodePath from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, snap, restore, down, viewAll, rec, type World } from './h7';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('T4', () => {
  it('all folders lost', async () => {
    const names = (process.env.NAMES ?? 'A,B,C').split(','); w = await repWorld(names, { discoveryMs: 600_000, bound: true }); const world = w;
    const snaps: Record<string, string> = {}; for (const n of names) { snaps[n] = nodePath.join(world.dirs.A, '..', 't4-s-' + n); snap(world, n, snaps[n], ['replicator']); }
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(4, 'saved')); await world.settle(); await world.elapse(60_000, 10_000, true);
    if (process.env.PREFIX !== '0') { world.devs.B.carrier.setOnline(false); await world.append('A', V, lineSet(2, 'late')); await world.elapse(60_000, 10_000, true); }
    await world.append('A', V, lineSet(0, 'x')).catch(() => 0);
    for (const n of names) console.log(n, 'lines', (await world.readAll(n, V)).length);
    for (let k = 0; k < Number(process.env.WIPES ?? 1); k++) {
      for (const n of names) { await down(world, n); restore(world, n, snaps[n], ['replicator']); }
      for (const n of names) await world.restart(n);
      for (const n of names) world.devs[n].carrier.setOnline(true);
      await world.elapse(900_000, 15_000, true);
      console.log('--- after wipe', k + 1); for (const n of names) { const v = world.devs[n].rep.versions(); console.log(n, 'versions', v.length, 'sizes', JSON.stringify(await Promise.all(v.map(async (x) => (await world.readAll(n, x)).length))), 'counters', JSON.stringify(Object.fromEntries(Object.entries(world.devs[n].rep.counters()).filter(([k]) => /orphan|recover/.test(k))))); }
    }
    await viewAll(world, [names[0]]);
  }, 300_000);
});
