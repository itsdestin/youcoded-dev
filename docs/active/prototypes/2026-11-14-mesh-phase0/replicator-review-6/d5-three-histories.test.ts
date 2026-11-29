// D5 (item 7): the writer restored TWICE to different points, each time while isolated, signs three histories; B holds one side, C another.
import * as nodePath from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, snap, restore, down, view, type World } from './h6';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('D5', () => {
  it('three histories of one writer', async () => {
    w = await repWorld(['A', 'B', 'C'], { discoveryMs: 600_000, bound: true }); const world = w; const acked: string[] = [];
    const say = async (tag: string, k: number, from = 0) => { const ls = lineSet(k, tag, from); const r = await world.append('A', V, ls); console.log(tag, r.result); if (r.result === 'saved') acked.push(...ls.map(String)); };
    const V = await createRoot(world, 'A');
    await say('base', 5); await world.settle(); await world.elapse(60_000, 10_000, true);
    const s1 = nodePath.join(world.dirs.A, '..', 'd5-s1'); snap(world, 'A', s1);
    await say('mid', 3, 5); await world.settle(); await world.elapse(60_000, 10_000, true);
    const s2 = nodePath.join(world.dirs.A, '..', 'd5-s2'); snap(world, 'A', s2);
    world.devs.C.carrier.setOnline(false); await say('late', 3, 8); await world.elapse(60_000, 10_000, true); // B holds 11, C holds 8
    for (const [snapDir, tag] of [[s1, 'X'], [s2, 'Y']] as const) {
      world.devs.B.carrier.setOnline(false); world.devs.C.carrier.setOnline(false);
      await down(world, 'A'); restore(world, 'A', snapDir); await world.restart('A', { graceful: false }); await world.elapse(120_000, 10_000, true);
      await say(tag, 4, 100);
      if (tag === 'X') { world.devs.C.carrier.setOnline(true); await world.elapse(120_000, 10_000, true); world.devs.C.carrier.setOnline(false); } // C meets the first new history only
    }
    for (const n of ['A', 'B', 'C']) world.devs[n].carrier.setOnline(true);
    await world.elapse(3_600_000, 15_000, true);
    const have = new Set<string>(); for (const n of ['A', 'B', 'C']) for (const v of world.devs[n].rep.versions()) for (const l of await world.readAll(n, v)) have.add(String(l));
    const miss = acked.filter((a) => !have.has(a)); console.log('ACKED', acked.length, 'LISTED-NOWHERE', miss.length);
    for (const n of ['A', 'B', 'C']) console.log(n, JSON.stringify(await view(world, n)));
    const r = await world.append('A', V, lineSet(1, 'post')).catch((e: Error) => ({ result: 'refused ' + e.message })); console.log('writer post', (r as any).result);
  }, 900_000);
});
