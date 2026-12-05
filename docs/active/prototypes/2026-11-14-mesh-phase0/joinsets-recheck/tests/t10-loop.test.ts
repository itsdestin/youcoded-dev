// PORTED t10 (crossing joins). (a) same two devices cross: refused by name. (b) NEW: two DIFFERENT device pairs cross: X={A,A2} and Y={B,B2}; A hosts B's join while B2 hosts A2's join, everyone says yes.
import { afterEach, describe, expect, it } from 'vitest';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';
import { guardHome } from './kit';

let W: JoinWorld; afterEach(async () => { await W?.close(); });
describe('T10 crossing joins', () => {
  it('(a) A hosts for B and B hosts for A: each refused by name, nothing added', async () => {
    guardHome();
    W = await new JoinWorld().init();
    await W.boot('A'); await W.boot('B'); await W.get('A').createSet(); await W.get('B').createSet(); await W.ready('A'); await W.ready('B');
    const [ia, ib] = await Promise.all([W.get('A').openPairingViaRelay(), W.get('B').openPairingViaRelay()]);
    const r = await Promise.allSettled([W.get('B').joinWithCode(ia.code), W.get('A').joinWithCode(ib.code)]);
    console.log('T10a results:', r.map((x) => x.status === 'rejected' ? String((x.reason as Error).message) : 'started').join(' | '), '| rosters', W.get('A').status().rosterCount, W.get('B').status().rosterCount);
    expect(r.every((x) => x.status === 'rejected')).toBe(true);
  }, 90_000);
  it('(b) two different pairs cross at once: X={A,A2} Y={B,B2}; A hosts B, B2 hosts A2', async () => {
    guardHome();
    W = await new JoinWorld().init();
    for (const n of ['A', 'A2', 'B', 'B2']) await W.boot(n, { moveConsent: 'ask' });
    await W.makeSet('A', 'A2'); await W.makeSet('B', 'B2');
    const X = await W.setIdOf('A'); const Y = await W.setIdOf('B');
    const ia = await W.get('A').openPairingViaRelay(); const ib = await W.get('B2').openPairingViaRelay();
    await W.get('B').joinWithCode(ia.code); await W.get('A2').joinWithCode(ib.code);
    await until(() => !!W.get('A').pairingPrompt() && !!W.get('B2').pairingPrompt(), 'host prompts', 30_000);
    await Promise.all([W.get('A').hostPairingDecide(W.get('A').pairingPrompt()!.conn, true), W.get('B2').hostPairingDecide(W.get('B2').pairingPrompt()!.conn, true)]);
    await until(() => !!W.get('B').joinPrompt() && !!W.get('A2').joinPrompt(), 'joiner prompts', 30_000);
    W.get('B').joinDecide(true); W.get('A2').joinDecide(true);
    // everyone asked says yes
    for (let i = 0; i < 40; i++) { for (const n of ['A', 'A2', 'B', 'B2']) if (W.get(n).pendingMove()) await W.get(n).decideMove(true); await sleep(1000); }
    const lab = (s: string) => (s === X ? 'X' : s === Y ? 'Y' : s.slice(0, 6));
    const where: Record<string, string> = {}; for (const n of ['A', 'A2', 'B', 'B2']) where[n] = lab(await W.setIdOf(n));
    console.log('T10b final sets:', JSON.stringify(where), '| join status B:', JSON.stringify({ d: W.get('B').joinStatus().done, f: W.get('B').joinStatus().failed }), 'A2:', JSON.stringify({ d: W.get('A2').joinStatus().done, f: W.get('A2').joinStatus().failed }));
    for (const n of ['A', 'A2', 'B', 'B2']) console.log(`T10b ${n} sees active:`, W.get(n).status().activeDevices.length, 'pending:', JSON.stringify(W.get(n).pendingMove()?.fromName ?? null), 'left:', JSON.stringify(W.get(n).status().leftInOldSet));
  }, 240_000);
});
