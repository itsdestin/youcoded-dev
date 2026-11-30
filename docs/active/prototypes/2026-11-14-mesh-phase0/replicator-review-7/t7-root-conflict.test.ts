// T7: honest-only. B recovers root copy as 'unverified' (replicator folder wiped), later loses only its announcement files; heads file now exists, so the same content verifies -> same root id, different token.
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, snap, restore, down, viewAll, rec, type World } from './h7';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('T7', () => {
  it('same root id, two tokens', async () => {
    w = await repWorld(['A', 'B', 'C'], { discoveryMs: 600_000, bound: true }); const world = w;
    const s0 = nodePath.join(world.dirs.A, '..', 't7-s0'); snap(world, 'B', s0, ['replicator']);
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(6, 'saved')); await world.settle(); await world.elapse(60_000, 10_000, true);
    await down(world, 'B'); restore(world, 'B', s0, ['replicator']); await world.restart('B'); await world.elapse(600_000, 15_000, true);
    console.log('--- after wipe #1'); await viewAll(world, ['B']); console.log('B recovered', JSON.stringify(rec(world, 'B')), 'heads files', fs.readdirSync(nodePath.join(world.dirs.B, 'replicator', 'heads')).length);
    await down(world, 'B'); for (const d of ['intro', 'intro-copy']) fs.rmSync(nodePath.join(world.dirs.B, 'replicator', d), { recursive: true, force: true }); await world.restart('B'); await world.elapse(600_000, 15_000, true);
    console.log('--- after intro loss #2'); for (const n of ['A', 'B', 'C']) { console.log(n); for (const v of world.devs[n].rep.versions()) { const st: any = await world.devs[n].rep.status(v); console.log('   ', v.toString('hex').slice(0, 8), st.state, st.reason, JSON.stringify(st.recovered?.origin)); } }
    console.log('B counters', JSON.stringify(world.devs.B.rep.counters()));
  }, 300_000);
});
