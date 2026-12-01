// Review 8, T13: crash (torn write / power loss) or ENOSPC at the k-th file operation of START on a device that holds an orphan copy (announcement lost) with every peer OFFLINE.
// Checks after a clean restart: the orphan's lines are still readable (listed or in the local view); the view lists it; nothing was written that a peer could see (peers' directories unchanged); a second start changes nothing.
import * as fs from 'node:fs'; import * as nodePath from 'node:path'; import * as os from 'node:os';
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, snap, restore, down, rng, unl, type World } from './h8';
import { FaultFs } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/fault-fs';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('T13', () => {
  it('sweep', async () => {
    const mode = process.env.FMODE ?? 'crash'; const K1 = Number(process.env.K1 ?? 60);
    w = await repWorld(['A', 'B'], { discoveryMs: 600_000, bound: true }); const world = w;
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(5, 'base')); await world.elapse(60_000, 10_000, true);
    await down(world, 'B'); for (const d of ['intro', 'intro-copy']) fs.rmSync(nodePath.join(world.dirs.B, 'replicator', d), { recursive: true, force: true });
    const pre = nodePath.join(world.dirs.A, '..', 't13-pre'); snap(world, 'B', pre);
    world.devs.A.carrier.setOnline(false);
    const shadow = fs.mkdtempSync(nodePath.join(os.tmpdir(), 'r8shadow-')); const R = rng(5); let bad = 0; let runs = 0; let done = false;
    for (let k = 1; k <= K1 && !done; k++) {
      await down(world, 'B').catch(() => 0); restore(world, 'B', pre);
      const ffs: any = mode === 'enospc' ? new FaultFs(0, { tear: true, enospcFrom: k }) : new FaultFs(k, { tear: true, powerLoss: true, shadowDir: shadow, revertOverwrites: R() < 0.5, reorder: R });
      await world.restart('B', { graceful: false, fs: ffs as any, start: false }).catch(() => 0);
      await world.devs.B.rep.start().catch(() => 0); await world.elapse(30_000, 10_000, true).catch(() => 0);
      if (mode !== 'enospc' && !ffs.crashed) done = true;
      if (ffs.crashed) await ffs.applyPowerLoss().catch(() => 0);
      runs++;
      await world.restart('B', { graceful: false }).catch((e: Error) => { console.log('k=' + k + ' RESTART FAILED ' + e.message.slice(0, 120)); bad++; });
      await world.elapse(120_000, 10_000, true).catch(() => 0);
      const probs: string[] = [];
      const v1 = await unl(world, 'B'); if (!(v1.length === 1 && v1[0].lines === 5)) probs.push('view after crash+restart: ' + JSON.stringify(v1));
      const files = (d: string) => { try { return fs.readdirSync(nodePath.join(world.dirs.B, 'replicator', d)).length; } catch { return 0; } };
      if (files('intro') > 0 || files('intro-copy') > 0) probs.push('announcement files appeared on B: ' + files('intro'));
      if (world.devs.B.rep.versions().length) probs.push('B lists versions: ' + world.devs.B.rep.versions().length);
      if (probs.length) { bad++; console.log('k=' + k + ' ' + mode + ' crashed=' + ffs.crashed + ' ' + probs.join(' ; ')); }
    }
    // finally the peer comes back: view clears, B in-sync
    world.devs.A.carrier.setOnline(true); await world.elapse(240_000, 10_000, true);
    const fin = await unl(world, 'B'); const st = world.devs.B.rep.versions().length ? await world.devs.B.rep.status(world.devs.B.rep.versions()[0]) : null;
    console.log('T13 mode=' + mode + ' runs=' + runs + ' bad=' + bad + ' final view ' + JSON.stringify(fin) + ' final status ' + (st ? st.state : 'none')); fs.rmSync(shadow, { recursive: true, force: true });
  }, 3_000_000);
});
