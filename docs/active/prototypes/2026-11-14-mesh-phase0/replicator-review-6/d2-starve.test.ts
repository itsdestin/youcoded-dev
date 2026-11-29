// D2 (item 2): two hostile roster devices each hold the 2 serve slots per peer (MAX_SESSIONS = 4 for the whole device) by asking and never acknowledging.
// Does a third, honest, empty device C ever catch up from the writer A? (B offline so A is the only holder.)
import { afterEach, describe, expect, it } from 'vitest';
import * as nodePath from 'node:path';
import { createRoot, createFork, repWorld, lineSet, snap, restore, down, type World } from './h6';
import { GROUP_LIVE, KIND_WANT, wantBodyOf } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('D2', () => {
  it('two hostile devices hold every serve slot of the writer; honest C catches up?', async () => {
    w = await repWorld(['A', 'C', 'H1', 'H2'], { discoveryMs: 600_000, bound: true }); const world = w;
    
    const V = await createRoot(world, 'A'); await world.settle(); const sC = nodePath.join(world.dirs.C, '..', 'd2-sC'); snap(world, 'C', sC, ['store', 'witness']); await world.append('A', V, lineSet(200, 'real'));
    const F = await createFork(world, 'A', V, 100, 'second'); await world.append('A', F, lineSet(50, 'second', 100));
    const F2 = await createFork(world, 'A', V, 50, 'third'); await world.append('A', F2, lineSet(50, 'third', 50));
    await world.settle();
    world.devs.H1.rep.stop(); world.devs.H2.rep.stop();
    for (const h of ['H1', 'H2']) world.devs[h].carrier.setOnline(true);
    const lv = await world.local('A', V); const h0 = (await world.devs.A.store.hashAt(lv, 0, 0)) as string;
    const flood = (h: string, vs: Buffer[]) => { for (const v of vs) world.devs[h].link.sendLive({ group: GROUP_LIVE, kind: KIND_WANT, to: world.ids.A.deviceId, body: wantBodyOf({ version: v, haveLines: 0, haveHash: Buffer.from(h0, 'hex'), through: null, intro: false, round: 0, cover: null }) } as any); };
    const hostileRound = async () => { flood('H1', [V, F]); flood('H2', [V, F2]); await world.settle(10_000, 4, 3); };
    await hostileRound();
    console.log('A counters after hostile round', JSON.stringify(world.devs.A.rep.counters()));
    await down(world, 'C'); restore(world, 'C', sC, ['store', 'witness']); await world.restart('C'); console.log('C lines right after losing its store', (await world.heads('C', V)).lines);
    for (let t = 0; t < 3600; t += 10) { await world.clock.advance(10_000); await hostileRound(); }
    const st = await world.devs.C.rep.status(V);
    const cl = await world.heads('C', V);
    console.log('C after 1h: lines', cl.lines, 'of 200 (fork 150, fork 100); status', st.state, st.reason); console.log('C counters', JSON.stringify(world.devs.C.rep.counters())); console.log('A counters', JSON.stringify(world.devs.A.rep.counters()));
    // control: stop the hostile flood, does C then complete?
    await world.elapse(300_000, 10_000, true); console.log('C after flood stops + 5 min: lines', (await world.heads('C', V)).lines);
  }, 900_000);
});
