// T2: can a hostile ROSTER device H label its own forged version as recovered + writer-verified (fork and root)?
import { randomBytes } from 'node:crypto';
import { afterEach, describe, it } from 'vitest';
import { createRoot, createFork, repWorld, lineSet, viewAll, rec, type World } from './h7';
import { deriveRootId } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/directory';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('T2', () => {
  it('forged mark', async () => {
    w = await repWorld(['A', 'B', 'H'], { discoveryMs: 600_000, bound: true }); const world = w;
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(6, 'real')); await world.settle(); await world.elapse(60_000, 10_000, true);
    const F = await createFork(world, 'H', V, 3, 'recovered:writer-verified:abcdef01');
    await world.append('H', F, lineSet(2, 'FORGED'));
    // root with a recovered token too
    const nonce = randomBytes(16); const chat = 'synthetic:chat-1'; const R = deriveRootId(world.setId, chat, world.ids.H.deviceId, nonce);
    try { await world.devs.H.rep.createVersion({ version: R, chatId: chat, runtime: 'claude-code', parent: null, forkLine: null, forkHash: null, token: world.ids.H.deviceId.toString('hex') + ':recovered:writer-verified:abcdef02', nonce } as any); await world.append('H', R, lineSet(2, 'FORGEDROOT')); console.log('root with recovered token created'); } catch (e) { console.log('root create refused', (e as Error).message); }
    await world.elapse(300_000, 15_000, true);
    for (const n of ['A', 'B']) { console.log(n, 'recoveredVersions', JSON.stringify(rec(world, n))); for (const v of world.devs[n].rep.versions()) { const st: any = await world.devs[n].rep.status(v); console.log('  ', v.toString('hex').slice(0, 8), st.state, JSON.stringify(st.recovered), 'lines', (await world.readAll(n, v)).map((b) => b.toString().slice(30, 60)).slice(-2).join(';')); } }
  }, 300_000);
});
