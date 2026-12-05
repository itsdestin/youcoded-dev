// (c) holding-automation gap and a lying presence list, (e) outbox across a restart while "waiting for the super-host".
import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { serviceWorld } from '@t/mesh/service-world';
import { bytesOn, chatFile, exchange, linesOn, nl, SESSION, CHAT, three, two, type World } from './kit';

let W: World;
afterEach(async () => { await W?.stopAll(); });
const names = (d: { svc: unknown }): Record<string, string> => Object.fromEntries((d.svc as { roster: { activeDevices(): Array<{ deviceId: Buffer; name: string }> } }).roster.activeDevices().map((x) => [x.deviceId.toString('hex').slice(0, 6), x.name]));

describe('(c) races', () => {
  it('c1: the keeper drops and a frame is written inside the grace window: named waiting, then the fallback turns on and it is delivered', async () => {
    const r = await three((n, o) => (W = serviceWorld(n, o))); const { A, B } = r; W = r.W;
    await W.until(() => W.hub.holdingOn === false, 'holding off', 60_000, 500);
    const file = chatFile(A, SESSION);
    fs.writeFileSync(file, Buffer.concat(exchange(SESSION, 1))); await A.svc.chatFeedPoke();
    await W.until(async () => (await bytesOn(B, CHAT)).equals(fs.readFileSync(file)), 'B has 1', 120_000, 500);
    await W.stop('S');                                                    // keeper drops
    fs.appendFileSync(file, Buffer.concat(exchange(SESSION, 2))); await A.svc.chatFeedPoke();   // the gap: holding is still off
    await W.quiet();
    console.log('RESULT-C1 right after: holding', W.hub.holdingOn, 'A waiting', A.svc.status().waitingForSuperHost, 'B lines', await linesOn(B, CHAT));
    await W.until(async () => (await bytesOn(B, CHAT)).equals(fs.readFileSync(file)), 'B gets it', 300_000, 500).then((t) => console.log('RESULT-C1 delivered after virtual ms', t, 'holding', W.hub.holdingOn), (e) => console.log('RESULT-C1 NOT delivered', String(e).slice(0, 50)));
    expect(await linesOn(B, CHAT)).toBe(nl(fs.readFileSync(file)));
  });
  it('c2: a lying presence list says the keeper is on (it is off): what A says, whether the frame stays, whether it is delivered when the keeper really returns', async () => {
    const r = await two((n, o) => (W = serviceWorld(n, o))); const { A } = r; W = r.W;
    await W.until(() => W.hub.holdingOn === false, 'holding off', 60_000, 500);
    const sHex = r.S.svc.status().deviceId;
    await W.stop('S');
    A.carrier.peersOn = () => [sHex];                                   // the relay keeps saying S is connected
    A.carrier.announcePresence();
    const file = chatFile(A, SESSION);
    fs.writeFileSync(file, Buffer.concat(exchange(SESSION, 1))); await A.svc.chatFeedPoke();
    await W.elapse(120_000, 2_000);
    console.log('RESULT-C2 A waiting', A.svc.status().waitingForSuperHost, 'holding', W.hub.holdingOn, 'relay holds', W.hub.stored.length, 'unanswered logs', W.logs.filter((l) => /A keeper-offer-unanswered/.test(l)).length);
    const S2 = await W.boot('S'); 
    await W.until(async () => (await bytesOn(S2, CHAT)).equals(fs.readFileSync(file)), 'S gets it when it returns', 300_000, 1000).then((t) => console.log('RESULT-C2 delivered after', t), () => console.log('RESULT-C2 NOT delivered'));
    expect(await linesOn(S2, CHAT)).toBe(nl(fs.readFileSync(file)));
  });
});

describe('(e) outbox across a restart', () => {
  it('e1: owner switched the fallback off, keeper away, A writes + renames + retitles while waiting, A restarts, keeper returns', async () => {
    const r = await three((n, o) => (W = serviceWorld(n, o))); const { A, S, B } = r; W = r.W;
    const file = chatFile(A, SESSION);
    fs.writeFileSync(file, Buffer.concat(exchange(SESSION, 1))); await A.svc.chatFeedPoke();
    await W.until(async () => (await bytesOn(S, CHAT)).equals(fs.readFileSync(file)) && (await bytesOn(B, CHAT)).equals(fs.readFileSync(file)), 'all have 1', 120_000, 500);
    await A.svc.setRelayHolding(false);
    await W.stop('S'); await W.stop('B');
    await W.elapse(30_000, 5_000);
    const aHex = A.svc.status().deviceId.slice(0, 6);
    fs.appendFileSync(file, Buffer.concat([...exchange(SESSION, 2), ...exchange(SESSION, 3)])); await A.svc.chatFeedPoke();
    await A.svc.renameSelf('A-renamed-while-waiting');
    await A.svc.renameChat(CHAT, 'retitled while waiting');
    await W.until(() => A.svc.status().waitingForSuperHost, 'A waits', 60_000, 500);
    await W.stop('A');                                                   // killed with frames waiting in the in-memory outbox
    const A2 = await W.boot('A');
    const S2 = await W.boot('S');
    const total = nl(fs.readFileSync(file));
    const timeit = async (what: string, cond: () => Promise<boolean> | boolean) => W.until(cond, what, 400_000, 1000).then((t) => console.log(`RESULT-E1 ${what}: healed after ${t} ms`), () => console.log(`RESULT-E1 ${what}: NEVER`));
    await timeit('lines at S', async () => (await linesOn(S2, CHAT)) === total);
    await timeit('rename at S', () => names(S2)[aHex] === 'A-renamed-while-waiting');
    await timeit('title at S', async () => (await S2.svc.chats()).find((c) => c.chatId === CHAT)?.title === 'retitled while waiting');
    void A2;
  });
});
