// C: "Continue in a new chat" when one line cannot be rewritten: is a half-made, frozen, listed state left behind?
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cc } from '@src/main/mesh/store/fixtures';
import { serviceWorld } from '@t/mesh/service-world';

let W: ReturnType<typeof serviceWorld>;
afterEach(async () => { await W?.stopAll(); });
const SESSION = '5b1d2c33-0a4e-4f6b-9c7d-8e9f0a1b2c3d'; const CHAT = `claude-code:${SESSION}`;
type Dev = Awaited<ReturnType<ReturnType<typeof serviceWorld>['boot']>>;
const memo = new Map<number, Buffer[]>();
const done = (n: number): Buffer[] => { if (!memo.has(n)) memo.set(n, [cc.user(`question ${n}`, { sessionId: SESSION }), cc.block(`h${n}`, 'end_turn', 'text', { sessionId: SESSION }), cc.turnDuration()]); return memo.get(n) as Buffer[]; };
// a user line written by hand, spaced the way some writers do: valid JSON, top-level id present, but not in the compact form
const spaced = Buffer.from(`{ "type" : "user", "sessionId" : "${SESSION}", "message" : { "role" : "user", "content" : "spaced" } }\n`);
const cat = (b: Buffer[]): Buffer => Buffer.concat(b);
const fileOf = (d: Dev): string => { const dir = path.join(d.claudeDir, '-synthetic-project'); fs.mkdirSync(dir, { recursive: true }); return path.join(dir, `${SESSION}.jsonl`); };
const rowOf = async (d: Dev, chat = CHAT) => (await d.svc.chats()).find((r) => r.chatId === chat);
const copyDir = (a: string, b: string): void => { fs.rmSync(b, { recursive: true, force: true }); fs.cpSync(a, b, { recursive: true }); };
const out = (k: string, v: string): void => fs.appendFileSync(path.join(os.tmpdir(), 'tk-newchat.txt'), `${k}: ${v}\n`);

describe('C. new chat with an unrewritable line', () => {
  it('journal + freeze are written BEFORE the copy: a refused line leaves the old chat frozen and "continued" with no new chat', async () => {
    W = serviceWorld(['A', 'B']);
    let A = await W.boot('A'); const B = await W.boot('B');
    await A.svc.createSet(); await W.pair('A', 'B');
    await W.until(() => [A, B].every((d) => d.svc.status().rosterCount >= 3), 'both', 60_000);
    fs.writeFileSync(fileOf(A), cat(done(1))); await A.svc.chatFeedPoke();
    await W.until(async () => (await rowOf(B))?.lines === 3, 'B 3', 20_000);
    await W.stop('A'); const snap = path.join(W.dirs.A, 'snap-store'); copyDir(path.join(W.dirs.A, 'mesh', 'store'), snap);
    A = await W.boot('A');
    fs.appendFileSync(fileOf(A), Buffer.concat([spaced, ...done(2)])); await A.svc.chatFeedPoke();
    await W.until(async () => (await rowOf(B))?.lines === 7, 'B 7', 30_000);
    await W.stop('A'); await W.stop('B'); copyDir(snap, path.join(W.dirs.A, 'mesh', 'store'));
    const lp = path.join(W.dirs.A, 'mesh', 'store', 'LOCK'); if (fs.existsSync(lp)) fs.writeFileSync(lp, JSON.stringify({ ...JSON.parse(fs.readFileSync(lp, 'utf8')), pid: 2147483646, start: 'dead' }));
    W.hub.carrier('B'); A = await W.boot('A'); await W.elapse(60_000, 5_000);
    let err = ''; let res: unknown = null;
    try { res = await A.svc.continueInNewChat(CHAT); } catch (e) { err = String(e).slice(0, 120); }
    const listed = A.svc.continuedChats();
    const rows = (await A.svc.chats()).map((r) => `${r.chatId.slice(0, 20)}:${r.lines}`);
    const jdir = path.join(A.dir, 'mesh', 'new-chat'); const j = fs.existsSync(jdir) ? fs.readdirSync(jdir).map((n) => JSON.parse(fs.readFileSync(path.join(jdir, n), 'utf8')).stage) : [];
    const strayJsonl = fs.readdirSync(path.dirname(fileOf(A))).filter((n) => n.endsWith('.jsonl'));
    out('spaced-line', `result=${JSON.stringify(res)} err=${err} continuedChats=${JSON.stringify(listed).slice(0, 120)} journalStages=${j} rows=${rows} jsonlFiles=${strayJsonl.length}`);
    // does the old chat still take lines from its file afterwards?
    fs.appendFileSync(fileOf(A), cat(done(3))); await A.svc.chatFeedPoke(); await W.elapse(30_000, 5_000);
    out('spaced-line-old-chat-after', `lines=${(await rowOf(A))?.lines}`);
    // second ask: same failure again, never a second new chat
    let err2 = ''; try { await A.svc.continueInNewChat(CHAT); } catch (e) { err2 = String(e).slice(0, 80); }
    out('second-ask', err2);
    // restart: what happens at start
    await W.stop('A'); A = await W.boot('A'); await W.elapse(30_000, 5_000);
    out('after-restart', `continued=${JSON.stringify(A.svc.continuedChats()).slice(0, 100)} rows=${(await A.svc.chats()).map((r) => r.chatId.slice(0, 14) + ':' + r.lines)}`);
  }, 600_000);
});
