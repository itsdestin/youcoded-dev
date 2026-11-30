// D3 (item 5): per-writer byte budget resets on restart. Budget set to 20 KB for the test (product: 8 GiB). Hostile H writes a lot into its own fork; A takes it in.
import { afterEach, describe, it } from 'vitest';
import * as nodePath from 'node:path';
import { createRoot, createFork, repWorld, lineSet, dirSize, down, type World } from './h7';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('D3', () => {
  it('budget per run: restarting the honest device lets the hostile device write more', async () => {
    w = await repWorld(['A', 'H'], { discoveryMs: 600_000, bound: true, writerBytesBudget: 20_000 }); const world = w;
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(3)); await world.settle();
    const F = await createFork(world, 'H', V, 1, 'junk');
    const sz = () => dirSize(nodePath.join(world.dirs.A, 'store'));
    const t0 = sz();
    for (let round = 0; round < 6; round++) {
      for (let i = 0; i < 60; i++) { await world.append('H', F, lineSet(5, 'JUNK' + round + '-' + i, i * 5 + round * 300)).catch(() => 0); await world.elapse(3_000, 1_000, true); }
      const st = await world.devs.A.rep.status(F);
      console.log(`round ${round}: A store bytes ${sz() - t0}, A lines of F ${(await world.heads('A', F)).lines}, H lines ${(await world.heads('H', F)).lines}, status ${st.state} ${st.reason}`);
      await down(world, 'A'); await world.restart('A', { graceful: true });
    }
  }, 900_000);
});
