// (c) two devices with different views of the keeper (A thinks it is reachable, B does not) both own the relay's single switch.
import fs from 'node:fs';
import { afterEach, describe, it } from 'vitest';
import { serviceWorld } from '@t/mesh/service-world';
import { bytesOn, chatFile, exchange, linesOn, nl, SESSION, CHAT, three, type World } from './kit';

let W: World;
afterEach(async () => { await W?.stopAll(); });

describe('(c) opposite flips', () => {
  it('A sees the keeper (stale/direct view), B does not: how often does the switch flip over 10 virtual minutes; does a frame B writes get delivered', async () => {
    const r = await three((n, o) => (W = serviceWorld(n, o))); const { A, S, B } = r; W = r.W;
    await W.until(() => W.hub.holdingOn === false, 'holding off', 60_000, 500);
    const sHex = S.svc.status().deviceId;
    await W.stop('S');
    A.carrier.peersOn = () => [sHex];                          // A's view: keeper reachable (e.g. it still has a LAN link to it)
    const flips: Array<{ by: string; on: boolean }> = [];
    for (const [n, d] of [['A', A], ['B', B]] as const) { const o = d.carrier.setHolding.bind(d.carrier); d.carrier.setHolding = async (on: boolean) => { flips.push({ by: n, on }); return o(on); }; }
    A.carrier.announcePresence(); B.carrier.announcePresence();
    const file = chatFile(B, SESSION);
    fs.writeFileSync(file, Buffer.concat(exchange(SESSION, 1))); await B.svc.chatFeedPoke();
    await W.elapse(600_000, 2_000);
    console.log('RESULT9 flips in 600 s:', flips.length, flips.slice(0, 8).map((f) => `${f.by}:${f.on ? 'ON' : 'off'}`).join(' '), '| holding now', W.hub.holdingOn, '| A got B\'s line:', await linesOn(A, CHAT), '/', nl(fs.readFileSync(file)), '| B waiting', B.svc.status().waitingForSuperHost);
  });
});
