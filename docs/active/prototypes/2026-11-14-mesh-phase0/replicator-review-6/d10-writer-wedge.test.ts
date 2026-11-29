// D10 (fuzz seeds 6017/6030/6043 class, minimal): the writer's STORE (+witness) is put back to an older state while its replicator folder is not, and no other device ever received the last lines.
// The last lines are truly gone (everything that held them was put back), the writer's own record still says it signed them. Can the user ever chat again?
import * as nodePath from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, snap, restore, down, view, type World } from './h6';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('D10', () => {
  it('writer behind its own signed head, nobody holds the lines', async () => {
    w = await repWorld(['A', 'B'], { discoveryMs: 600_000, bound: true }); const world = w;
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(5, 'base')); await world.settle(); await world.elapse(60_000, 10_000, true);
    const sA = nodePath.join(world.dirs.A, '..', 'd10-sA'); snap(world, 'A', sA, ['store', 'witness']); const sB = nodePath.join(world.dirs.B, '..', 'd10-sB'); snap(world, 'B', sB, ['store', 'witness']);
    world.devs.B.carrier.setOnline(false);
    const r = await world.append('A', V, lineSet(3, 'only-on-A', 5)); console.log('3 more lines while B is away:', r.result);
    await down(world, 'A'); restore(world, 'A', sA, ['store', 'witness']); await world.restart('A', { graceful: false });
    await down(world, 'B'); restore(world, 'B', sB, ['store', 'witness']); await world.restart('B', { graceful: false }); // the only other holder is put back too
    world.hub.stored.splice(0); // the relay's copy of the undelivered frames is gone too (it keeps them only a while)
    world.devs.B.carrier.setOnline(true);
    for (const t of [60, 600, 3600, 6 * 3600]) { await world.elapse(t === 60 ? 60_000 : t === 600 ? 540_000 : t === 3600 ? 3_000_000 : 18_000_000, 60_000, true);
      const st = await world.devs.A.rep.status(V); const ap = await world.append('A', V, lineSet(1, 'try' + t)).catch((e: Error) => ({ result: 'THROWS ' + e.message })); console.log(`t+${t}s A status ${st.state}(${st.reason}) lines ${st.lines}; append -> ${(ap as any).result}; B status ${(await world.devs.B.rep.status(V)).state}`); }
    console.log('A counters', JSON.stringify(world.devs.A.rep.counters()));
  }, 600_000);
});
