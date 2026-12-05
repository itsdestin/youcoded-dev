// ATTACK 3: loops. A joins B's set while B joins A's set at the same moment (each person opened an invite on their own device).
import { afterEach, describe, expect, it } from 'vitest';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';
import { guardHome } from './kit';

let W: JoinWorld; afterEach(async () => { await W?.close(); });
describe('T10 crossing joins', () => {
  it('A hosts for B and B hosts for A at the same time, both people say yes everywhere', async () => {
    guardHome();
    W = await new JoinWorld().init();
    await W.boot('A'); await W.boot('B');
    await W.get('A').createSet(); await W.get('B').createSet(); await W.ready('A'); await W.ready('B');
    const setA = await W.setIdOf('A'); const setB = await W.setIdOf('B');
    const A = W.get('A'); const B = W.get('B');
    const [ia, ib] = await Promise.all([A.openPairingViaRelay(), B.openPairingViaRelay()]);
    await Promise.all([B.joinWithCode(ia.code), A.joinWithCode(ib.code)]);
    await until(() => !!A.pairingPrompt() && !!B.pairingPrompt(), 'both host prompts', 30_000);
    await Promise.all([A.hostPairingDecide(A.pairingPrompt()!.conn, true), B.hostPairingDecide(B.pairingPrompt()!.conn, true)]);
    await until(() => !!A.joinPrompt() && !!B.joinPrompt(), 'both joiner prompts', 30_000);
    A.joinDecide(true); B.joinDecide(true);
    await sleep(15000);
    const sa = await W.setIdOf('A'); const sb = await W.setIdOf('B');
    const label = (s: string) => (s === setA ? 'set-of-A' : s === setB ? 'set-of-B' : 'other');
    console.log(`T10 after crossing joins: A is in ${label(sa)}, B is in ${label(sb)}; A joinStatus=${JSON.stringify({ d: A.joinStatus().done, f: A.joinStatus().failed })} B joinStatus=${JSON.stringify({ d: B.joinStatus().done, f: B.joinStatus().failed })}; A sees ${A.status().activeDevices.length} devices, B sees ${B.status().activeDevices.length}`);
    // can the same two devices simply try again (either direction)?
    for (const [h, j] of [['A', 'B'], ['B', 'A']] as const) {
      const r = await W.pair(h, j, { waitDone: false }).then(() => 'started', (e) => String(e.message).slice(0, 120));
      await sleep(4000);
      console.log(`T10 retry ${j} joins ${h}:`, r, '| joiner status', JSON.stringify({ stage: W.get(j).joinStatus().stage, failed: W.get(j).joinStatus().failed, refusal: W.get(j).joinStatus().refusal }), '| set of', j, label(await W.setIdOf(j)));
    }
    console.log('T10 B listed in A roster pending/active:', A.status().activeDevices.includes(W.deviceId('B')), 'pending', JSON.stringify(A.status().pendingDevices?.length));
  }, 160_000);
});
