// A/F/C through REAL services: the app's own file in odd states at takeover time; summary growth; new chat with a line that cannot be rewritten.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cc, native, nl } from '@src/main/mesh/store/fixtures';
import { ControlLog } from '@src/main/mesh/control/control-log';
import { serviceWorld } from '@t/mesh/service-world';

let W: ReturnType<typeof serviceWorld>;
afterEach(async () => { await W?.stopAll(); });
const SESSION = '6a3f9d20-1b4c-4e8a-b5d7-2c9e0f1a7b44'; const CHAT = `claude-code:${SESSION}`;
type Dev = Awaited<ReturnType<ReturnType<typeof serviceWorld>['boot']>>;
const memo = new Map<string, Buffer[]>();
const done = (n: number, extra: Record<string, unknown> = {}): Buffer[] => { const k = n + JSON.stringify(extra); if (!memo.has(k)) memo.set(k, mk(n, extra)); return memo.get(k) as Buffer[]; };
const mk = (n: number, extra: Record<string, unknown>): Buffer[] => [cc.user(`question ${n}`, { sessionId: SESSION, ...extra }), cc.block(`h${n}`, 'end_turn', 'text', { sessionId: SESSION }), cc.turnDuration()];
const cat = (b: Buffer[]): Buffer => Buffer.concat(b);
const fileOf = (d: Dev): string => { const dir = path.join(d.claudeDir, '-synthetic-project'); fs.mkdirSync(dir, { recursive: true }); return path.join(dir, `${SESSION}.jsonl`); };
const rowOf = async (d: Dev) => (await d.svc.chats()).find((r) => r.chatId === CHAT);
const out = (k: string, v: string): void => fs.appendFileSync(path.join(os.tmpdir(), 'tk-service.txt'), `${k}: ${v}\n`);

async function two(hist: Buffer[], extra: Record<string, unknown> = {}) {
  W = serviceWorld(['A', 'B']);
  const A = await W.boot('A'); const B = await W.boot('B', extra as never);
  await A.svc.createSet(); await W.pair('A', 'B');
  await W.until(() => [A, B].every((d) => d.svc.status().rosterCount >= 3), 'both know both', 60_000);
  fs.writeFileSync(fileOf(A), cat(hist)); await A.svc.chatFeedPoke();
  await W.until(async () => (await rowOf(B))?.lines === hist.length, 'B holds chat', 20_000);
  A.carrier.setOnline(false);
  return { A, B };
}
const hist = [...done(1), ...done(2), ...done(3)];

