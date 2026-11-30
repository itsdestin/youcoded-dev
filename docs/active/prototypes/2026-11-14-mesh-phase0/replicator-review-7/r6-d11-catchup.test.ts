// D11 (item 2, opposite failure): an honest device that lost its store must catch up on N versions at once under the new answer limits (100/s, burst 250 per asking peer; 4 serve slots).
import * as nodePath from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { createRoot, createFork, repWorld, lineSet, snap, restore, down, type World } from './h7';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('D11', () => {
  it('catch up many versions', async () => {
    const N = Number(process.env.NVERS ?? 300);
    w = await repWorld(['A', 'C'], { discoveryMs: 600_000, bound: true }); const world = w;
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(4, 'base')); await world.settle();
    const sC = nodePath.join(world.dirs.C, '..', 'd11-sC'); snap(world, 'C', sC, ['store', 'witness']);
    const vs: Buffer[] = [V];
    for (let i = 0; i < N; i++) { const F = await createFork(world, 'A', V, 2, 'f' + i); await world.append('A', F, lineSet(2, 'v' + i, 2)); vs.push(F); if (i % 50 === 0) await world.settle(5000, 4, 2); }
    await world.elapse(300_000, 20_000, true);
    const want = async () => { let ok = 0; for (const v of vs) { const a = await world.heads('A', v); const c = await world.heads('C', v); if (c.lines === a.lines && a.lines > 0) ok++; } return ok; };
    console.log('before loss: C holds', await want(), 'of', vs.length);
    await down(world, 'C'); restore(world, 'C', sC, ['store', 'witness']); await world.restart('C');
    console.log('after loss: C holds', await want());
    for (let t = 0; t <= 1800; t += 60) { await world.elapse(60_000, 10_000, true); if (t % 120 === 0 || t < 300) console.log(`t+${t + 60}s C holds ${await want()} of ${vs.length}`); if ((await want()) === vs.length) { console.log('complete at t+' + (t + 60) + 's virtual'); break; } }
    const sts: Record<string, number> = {}; for (const v of vs) { const s = await world.devs.C.rep.status(v); const k = s.state + '(' + (s.reason ?? '') + ')'; sts[k] = (sts[k] ?? 0) + 1; }
    console.log('C statuses', JSON.stringify(sts)); console.log('C counters', JSON.stringify(world.devs.C.rep.counters())); console.log('A counters', JSON.stringify(world.devs.A.rep.counters())); console.log('worst frames at one instant', JSON.stringify(world.worstInstant()));
  }, 1_700_000);
});
