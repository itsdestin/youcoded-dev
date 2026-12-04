// F2 candidate: with the relay's holding OFF (a keeper is reachable), a durable frame from A addressed to B alone (B is not a keeper, not on A's wifi) cannot be offered (only keepers get offers)
// and the relay refuses it: it stays at the head of A's outbox, and every frame behind it (including those for the keeper) waits.  Steady state, no attack, nobody removed.
import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { serviceWorld } from '@t/mesh/service-world';
import { bytesOn, chatFile, exchange, linesOn, nl, SESSION, CHAT, three, type World } from './kit';

let W: World;
afterEach(async () => { await W?.stopAll(); });

describe('F2 head of line', () => {
  it('B restarts and asks A for a chat while the keeper S is up and holding is off; then A writes more: does S get the new lines?', async () => {
    const r = await three((n, o) => (W = serviceWorld(n, o))); const { A, S } = r; let B = r.B; W = r.W;
    const file = chatFile(A, SESSION);
    fs.writeFileSync(file, Buffer.concat(exchange(SESSION, 1))); await A.svc.chatFeedPoke();
    await W.until(async () => (await bytesOn(S, CHAT)).equals(fs.readFileSync(file)) && (await bytesOn(B, CHAT)).equals(fs.readFileSync(file)), 'all hold 1', 120_000, 500);
    await W.until(() => W.hub.holdingOn === false, 'holding off', 60_000, 500);
    // B blinks (a restart): it comes back and compares with everyone, A and S
    await W.stop('B'); fs.appendFileSync(file, Buffer.concat(exchange(SESSION, 2))); await A.svc.chatFeedPoke();
    await W.until(async () => (await linesOn(S, CHAT)) === 6, 'S holds 2', 60_000, 500);
    B = await W.boot('B');
    await W.elapse(60_000, 2_000);
    console.log('RESULT-F2 after B back: B lines', await linesOn(B, CHAT), 'S lines', await linesOn(S, CHAT), 'A waiting', A.svc.status().waitingForSuperHost, 'A relay-off logs', W.logs.filter((l) => l.startsWith('A relay-off')).length, 'B waiting', B.svc.status().waitingForSuperHost);
    fs.appendFileSync(file, Buffer.concat(exchange(SESSION, 3))); await A.svc.chatFeedPoke();
    await W.elapse(120_000, 2_000);
    const total = nl(fs.readFileSync(file));
    console.log('RESULT-F2 after A writes 3rd: S lines', await linesOn(S, CHAT), '/', total, '| B lines', await linesOn(B, CHAT), '| A waiting', A.svc.status().waitingForSuperHost, '| relay-off logs A', W.logs.filter((l) => l.startsWith('A relay-off')).length, 'holding', W.hub.holdingOn);
    expect(await linesOn(S, CHAT)).toBe(total);
  });
});

describe('F2b how long', () => {
  it('after the jam: B leaves for good; one hour of virtual time; does S ever get A\'s new lines; does A restarting clear it', async () => {
    const r = await three((n, o) => (W = serviceWorld(n, o))); const { A, S } = r; let B = r.B; W = r.W;
    const file = chatFile(A, SESSION);
    fs.writeFileSync(file, Buffer.concat(exchange(SESSION, 1))); await A.svc.chatFeedPoke();
    await W.until(async () => (await bytesOn(S, CHAT)).equals(fs.readFileSync(file)) && (await bytesOn(B, CHAT)).equals(fs.readFileSync(file)), 'all hold 1', 120_000, 500);
    await W.until(() => W.hub.holdingOn === false, 'holding off', 60_000, 500);
    await W.stop('B'); fs.appendFileSync(file, Buffer.concat(exchange(SESSION, 2))); await A.svc.chatFeedPoke();
    await W.until(async () => (await linesOn(S, CHAT)) === 6, 'S holds 2', 60_000, 500);
    B = await W.boot('B'); await W.elapse(30_000, 2_000);                        // B comes back and asks A for what it missed
    console.log('RESULT-F2b B back: A waiting', A.svc.status().waitingForSuperHost);
    await W.stop('B');                                                           // and leaves for good
    fs.appendFileSync(file, Buffer.concat(exchange(SESSION, 3))); await A.svc.chatFeedPoke();
    await W.elapse(3_600_000, 30_000);
    console.log('RESULT-F2b 1h later: S lines', await linesOn(S, CHAT), '/ 9 | A waiting', A.svc.status().waitingForSuperHost, '| holding', W.hub.holdingOn);
    await W.stop('A'); const A2 = await W.boot('A');
    await W.elapse(120_000, 2_000);
    console.log('RESULT-F2b after A restarts: S lines', await linesOn(S, CHAT), '| A waiting', A2.svc.status().waitingForSuperHost);
  });
});
