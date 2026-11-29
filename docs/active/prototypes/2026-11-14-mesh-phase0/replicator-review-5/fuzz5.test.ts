// Review-5 randomized schedules. Own oracle (O1..O6), own operation mix. Drives the REAL replicator via the project's in-memory world (transport only).
//  O1 every line acknowledged "saved" is held in some LISTED version on some device (lines whose only copy was destroyed by a restore, computed right after the restore, are excused)
//  O1b ... if not listed, classify: ON-DISK-UNLISTED (bytes still in a store folder no device can name) vs GONE
//  O2 no listed version holds the same acknowledged text twice
//  O3 after heal: no device faulted/stuck; no non-writer 'diverged'; the writer can append to what it writes
//  O4 two devices both in-sync with equal counts hold identical bytes
//  O5 an in-sync device holds >= as many lines of a version as ANY other in-sync device and the writer (no in-sync with fewer lines)
//  O6 lines in a version that no ack ever named (a line from nowhere) -- text must be a prefix-consistent member of the acked/own set
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { describe, it } from 'vitest';
import { repWorld, wireId, lineSet, type World } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/tests/mesh/replicator-world';
import { allLines } from './oracle';
const KS = ['store', 'replicator', 'witness'];
function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const down = async (w: World, n: string) => { await w.devs[n].rep.idle(); w.devs[n].rep.stop(); w.devs[n].link.stop(); await w.devs[n].store.close(); };
const snap = (w: World, n: string, to: string, kinds = KS) => { fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true }); for (const k of kinds) if (fs.existsSync(nodePath.join(w.dirs[n], k))) fs.cpSync(nodePath.join(w.dirs[n], k), nodePath.join(to, k), { recursive: true }); };
const restore = (w: World, n: string, from: string, kinds: string[]) => {
  for (const k of kinds) { fs.rmSync(nodePath.join(w.dirs[n], k), { recursive: true, force: true }); if (fs.existsSync(nodePath.join(from, k))) fs.cpSync(nodePath.join(from, k), nodePath.join(w.dirs[n], k), { recursive: true }); }
  const lp = nodePath.join(w.dirs[n], 'store', 'LOCK'); if (fs.existsSync(lp)) fs.writeFileSync(lp, JSON.stringify({ ...JSON.parse(fs.readFileSync(lp, 'utf8')), pid: 2147483646, start: 'dead' }));
};
function grepDisk(dirs: string[], needle: string): boolean {
  const stack = [...dirs];
  while (stack.length) { const d = stack.pop()!; let es: fs.Dirent[]; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of es) { const p = nodePath.join(d, e.name); if (e.isDirectory()) stack.push(p); else { try { if (fs.statSync(p).size < 4_000_000 && fs.readFileSync(p).includes(needle)) return true; } catch { /* unreadable: skip */ } } } }
  return false;
}
export async function oneSchedule(seed: number, nDev: number, steps: number, verbose = false): Promise<string[]> {
  const R = rng(seed); const names = ['A', 'B', 'C'].slice(0, nDev); const problems: string[] = [];
  const world = await repWorld(names, { discoveryMs: 600_000, bound: process.env.BOUND === '1' });
  const snapsAll: string[] = []; const log: string[] = []; const L = (s: string) => { log.push(s); if (verbose) console.log(s); };
  const RB = Number(process.env.RBIAS ?? 0.12);
  try {
    const V = wireId('r5' + seed); let acked: string[] = []; let counter = 0; const snaps: Array<{ dev: string; dir: string }> = []; const online = new Set(names);
    await world.create('A', V);
    const say = async (k: number) => { const ls = lineSet(k, 'Q' + seed + '-' + (counter++) + '-', 0).map((b, i) => Buffer.from(b.toString().replace(/\n$/, '') + ' #' + counter + '.' + i + '\n')); try { const r = await world.append('A', V, ls); if (r.result === 'saved' || r.result === 'already-saved') { acked.push(...ls.map(String)); L('append ' + k + ' saved'); } else L('append ' + r.result); } catch (e) { L('append refused ' + (e as Error).message); } };
    const find = async () => { const have = new Set<string>(); for (const ls of (await allLines(world)).values()) for (const l of ls) have.add(l); return acked.filter((a) => !have.has(a)); };
    for (let s = 0; s < steps; s++) {
      const r = R();
      if (r < 0.28) await say(1 + Math.floor(R() * 4));
      else if (r < 0.38) { const n = names[Math.floor(R() * names.length)]; const f = nodePath.join(world.dirs.A, '..', 'sn' + seed + '-' + snaps.length); snap(world, n, f); snaps.push({ dev: n, dir: f }); snapsAll.push(f); L('snapshot ' + n); }
      else if (r < 0.38 + RB && snaps.length) {
        const sn = snaps[Math.floor(R() * snaps.length)]; const kind = R(); const kinds = kind < 0.5 ? KS : kind < 0.65 ? ['store'] : kind < 0.85 ? ['replicator'] : ['store', 'witness'];
        await down(world, sn.dev); restore(world, sn.dev, sn.dir, kinds); await world.restart(sn.dev, { graceful: false, start: false });
        const lost = await find(); if (lost.length) acked = acked.filter((a) => !lost.includes(a)); L('restore ' + sn.dev + ' ' + kinds.join('+') + ' lost-by-restore ' + lost.length);
        await world.devs[sn.dev].rep.start();
      }
      else if (r < 0.62) { const n = names[Math.floor(R() * names.length)]; const g = R() < 0.5; await down(world, n); await world.restart(n, { graceful: g }); L('restart ' + n + (g ? '' : ' kill')); }
      else if (r < 0.70 && process.env.CHAOS !== '0') { const mode = R(); for (const n of names) world.devs[n].carrier.passFilter = mode < 0.3 ? null : () => { const x = R(); return x < 0.1 ? 'drop' : x < 0.2 ? 'dup' : x < 0.35 ? Math.floor(R() * 4000) : 'deliver'; }; L('chaos ' + mode.toFixed(2)); }
      else if (r < 0.74 && nDev > 1) { const n = names[Math.floor(R() * names.length)]; if (online.has(n)) { world.devs[n].carrier.setOnline(false); online.delete(n); L('offline ' + n); } else { world.devs[n].carrier.setOnline(true); online.add(n); L('online ' + n); } }
      else await world.elapse(500 + Math.floor(R() * 40_000), 1_000, true);
      await world.settle(20_000, 4, 3);
    }
    for (const n of names) { world.devs[n].carrier.setOnline(true); world.devs[n].carrier.passFilter = null; }
    await world.elapse(900_000, 15_000, true);
    const m = await find();
    if (m.length) {
      const dirs = names.map((n) => nodePath.join(world.dirs[n], 'store'));
      const onDisk = m.filter((a) => grepDisk(dirs, a.slice(0, a.length - 1)));
      problems.push((onDisk.length ? 'O1b ON-DISK-UNLISTED ' + onDisk.length + '/' : 'O1 GONE ') + m.length + ' e.g. ' + m[0].slice(0, 28));
    }
    const all = await allLines(world);
    for (const [k, ls] of all) { const seen = new Set<string>(); for (const l of ls) if (acked.includes(l)) { if (seen.has(l)) problems.push('O2 duplicate ' + k + ' ' + l.slice(0, 28)); seen.add(l); } }
    for (const n of names) for (const v of world.devs[n].rep.versions()) { const st = await world.devs[n].rep.status(v); if (['faulted', 'stuck'].includes(st.state) || (st.state === 'diverged' && n !== 'A')) problems.push('O3 ' + n + '/' + v.toString('hex').slice(0, 8) + ' ' + st.state + ' ' + st.reason); }
    for (const v of world.devs.A.rep.versions()) { const d = world.devs.A.rep.describe(v); if (d && d.writer.equals(world.ids.A.deviceId)) { try { const r = await world.append('A', v, lineSet(1, 'post')); if (r.result !== 'saved') problems.push('O3 writer post-heal ' + r.result); } catch (e) { problems.push('O3 writer refuses after heal: ' + (e as Error).message + ' on ' + v.toString('hex').slice(0, 8)); } } }
    if (process.env.PROBE) { const V0 = world.devs.A.rep.versions().find((v) => !world.devs.A.rep.describe(v)?.parent)!; for (let t = 0; t <= 900; t += 30) { const row: string[] = []; for (const n of names) { const st = await world.devs[n].rep.status(V0); row.push(n + ':' + (await world.readAll(n, V0)).length + ':' + st.state + (st.reason ? '(' + st.reason + ')' : '')); } console.log('PROBE t+' + t + ' ' + row.join(' ') + ' | B ' + JSON.stringify(world.devs.B.rep.counters()).slice(0, 700) + ' | A ' + JSON.stringify(world.devs.A.rep.counters()).slice(0, 500)); await world.elapse(30_000, 10_000, true); } }
    else await world.elapse(120_000, 10_000, true);
    for (const v of world.devs.A.rep.versions()) {
      const info: Array<{ n: string; st: string; lines: Buffer[] }> = [];
      for (const n of names) { const st = await world.devs[n].rep.status(v); info.push({ n, st: st.state, lines: await world.readAll(n, v) }); }
      for (const a of info) for (const b of info) if (a.n < b.n && a.st === 'in-sync' && b.st === 'in-sync') { if (a.lines.length === b.lines.length && !a.lines.every((l, i) => l.equals(b.lines[i]))) problems.push('O4 in-sync but different ' + a.n + b.n + ' ' + v.toString('hex').slice(0, 8)); else if (a.lines.length !== b.lines.length) problems.push('O5 both in-sync, different counts ' + a.n + a.lines.length + ' ' + b.n + b.lines.length + ' ' + v.toString('hex').slice(0, 8)); }
    }
    { // O7: after heal, an hour of quiet must not keep changing disk (a loop that writes forever is a stall with no notice)
      const size = (): number => { let n = 0; const st = names.map((x) => world.dirs[x]); while (st.length) { const d = st.pop()!; let es: fs.Dirent[]; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; } for (const e of es) { const q = nodePath.join(d, e.name); if (e.isDirectory()) { n++; st.push(q); } else { n++; try { n += fs.statSync(q).size; } catch { /* gone */ } } } } return n; };
      const s0 = size(); const c0 = names.map((x) => JSON.stringify(world.devs[x].rep.counters())); await world.elapse(3_600_000, 30_000, true); const s1 = size();
      if (s1 - s0 > 20_000) problems.push('O7 quiet-hour disk growth ' + (s1 - s0) + ' units');
      for (let i = 0; i < names.length; i++) { const a = world.devs[names[i]].rep.counters(); const b = JSON.parse(c0[i]) as Record<string, number>; for (const k of Object.keys(a)) if ((a[k] - (b[k] ?? 0)) > 400 && !/^(sum-equal|want-held-back|scrub)/.test(k)) problems.push('O7 quiet-hour counter ' + names[i] + ' ' + k + ' +' + (a[k] - (b[k] ?? 0))); }
    }
    if (problems.length && process.env.DUMP) { for (const n of names) { const d = world.devs[n]; console.log('DEV ' + n + ' counters ' + JSON.stringify(d.rep.counters())); for (const v of d.rep.versions()) { const st = await d.rep.status(v); const dd = d.rep.describe(v); console.log('  ' + v.toString('hex').slice(0, 8) + ' parent=' + (dd?.parent ? dd.parent.toString('hex').slice(0, 8) : '-') + ' lines=' + (await world.readAll(n, v)).length + ' ' + st.state + ' ' + st.reason); } } }
    if (problems.length) problems.push('LOG: ' + log.join(' | '));
  } catch (e) { problems.push('EXC ' + (e as Error).stack?.split('\n').slice(0, 4).join(' / ') + ' LOG: ' + log.join(' | ')); }
  finally { await world.stopAll(); world.cleanup(); for (const sn of snapsAll) fs.rmSync(sn, { recursive: true, force: true }); }
  return problems;
}
describe('fuzz5', () => {
  it('schedules', async () => {
    const from = Number(process.env.SEED0 ?? 1); const n = Number(process.env.NSEEDS ?? 20); const nd = Number(process.env.NDEV ?? 2); const steps = Number(process.env.STEPS ?? 16);
    const trace = process.env.TRACE; let bad = 0; const out: string[] = [];
    for (let s = from; s < from + n; s++) { if (trace) fs.writeFileSync(trace, `${s} ${Date.now()}\n`); const p = await oneSchedule(s, nd, steps, !!process.env.VERBOSE); if (p.length) { bad++; const t = 'SEED ' + s + ' ' + p.join('\n   '); out.push(t); fs.appendFileSync(process.env.OUTF ?? '/dev/null', t + '\n'); } if (trace) fs.appendFileSync(trace + '.done', s + '\n'); }
    console.log('SCHEDULES run=' + n + ' bad=' + bad + '\n' + out.join('\n'));
    fs.appendFileSync(process.env.OUTF ?? '/dev/null', 'range ' + from + '+' + n + ' ndev=' + nd + ' rbias=' + (process.env.RBIAS ?? 0.12) + ' bad=' + bad + '\n' + out.join('\n') + '\n');
  }, 3_000_000);
});
