// Review 9, item 4: the record of the highest signed head must never be lowered by a genuinely signed LOWER head. A's store is rolled back to 4 lines, its record names 10; a peer that only holds a signed point at 7 serves 5..7.
// Expected: A keeps refusing writes (behind its own signed head: lines 8..10 are missing everywhere), with a named state; it must NOT become writable by refilling to 7.
import * as nodePath from 'node:path';
import { describe, it, expect } from 'vitest';
import { repWorld, lineSet, createRoot, down, snap, restore, KS } from './h9';
const say = (...a: any[]) => console.log('R9', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
describe('d5', () => {
  it('lower signed point does not lower record', async () => {
    const w = await repWorld(['A', 'B'], { discoveryMs: 60_000, bound: true });
    try {
      const V = await createRoot(w, 'A');
      await w.append('A', V, lineSet(4, 'p')); await w.elapse(20_000, 5000, true);
      const s4 = nodePath.join(w.dirs.A, '..', 'r9d5-s4-' + process.pid); snap(w, 'A', s4, ['store']);
      await w.append('A', V, lineSet(3, 'q', 4)); await w.elapse(20_000, 5000, true);
      const sB7 = nodePath.join(w.dirs.A, '..', 'r9d5-b7-' + process.pid); await down(w, 'B'); snap(w, 'B', sB7, KS);
      await w.restart('B');
      await w.append('A', V, lineSet(3, 'r', 7)); await w.elapse(20_000, 5000, true);
      await down(w, 'B'); restore(w, 'B', sB7, KS);                                         // B now holds only 7 lines (and the signed points up to 7)
      await down(w, 'A'); restore(w, 'A', s4, ['store']);                                    // A: store 4 lines, records name 10
      await w.restart('B', { graceful: false }); await w.restart('A', { graceful: false });
      await w.elapse(1_800_000, 20_000, true);
      say('A lines', (await w.heads('A', V)).lines); const st = await w.devs.A.rep.status(V); say('A status', st.state, st.reason);
      let wrote = false; try { const r = await w.append('A', V, lineSet(1, 'n', 7)); wrote = r.result === 'saved'; say('append', r.result); } catch (e) { say('append refused', (e as Error).message.slice(0, 100)); }
      expect(wrote, 'writer must not write on top of 7 lines when it signed 10').toBe(false);
      expect(['stuck', 'refilling', 'diverged']).toContain(st.state);
    } finally { await w.stopAll(); w.cleanup(); }
  }, 3_000_000);
});
