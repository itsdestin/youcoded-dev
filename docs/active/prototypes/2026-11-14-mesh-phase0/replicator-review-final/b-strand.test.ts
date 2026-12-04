// Final review, item b: can honest receivers be stranded half-way through a delivery (multi-part big lines, repeat asks as "the same session", busy serving places, kills, drops/dups/delays)?
// Oracle: after chaos stops and time passes, every receiver holds byte-identical lines for every chat and says in-sync; else NAMED state; else QUIET STRAND (reported).
import { describe, it } from 'vitest';
import { repWorld, createRoot, down, rng } from './h10';
const say = (...a: any[]) => console.log('RF', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
const big = (tag: string, kb: number) => Buffer.from(JSON.stringify({ type: 'user', message: { content: tag + ' ' + 'y'.repeat(kb * 1024) } }) + '\n');
const small = (tag: string) => Buffer.from(JSON.stringify({ type: 'user', message: { content: tag } }) + '\n');
async function one(seed: number, nrecv: number, nchat: number, killp: number, hostileNoAck: boolean): Promise<string[]> {
  const R = rng(seed * 31 + 7); const problems: string[] = [];
  const recv = Array.from({ length: nrecv }, (_, i) => String.fromCharCode(66 + i)); const names = ['A', ...recv];
  const w = await repWorld(names, { discoveryMs: 30_000, stallMs: 8_000, bound: true });
  try {
    const Vs: Buffer[] = []; for (let c = 0; c < nchat; c++) Vs.push(await createRoot(w, 'A', 'synthetic:chat-' + c));
    for (const r of recv) w.devs[r].carrier.setOnline(false);
    for (const [c, V] of Vs.entries()) { await w.append('A', V, [small('s' + c + '-0'), big('B' + c + '-1', 1300 + Math.floor(R() * 600)), small('s' + c + '-2'), big('B' + c + '-3', 700), small('s' + c + '-4')]); await w.elapse(2000, 1000, true); }
    // hostileNoAck: one receiver goes online first, asks for everything and never acknowledges (its link is cut for acks by dropping its outgoing frames after the ask)
    const chaos = (n: string) => { w.devs[n].carrier.passFilter = () => { const x = R(); return x < 0.15 ? 'drop' : x < 0.3 ? 'dup' : x < 0.5 ? Math.floor(R() * 2500) : 'deliver'; }; };
    for (const n of names) chaos(n);
    for (const r of recv) w.devs[r].carrier.setOnline(true);
    for (let t = 0; t < 40; t++) {
      if (R() < killp) { const n = recv[Math.floor(R() * recv.length)]; await down(w, n); await w.restart(n, { graceful: false }); chaos(n); }
      if (hostileNoAck && t === 3) w.devs[recv[0]].carrier.passFilter = (() => { let k = 0; return () => (k++ < 6 ? 'deliver' : 'drop'); })();
      await w.elapse(7000, 3500, true);
    }
    for (const n of names) w.devs[n].carrier.passFilter = null;
    if (hostileNoAck) w.devs[recv[0]].carrier.passFilter = null;
    await w.elapse(1_800_000, 15_000, true);
    for (const V of Vs) {
      const rows: Array<{ n: string; st: string; r: string; t: string }> = [];
      for (const n of names) { if (!w.devs[n].rep.versions().some((x) => x.equals(V))) { rows.push({ n, st: 'absent', r: '', t: '' }); continue; } const st = await w.devs[n].rep.status(V); rows.push({ n, st: st.state, r: st.reason ?? '', t: (await w.readAll(n, V)).map((b) => b.toString('base64').slice(0, 12) + b.length).join(',') }); }
      const ref = rows.find((x) => x.n === 'A')!.t; const ins = rows.filter((x) => x.st === 'in-sync');
      if (new Set(ins.map((x) => x.t)).size > 1) problems.push('QUIET-WRONG in-sync differing ' + V.toString('hex').slice(0, 6));
      for (const o of rows) if (o.n !== 'A' && !(o.st === 'in-sync' && o.t === ref)) problems.push(`${o.n} ${V.toString('hex').slice(0, 6)} ends ${o.st}(${o.r.slice(0, 50)}) bytesEqualWriter=${o.t === ref}`);
    }
  } catch (e) { problems.push('EXC ' + (e as Error).stack?.split('\n').slice(0, 3).join(' / ')); }
  finally { await w.stopAll().catch(() => undefined); w.cleanup(); }
  return problems;
}
describe('b', () => {
  it('strand', async () => {
    const n = Number(process.env.NSEEDS ?? 4); const s0 = Number(process.env.SEED0 ?? 1); let bad = 0;
    for (let s = s0; s < s0 + n; s++) { const nr = 3 + (s % 3); const p = await one(s, nr, 2 + (s % 3), s % 2 ? 0.25 : 0, s % 3 === 0); if (p.length) { bad++; say('BAD seed', s, 'recv', nr, p.join(' | ')); } else say('ok seed', s); }
    say('SUMMARY from', s0, 'n', n, 'bad', bad);
  }, 3_000_000);
});
