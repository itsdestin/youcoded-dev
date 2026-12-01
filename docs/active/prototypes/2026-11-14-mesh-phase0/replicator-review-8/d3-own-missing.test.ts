// Review 8, D3 (item D): writer A restored (store only) to before its last lines; B and C also restored to before them (nobody honest holds them). Hostile X (roster) claims to hold them (lying heads) and withholds.
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { describe, it } from 'vitest';
import { repWorld, lineSet, createRoot, down, snap, restore, KS } from './h8';
import { KIND_HEADS, headsBodyOf, KIND_NAK, nakBodyOf } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
import { randomBytes } from 'node:crypto';
const say = (...a: any[]) => console.log('R8', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
describe('d3', () => {
  for (const claim of [0, 1]) it('claim=' + claim, async () => {
    const w = await repWorld(['A', 'B', 'C', 'X'], { discoveryMs: 60_000, bound: true });
    try {
      w.devs.X.rep.stop();
      const V = await createRoot(w, 'A'); await w.append('A', V, lineSet(3, 'a')); await w.elapse(30_000, 5000, true);
      const sn: Record<string, string> = {}; for (const n of ['A', 'B', 'C']) { sn[n] = nodePath.join(w.dirs.A, '..', 'sn-' + n); snap(w, n, sn[n]); }
      await w.append('A', V, lineSet(3, 'b')); await w.elapse(30_000, 5000, true);
      for (const n of ['B', 'C']) { await down(w, n); restore(w, n, sn[n], KS); }
      await down(w, 'A'); restore(w, 'A', sn.A, ['store']);        // A: own record (replicator/witness) says 6, store holds 3
      for (const n of ['B', 'C', 'A']) await w.restart(n, { graceful: false, start: false });
      for (const n of ['B', 'C', 'A']) await w.devs[n].rep.start();
      const H = (n: number) => headsBodyOf({ page: 0, of: 1, ask: false, heads: [{ version: V, lines: n, hash: randomBytes(32), conversationHash: randomBytes(32), stamp: 1, state: 'ok' }] });
      for (let t = 0; t < 60; t++) { if (claim) w.devs.X.link.sendLive({ group: 'rep.live', kind: KIND_HEADS, body: H(6) }); await w.elapse(60_000, 10_000, true); if ([0, 4, 9, 29, 59].includes(t)) { const st = await w.devs.A.rep.status(V); say('claim', claim, 'min', t + 1, 'A', st.state, st.reason); } }
      try { const r = await w.append('A', V, lineSet(1, 'c')); say('A append', r.result); } catch (e) { say('A append refused', (e as Error).message); }
    } finally { await w.stopAll(); w.cleanup(); }
  }, 1_800_000);
});
