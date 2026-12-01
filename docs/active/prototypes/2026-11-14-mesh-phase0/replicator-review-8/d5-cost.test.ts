// Review 8, D5: cost of start() and unlistedView() with N orphan copies (replicator announcements lost on B, store kept, all peers offline).
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { describe, it } from 'vitest';
import { repWorld, wireId, lineSet, down } from './h8';
const say = (...a: any[]) => console.log('R8', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
describe('d5', () => {
  it('cost', async () => {
    const N = Number(process.env.N ?? 300);
    const w = await repWorld(['A', 'B'], { discoveryMs: 600_000 });
    try {
      for (let i = 0; i < N; i++) { const V = wireId('c' + i); await w.create('A', V, { chatId: 'synthetic:c' + i }); await w.append('A', V, lineSet(3 + (i % 5), 'c' + i)); if (i % 100 === 99) await w.settle(300_000, 15, 3); }
      await w.elapse(120_000, 10_000, true);
      w.devs.A.carrier.setOnline(false);
      await down(w, 'B'); fs.rmSync(nodePath.join(w.dirs.B, 'replicator'), { recursive: true, force: true });
      await w.restart('B', { graceful: false, start: false });
      const t0 = Date.now(); await w.devs.B.rep.start(); const t1 = Date.now();
      const v = await (w.devs.B.rep as any).unlistedView(); const t2 = Date.now();
      say('N', N, 'start ms', t1 - t0, 'unlistedView ms', t2 - t1, 'entries', v.length);
    } finally { await w.stopAll(); w.cleanup(); }
  }, 3_000_000);
});
