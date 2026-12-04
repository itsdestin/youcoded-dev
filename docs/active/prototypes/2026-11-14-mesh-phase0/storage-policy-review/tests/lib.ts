// Shared rig for the storage-policy review: REAL MeshServices over the in-memory relay on a virtual clock (the checkout's own service-world), my own scenarios.
import fs from 'node:fs';
import path from 'node:path';
import { cc } from '@src/main/mesh/store/fixtures';
import { serviceWorld } from '@t/mesh/service-world';

export const DAY = 24 * 3600 * 1000;
export type World = ReturnType<typeof serviceWorld>;
export type Dev = Awaited<ReturnType<World['boot']>>;
export const SESSION = '1c9a3e52-6c1e-4f0a-9d57-3a1c2e4b7f10';
export const CHAT = `claude-code:${SESSION}`;
export const exchange = (n: number, s = SESSION): Buffer[] => [cc.user(`question ${n}`, { sessionId: s }), cc.block(`m${n}a`, 'tool_use', 'tool_use', { sessionId: s }), cc.toolResult(), cc.block(`m${n}b`, 'end_turn', 'text', { sessionId: s }), cc.turnDuration()];

export interface Rig { W: World; drive<T>(p: Promise<T>): Promise<T>; age(days: number): Promise<void>; fileOf(n: string): string; row(n: string, chat?: string): Promise<any>; bytes(n: string): Promise<Buffer>; stored(n: string): Promise<string>; file: Buffer; }

/** names[0] writes and hosts one chat of 3 exchanges (15 lines). `anchors`: devices left on keep-everything; every other device (not names[0]) is set to recent. Pass `recent` to set explicitly. */
export async function setup(names: string[], recent: string[], o: { exchanges?: number; sweepEveryMs?: number } = {}): Promise<Rig> {
  const W = serviceWorld(names, { sweepEveryMs: o.sweepEveryMs ?? 1e15 });
  for (const n of names) await W.boot(n);
  await W.devs[names[0]].svc.createSet();
  for (const n of names.slice(1)) await W.pair(names[0], n);
  await W.until(() => names.every((n) => W.devs[n].svc.status().rosterCount >= names.length + 1), 'everyone knows everyone', 120_000);
  const fileOf = (n: string): string => { const dir = path.join(W.devs[n].claudeDir, '-synthetic-project'); fs.mkdirSync(dir, { recursive: true }); return path.join(dir, `${SESSION}.jsonl`); };
  const k = o.exchanges ?? 3; const lines = k * 5;
  fs.writeFileSync(fileOf(names[0]), Buffer.concat(Array.from({ length: k }, (_, i) => exchange(i + 1)).flat()));
  await W.devs[names[0]].svc.chatFeedPoke();
  for (const n of names.slice(1)) await W.until(async () => (await W.devs[n].svc.chats()).find((r) => r.chatId === CHAT)?.versions[0]?.lines === lines, `${n} holds the chat`, 8_000);
  for (const n of recent) await W.devs[n].svc.setStorageMode('recent');
  const row = async (n: string, chat = CHAT) => (await W.devs[n].svc.chats()).find((r) => r.chatId === chat);
  async function drive<T>(p: Promise<T>): Promise<T> {
    let done = false; let val: T | undefined; let err: unknown;
    p.then((v) => { val = v; done = true; }, (e: unknown) => { err = e; done = true; });
    await W.until(() => done, 'the operation finishes', 900_000, 250);
    if (err) throw err;
    return val as T;
  }
  return {
    W, drive, row, file: fs.readFileSync(fileOf(names[0])), fileOf,
    age: async (days: number) => { W.clock.jump(days * DAY); await W.elapse(30_000, 1_000); },
    bytes: async (n: string) => { const r = await row(n); const v = r.versions[0]; return Buffer.concat(await W.devs[n].svc.chatLines(v.version, 0, v.lines)); },
    stored: async (n: string) => (await row(n))?.versions[0]?.stored,
  };
}
/** All chunk (body) files of a device's store, found by walking its folder. */
export function walk(dir: string, pred: (p: string) => boolean, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p, pred, out); else if (pred(p)) out.push(p); }
  return out;
}
export const OUT = '/tmp/claude-1000/sp-review.log';
export const log = (...a: unknown[]): void => { fs.mkdirSync('/tmp/claude-1000', { recursive: true }); fs.appendFileSync(OUT, a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ') + '\n'); };
