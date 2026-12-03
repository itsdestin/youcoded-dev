// Review 9, item 6: an UNLISTED candidate that is damaged hides a shorter, healthy unlisted candidate (the "in a longer copy" step ignores the damaged region; only LISTED covers were given a good-lines mark).
import { describe, it } from 'vitest';
import { repWorld, wireId, lineSet } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/tests/mesh/replicator-world';
import { down } from './h9';
const say = (...a: any[]) => console.log('R9', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
describe('d6', () => {
  it('damaged longer candidate hides shorter healthy candidate', async () => {
    const w = await repWorld(['A', 'B'], { discoveryMs: 600_000 });
    try {
      const V = wireId('r9-view');
      await w.create('A', V); await w.append('A', V, lineSet(5, 'old')); await w.settle();
      await down(w, 'B'); const dev = await w.restart('B', { graceful: true, start: false });
      const vl = (await w.localOf('B', V)) as Buffer; const X1 = Buffer.alloc(32, 1); const X2 = Buffer.alloc(32, 2);
      await dev.store.forkVersion(vl, 3, X1); await dev.store.append(X1, 0, 3, lineSet(2, 'first', 3));
      await dev.store.forkVersion(X1, 5, X2); await dev.store.append(X2, 0, 5, lineSet(2, 'second', 5));
      await dev.rep.start(); await w.elapse(60_000, 10_000, true);
      say('normal view', (await w.devs.B.rep.unlistedView()).map((x: any) => x.lines));
      const st = w.devs.B.store; const orig = st.head.bind(st);
      st.head = (async (v: Buffer) => { const h = await orig(v); return v.equals(X2) ? { ...h, damagedFromLine: 1 } : h; }) as typeof st.head;
      say('with X2 damaged from line 1', (await w.devs.B.rep.unlistedView()).map((x: any) => ({ lines: x.lines, copies: x.copies.length })));
    } finally { await w.stopAll(); w.cleanup(); }
  }, 600_000);
});
