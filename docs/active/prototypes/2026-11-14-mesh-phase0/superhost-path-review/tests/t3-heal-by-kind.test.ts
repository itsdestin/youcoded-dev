// Heal table, measured: drop EVERY durable frame A sends to the keeper (the F1 trick, so A believes they were stored) while A does five things; then stop dropping.
// What does S (and B) learn by themselves afterwards, and how long does it take (virtual ms)?  A stays alive: this measures the heal, not the loss.
import fs from 'node:fs';
import { afterEach, describe, it } from 'vitest';
import { serviceWorld } from '@t/mesh/service-world';
import { bytesOn, chatFile, exchange, linesOn, nl, OFFER, SESSION, CHAT, three, two, type World } from './kit';

let W: World;
afterEach(async () => { await W?.stopAll(); });
const names = (d: { svc: unknown }): Record<string, string> => Object.fromEntries((d.svc as { roster: { activeDevices(): Array<{ deviceId: Buffer; name: string }> } }).roster.activeDevices().map((x) => [x.deviceId.toString('hex').slice(0, 6), x.name]));

describe('heal by kind', () => {
  it('A+S only: chat lines, device rename, chat title dropped while A believes they were stored', async () => {
    const r = await two((n, o) => (W = serviceWorld(n, o))); const { A, S } = r; W = r.W;
    const file = chatFile(A, SESSION);
    fs.writeFileSync(file, Buffer.concat(exchange(SESSION, 1))); await A.svc.chatFeedPoke();
    await W.until(async () => (await bytesOn(S, CHAT)).equals(fs.readFileSync(file)), 'S holds 1', 120_000, 500);
    await W.until(() => W.hub.holdingOn === false, 'holding off', 60_000, 500);
    const orig = A.carrier.pass.bind(A.carrier); let dropping = true; let n = 0;
    A.carrier.pass = (g: string, to: string, f: Uint8Array) => {
      if (dropping && g === OFFER && f[0] === 1) { const glen = f[9]; const wire = Buffer.from(f.subarray(10 + glen)); const ng = Buffer.from('roster'); n++; return orig(g, to, Buffer.concat([Buffer.from([1]), Buffer.from(f.subarray(1, 9)), Buffer.from([ng.length]), ng, wire])); }
      return orig(g, to, f);
    };
    const aHex = A.svc.status().deviceId.slice(0, 6);
    fs.appendFileSync(file, Buffer.concat(exchange(SESSION, 2))); await A.svc.chatFeedPoke();
    await A.svc.renameSelf('A-renamed'); await A.svc.renameChat(CHAT, 'title set while dropping');
    const total = nl(fs.readFileSync(file));
    await W.elapse(3_000, 1_000);
    console.log('RESULT3A-DURING dropped offers', n, '| S lines', await linesOn(S, CHAT), '/', total, '| S sees A name', names(S)[aHex], '| S title', (await S.svc.chats()).find((c) => c.chatId === CHAT)?.title);
    dropping = false;
    const timeit = async (what: string, cond: () => Promise<boolean> | boolean) => W.until(cond, what, 300_000, 1000).then((t) => console.log(`RESULT3A-HEAL ${what}: ${t} virtual ms`), () => console.log(`RESULT3A-NOHEAL ${what}`));
    await timeit('chat lines at S', async () => (await linesOn(S, CHAT)) === total);
    await timeit('rename at S', () => names(S)[aHex] === 'A-renamed');
    await timeit('title at S', async () => (await S.svc.chats()).find((c) => c.chatId === CHAT)?.title === 'title set while dropping');
  });
  it('A+S+B(offline): a device removal dropped while A believes it was stored', async () => {
    const r = await three((n, o) => (W = serviceWorld(n, o))); const { A, S, B } = r; W = r.W;
    await W.until(() => W.hub.holdingOn === false, 'holding off', 60_000, 500);
    const bHex = B.svc.status().deviceId; await W.stop('B');
    const orig = A.carrier.pass.bind(A.carrier); let dropping = true; let n = 0;
    A.carrier.pass = (g: string, to: string, f: Uint8Array) => {
      if (dropping && g === OFFER && f[0] === 1) { const glen = f[9]; const wire = Buffer.from(f.subarray(10 + glen)); const ng = Buffer.from('roster'); n++; return orig(g, to, Buffer.concat([Buffer.from([1]), Buffer.from(f.subarray(1, 9)), Buffer.from([ng.length]), ng, wire])); }
      return orig(g, to, f);
    };
    await A.svc.removeDevice(bHex);
    await W.elapse(5_000, 1_000);
    const sKnows = (): boolean => (S.svc.status().removedDevices as string[]).length > 0;
    console.log('RESULT3B-DURING S knows B removed?', sKnows(), 'dropped offers', n, 'A waiting', A.svc.status().waitingForSuperHost);
    dropping = false;
    await W.until(sKnows, 'removal at S', 300_000, 1000).then((t) => console.log('RESULT3B-HEAL removal at S:', t, 'ms'), () => console.log('RESULT3B-NOHEAL removal at S'));
  });
});
