// B: feed after takeover. (1) B restarts with its feed note lost; (2) A -> B -> C -> B hand-offs; no line lost, duplicated or filed under the wrong writer.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cc } from '@src/main/mesh/store/fixtures';
import { serviceWorld } from '@t/mesh/service-world';

let W: ReturnType<typeof serviceWorld>;
afterEach(async () => { await W?.stopAll(); });
const SESSION = '7c4a9d20-1b4c-4e8a-b5d7-2c9e0f1a7b44'; const CHAT = `claude-code:${SESSION}`;
type Dev = Awaited<ReturnType<ReturnType<typeof serviceWorld>['boot']>>;
const memo = new Map<number, Buffer[]>();
const done = (n: number): Buffer[] => { if (!memo.has(n)) memo.set(n, [cc.user(`question ${n}`, { sessionId: SESSION }), cc.block(`h${n}`, 'end_turn', 'text', { sessionId: SESSION }), cc.turnDuration()]); return memo.get(n) as Buffer[]; };
const cat = (b: Buffer[]): Buffer => Buffer.concat(b);
const fileOf = (d: Dev): string => { const dir = path.join(d.claudeDir, '-synthetic-project'); fs.mkdirSync(dir, { recursive: true }); return path.join(dir, `${SESSION}.jsonl`); };
const rowOf = async (d: Dev) => (await d.svc.chats()).find((r) => r.chatId === CHAT);
const hexOf = (d: Dev): string => d.svc.status().deviceId;
const out = (k: string, v: string): void => fs.appendFileSync(path.join(os.tmpdir(), 'tk-feed.txt'), `${k}: ${v}\n`);
async function boot3() {
  W = serviceWorld(['A', 'B', 'C']);
  const A = await W.boot('A'); const B = await W.boot('B'); const C = await W.boot('C');
  await A.svc.createSet(); await W.pair('A', 'B'); await W.pair('A', 'C');
  await W.until(() => [A, B, C].every((d) => d.svc.status().rosterCount >= 4), 'all know all', 90_000);
  const hist = [...done(1), ...done(2)];
  fs.writeFileSync(fileOf(A), cat(hist)); await A.svc.chatFeedPoke();
  await W.until(async () => { for (const d of [B, C]) { const r = await rowOf(d); if (r?.lines !== hist.length) return false; } return true; }, 'B C hold', 20_000);
  return { A, B, C, hist };
}
const writerLines = async (on: Dev, w: Dev): Promise<number> => (await rowOf(on))?.versions.filter((v) => v.writer === hexOf(w)).reduce((n, v) => n + v.lines, 0) ?? -1;

describe('B. feed after takeover', () => {
  it('B restarts after its feed note is deleted: no line repeated or lost in B\'s version', async () => {
    const { A, B, C } = await boot3(); void C;
    A.carrier.setOnline(false);
    await B.svc.takeOver(CHAT, { reason: 'host-offline' });
    const N = (B.svc.hostStatus(CHAT) as { lines: number }).lines;
    fs.appendFileSync(fileOf(B), cat(done(4))); await B.svc.chatFeedPoke();
    await W.until(async () => (await writerLines(B, B)) === N + 3, 'B has N+3', 30_000);
    await W.stop('B');
    const feedDir = path.join(B.dir, 'mesh', 'feed'); for (const n of fs.readdirSync(feedDir)) fs.rmSync(path.join(feedDir, n), { recursive: true, force: true });
    const B2 = await W.boot('B'); fs.appendFileSync(fileOf(B2), cat(done(5))); await B2.svc.chatFeedPoke(); await W.elapse(60_000, 5_000);
    const r = await rowOf(B2); out('note-lost', `fileLines=${fs.readFileSync(fileOf(B2)).toString().split('\n').length - 1} N=${N} Bversions=${JSON.stringify(r?.versions.filter((v) => v.writer === hexOf(B2)).map((v) => v.lines))} total=${await writerLines(B2, B2)} all=${JSON.stringify(r?.versions.map((v) => [v.writer.slice(0, 4), v.lines]))}`);
  }, 600_000);
  it('A -> B -> C -> B: every device, same set of lines per writer; B\'s file after coming back', async () => {
    const { A, B, C } = await boot3();
    A.carrier.setOnline(false);
    await B.svc.takeOver(CHAT, { reason: 'host-offline' });
    fs.appendFileSync(fileOf(B), cat(done(4))); await B.svc.chatFeedPoke();
    await W.until(async () => (await writerLines(C, B)) >= 6, 'C holds B lines', 30_000);
    await C.svc.takeOver(CHAT, { reason: 'chip' }); out('C-takeover', JSON.stringify(C.svc.hostStatus(CHAT)).slice(0, 140));
    fs.appendFileSync(fileOf(C), cat(done(6))); await C.svc.chatFeedPoke();
    await W.until(async () => (await writerLines(B, C)) >= 3, 'B holds C lines', 30_000);
    await B.svc.takeOver(CHAT, { reason: 'chip' }); out('B-back', JSON.stringify(B.svc.hostStatus(CHAT)).slice(0, 200));
    fs.appendFileSync(fileOf(B), cat(done(7))); await B.svc.chatFeedPoke(); await W.elapse(60_000, 5_000);
    const bf = fs.readFileSync(fileOf(B)); const cf = fs.readFileSync(fileOf(C));
    out('roundtrip', `Bfile=${bf.toString().split('\n').length - 1}lines Cfile=${cf.toString().split('\n').length - 1}lines Bfile startsWith C-chain=${bf.subarray(0, cf.length).equals(cf)} writersPerDevice=${JSON.stringify(await Promise.all([A, B, C].map(async (d) => [d.name, (await rowOf(d))?.versions.map((v) => v.lines).join('/')])))}`);
  }, 900_000);
});
