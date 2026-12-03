// Review 9, item 4 crash window: the store gets the refilled lines (fsynced) and the process dies BEFORE the own record follows. Emulated by making ownRefilled do nothing (the process then "dies": restart over the same folders).
// Own oracle: after the restart and a long time with all peers healthy, can the writer write again? what does status say?
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { randomBytes } from 'node:crypto';
import { describe, it } from 'vitest';
import { repWorld, lineSet, createRoot, down, snap, restore, KS } from './h9';
import { OwnRecords } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/own-record';
import { realFs } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/fsio';
const say = (...a: any[]) => console.log('R9', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
describe('d2', () => {
  for (const crash of [true, false]) it('crash=' + crash, async () => {
    const w = await repWorld(['A', 'B'], { discoveryMs: 60_000, bound: true });
    try {
      const V = await createRoot(w, 'A');
      const sA = nodePath.join(w.dirs.A, '..', 'r9d2-sA-' + process.pid); snap(w, 'A', sA, ['store']);
      await w.append('A', V, lineSet(11, 'x')); await w.elapse(30_000, 5000, true);
      await down(w, 'A');
      await new OwnRecords(realFs, nodePath.join(w.dirs.A, 'replicator', 'own'), nodePath.join(w.dirs.A, 'witness')).save(V, { lines: 7, hash: randomBytes(32).toString('hex') });
      restore(w, 'A', sA, ['store']);
      const A2 = await w.restart('A', { graceful: false, start: false });
      if (crash) (A2.rep as any).ownRefilled = async () => { /* the process died here */ };
      await A2.rep.start();
      await w.elapse(200_000, 10_000, true);
      say('crash', crash, 'after refill lines', (await w.heads('A', V)).lines);
      if (crash) { await down(w, 'A'); await w.restart('A', { graceful: false }); }
      await w.elapse(1_800_000, 30_000, true);
      const st = await w.devs.A.rep.status(V); say('status', st.state, st.reason);
      try { const r = await w.append('A', V, lineSet(1, 'y', 11)); say('append', r.result); } catch (e) { say('append refused', (e as Error).message.slice(0, 120)); }
      await w.elapse(7_200_000, 60_000, true);
      const st2 = await w.devs.A.rep.status(V); say('status 2h later', st2.state, st2.reason);
      try { const r = await w.append('A', V, lineSet(1, 'z', 12)); say('append 2', r.result); } catch (e) { say('append 2 refused', (e as Error).message.slice(0, 120)); if (!crash) throw e; }
    } finally { await w.stopAll(); w.cleanup(); }
  }, 3_600_000);
});
