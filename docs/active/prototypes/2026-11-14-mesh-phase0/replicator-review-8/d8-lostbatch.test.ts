// Review 8, D8 (item C): the serve slot is freed when the last batch is SENT. The relay "says stored and loses it" (holdFilter 'drop') for a random share of A's durable line frames; the live lane is clean.
// Does D always end complete (receiver re-asks), for chats of several batches and tiny chats, for drop shares 30%, 70%, 95% for the first 5 virtual minutes, then 0%?
import { describe, it } from 'vitest';
import { repWorld, wireId, lineSet, mkline, rng, down, KS } from './h8';
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
const say = (...a: any[]) => console.log('R8', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
describe('d8', () => {
  for (const share of [0.3, 0.7, 0.95]) it('drop share ' + share, async () => {
    const w = await repWorld(['A', 'D'], { discoveryMs: 60_000 });
    try {
      const R = rng(Math.floor(share * 100) + 7); const vs: Buffer[] = [];
      for (let i = 0; i < 12; i++) { const V = wireId('lb' + i); await w.create('A', V, { chatId: 'synthetic:lb' + i }); const n = i % 3 === 0 ? 700 : 5; for (let j = 0; j < n; j += 100) await w.append('A', V, Array.from({ length: Math.min(100, n - j) }, (_, k) => mkline('lb ' + i + ' ' + (j + k) + ' ' + 'z'.repeat(6000), j + k))); vs.push(V); }
      await w.elapse(120_000, 10_000, true);
      await down(w, 'D'); for (const k of KS) fs.rmSync(nodePath.join(w.dirs.D, k), { recursive: true, force: true });
      w.hub.stored.length = 0; let on = true; w.hub.holdFilter = (dev, _g, _f) => (on && dev === 'A' && R() < share ? 'drop' : 'store');
      await w.restart('D');
      const total = async (): Promise<number> => { let n = 0; for (const V of vs) n += (await w.readAll('D', V)).length; return n; };
      const want = vs.map((_, i) => (i % 3 === 0 ? 700 : 5)).reduce((a, b) => a + b, 0);
      await w.elapse(300_000, 5_000, true); const mid = await total(); on = false;
      let doneAt = -1; for (let t = 0; t < 120; t++) { await w.elapse(10_000, 5_000, true); if ((await total()) === want) { doneAt = (t + 1) * 10; break; } }
      let bytesOk = true; for (const V of vs) { const a = (await w.readAll('A', V)).map(String).join(''); const d = (await w.readAll('D', V)).map(String).join(''); if (a !== d) bytesOk = false; }
      say('share', share, 'D lines after 300 s of drops', mid, 'of', want, 'complete', doneAt >= 0 ? doneAt + ' s after drops stopped' : 'NEVER (20 min)', 'bytes identical', bytesOk, 'status', (await w.devs.D.rep.status(vs[0])).state);
    } finally { await w.stopAll(); w.cleanup(); }
  }, 3_000_000);
});
