// Review 10: crash (kill at the k-th file operation of the WRITER, optionally torn writes / power loss / full disk from the k-th allocation) around the writer's own-record refill, the self-fork and ordinary appends.
// OWN scenarios and oracle. After the kill the writer restarts over the same folders with the real file system; then, after a long virtual time with all peers healthy:
//   O1 every line that was acknowledged (saved by the writer or held by a peer that acked) is held byte-exactly in some LISTED version on some device (unlisted view reported separately);
//   O2 all devices end in-sync with identical bytes in every version they list, or in a NAMED non-calm state that is reported (counted by class), never a silent stall;
//   O3 the writer can write again ('saved') -- a refusal is reported with its reason.
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { describe, it } from 'vitest';
import { repWorld, lineSet, createRoot, down, snap, restore, KS } from './h10';
import { randomBytes } from 'node:crypto';
import { OwnRecords } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/own-record';
import { realFs } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/fsio';
import { FaultFs } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/fault-fs';
const say = (...a: any[]) => console.log('R10', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
const mk = (tag: string, from: number, k: number) => Array.from({ length: k }, (_, i) => Buffer.from(JSON.stringify({ type: 'user', message: { content: `${tag}${from + i}` } }) + '\n'));
const tagOf = (l: Buffer) => l.toString().match(/[A-Z]\d+/)?.[0] ?? '?';
type Mode = { tear: boolean; power: boolean; full: boolean };
async function once(scen: string, k: number, m: Mode, base: number, tmp: string): Promise<{ ops: number; allocs: number; problems: string[]; cls: string[]; crashed?: boolean }> {
  const problems: string[] = []; const cls: string[] = [];
  const w = await repWorld(['A', 'B', 'C'], { discoveryMs: 30_000, stallMs: 8_000, bound: true });
  const id = scen + k + (m.tear ? 't' : '') + (m.power ? 'p' : '') + (m.full ? 'f' : '') + '-' + process.pid;
  const shadow = nodePath.join(tmp, 'shadow-' + id); fs.mkdirSync(shadow, { recursive: true });
  let ffs: FaultFs | null = null;
  try {
    const V = await createRoot(w, 'A'); const acked = new Set<string>();
    const ap = async (tag: string, from: number, n: number) => { const ls = mk(tag, from, n); const r = await w.append('A', V, ls); if (r.result === 'saved' || r.result === 'already-saved') ls.forEach((l) => acked.add(tagOf(l))); };
    let phase2: () => Promise<void>;
    if (scen === 'R') {            // refill: store alone restored to 6 lines, record names 11
      await ap('X', 1, 6); await w.elapse(30_000, 5000, true); const s6 = nodePath.join(tmp, 's6-' + id); snap(w, 'A', s6, ['store']);
      await ap('X', 7, 5); await w.elapse(30_000, 5000, true);
      const h8 = (await w.devs.A.store.hashAt(await w.local('A', V), 0, 8)) as string;
      await down(w, 'A'); restore(w, 'A', s6, ['store']);
      const REC = process.env.REC ?? 'same';
      if (REC !== 'same') await new OwnRecords(realFs, nodePath.join(w.dirs.A, 'replicator', 'own'), nodePath.join(w.dirs.A, 'witness')).save(V, REC === 'lower' ? { lines: 8, hash: h8 } : { lines: 7, hash: randomBytes(32).toString('hex') });
      phase2 = async () => { await w.elapse(240_000, 5000, true); };
    } else if (scen === 'S') {     // self-fork: whole profile back to 6 lines, 3 new lines signed offline, peers hold 11
      await ap('X', 1, 6); await w.elapse(30_000, 5000, true); const s6 = nodePath.join(tmp, 's6-' + id); snap(w, 'A', s6);
      await ap('X', 7, 5); await w.elapse(30_000, 5000, true);
      for (const n of ['B', 'C']) w.devs[n].carrier.setOnline(false);
      await down(w, 'A'); restore(w, 'A', s6, KS); w.hub.groups.clear();
      const A1 = await w.restart('A', { graceful: false }); void A1;
      await w.elapse(400_000, 5000, true); await ap('Y', 7, 3); await w.elapse(10_000, 5000, true);
      await down(w, 'A');
      phase2 = async () => { for (const n of ['B', 'C']) w.devs[n].carrier.setOnline(true); await w.elapse(300_000, 5000, true); };
    } else {                       // T: ordinary appends under kills
      await ap('X', 1, 4); await w.elapse(30_000, 5000, true); await down(w, 'A');
      phase2 = async () => { await w.elapse(5000, 1000, true); try { await ap('T', 1, 2); } catch { /* the kill */ } try { await ap('T', 3, 2); } catch { /* the kill */ } await w.elapse(60_000, 5000, true); };
    }
    const lp = nodePath.join(w.dirs.A, 'store', 'LOCK'); void lp;
    ffs = new FaultFs(0, m.full ? {} : { tear: m.tear, powerLoss: m.power, shadowDir: shadow, revertOverwrites: m.power, revertInPlace: m.power });
    const baseOps = 0; void baseOps;
    (ffs as any).failAt = k === 0 ? 0 : k; if (m.full && k > 0) (ffs as any).opts.enospcFrom = k;
    if (process.env.TRACEOPS) { const f: any = ffs; for (const nm of ['mkdir','rename','unlink','fsyncDir']) { const o = f[nm].bind(f); f[nm] = (...a: any[]) => { console.log('OP', nm, String(a[0]).replace(/.*rep-A-[^/]*\//, '')); return o(...a); }; } const oo = f.open.bind(f); f.open = async (pth: string, op: any) => { const h = await oo(pth, op); console.log('OP open', String(pth).replace(/.*rep-A-[^/]*\//, '')); return h; }; }
    const A2 = await w.restart('A', { graceful: false, start: false, fs: ffs });
    { const st = w.devs.A.store; const orig = st.head.bind(st); st.head = ((v: Buffer) => { const p = orig(v); p.catch(() => undefined); return p; }) as typeof st.head; }
    const watch = setInterval(() => { if ((ffs as any).crashed) { clearInterval(watch); w.devs.A.rep.stop(); w.devs.A.link.stop(); } }, 1);
    await A2.rep.start().catch(() => undefined);
    await phase2().catch(() => undefined);
    clearInterval(watch);
    if (k === 0) { for (const n of ['A', 'B', 'C']) { const rows: string[] = []; for (const v of w.devs[n].rep.versions()) { const st = await w.devs[n].rep.status(v); rows.push(v.toString('hex').slice(0, 5) + ':' + st.state + '(' + (st.reason ?? '').slice(0, 30) + ')[' + (await w.readAll(n, v)).map(tagOf).join(',') + ']'); } say('clean-run', n, rows.join(' ; ')); } }
    if (k === 0) say('clean-run A counters', Object.fromEntries(Object.entries(A2.rep.counters()).filter(([kk]) => /fork|own|writer|restored|failure/.test(kk))));
    const ops = ffs.ops; const allocs = ffs.allocs; const crashed = (ffs as any).crashed;
    if (crashed) { await w.devs.A.rep.idle().catch(() => undefined); w.devs.A.rep.stop(); w.devs.A.link.stop(); await ffs.applyPowerLoss().catch(() => undefined); }
    for (const n of ['A', 'B', 'C']) w.devs[n].carrier.setOnline(true);
    if (!crashed && m.full) { (ffs as any).opts.enospcFrom = undefined; }   // FINAL REVIEW (d): space comes back, the process is NOT restarted
    else await w.restart('A', { graceful: false });
    await w.elapse(900_000, 10_000, true);
    { const stA = await w.devs.A.rep.status(V); const cA = A2.rep.counters(); say('ENDSTATE', 'k=' + k, 'A', stA.state, (stA.reason ?? '').slice(0, 90), JSON.stringify(Object.fromEntries(Object.entries(cA).filter(([kk]) => /fork|disk-full/.test(kk))))); }
    // O3 can the writer write
    let wr = 'ok'; try { const r = await w.append('A', V, mk('Q', 1, 1)); if (r.result === 'saved') acked.add('Q1'); else wr = r.result; } catch (e) { wr = 'refused:' + (e as Error).message.slice(0, 80); }
    await w.elapse(300_000, 10_000, true);
    if (wr !== 'ok') { const st = await w.devs.A.rep.status(V); problems.push(`O3 writer cannot write after heal: ${wr} (A status ${st.state} ${st.reason?.slice(0, 80)})`); }
    // O1
    const listed = new Set<string>(); const lineBytes = new Map<string, string>();
    for (const n of ['A', 'B', 'C']) for (const v of w.devs[n].rep.versions()) for (const l of await w.readAll(n, v)) { listed.add(tagOf(l)); }
    for (const a of acked) if (!listed.has(a)) { problems.push('O1 acked line not in any listed version: ' + a); }
    // O2
    const vers = new Set<string>(); for (const n of ['A', 'B', 'C']) for (const v of w.devs[n].rep.versions()) vers.add(v.toString('hex'));
    for (const vh of vers) {
      const v = Buffer.from(vh, 'hex'); const rows: Array<{ n: string; st: string; r: string; t: string }> = [];
      for (const n of ['A', 'B', 'C']) { if (!w.devs[n].rep.versions().some((x) => x.equals(v))) { rows.push({ n, st: 'absent', r: '', t: '' }); continue; } const st = await w.devs[n].rep.status(v); rows.push({ n, st: st.state, r: st.reason ?? '', t: (await w.readAll(n, v)).map(String).join('') }); }
      const ins = rows.filter((x) => x.st === 'in-sync'); if (new Set(ins.map((x) => x.t)).size > 1) problems.push('O2 in-sync but different bytes ' + vh.slice(0, 6));
      for (const o of rows.filter((x) => x.st !== 'in-sync')) { cls.push(o.st + '/' + o.r.split(' ')[0]); if (!/^(diverged|faulted|stuck|stale|absent|peer-repairing|uncomparable)$/.test(o.st)) problems.push(`O2 non-calm unnamed end state ${o.n} ${o.st} ${o.r.slice(0, 60)} (${vh.slice(0, 6)})`); }
    }
    return { ops, allocs, problems, cls, crashed: crashed || (m.full && (ffs as any).allocs >= k) };
  } catch (e) { problems.push('EXC ' + (e as Error).stack?.split('\n').slice(0, 3).join(' / ')); return { ops: 0, allocs: 0, problems, cls }; }
  finally { await w.stopAll().catch(() => undefined); w.cleanup(); fs.rmSync(shadow, { recursive: true, force: true }); }
}
describe('c1', () => {
  it('sweep', async () => {
    const scen = process.env.SCEN ?? 'R'; const m: Mode = { tear: process.env.TEAR === '1', power: process.env.POWER === '1', full: process.env.FULL === '1' };
    const sample = Number(process.env.SAMPLE ?? 3); const tmp = nodePath.join(process.env.TMPD ?? '/tmp', 'rfc1-' + process.pid); fs.mkdirSync(tmp, { recursive: true });
    const clean = await once(scen, 0, m, 0, tmp); say('clean', scen, JSON.stringify(m), 'ops', clean.ops, 'allocs', clean.allocs, 'problems', clean.problems);
    const hi = m.full ? clean.allocs : clean.ops; const lo = Number(process.env.KFROM ?? 1); const to = Math.min(hi, Number(process.env.KTO ?? hi));
    let runs = 0; let hit = 0; const bad: string[] = []; const clsAll: Record<string, number> = {};
    for (let k = lo; k <= to; k += sample) { const r = await once(scen, k, m, 0, tmp); runs++; if (r.crashed) hit++; for (const c of r.cls) clsAll[c] = (clsAll[c] ?? 0) + 1; if (r.problems.length) { bad.push('k=' + k + ': ' + r.problems.join(' | ')); say('BAD', scen, JSON.stringify(m), 'k=' + k, r.problems.join(' | ')); } }
    say('SWEEP', scen, JSON.stringify(m), 'sample', sample, 'range', lo + '-' + to, 'of', hi, 'runs', runs, 'faultFired', hit, 'bad', bad.length, 'classes', clsAll);
    fs.rmSync(tmp, { recursive: true, force: true });
  }, 6_000_000);
});