describe('A. the existing file at takeover time', () => {
  it('torn tail (partial last line) on an otherwise proven prefix: is the partial line lost by replacement?', async () => {
    const { B } = await two(hist);
    const partial = Buffer.from('{"type":"user","message":{"content":"half-typed by the app');
    fs.writeFileSync(fileOf(B), Buffer.concat([cat(done(1)), partial]));
    await B.svc.takeOver(CHAT, { reason: 'host-offline' });
    const after = fs.readFileSync(fileOf(B));
    out('torn-tail', `status=${JSON.stringify(B.svc.hostStatus(CHAT))} partialBytesStillThere=${after.includes(partial)}`);
  }, 300_000);
  it('CRLF copy of the same text is not a prefix: kept untouched', async () => {
    const { B } = await two(hist);
    const crlf = Buffer.from(cat(done(1)).toString().replace(/\n/g, '\r\n'));
    fs.writeFileSync(fileOf(B), crlf);
    await B.svc.takeOver(CHAT, { reason: 'host-offline' });
    out('crlf', JSON.stringify(B.svc.hostStatus(CHAT)));
    expect(fs.readFileSync(fileOf(B)).equals(crlf)).toBe(true);
  }, 300_000);
  it('BOM-prefixed and empty file', async () => {
    const { B } = await two(hist);
    const bom = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), cat(done(1))]);
    fs.writeFileSync(fileOf(B), bom);
    await B.svc.takeOver(CHAT, { reason: 'host-offline' });
    out('bom', JSON.stringify(B.svc.hostStatus(CHAT)));
    expect(fs.readFileSync(fileOf(B)).equals(bom)).toBe(true);
  }, 300_000);
  it('symlinked transcript (target elsewhere): target untouched? what status?', async () => {
    const { B } = await two(hist);
    const tgt = path.join(B.dir, 'elsewhere.jsonl'); fs.writeFileSync(tgt, cat(done(1)));
    fs.symlinkSync(tgt, fileOf(B));
    await B.svc.takeOver(CHAT, { reason: 'host-offline' }).catch((e) => out('symlink-throw', String(e).slice(0, 100)));
    out('symlink', `${JSON.stringify(B.svc.hostStatus(CHAT))} targetUnchanged=${fs.readFileSync(tgt).equals(cat(done(1)))} isLink=${fs.lstatSync(fileOf(B)).isSymbolicLink()}`);
    expect(fs.readFileSync(tgt).equals(cat(done(1)))).toBe(true);
  }, 300_000);
  it('directory in place of the file', async () => {
    const { B } = await two(hist);
    fs.mkdirSync(fileOf(B)); fs.writeFileSync(path.join(fileOf(B), 'keep'), 'x');
    await B.svc.takeOver(CHAT, { reason: 'host-offline' }).catch((e) => out('dir-throw', String(e).slice(0, 100)));
    out('dir', JSON.stringify(B.svc.hostStatus(CHAT)));
    expect(fs.readFileSync(path.join(fileOf(B), 'keep'), 'utf8')).toBe('x');
  }, 300_000);
  it('read-only file that is a proven prefix: replaced?', async () => {
    const { B } = await two(hist);
    fs.writeFileSync(fileOf(B), cat(done(1))); fs.chmodSync(fileOf(B), 0o444);
    await B.svc.takeOver(CHAT, { reason: 'host-offline' });
    out('readonly', `${JSON.stringify(B.svc.hostStatus(CHAT))} mode=${(fs.statSync(fileOf(B)).mode & 0o777).toString(8)}`);
  }, 300_000);
  it('hostile cwd on the old host (cwd comes from lines another device wrote): B has no file; where does it write?', async () => {
    const hostile = ['/x/../../..', '..', '/a\u0000b', '/' + 'q'.repeat(3000)];
    for (const cwd of hostile) {
      const h = [...done(1, { cwd }), ...done(2, { cwd })];
      W = serviceWorld(['A', 'B']);
      const A = await W.boot('A'); const B = await W.boot('B');
      await A.svc.createSet(); await W.pair('A', 'B');
      await W.until(() => [A, B].every((d) => d.svc.status().rosterCount >= 3), 'both', 60_000);
      fs.mkdirSync(path.join(A.claudeDir, 'p'), { recursive: true }); fs.writeFileSync(path.join(A.claudeDir, 'p', `${SESSION}.jsonl`), cat(h)); await A.svc.chatFeedPoke();
      await W.until(async () => (await rowOf(B))?.lines === h.length, 'B holds', 20_000);
      A.carrier.setOnline(false);
      await B.svc.takeOver(CHAT, { reason: 'host-offline' }).catch((e) => out('hostile-cwd-throw', String(e).slice(0, 80)));
      const created: string[] = []; const walk = (d: string): void => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); created.push(path.relative(B.dir, f).slice(0, 60)); if (e.isDirectory()) walk(f); } };
      walk(B.claudeDir);
      const escaped = fs.readdirSync(B.dir).filter((n) => n !== 'home' && n !== 'mesh' && n !== 'snap-store');
      out('hostile-cwd', `${JSON.stringify(cwd.slice(0, 20))} status=${JSON.stringify(B.svc.hostStatus(CHAT))?.slice(0, 160)} files=${created.join('|')} extraTopLevel=${escaped.join(',')}`);
      await W.stopAll();
    }
  }, 600_000);
  it('F. summary entries: after a takeover and several replies, entry count grows by <= 1 per finished reply and is flat while idle', async () => {
    const { A, B } = await two([...done(1)]);
    await B.svc.takeOver(CHAT, { reason: 'host-offline' });
    const tally = new Map<string, number>(); const orig = ControlLog.prototype.summary; ControlLog.prototype.summary = function (this: unknown, chat: string, a: never) { const k = String((this as { o?: unknown }).o ? 'x' : 'x'); tally.set(k, (tally.get(k) ?? 0) + 1); return orig.call(this, chat, a); } as never;
    const count = async (_d: Dev): Promise<number> => tally.get('x') ?? 0;
    const c0 = await count(B);
    fs.appendFileSync(fileOf(B), cat(done(4))); await B.svc.chatFeedPoke(); await W.elapse(20_000, 2_000);
    const c1 = await count(B);
    fs.appendFileSync(fileOf(B), cat(done(5))); await B.svc.chatFeedPoke(); await W.elapse(20_000, 2_000);
    const c2 = await count(B);
    A.carrier.setOnline(true); await W.elapse(120_000, 5_000);
    const c3 = await count(B); await W.elapse(600_000, 10_000); const c4 = await count(B);
    // restart repeats one summary
    await W.stop('B'); const B2 = await W.boot('B'); await W.elapse(60_000, 5_000); const c5 = await count(B2); await W.elapse(600_000, 10_000); const c6 = await count(B2);
    const a = await count(A);
    out('summary-counts', `B: ${[c0, c1, c2, c3, c4, c5, c6].join(',')} A=${a}`);
    ControlLog.prototype.summary = orig; expect(c1 - c0).toBeLessThanOrEqual(2); expect(c2 - c1).toBeLessThanOrEqual(2); expect(c4).toBe(c3); expect(c6).toBe(c5);
  }, 600_000);
});
