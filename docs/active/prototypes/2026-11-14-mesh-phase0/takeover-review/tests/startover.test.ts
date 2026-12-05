// D: can a hostile paired device make "start over" drop lines only this device holds, by merely CLAIMING to hold them?
import { randomBytes } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { repWorld, wireId, lineSet, type World } from '@t/mesh/replicator-world';
import { headsBodyOf, KIND_HEADS } from '@src/main/mesh/replicator/wire';

let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w = null; });
const EXTRA = lineSet(2, 'extra', 10);

describe('D. start over trusts a peer CLAIM that is exactly this device\'s head', () => {
  it('HOSTILE: C first lies (makes B stuck), then claims B\'s exact 12-line head without holding it; startOver keeps no leftover, so the 2 extra lines are not listed anywhere', async () => {
    const world = await repWorld(['A', 'B', 'C'], { discoveryMs: 600_000 }); w = world;
    const V = wireId('hostile-same');
    await world.create('A', V); await world.append('A', V, lineSet(10));
    await vi.waitFor(async () => { for (const n of ['B', 'C']) expect((await world.heads(n, V)).lines).toBe(10); });
    await world.settle();
    const local = (await world.localOf('B', V)) as Buffer;
    await world.devs.B.store.append(local, 0, 10, EXTRA);
    world.devs.C.rep.stop();
    const send = (lines: number, hash: Buffer) => world.devs.C.link.sendLive({ group: 'rep.live', kind: KIND_HEADS, body: headsBodyOf({ page: 0, of: 1, ask: false, heads: [{ version: V, lines, hash, conversationHash: randomBytes(32), stamp: 1, state: 'ok' }] }) });
    send(12, randomBytes(32));
    await vi.waitFor(async () => expect(['diverged', 'stuck', 'faulted']).toContain((await world.devs.B.rep.status(V)).state), { timeout: 30_000, interval: 25 });
    const h = await world.devs.B.store.head(local);
    // C now claims exactly what B holds (it never held those lines: nobody but B has them)
    send(h.lines, Buffer.from(h.hash, 'hex'));
    await world.elapse(5_000, 1_000, true);
    const st = await world.devs.B.rep.status(V);
    const r = await world.devs.B.rep.startOver(V);
    await world.elapse(120_000, 10_000, true);
    const view = await world.devs.B.rep.unlistedView();
    const out = `stateBefore=${st.state} startOver=${JSON.stringify(r)} leftoversListed=${view.length}`;
    require('node:fs').writeFileSync(require('node:os').tmpdir() + '/tk-startover.txt', out);
    // the two lines exist ONLY on B. They must still be reachable as a second version.
    expect(view.length, out).toBeGreaterThan(0);
  }, 600_000);
});
