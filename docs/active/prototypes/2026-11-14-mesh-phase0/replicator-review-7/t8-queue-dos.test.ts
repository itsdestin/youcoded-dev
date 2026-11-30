// T8 (item 3): 8 hostile roster devices fill the serve queue (512 each, 4096 in all) with wants for DISTINCT versions; can an honest device D still get a NEW chat from A?
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, type World } from './h7';
import { KIND_WANT, wantBodyOf } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
const K = Number(process.env.KV ?? 520); const NHOST = Number(process.env.NHOST ?? 8);
describe('T8', () => {
  it('queue dos ' + NHOST, async () => {
    const hn = Array.from({ length: NHOST }, (_, i) => 'X' + i); const names = ['A', 'D', ...hn];
    w = await repWorld(names, { discoveryMs: 600_000, bound: true }); const world = w;
    for (const h of hn) world.devs[h].rep.stop();
    const vs: Buffer[] = []; for (let i = 0; i < K; i++) { const V = await createRoot(world, 'A', 'synthetic:chat-' + i); await world.append('A', V, lineSet(1, 'c' + i)); vs.push(V); if (i % 100 === 99) await world.elapse(20_000, 10_000, true); }
    await world.elapse(1_800_000, 60_000, true);
    let d0 = 0; for (const V of vs) d0 += (await world.readAll('D', V)).length; console.log('D has', d0, 'of', K, 'before flood');
    const z = (await world.devs.A.store.hashAt(await world.local('A', vs[0]), 0, 0)) as string;
    let rot = 0; const flood = () => { for (const h of hn) for (let j = 0; j < Number(process.env.PERTICK ?? 100); j++) { const V = vs[(rot++) % vs.length]; world.devs[h].link.sendLive({ group: 'rep.live', kind: KIND_WANT, to: world.ids.A.deviceId, body: wantBodyOf({ version: V, haveLines: 0, haveHash: Buffer.from(z, 'hex'), through: null, intro: false, round: 0, cover: null }) }); } };
    let Z: Buffer | null = null; let done = -1; const T = Number(process.env.LIMIT ?? 300);
    for (let t = 0; t < T; t++) {
      flood(); await world.elapse(1000, 1000, true);
      if (t === 20) { Z = await createRoot(world, 'A', 'synthetic:chat-NEW'); await world.append('A', Z, lineSet(5, 'new')); }
      if (Z && done < 0 && (await world.readAll('D', Z)).length >= 5) { done = t - 20; }
      if (t % 50 === 0) console.log('t=' + t, 'A counters', JSON.stringify(Object.fromEntries(Object.entries(world.devs.A.rep.counters()).filter(([k]) => /serve|queue/.test(k)))), 'Z at D', Z ? (await world.readAll('D', Z)).length : '-');
    }
    const stD: any = Z && world.devs.D.rep.describe(Z) ? await world.devs.D.rep.status(Z!) : null;
    console.log('RESULT hostile=' + NHOST + ' NEW chat reached D after virtual s since created:', done, 'D status', stD && stD.state + '/' + stD.reason, 'A counters', JSON.stringify(Object.fromEntries(Object.entries(world.devs.A.rep.counters()).filter(([k]) => /serve|want|queue/.test(k)))), 'D counters', JSON.stringify(Object.fromEntries(Object.entries(world.devs.D.rep.counters()).filter(([k]) => /unavail|stall|stuck|pull/.test(k)))));
  }, 1_800_000);
});
