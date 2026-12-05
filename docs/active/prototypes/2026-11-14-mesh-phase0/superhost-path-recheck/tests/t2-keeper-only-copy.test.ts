// (a): a frame for everyone, acknowledged by ONE keeper, is not held by the relay. B sleeps. The keeper loses its disk and the writer goes away. Does B ever get it?
// Kinds tried: chat lines, a device rename (roster entry), a chat title (control-log entry). Contrast: the same story with no super-host (the relay holds).
import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { serviceWorld } from '@t/mesh/service-world';
import { bytesOn, chatFile, exchange, linesOn, nl, SESSION, CHAT, three, type World } from './kit';

let W: World;
afterEach(async () => { await W?.stopAll(); });
const nameOf = (d: { svc: unknown }, hex: string): string | undefined => (d.svc as { roster: { activeDevices(): Array<{ deviceId: Buffer; name: string }> } }).roster.activeDevices().find((x) => x.deviceId.toString('hex') === hex)?.name;

async function story(withKeeper: boolean) {
  const r = await three((n, o) => (W = serviceWorld(n, o)), withKeeper ? { keeperPath: true, keepers: ['S'] } : { keeperPath: true });
  const { A, S } = r; W = r.W;
  if (withKeeper) await W.until(() => W.hub.holdingOn === false, 'holding off', 60_000, 500);
  const aHex = A.svc.status().deviceId; let stored0 = W.hub.stored.length;
  const file = chatFile(A, SESSION);
  fs.writeFileSync(file, Buffer.concat(exchange(SESSION, 1)));            // the chat exists on all three first (B follows it)
  await A.svc.chatFeedPoke();
  await W.until(async () => (await bytesOn(r.B, CHAT)).equals(fs.readFileSync(file)), 'B holds the first exchange', 120_000, 500);
  stored0 = W.hub.stored.length;
  await W.stop('B');                                                       // B asleep
  fs.appendFileSync(file, Buffer.concat([...exchange(SESSION, 2), ...exchange(SESSION, 3)]));
  await A.svc.chatFeedPoke();
  await W.until(async () => (await bytesOn(S, CHAT)).equals(fs.readFileSync(file)), 'S holds the chat', 60_000, 500);
  await A.svc.renameSelf('A-renamed');
  await W.until(() => nameOf(S, aHex) === 'A-renamed', 'S learned the rename', 60_000, 500);
  await A.svc.renameChat(CHAT, 'a title only A and S know');
  await W.until(async () => (await S.svc.chats()).find((c) => c.chatId === CHAT)?.title === 'a title only A and S know', 'S learned the title', 60_000, 500);
  return { r, A, S, file, aHex, heldSince: W.hub.stored.length - stored0 };
}

describe('(a) the only copies are the writer and the keeper', () => {
  it('KEEPER: A and S gone for good -> B gets nothing; A back -> B gets it', async () => {
    const { r, A, S, file, aHex, heldSince } = await story(true);
    const total = nl(fs.readFileSync(file));
    console.log('RESULT-KEEPER relay frames held during B asleep (chat+rename+title):', heldSince);
    await W.stop('S'); fs.rmSync(W.dirs.S, { recursive: true, force: true });          // S loses its disk
    await W.stop('A');
    const B = await W.boot('B');
    await W.elapse(180_000, 5_000);
    console.log('RESULT-KEEPER-GONE B lines', await linesOn(B, CHAT), 'of', total, '| B sees A name:', nameOf(B, aHex), '| B title:', (await B.svc.chats()).find((c) => c.chatId === CHAT)?.title ?? null);
    const A2 = await W.boot('A');
    await W.until(async () => (await bytesOn(B, CHAT)).equals(fs.readFileSync(file)), 'B healed from A', 300_000, 1000).then((t) => console.log('RESULT-KEEPER-AHEALS virtual ms', t), (e) => console.log('RESULT-KEEPER-AHEAL-FAIL', String(e).slice(0, 60)));
    console.log('RESULT-KEEPER-A-BACK B lines', await linesOn(B, CHAT), 'name:', nameOf(B, aHex), 'title:', (await B.svc.chats()).find((c) => c.chatId === CHAT)?.title ?? null);
    void A2; void r; void A; void S;
  });
  it('CONTROL (no super-host): A and S gone for good -> B gets everything from the relay', async () => {
    const { A, S, file, aHex, heldSince } = await story(false);
    const total = nl(fs.readFileSync(file));
    console.log('RESULT-CONTROL relay frames held during B asleep:', heldSince);
    await W.stop('S'); await W.stop('A');
    const B = await W.boot('B');
    await W.elapse(180_000, 5_000);
    console.log('RESULT-CONTROL-GONE B lines', await linesOn(B, CHAT), 'of', total, '| name:', nameOf(B, aHex), '| title:', (await B.svc.chats()).find((c) => c.chatId === CHAT)?.title ?? null);
    console.log('DBGR', JSON.stringify([...B.carrier.receivedThrough.entries()]), 'bnotes', W.logs.filter((l) => /^B /.test(l)).length); await W.elapse(600_000, 10_000); console.log('DBGL after 600s more', await linesOn(B, CHAT)); console.log('DBGS', JSON.stringify(B.svc.status()).slice(0, 1500), JSON.stringify((await B.svc.chats()).map((c) => c.versions.map((v) => [v.lines, v.state, v.status])))); console.log('DBG', W.logs.filter((l) => l.startsWith('B ')).slice(-12).join('\n'), '\nrelay groups', [...W.hub.groups.entries()].map(([g, l]) => g.slice(0, 12) + ':' + l.length).join(' '));
    void A; void S;
  });
});
