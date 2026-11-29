// D4 (item 7): orphan recovery under a fault-injecting filesystem: crash (torn write) at EVERY file operation of A's start after its replicator folder was put back,
// with power loss (unsynced bytes may not survive, a random subsequence of unsynced writes survive), and ENOSPC from the n-th allocation. After each: clean restart, check.
import * as fs from 'node:fs'; import * as nodePath from 'node:path'; import * as os from 'node:os';
import { afterEach, describe, it } from 'vitest';
import { createRoot, createFork, repWorld, lineSet, snap, restore, down, view, rng, type World, KS } from './h6';
import { FaultFs } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/fault-fs';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('D4', () => {
  it('sweep', async () => {
    w = await repWorld(['A', 'B', 'H'], { discoveryMs: 600_000, bound: true }); const world = w;
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(5, 'real')); await world.settle(); await world.elapse(60_000, 10_000, true);
    const sA = nodePath.join(world.dirs.A, '..', 'd4-sA'); snap(world, 'A', sA);
    const F = await createFork(world, 'H', V, 3, 'fork:1'); await world.append('H', F, lineSet(4, 'FORGED', 3)); await world.elapse(120_000, 10_000, true);
    const forged = (await world.readAll('H', F)).map(String);
    await down(world, 'A'); restore(world, 'A', sA, ['replicator']); // the damage
    const pre = nodePath.join(world.dirs.A, '..', 'd4-pre'); snap(world, 'A', pre);
    const mode = process.env.R6MODE ?? 'crash'; const R = rng(77); let bad = 0; let runs = 0; const shadow = fs.mkdtempSync(nodePath.join(os.tmpdir(), 'r6shadow-'));
    for (let k = 1; k < 400; k++) {
      await down(world, 'A').catch(() => 0); restore(world, 'A', pre);
      const ffs = mode === 'enospc' ? new FaultFs(0, { tear: true, enospcFrom: k }) : new FaultFs(k, { tear: true, powerLoss: true, shadowDir: shadow, revertOverwrites: R() < 0.5, reorder: R });
      await world.restart('A', { graceful: false, fs: ffs as any }).catch(() => 0);
      await world.elapse(200_000, 10_000, true).catch(() => 0);
      const crashed = (ffs as any).crashed || mode === 'enospc';
      if (mode !== 'enospc' && !(ffs as any).crashed && k > 5) { /* ran to the end without reaching op k: sweep finished */ if (runs > 0) { console.log('sweep finished at k=' + k); break; } }
      runs++;
      if ((ffs as any).crashed) await ffs.applyPowerLoss().catch(() => 0);
      await world.restart('A', { graceful: false }).catch((e: Error) => { console.log('k=' + k + ' RESTART FAILED ' + e.message.slice(0, 100)); bad++; });
      await world.elapse(400_000, 10_000, true).catch(() => 0);
      const have = new Set<string>(); const probs: string[] = [];
      for (const n of ['A', 'B']) for (const v of world.devs[n].rep.versions()) { const ls = (await world.readAll(n, v)).map(String); if (new Set(ls).size !== ls.length) probs.push('dup in ' + n + v.toString('hex').slice(0, 6)); ls.forEach((l) => have.add(l)); const st = await world.devs[n].rep.status(v); if (['faulted', 'stuck', 'diverged'].includes(st.state)) probs.push(n + ':' + v.toString('hex').slice(0, 6) + ' ' + st.state + ' ' + st.reason); }
      const lostForged = forged.filter((l) => !have.has(l)); if (lostForged.length) probs.push('forged lines unlisted (the recovery target): ' + lostForged.length);
      const missingA = forged.filter((l) => ![...[]].includes(l as never)).length; void missingA;
      if (probs.length) { bad++; console.log('k=' + k + ' mode=' + mode + ' ' + probs.join(' ; ')); console.log('  view A ' + JSON.stringify(await view(world, 'A')).slice(0, 700)); }
    }
    console.log('D4 mode=' + mode + ' runs=' + runs + ' bad=' + bad); fs.rmSync(shadow, { recursive: true, force: true });
  }, 1_800_000);
});
