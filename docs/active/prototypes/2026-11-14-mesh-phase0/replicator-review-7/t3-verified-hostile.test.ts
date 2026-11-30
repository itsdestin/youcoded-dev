// T3: B holds hostile H's fork F (H's own signed points on disk). B loses only the ANNOUNCEMENT files of F. Recovery: does B mark H's forged lines "writer-verified"?
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { createRoot, createFork, repWorld, lineSet, down, viewAll, rec, type World } from './h7';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('T3', () => {
  it('writer-verified for another device lines', async () => {
    w = await repWorld(['A', 'B', 'H'], { discoveryMs: 600_000, bound: true }); const world = w;
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(6, 'real')); await world.settle(); await world.elapse(60_000, 10_000, true);
    const F = await createFork(world, 'H', V, 3, 'f0'); await world.append('H', F, lineSet(3, 'FORGED'));
    await world.elapse(300_000, 15_000, true);
    const Fh = F.toString('hex'); const bdir = nodePath.join(world.dirs.B, 'replicator');
    await down(world, 'B'); for (const d of ['intro', 'intro-copy']) fs.rmSync(nodePath.join(bdir, d, Fh), { force: true });
    console.log('heads file of F on B exists:', fs.existsSync(nodePath.join(bdir, 'heads', Fh + '.sh')));
    await world.restart('B'); await world.elapse(300_000, 15_000, true);
    for (const n of ['A', 'B']) { console.log(n, JSON.stringify(rec(world, n))); for (const v of world.devs[n].rep.versions()) { const st: any = await world.devs[n].rep.status(v); const d = world.devs[n].rep.describe(v)!; console.log('  ', v.toString('hex').slice(0, 8), 'writer', d.writer.toString('hex').slice(0, 4), st.state, JSON.stringify(st.recovered && st.recovered.origin), 'forgedLines', (await world.readAll(n, v)).filter((b) => b.toString().includes('FORGED')).length); } }
    console.log('ids A,B,H', world.ids.A.deviceId.toString('hex').slice(0,4), world.ids.B.deviceId.toString('hex').slice(0,4), world.ids.H.deviceId.toString('hex').slice(0,4));
  }, 300_000);
});
