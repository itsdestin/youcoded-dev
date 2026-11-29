// D1: orphaned second version (builder's seed 202277 class), deterministic. Is an acknowledged line shown by NO device afterwards, and is it said anywhere a user sees?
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
describe('D1 orphan', () => {
  it('acknowledged lines of a second version that no device lists', async () => {
    w = await repWorld(['A', 'B'], { discoveryMs: 600_000 }); const world = w; const V = wireId('d1'); const acked: string[] = [];
    const say = async (ls: Buffer[]) => { const r = await world.append('A', V, ls); expect(['saved', 'already-saved']).toContain(r.result); acked.push(...ls.map(String)); };
    await world.create('A', V); await say(lineSet(5, 'old')); await world.settle();
    const sA = nodePath.join(world.dirs.A, '..', 'd1-sA'); const sB = nodePath.join(world.dirs.B, '..', 'd1-sB');
    snap(world, 'A', sA); snap(world, 'B', sB, ['replicator']);
    await say(lineSet(3, 'mid', 5)); await world.settle();
    world.devs.B.carrier.setOnline(false);
    await down(world, 'A'); restore(world, 'A', sA); await world.restart('A'); await world.elapse(8_000, 1_000, true);
    await say(lineSet(4, 'NEW', 5));           // acknowledged after the rollback
    world.devs.B.carrier.setOnline(true);
    await world.elapse(300_000, 10_000, true);
    console.log('after first meet: selfForks on A', world.devs.A.rep.selfForks().length, 'versions A', world.devs.A.rep.versions().length, 'B', world.devs.B.rep.versions().length);
    // second damage: B's replicator FOLDER put back (announcement of V2 gone), then A's whole profile put back
    await down(world, 'B'); restore(world, 'B', sB, ['replicator']); await world.restart('B');
    await down(world, 'A'); restore(world, 'A', sA); await world.restart('A');
    // lines excused only if nothing anywhere holds them
    await world.elapse(900_000, 15_000, true);
    const have = new Set<string>(); for (const ls of (await allLines(world)).values()) for (const l of ls) have.add(l);
    const missing = acked.filter((a) => !have.has(a));
    const onDisk = missing.filter((a) => { const stack = [nodePath.join(world.dirs.B, 'store'), nodePath.join(world.dirs.A, 'store')]; while (stack.length) { const d = stack.pop()!; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = nodePath.join(d, e.name); if (e.isDirectory()) stack.push(p); else if (fs.statSync(p).size < 4e6 && fs.readFileSync(p).includes(a.trim())) return true; } } return false; });
    console.log('ACKED', acked.length, 'LISTED-NOWHERE', missing.length, 'but bytes on disk', onDisk.length);
    for (const n of ['A', 'B']) { console.log(n, 'counters', JSON.stringify(world.devs[n].rep.counters())); for (const v of world.devs[n].rep.versions()) { const st = await world.devs[n].rep.status(v); console.log('  ', n, v.toString('hex').slice(0, 8), st.state, st.reason, (await world.readAll(n, v)).length); } }
    expect(missing).toEqual([]);
  }, 600_000);
});
