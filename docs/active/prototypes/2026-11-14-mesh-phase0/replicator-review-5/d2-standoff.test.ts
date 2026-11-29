// D2: standoff (builder seed 203433 class), own construction. Loud? bounded? loses nothing?
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { repWorld, wireId, lineSet, type World } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/tests/mesh/replicator-world';
import { allLines } from './oracle';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
const KS = ['store', 'replicator', 'witness'];
const down = async (world: World, n: string) => { await world.devs[n].rep.idle(); world.devs[n].rep.stop(); world.devs[n].link.stop(); await world.devs[n].store.close(); };
const snap = (world: World, n: string, to: string, kinds = KS) => { fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true }); for (const k of kinds) if (fs.existsSync(nodePath.join(world.dirs[n], k))) fs.cpSync(nodePath.join(world.dirs[n], k), nodePath.join(to, k), { recursive: true }); };
const restore = (world: World, n: string, from: string, kinds = KS) => { for (const k of kinds) { fs.rmSync(nodePath.join(world.dirs[n], k), { recursive: true, force: true }); if (fs.existsSync(nodePath.join(from, k))) fs.cpSync(nodePath.join(from, k), nodePath.join(world.dirs[n], k), { recursive: true }); }
  const lp = nodePath.join(world.dirs[n], 'store', 'LOCK'); if (fs.existsSync(lp)) fs.writeFileSync(lp, JSON.stringify({ ...JSON.parse(fs.readFileSync(lp, 'utf8')), pid: 2147483646, start: 'dead' })); };
describe('D2 standoff', () => {
  it('bounded, loud, loses nothing', async () => {
    w = await repWorld(['A', 'B'], { discoveryMs: 600_000 }); const world = w; const V = wireId('d2'); const acked: string[] = [];
    const say = async (ls: Buffer[]) => { const r = await world.append('A', V, ls); expect(['saved', 'already-saved']).toContain(r.result); acked.push(...ls.map(String)); };
    await world.create('A', V); await say(lineSet(5, 'old')); await world.settle();
    const sA = nodePath.join(world.dirs.A, '..', 'd2-sA'); const sBr = nodePath.join(world.dirs.B, '..', 'd2-sBr');
    snap(world, 'A', sA); snap(world, 'B', sBr, ['replicator']);
    await say(lineSet(3, 'mid', 5)); await world.settle();
    world.devs.B.carrier.setOnline(false);
    await down(world, 'B'); restore(world, 'B', sBr, ['replicator']); await world.restart('B'); world.devs.B.carrier.setOnline(false);
    await down(world, 'A'); restore(world, 'A', sA); await world.restart('A'); await world.elapse(8_000, 1_000, true);
    await say(lineSet(4, 'NEW', 5));
    world.devs.B.carrier.setOnline(true);
    await world.elapse(900_000, 15_000, true);
    const c0 = { A: world.devs.A.rep.counters(), B: world.devs.B.rep.counters() };
    const p0 = world.devs.A.carrier.passed + world.devs.B.carrier.passed;
    await world.elapse(3_600_000, 30_000, true);
    const p1 = world.devs.A.carrier.passed + world.devs.B.carrier.passed;
    console.log('FRAMES in one quiet hour', p1 - p0);
    const have = new Set<string>(); for (const ls of (await allLines(world)).values()) for (const l of ls) have.add(l);
    console.log('listed-nowhere', acked.filter((a) => !have.has(a)).length, 'of', acked.length);
    for (const n of ['A', 'B']) for (const v of world.devs[n].rep.versions()) { const st = await world.devs[n].rep.status(v); console.log(n, v.toString('hex').slice(0, 8), st.state, st.reason, (await world.readAll(n, v)).length); }
    console.log('A counters', JSON.stringify(world.devs.A.rep.counters())); console.log('B counters', JSON.stringify(world.devs.B.rep.counters()));
    let r: string; try { r = (await world.append('A', V, lineSet(1, 'post'))).result; } catch (e) { r = 'REFUSED ' + (e as Error).message; } console.log('writer append now:', r);
  }, 900_000);
});
