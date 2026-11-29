// D7 (item 4): the move into a second version fails (disk full) -> backoff, named status, writes refused by name; then space is freed: how long until it recovers? Does a restart reset it?
import * as nodePath from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, snap, restore, down, view, type World } from './h6';
import { FaultFs } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/fault-fs';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('D7', () => {
  it('self-fork move fails, backs off, clears', async () => {
    w = await repWorld(['A', 'B'], { discoveryMs: 600_000, bound: true }); const world = w;
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(5, 'old')); await world.settle(); await world.elapse(30_000, 10_000, true);
    const sA = nodePath.join(world.dirs.A, '..', 'd7-sA'); snap(world, 'A', sA);
    await world.append('A', V, lineSet(3, 'mid', 5)); await world.settle(); await world.elapse(30_000, 10_000, true);
    world.devs.B.carrier.setOnline(false);
    await down(world, 'A'); restore(world, 'A', sA);
    const ffs = new FaultFs(0, { tear: true, enospcFrom: 1e9 });
    await world.restart('A', { graceful: false, fs: ffs as any }); await world.elapse(120_000, 10_000, true);
    const r = await world.append('A', V, lineSet(4, 'NEW', 5)); console.log('new lines while alone:', r.result);
    (ffs as any).opts.enospcFrom = (ffs as any).allocs + 1; // disk is now full
    world.devs.B.carrier.setOnline(true);
    const row = async (t: string) => { const st = await world.devs.A.rep.status(V); const ap = await world.append('A', V, lineSet(1, 'probe' + t)).catch((e: Error) => ({ result: 'THROWS ' + e.message.slice(0, 50) })); console.log(t, 'status', st.state, (st.reason ?? '').slice(0, 90), '| append ->', (ap as any).result, '| retries', world.devs.A.rep.counters()['self-fork-retry'] ?? 0); };
    for (let t = 0; t <= 5400; t += 300) { if (t === 0 || t % 600 === 0) await row('t+' + t + 's'); await world.elapse(300_000, 30_000, true); }
    // free the disk
    delete (ffs as any).opts.enospcFrom; console.log('--- disk freed'); (ffs as any).opts.enospcFrom = undefined;
    for (let t = 0; t <= 3600; t += 120) { await row('freed+' + t + 's'); await world.elapse(120_000, 30_000, true); if ((await world.devs.A.rep.status(V)).state === 'in-sync') { console.log('recovered at freed+' + t); break; } }
  }, 900_000);
});
