// T6 (item 3): honest catch-up time of a late joiner D from its only serving peer A while k hostile roster devices flood wants (never ack). Hostile replicators are stopped (pure frame sources).
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, type World } from './h7';
import { KIND_WANT, wantBodyOf } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
const K = Number(process.env.KV ?? 12); const NHOST = Number(process.env.NHOST ?? 2);
describe('T6', () => {
  it('fair serving ' + NHOST, async () => {
    const hn = Array.from({ length: NHOST }, (_, i) => 'X' + i); const names = ['A', 'D', ...hn];
    w = await repWorld(names, { discoveryMs: 600_000, bound: true }); const world = w;
    world.devs.D.carrier.setOnline(false); for (const h of hn) world.devs[h].rep.stop();
    const vs: Buffer[] = []; for (let i = 0; i < K; i++) { const V = await createRoot(world, 'A', 'synthetic:chat-' + i); await world.append('A', V, lineSet(Number(process.env.NL ?? 30), 'c' + i)); vs.push(V); }
    await world.elapse(30_000, 10_000, true);
    const z = (await world.devs.A.store.hashAt(await world.local('A', vs[0]), 0, 0)) as string;
    const flood = () => { for (const h of hn) for (const V of vs) world.devs[h].link.sendLive({ group: 'rep.live', kind: KIND_WANT, to: world.ids.A.deviceId, body: wantBodyOf({ version: V, haveLines: 0, haveHash: Buffer.from(z, 'hex'), through: null, intro: false, round: 0, cover: null }) }); };
    world.devs.D.carrier.setOnline(true);
    const t0 = world.clock.now(); let done = -1; const total = K * Number(process.env.NL ?? 30);
    for (let t = 0; t < Number(process.env.LIMIT ?? 3600); t += 10) {
      if (NHOST) flood(); await world.elapse(10_000, 5_000, true);
      let have = 0; for (const V of vs) have += (await world.readAll('D', V)).length;
      if (have >= total) { done = t + 10; break; }
    }
    const c = world.devs.A.rep.counters();
    console.log('RESULT hostile=' + NHOST + ' K=' + K + ' D complete after virtual s:', done, 'A counters', JSON.stringify(Object.fromEntries(Object.entries(c).filter(([k]) => /serve|want|queue/.test(k)))));
  }, 900_000);
});
