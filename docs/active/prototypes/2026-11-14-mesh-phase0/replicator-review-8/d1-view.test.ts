// Review 8, D1: the local unlisted view. (a) re-teach clears it with no residue; (b) while nobody re-teaches it shows the copy; (c) a longer unlisted copy next to a listed shorter one is shown;
// (d) nothing a hostile device sends changes it.
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { describe, it } from 'vitest';
import { repWorld, lineSet, createRoot, createFork, down, unl, view, KS, snap, restore } from './h8';
const say = (...a: any[]) => console.log('R8', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
describe('d1', () => {
  it('a: announcement lost on B only; peers re-teach', async () => {
    const w = await repWorld(['A', 'B', 'C'], { discoveryMs: 60_000, bound: true });
    try {
      const V = await createRoot(w, 'A'); await w.append('A', V, lineSet(5, 'a')); await w.elapse(30_000, 5000, true);
      await down(w, 'B'); for (const d of ['intro', 'intro-copy']) fs.rmSync(nodePath.join(w.dirs.B, 'replicator', d), { recursive: true, force: true });
      await w.restart('B', { graceful: false, start: false }); await w.devs.B.rep.start();
      say('after start, before settle: view', await unl(w, 'B'), 'versions', await view(w, 'B'));
      await w.elapse(120_000, 5000, true);
      say('after re-teach: view', await unl(w, 'B'), 'versions', await view(w, 'B'), 'unlistedCopies', JSON.stringify((w.devs.B.rep as any).unlistedCopies()), 'counters', JSON.stringify(w.devs.B.rep.counters()));
      await w.append('A', V, lineSet(2, 'a2')); await w.elapse(60_000, 5000, true);
      say('after more lines: B', await view(w, 'B'), 'view', await unl(w, 'B'));
    } finally { await w.stopAll(); w.cleanup(); }
  }, 600_000);
  it('b: nobody re-teaches (A and C offline during B restart, gone for good)', async () => {
    const w = await repWorld(['A', 'B', 'C'], { discoveryMs: 60_000, bound: true });
    try {
      const V = await createRoot(w, 'A'); await w.append('A', V, lineSet(5, 'a')); await w.elapse(30_000, 5000, true);
      w.devs.A.carrier.setOnline(false); w.devs.C.carrier.setOnline(false);
      await down(w, 'B'); fs.rmSync(nodePath.join(w.dirs.B, 'replicator'), { recursive: true, force: true });
      await w.restart('B', { graceful: false, start: false }); await w.devs.B.rep.start(); await w.elapse(600_000, 20_000, true);
      say('B versions', await view(w, 'B'), 'view', await unl(w, 'B'));
      // hostile (C) comes back online and announces a fork of V with other lines: must not touch the view
      w.devs.C.carrier.setOnline(true); await w.elapse(60_000, 5000, true);
      say('C online again, B view', await unl(w, 'B'), 'B versions', await view(w, 'B'));
      w.devs.A.carrier.setOnline(true); await w.elapse(180_000, 5000, true);
      say('A online again, B view', await unl(w, 'B'), 'B versions', await view(w, 'B'));
    } finally { await w.stopAll(); w.cleanup(); }
  }, 600_000);
  it('c: honest writer got ahead; B (restored from old backup of store only) holds a prefix, also a longer orphan copy elsewhere', async () => {
    const w = await repWorld(['A', 'B'], { discoveryMs: 60_000, bound: true });
    try {
      const V = await createRoot(w, 'A'); await w.append('A', V, lineSet(4, 'a')); await w.elapse(30_000, 5000, true);
      const f = nodePath.join(w.dirs.A, '..', 'snB'); snap(w, 'B', f);
      await w.append('A', V, lineSet(4, 'b')); await w.elapse(30_000, 5000, true);
      // A now loses announcements while holding 8 lines; B is cut off
      w.devs.B.carrier.setOnline(false);
      await down(w, 'A'); for (const d of ['intro', 'intro-copy']) fs.rmSync(nodePath.join(w.dirs.A, 'replicator', d), { recursive: true, force: true });
      await w.restart('A', { graceful: false, start: false }); await w.devs.A.rep.start(); await w.elapse(60_000, 5000, true);
      say('A (writer, announcement lost) versions', await view(w, 'A'), 'view', await unl(w, 'A'), 'status counters', JSON.stringify(w.devs.A.rep.counters()));
      w.devs.B.carrier.setOnline(true); await w.elapse(300_000, 5000, true);
      say('later A', await view(w, 'A'), await unl(w, 'A'), 'B', await view(w, 'B'));
      try { const r = await w.append('A', V, lineSet(1, 'z')); say('A append ->', r.result); } catch (e) { say('A append refused', (e as Error).message); }
    } finally { await w.stopAll(); w.cleanup(); }
  }, 600_000);
});
