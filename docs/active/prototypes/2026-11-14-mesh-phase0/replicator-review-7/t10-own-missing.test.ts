// T10 (item 4): writer's own record ahead of its restored store, nobody holds the newer lines. Variants: HOST=0 plain; HOST=1 a hostile roster device sends page 0 of 5 of its heads and never the rest; FALSEHOLD=1 hostile claims to hold the lines (heads lie) but never serves.
import * as nodePath from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, snap, restore, down, type World } from './h7';
import { KIND_HEADS, headsBodyOf } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
import { randomBytes } from 'node:crypto';
import { chatGroup } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/ctx';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
const HOST = process.env.HOST === '1'; const FALSE = process.env.FALSEHOLD === '1';
describe('T10', () => {
  it('own newer lines missing', async () => {
    const names = ['A', 'B', 'C', ...(HOST || FALSE ? ['X'] : [])]; w = await repWorld(names, { discoveryMs: 600_000, bound: true }); const world = w;
    if (HOST || FALSE) world.devs.X.rep.stop();
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(1, 'one')); await world.settle(); await world.elapse(60_000, 10_000, true);
    const s0 = nodePath.join(world.dirs.A, '..', 't10-s0'); snap(world, 'A', s0, ['store']);
    for (const n of names.filter((x) => x !== 'A')) world.devs[n].carrier.setOnline(false);
    const r = await world.append('A', V, lineSet(2, 'two')); console.log('append while alone', r.result);
    world.hub.releaseThrough(chatGroup(world.setId, 'synthetic:chat-1'), 1_000_000);
    await down(world, 'A'); restore(world, 'A', s0, ['store']); await world.restart('A');
    for (const n of names.filter((x) => x !== 'A')) world.devs[n].carrier.setOnline(true);
    const lie = () => { if (HOST) world.devs.X.link.sendLive({ group: 'rep.live', kind: KIND_HEADS, body: headsBodyOf({ page: 0, of: 5, ask: false, heads: [] }) }); if (FALSE) world.devs.X.link.sendLive({ group: 'rep.live', kind: KIND_HEADS, body: headsBodyOf({ page: 0, of: 1, ask: false, heads: [{ version: V, lines: 3, hash: randomBytes(32), conversationHash: randomBytes(32), stamp: 1, state: 'ok' }] }) }); };
    console.log('after restart A lines', (await world.readAll('A', V)).length, 'status', JSON.stringify(await world.devs.A.rep.status(V)));
    for (let t = 0; t < 3600; t += 60) { lie(); await world.elapse(60_000, 20_000, true); if (t % 600 === 0) { const st: any = await world.devs.A.rep.status(V); console.log('t=' + t, st.state, String(st.reason).slice(0, 220)); } }
    for (const n of names) console.log('END', n, 'lines', (await world.readAll(n, V)).map((b) => b.toString().slice(24, 40)).join('|'));
    try { const r2 = await world.append('A', V, lineSet(1, 'three')); console.log('late append', r2.result); } catch (e) { console.log('late append refused:', (e as Error).message); }
  }, 600_000);
});
