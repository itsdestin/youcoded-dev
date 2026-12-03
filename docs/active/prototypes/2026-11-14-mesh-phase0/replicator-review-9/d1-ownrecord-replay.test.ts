// Review 9, item 4: a W-signed batch of an OLD history (genuinely signed by the writer before a restore) replayed by a peer to a writer whose store was rolled back (store alone) while its record
// names the NEWER history at the same count. Own scenario + own oracle: after a long time, is every line that was ever acknowledged held in some listed version (or the unlisted view) on some device,
// and is the writer able / not able to write, with what status?
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { describe, it } from 'vitest';
import { repWorld, lineSet, createRoot, down, snap, restore, KS } from './h9';
const say = (...a: any[]) => console.log('R9', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
const txt = (b: Buffer[]) => b.map(String);
async function dump(w: any, names: string[], V: Buffer, tag: string) {
  for (const n of names) {
    const d = w.devs[n]; const rows: string[] = [];
    for (const v of d.rep.versions()) { const st = await d.rep.status(v); const ls = (await w.readAll(n, v)).map(String).map((s: string) => s.match(/(A|B)\d+/)?.[0] ?? '?').join(','); rows.push(v.toString('hex').slice(0, 6) + ':' + st.state + (st.reason ? '(' + st.reason.slice(0, 45) + ')' : '') + ' [' + ls + ']'); }
    say(tag, n, rows.join(' ; '));
  }
}
describe('d1', () => {
  for (const mode of ['replay-from-hostile-only', 'honest-both']) it(mode, async () => {
    const w = await repWorld(['A', 'B', 'C'], { discoveryMs: 60_000, bound: true });
    try {
      const V = await createRoot(w, 'A');
      const mk = (tag: string, from: number, k: number) => Array.from({ length: k }, (_, i) => Buffer.from(JSON.stringify({ type: 'user', message: { content: `${tag}${from + i}` } }) + '\n'));
      await w.append('A', V, mk('A', 1, 6)); await w.elapse(30_000, 5000, true);
      const sn6 = nodePath.join(w.dirs.A, '..', 'r9-sn6-' + process.pid); snap(w, 'A', sn6);
      w.devs.C.carrier.setOnline(false);
      await w.append('A', V, mk('A', 7, 4)); await w.elapse(30_000, 5000, true);           // B holds A1..A10 (history A), signed by A
      say('B after hist A', (await w.heads('B', V)).lines);
      w.devs.B.carrier.setOnline(false);
      await down(w, 'A'); restore(w, 'A', sn6, KS);                                          // A: whole profile back to 6 lines
      w.hub.groups.clear(); await w.restart('A', { graceful: false }); w.devs.C.carrier.setOnline(true);
      await w.elapse(120_000, 5000, true);
      const r = await w.append('A', V, mk('B', 7, 4)); say('A appends history B', r.result);   // history B: 4 lines, signed, A7..A10 replaced by B7..B10
      await w.elapse(60_000, 5000, true); say('C lines', (await w.heads('C', V)).lines);
      const sn6s = nodePath.join(w.dirs.A, '..', 'r9-sn6s'); // store alone back to six lines, records keep naming 10:hB
      await down(w, 'A');
      const keepRep = nodePath.join(w.dirs.A, 'replicator'); void keepRep;
      restore(w, 'A', sn6, ['store']);
      if (mode === 'replay-from-hostile-only') w.devs.C.carrier.setOnline(false);
      w.hub.groups.clear(); w.devs.B.carrier.setOnline(true);
      await w.restart('A', { graceful: false });
      await w.elapse(200_000, 5000, true); await dump(w, ['A', 'B', 'C'], V, 'after replay');
      w.hub.groups.clear(); w.devs.C.carrier.setOnline(true);
      await w.elapse(1_500_000, 15_000, true); await dump(w, ['A', 'B', 'C'], V, 'late');
      try { const r2 = await w.append('A', V, mk('N', 1, 1)); say('A append later', r2.result); } catch (e) { say('A append refused', (e as Error).message.slice(0, 100)); }
      await w.elapse(900_000, 15_000, true); await dump(w, ['A', 'B', 'C'], V, 'end');
      const all = new Set<string>(); for (const n of ['A', 'B', 'C']) for (const v of w.devs[n].rep.versions()) for (const l of await w.readAll(n, v)) all.add(l.toString().match(/(A|B)\d+/)?.[0] ?? '?');
      for (const x of ['B7', 'B8', 'B9', 'B10', 'A7', 'A10']) { say('line', x, all.has(x) ? 'HELD' : 'GONE'); if (!all.has(x)) throw new Error('LINE GONE ' + x); }
      say('counters A', Object.fromEntries(Object.entries(w.devs.A.rep.counters()).filter(([k]) => /own|fork|equiv|diverg|fault/.test(k))));
    } finally { await w.stopAll(); w.cleanup(); }
  }, 1_800_000);
});
