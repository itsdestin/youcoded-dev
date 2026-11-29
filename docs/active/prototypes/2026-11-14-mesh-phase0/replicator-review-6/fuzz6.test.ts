// Review-6 randomized schedules. OWN oracle and generator. Real replicator, project world as transport only.
// Devices: A = writer of chat V; B, C honest copies; H (optional) = hostile roster device that announces forks of V with forged lines and keeps appending.
// Oracles:
//  O1  every line acked "saved" is held (verified bytes) in some LISTED version on some device, unless the restore that destroyed its last copy is the cause
//  O2  no listed version holds one acked text twice
//  O3  after heal: no honest device faulted/stuck on honest versions; writer can append; no honest non-writer 'diverged'
//  O4/5 in-sync devices on one version hold identical bytes and counts
//  O6  NO FORGED LINE in V (the root written by A) on any device; V's lines are a subset of A's attempted lines
//  O6b a version written by an honest device whose token says 'recovered' may hold only acked lines or H's forged lines (records provenance count)
//  O7  an hour of quiet changes neither disk nor counters beyond bounds
//  O8  status 'in-sync' with fewer lines than a device that is also in-sync (covered by O5) and no in-sync with 0 lines when someone holds lines
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { describe, it } from 'vitest';
import { createRoot, createFork, repWorld, lineSet, snap, restore, down, rng, dirSize, countDirs, type World } from './h6';
const KS = ['store', 'replicator', 'witness'];
function grepDisk(dirs: string[], needle: string): boolean { const st = [...dirs]; while (st.length) { const d = st.pop()!; let es: fs.Dirent[]; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; } for (const e of es) { const p = nodePath.join(d, e.name); if (e.isDirectory()) st.push(p); else { try { if (fs.statSync(p).size < 4_000_000 && fs.readFileSync(p).includes(needle)) return true; } catch { /* skip */ } } } } return false; }
export async function oneSchedule(seed: number, steps: number, hostile: boolean, rb: number): Promise<string[]> {
  const R = rng(seed * 7919 + 13); const names = hostile ? ['A', 'B', 'C', 'H'] : ['A', 'B', 'C']; const honest = ['A', 'B', 'C']; const problems: string[] = [];
  const world = await repWorld(names, { discoveryMs: 600_000, bound: true });
  const snapsAll: string[] = []; const log: string[] = []; const L = (s: string) => { log.push(s); };
  try {
    const V = await createRoot(world, 'A'); let acked: string[] = []; const attempted = new Set<string>(); const forged = new Set<string>(); let counter = 0; const snaps: Array<{ dev: string; dir: string }> = []; const online = new Set(names);
    const lns = (tag: string, k: number) => lineSet(k, tag + seed + '-' + (counter++) + '-', 0).map((b, i) => Buffer.from(b.toString().replace(/\n$/, '') + ' #' + counter + '.' + i + '\n'));
    const say = async (k: number) => { const ls = lns('Q', k); ls.forEach((l) => attempted.add(l.toString())); try { const r = await world.append('A', V, ls); if (r.result === 'saved' || r.result === 'already-saved') { acked.push(...ls.map(String)); L('append ' + k + ' saved'); } else L('append ' + r.result); } catch (e) { L('append refused ' + (e as Error).message.slice(0, 60)); } };
    const listedLines = async (): Promise<Set<string>> => { const have = new Set<string>(); for (const n of names) { try { for (const v of world.devs[n].rep.versions()) for (const l of await world.readAll(n, v)) have.add(l.toString()); } catch { /* benign: a copy mid-repair */ } } return have; };
    const find = async () => { const have = await listedLines(); return acked.filter((a) => !have.has(a)); };
    await world.append('A', V, []).catch(() => 0);
    const hostiles: Buffer[] = []; let hn = 0;
    for (let s = 0; s < steps; s++) {
      const r = R();
      if (r < 0.26) await say(1 + Math.floor(R() * 4));
      else if (r < 0.34) { const n = names[Math.floor(R() * names.length)]; const f = nodePath.join(world.dirs.A, '..', 'sn' + seed + '-' + snaps.length); snap(world, n, f); snaps.push({ dev: n, dir: f }); snapsAll.push(f); L('snapshot ' + n); }
      else if (r < 0.34 + rb && snaps.length) {
        const sn = snaps[Math.floor(R() * snaps.length)]; const kind = R(); const kinds = kind < 0.45 ? KS : kind < 0.6 ? ['store'] : kind < 0.85 ? ['replicator'] : ['store', 'witness'];
        if (sn.dev === 'H') { await world.settle(20000, 4, 3); continue; }
        await down(world, sn.dev); restore(world, sn.dev, sn.dir, kinds); await world.restart(sn.dev, { graceful: false, start: false });
        const lost = await find(); if (lost.length) acked = acked.filter((a) => !lost.includes(a)); L('restore ' + sn.dev + ' ' + kinds.join('+') + ' lost ' + lost.length);
        await world.devs[sn.dev].rep.start();
      }
      else if (r < 0.58) { const n = honest[Math.floor(R() * 3)]; const g = R() < 0.5; await down(world, n); await world.restart(n, { graceful: g }); L('restart ' + n + (g ? '' : ' kill')); }
      else if (r < 0.65) { const mode = R(); for (const n of names) world.devs[n].carrier.passFilter = mode < 0.3 ? null : () => { const x = R(); return x < 0.1 ? 'drop' : x < 0.2 ? 'dup' : x < 0.35 ? Math.floor(R() * 4000) : 'deliver'; }; L('chaos'); }
      else if (r < 0.69) { const n = names[Math.floor(R() * names.length)]; if (online.has(n)) { world.devs[n].carrier.setOnline(false); online.delete(n); L('offline ' + n); } else { world.devs[n].carrier.setOnline(true); online.add(n); L('online ' + n); } }
      else if (r < 0.77 && hostile) { // hostile: fork V at a point it holds and write forged lines; sometimes keep appending to an earlier fork
        try {
          if (hostiles.length && R() < 0.5) { const F = hostiles[Math.floor(R() * hostiles.length)]; const ls = lns('FORGED', 1 + Math.floor(R() * 3)); ls.forEach((l) => forged.add(l.toString())); await world.append('H', F, ls); L('H appends'); }
          else { const hv = await world.heads('H', V); if (hv.lines > 0) { const p = Math.floor(R() * (hv.lines + 1)); const F = await createFork(world, 'H', V, p, 'f' + hn++); hostiles.push(F); const ls = lns('FORGED', 1 + Math.floor(R() * 3)); ls.forEach((l) => forged.add(l.toString())); await world.append('H', F, ls); L('H forks at ' + p); } }
        } catch (e) { L('H op failed ' + (e as Error).message.slice(0, 50)); }
      }
      else await world.elapse(500 + Math.floor(R() * 40_000), 1_000, true);
      await world.settle(20_000, 4, 3);
    }
    for (const n of names) { world.devs[n].carrier.setOnline(true); world.devs[n].carrier.passFilter = null; }
    await world.elapse(900_000, 15_000, true);
    const m = await find();
    if (m.length) { const dirs = names.map((n) => nodePath.join(world.dirs[n], 'store')); const onDisk = m.filter((a) => grepDisk(dirs, a.slice(0, a.length - 1))); problems.push((onDisk.length ? 'O1b ON-DISK-UNLISTED ' + onDisk.length + '/' : 'O1 GONE ') + m.length + ' e.g. ' + m[0].slice(0, 28)); }
    for (const n of honest) for (const v of world.devs[n].rep.versions()) {
      const d = world.devs[n].rep.describe(v)!; const ls = (await world.readAll(n, v)).map(String); const seen = new Set<string>();
      for (const l of ls) { if (seen.has(l)) problems.push('O2 duplicate ' + n + '/' + v.toString('hex').slice(0, 8) + ' ' + l.slice(0, 24)); seen.add(l); }
      if (v.equals(V)) for (const l of ls) { if (forged.has(l)) problems.push('O6 FORGED LINE IN WRITER ROOT on ' + n + ' ' + l.slice(0, 30)); else if (!attempted.has(l)) problems.push('O6 line from nowhere in V on ' + n); }
      const tok = String(d.token ?? ''); if (/:recovered:/.test(tok)) for (const l of ls) if (forged.has(l)) problems.push('O6b forged line under honest writer ' + d.writer.toString('hex').slice(0, 4) + ' token recovered on ' + n);
    }
    for (const n of honest) for (const v of world.devs[n].rep.versions()) { const d = world.devs[n].rep.describe(v)!; if (!hostile || !d.writer.equals(world.ids.H.deviceId)) { const st = await world.devs[n].rep.status(v); if (['faulted', 'stuck'].includes(st.state) || (st.state === 'diverged' && n !== 'A')) problems.push('O3 ' + n + '/' + v.toString('hex').slice(0, 8) + ' ' + st.state + ' ' + st.reason); } }
    try { const r = await world.append('A', V, lineSet(1, 'post')); if (r.result !== 'saved') problems.push('O3 writer post-heal ' + r.result); } catch (e) { problems.push('O3 writer refuses after heal: ' + (e as Error).message.slice(0, 90)); }
    await world.elapse(120_000, 10_000, true);
    for (const v of world.devs.A.rep.versions()) {
      const info: Array<{ n: string; st: string; lines: Buffer[] }> = [];
      for (const n of honest) { const st = await world.devs[n].rep.status(v); info.push({ n, st: st.state, lines: await world.readAll(n, v) }); }
      for (const a of info) for (const b of info) if (a.n < b.n && a.st === 'in-sync' && b.st === 'in-sync') { if (a.lines.length === b.lines.length && !a.lines.every((l, i) => l.equals(b.lines[i]))) problems.push('O4 in-sync but different ' + a.n + b.n); else if (a.lines.length !== b.lines.length) problems.push('O5 in-sync, different counts ' + a.n + a.lines.length + ' ' + b.n + b.lines.length + ' ' + v.toString('hex').slice(0, 8)); }
      for (const a of info) if (a.st === 'in-sync') { const mx = Math.max(...info.map((x) => x.lines.length)); if (a.lines.length === 0 && mx > 0) problems.push('O8 in-sync with NOTHING while another holds ' + mx + ' ' + a.n + ' ' + v.toString('hex').slice(0, 8)); }
    }
    { const size = (): number => names.reduce((t, x) => t + dirSize(world.dirs[x]), 0); const s0 = size(); const c0 = names.map((x) => JSON.stringify(world.devs[x].rep.counters())); await world.elapse(3_600_000, 30_000, true); const s1 = size();
      if (s1 - s0 > 20_000) problems.push('O7 quiet-hour disk growth ' + (s1 - s0));
      for (let i = 0; i < names.length; i++) { const a = world.devs[names[i]].rep.counters(); const b = JSON.parse(c0[i]) as Record<string, number>; for (const k of Object.keys(a)) if ((a[k] - (b[k] ?? 0)) > 400 && !/^(sum-equal|want-held-back|scrub)/.test(k)) problems.push('O7 quiet-hour counter ' + names[i] + ' ' + k + ' +' + (a[k] - (b[k] ?? 0))); } }
    if (process.env.LATE) { await world.elapse(6 * 3_600_000, 60_000, true); try { const r = await world.append('A', V, lineSet(1, 'late')); problems.push('LATE append after +7h more: ' + r.result); } catch (e) { problems.push('LATE append after +7h more STILL REFUSED: ' + (e as Error).message.slice(0, 80)); } const stA = await world.devs.A.rep.status(V); problems.push('LATE A status ' + stA.state + ' ' + stA.reason); }
    const w0 = world.worstInstant(); if (w0.n > 400) problems.push('O9 frames at one instant ' + w0.n + ' from ' + w0.dev);
    const store0 = honest.map((n) => countDirs(nodePath.join(world.dirs[n], 'store')));
    if (process.env.STATS) console.log('STAT seed ' + seed + ' storeDirs ' + store0.join('/') + ' versions A/B/C ' + honest.map((n) => world.devs[n].rep.versions().length).join('/') + ' rec ' + honest.map((n) => world.devs[n].rep.counters()['orphan-recovered'] ?? 0).join('/'));
    if (problems.length && process.env.DUMP) { for (const n of names) { const d = world.devs[n]; console.log('DEV ' + n + ' counters ' + JSON.stringify(d.rep.counters())); for (const v of d.rep.versions()) { const st = await d.rep.status(v); const dd = d.rep.describe(v); console.log('  ' + v.toString('hex').slice(0, 8) + ' writer=' + dd?.writer.toString('hex').slice(0, 4) + ' parent=' + (dd?.parent ? dd.parent.toString('hex').slice(0, 8) : '-') + ' lines=' + (await world.readAll(n, v)).length + ' ' + st.state + ' ' + st.reason + ' wr=' + (await d.store.head(await world.local(n, v)).catch(() => ({ lines: -1 })) as any).lines); } } }
    { const seenP = new Set<string>(); for (let i = problems.length - 1; i >= 0; i--) { if (seenP.has(problems[i])) problems.splice(i, 1); else seenP.add(problems[i]); } }
    if (problems.length) problems.push('LOG: ' + log.join(' | '));
  } catch (e) { problems.push('EXC ' + (e as Error).stack?.split('\n').slice(0, 4).join(' / ') + ' LOG: ' + log.join(' | ')); }
  finally { await world.stopAll(); world.cleanup(); for (const sn of snapsAll) fs.rmSync(sn, { recursive: true, force: true }); }
  return problems;
}
describe('fuzz6', () => {
  it('schedules', async () => {
    const from = Number(process.env.SEED0 ?? 1); const n = Number(process.env.NSEEDS ?? 20); const steps = Number(process.env.STEPS ?? 18); const hostile = process.env.HOSTILE !== '0'; const rb = Number(process.env.RBIAS ?? 0.15);
    let bad = 0; const out: string[] = []; const outf = process.env.OUTF ?? '/dev/null';
    for (let s = from; s < from + n; s++) { if (process.env.TRACE) fs.writeFileSync(process.env.TRACE, `${s} ${Date.now()}\n`); const p = await oneSchedule(s, steps, hostile, rb); if (p.length) { bad++; const t = 'SEED ' + s + ' ' + p.join('\n   '); out.push(t); fs.appendFileSync(outf, t + '\n'); } }
    console.log('SCHEDULES from=' + from + ' run=' + n + ' bad=' + bad + '\n' + out.join('\n').slice(0, 6000)); fs.appendFileSync(outf, 'range ' + from + '+' + n + ' hostile=' + hostile + ' rbias=' + rb + ' bad=' + bad + '\n');
  }, 3_000_000);
});
