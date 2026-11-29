// D3: can a hostile roster device (C) make an honest device (B) answer at full speed forever, using only genuine old signed batches and an unsigned claim of more lines?
import { afterEach, describe, it } from 'vitest';
import { repWorld, wireId, lineSet, type World } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/tests/mesh/replicator-world';
import { KIND_LINES, KIND_WANT, KIND_HEADS, headMessage, headsBodyOf, linesBody, parseWantBody } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
import { chainStep, unhex } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/chain';
import { signWith } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/crypto/identity';
import { GROUP_LIVE } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
import { randomBytes } from 'node:crypto';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('D3 replay loop', () => {
  it('hostile claim + replayed genuine batch', async () => {
    w = await repWorld(['A', 'B', 'C'], { discoveryMs: 600_000 }); const world = w; const V = wireId('d3');
    await world.create('A', V); const ls = lineSet(10, 'g'); await world.append('A', V, ls); await world.settle();
    // C becomes hostile: its honest replicator is stopped and its frame handler replaced
    world.devs.C.rep.stop();
    let answered = 0; const K = 4;
    // genuine signed batch of the first K lines (what C legitimately held)
    const store0 = unhex((await world.devs.A.store.hashAt(await world.local('A', V), 0, 0)) as string); let chain = store0; for (let i = 0; i < K; i++) chain = chainStep(chain, ls[i]);
    const sig = signWith(world.ids.A, headMessage(V, K, chain));
    const bId = world.ids.B.deviceId;
    world.devs.C.rep.onFrame = async (f: any) => {
      if (f.header.kind === KIND_WANT) { const wb = parseWantBody(f.body); if (!wb.intro && wb.version.equals(V)) { answered++; world.devs.C.link.sendLive({ group: GROUP_LIVE, kind: KIND_LINES, to: bId, body: linesBody({ version: V, from: 0, lines: ls.slice(0, K), head: { lines: K, hash: chain, sig } }) }); } }
    };
    const claim = () => world.devs.C.link.sendLive({ group: GROUP_LIVE, kind: KIND_HEADS, to: bId, body: headsBodyOf({ page: 0, of: 1, ask: false, heads: [{ version: V, lines: 1000, hash: randomBytes(32), conversationHash: Buffer.alloc(32), stamp: 0, state: 'ok' }] }) });
    claim();
    const t0 = Date.now(); const before = world.devs.B.carrier.passed + world.devs.C.carrier.passed;
    for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 500)); }
    const real = Date.now() - t0; const frames = world.devs.B.carrier.passed + world.devs.C.carrier.passed - before;
    console.log('HOSTILE answered wants', answered, 'frames', frames, 'in', real, 'real ms with ZERO virtual time passing');
    console.log('B counters', JSON.stringify(world.devs.B.rep.counters()));
    const st = await world.devs.B.rep.status(V); console.log('B status', st.state, st.reason, st.lines);
    // does virtual time bound it?
    const a0 = answered; await world.clock.advance(60_000); await new Promise((r) => setTimeout(r, 1500)); console.log('after one more virtual minute: answered', answered - a0);
  }, 120_000);
});
