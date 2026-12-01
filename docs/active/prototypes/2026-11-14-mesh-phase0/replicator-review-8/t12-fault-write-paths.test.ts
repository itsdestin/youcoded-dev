// T12-8 (item 7): fault injection on write paths OTHER than recovery start: the writer appends (own record, signed points, store), creates a new chat (announcement save, own record), under a FaultFs that
// tears a write / loses power at the k-th file operation, or fails with ENOSPC from the k-th. Then a clean restart. Checks: every line acked BEFORE the fault is listed on A or B; no dup; writer can write; all
// versions end in-sync-equal or in a loud state; a quiet stall is a failure.
import * as fs from 'node:fs'; import * as nodePath from 'node:path'; import * as os from 'node:os';
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, snap, restore, down, rng, type World } from './h8';
import { FaultFs } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/fault-fs';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('T12-8', () => {
  it('sweep', async () => {
    const mode = process.env.FMODE ?? 'crash'; const K0 = Number(process.env.K0 ?? 1); const K1 = Number(process.env.K1 ?? 150); const scen = process.env.SCEN ?? 'append';
    w = await repWorld(['A', 'B'], { discoveryMs: 600_000, bound: true }); const world = w;
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(3, 'base')); await world.settle(); await world.elapse(60_000, 10_000, true);
    const pre = nodePath.join(world.dirs.A, '..', 't12-pre' + process.pid); snap(world, 'A', pre); const preB = nodePath.join(world.dirs.A, '..', 't12-preB' + process.pid); snap(world, 'B', preB);
    const R = rng(91); const shadow = fs.mkdtempSync(nodePath.join(os.tmpdir(), 'r8shadow-')); let bad = 0; let runs = 0; let reachedEnd = false;
    for (let k = K0; k <= K1; k++) {
      await down(world, 'A').catch(() => 0); await down(world, 'B').catch(() => 0); restore(world, 'A', pre); restore(world, 'B', preB);
      const ffs: any = mode === 'enospc' ? new FaultFs(0, { tear: true, enospcFrom: k }) : new FaultFs(k, { tear: true, powerLoss: true, shadowDir: shadow, revertOverwrites: R() < 0.5, reorder: R });
      await world.restart('B', { graceful: false }).catch(() => 0);
      await world.restart('A', { graceful: false, fs: ffs as any }).catch(() => 0); await world.elapse(130_000, 10_000, true).catch(() => 0);
      const acked: string[] = []; let Z: Buffer | null = null;
      for (let j = 0; j < 3; j++) { const ls = lineSet(2, 'k' + k + 'j' + j); try { const r = await world.append('A', V, ls); if (r.result === 'saved' && !(ffs.crashed)) acked.push(...ls.map(String)); } catch { /* refused */ } }
      if (scen === 'newchat') { try { Z = await createRoot(world, 'A', 'synthetic:chat-z' + k); const ls = lineSet(2, 'z' + k); const r = await world.append('A', Z, ls); if (r.result === 'saved' && !ffs.crashed) acked.push(...ls.map(String)); } catch { /* refused */ } }
      await world.elapse(60_000, 10_000, true).catch(() => 0);
      const crashed = ffs.crashed || mode === 'enospc'; if (mode !== 'enospc' && !ffs.crashed) { reachedEnd = true; }
      if (ffs.crashed) await ffs.applyPowerLoss().catch(() => 0);
      runs++;
      await world.restart('A', { graceful: false }).catch((e: Error) => { console.log('k=' + k + ' RESTART FAILED ' + e.message.slice(0, 120)); bad++; });
      await world.elapse(900_000, 15_000, true).catch(() => 0);
      const probs: string[] = []; const have = new Set<string>();
      for (const n of ['A', 'B']) for (const v of world.devs[n].rep.versions()) { const ls = (await world.readAll(n, v)).map(String); if (new Set(ls).size !== ls.length) probs.push('dup ' + n); ls.forEach((l) => have.add(l)); }
      const lost = acked.filter((l) => !have.has(l)); if (lost.length) probs.push('ACKED LINES LOST ' + lost.length);
      try { const r = await world.append('A', V, lineSet(1, 'post' + k)); if (r.result !== 'saved') probs.push('writer post-append ' + r.result); } catch (e) { probs.push('writer refuses: ' + (e as Error).message.slice(0, 80)); }
      await world.elapse(300_000, 15_000, true).catch(() => 0);
      for (const v of world.devs.A.rep.versions()) { const a = await world.devs.A.rep.status(v); const b = world.devs.B.rep.versions().some((x) => x.equals(v)) ? await world.devs.B.rep.status(v) : null; const la = (await world.readAll('A', v)).map(String).join(''); const lb = b ? (await world.readAll('B', v)).map(String).join('') : null;
        if (a.state !== 'in-sync' || !b || b.state !== 'in-sync' || la !== lb) probs.push('end ' + v.toString('hex').slice(0, 6) + ' A=' + a.state + '/' + (a.reason ?? '').slice(0, 40) + ' B=' + (b ? b.state + '/' + (b.reason ?? '').slice(0, 40) : 'absent') + (la === lb ? '' : ' DIFFERENT')); }
      if (probs.length && process.env.EXTRA) { await world.elapse(Number(process.env.EXTRA), 30_000, true).catch(() => 0); for (const v of world.devs.A.rep.versions()) { const a = await world.devs.A.rep.status(v); const b = world.devs.B.rep.versions().some((x) => x.equals(v)) ? await world.devs.B.rep.status(v) : null; console.log('EXTRA ' + v.toString('hex').slice(0, 6) + ' A=' + a.state + '/' + a.reason + ' B=' + (b ? b.state + '/' + b.reason : 'absent') + ' countersB=' + JSON.stringify(world.devs.B.rep.counters()) + ' peerViewB=' + JSON.stringify(world.devs.B.rep.peerView(v))); } }
      if (probs.length) { bad++; console.log('k=' + k + ' ' + mode + ' ' + scen + ' crashed=' + crashed + ' ' + probs.join(' ; ')); }
      if (mode !== 'enospc' && reachedEnd && runs > 3) { console.log('sweep reached the end of operations at k=' + k); break; }
    }
    console.log('T12-8 scen=' + scen + ' mode=' + mode + ' runs=' + runs + ' bad=' + bad); fs.rmSync(shadow, { recursive: true, force: true });
  }, 3_000_000);
});
