// D6: every device's replicator folder is lost (stores intact): the chat's ROOT announcement is gone everywhere. Does any device list the chat / its lines? Is it visible anywhere a user sees?
import * as nodePath from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, snap, restore, down, view, type World } from './h6';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('D6', () => {
  it('root announcement gone from every device', async () => {
    w = await repWorld(['A', 'B'], { discoveryMs: 600_000, bound: true }); const world = w;
    const sA = nodePath.join(world.dirs.A, '..', 'd6-sA'); const sB = nodePath.join(world.dirs.B, '..', 'd6-sB'); snap(world, 'A', sA, ['replicator']); snap(world, 'B', sB, ['replicator']);
    const V = await createRoot(world, 'A'); const r = await world.append('A', V, lineSet(6, 'saved-by-user')); console.log('append', r.result); await world.settle(); await world.elapse(60_000, 10_000, true);
    for (const n of ['A', 'B']) { await down(world, n); restore(world, n, n === 'A' ? sA : sB, ['replicator']); await world.restart(n); }
    await world.elapse(600_000, 15_000, true);
    for (const n of ['A', 'B']) console.log(n, 'versions listed', world.devs[n].rep.versions().length, 'counters', JSON.stringify(world.devs[n].rep.counters()));
    console.log('store versions on A', (await world.devs.A.store.listVersions()).length, 'lines', (await world.devs.A.store.listVersions()).map((x) => x.head?.lines));
  }, 300_000);
});
