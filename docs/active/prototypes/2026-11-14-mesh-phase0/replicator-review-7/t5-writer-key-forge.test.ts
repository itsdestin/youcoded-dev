// T5 (item 6): the model's forge-4 signs a one-line KIND_LINES from index 0 with the key of a roster device that may BE the writer. Deterministic orders: forged-before-A-has-lines / forged-after.
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, viewAll, type World } from './h7';
import { chatGroup } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/ctx'; import { chainStep } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store'; import { KIND_LINES, linesBody, headMessage } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire'; import { signWith } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/crypto/identity';
import { line } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/tests/mesh/replicator-world';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
for (const order of ['after', 'before']) describe('T5 ' + order, () => {
  it('writer key forged line', async () => {
    w = await repWorld(['A', 'B', 'C'], { discoveryMs: 600_000, bound: true }); const world = w;
    const V = await createRoot(world, 'B'); await world.append('B', V, lineSet(1, 'r')); await world.settle(); await world.elapse(30_000, 10_000, true);
    if (order === 'before') { world.devs.A.carrier.setOnline(false); }
    await world.append('B', V, lineSet(2, 's')); await world.elapse(30_000, 10_000, true);
    const forged = [line('forged 1', 0)]; const h = chainStep(Buffer.alloc(32, 1), forged[0]);
    await world.devs.B.link.sendDurable({ group: chatGroup(world.setId, 'synthetic:chat-1'), kind: KIND_LINES, line: true, body: linesBody({ version: V, from: 0, lines: forged, head: { lines: 0, hash: h, sig: signWith(world.ids.B, headMessage(V, 1, h)) } }) });
    await world.elapse(60_000, 10_000, true);
    world.devs.A.carrier.setOnline(true); await world.append('B', V, lineSet(2, 't')); await world.elapse(3_600_000, 30_000, true);
    await viewAll(world, ['A', 'B', 'C']);
  }, 300_000);
});
