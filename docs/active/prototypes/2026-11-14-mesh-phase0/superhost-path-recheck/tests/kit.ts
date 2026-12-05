// Shared bits for the review tests (copied from the builder's superhost-away.test.ts helpers; nothing else).
import fs from 'node:fs';
import path from 'node:path';
import { cc } from '@src/main/mesh/store/fixtures';
import { serviceWorld } from '@t/mesh/service-world';
export type World = ReturnType<typeof serviceWorld>;
export type Dev = Awaited<ReturnType<World['boot']>>;
export const SESSION = '3d8a1f66-2b5c-4e90-a7d4-1c6e9b0f5a22';
export const SESSION2 = '9e4c7b13-6a20-4d85-b1f9-3a8d2c5e7041';
export const CHAT = `claude-code:${SESSION}`; export const CHAT2 = `claude-code:${SESSION2}`;
export const exchange = (id: string, n: number): Buffer[] => [cc.user(`review question ${n}`, { sessionId: id }), cc.block(`r${n}a`, 'end_turn', 'text', { sessionId: id }), cc.turnDuration()];
export const chatFile = (d: Dev, id: string): string => { const dir = path.join(d.claudeDir, '-synthetic-project'); fs.mkdirSync(dir, { recursive: true }); return path.join(dir, `${id}.jsonl`); };
export const bytesOn = async (d: Dev, chat: string): Promise<Buffer> => {
  const row = (await d.svc.chats()).find((r) => r.chatId === chat);
  if (!row || !row.versions[0] || row.versions[0].lines === 0) return Buffer.alloc(0);
  return Buffer.concat(await d.svc.chatLines(row.versions[0].version, 0, row.versions[0].lines));
};
export const linesOn = async (d: Dev, chat: string): Promise<number> => (await d.svc.chats()).find((r) => r.chatId === chat)?.versions[0]?.lines ?? 0;
export const nl = (b: Buffer): number => b.toString().split('\n').length - 1;
export async function three(mk: (names: string[], o: Parameters<typeof serviceWorld>[1]) => World, o: Parameters<typeof serviceWorld>[1] = { keeperPath: true, keepers: ['S'] }) {
  const W = mk(['A', 'S', 'B'], o);
  const A = await W.boot('A'); const S = await W.boot('S'); const B = await W.boot('B');
  await A.svc.createSet(); await W.pair('A', 'S'); await W.pair('A', 'B');
  await W.until(() => [A, S, B].every((d) => d.svc.status().rosterCount >= 5), 'everyone knows everyone', 120_000);
  if (o?.keepers?.length) await W.until(() => A.svc.status().keepers.length === 1 && B.svc.status().keepers.length === 1, 'marker everywhere', 30_000);
  return { W, A, S, B };
}
export const OFFER = 'yc.offer';

export async function two(mk: (names: string[], o: Parameters<typeof serviceWorld>[1]) => World, o: Parameters<typeof serviceWorld>[1] = { keeperPath: true, keepers: ['S'] }) {
  const W = mk(['A', 'S'], o);
  const A = await W.boot('A'); const S = await W.boot('S');
  await A.svc.createSet(); await W.pair('A', 'S');
  await W.until(() => [A, S].every((d) => d.svc.status().rosterCount >= 3), 'both know both', 120_000);
  await W.until(() => A.svc.status().keepers.length === 1, 'marker at A', 30_000);
  return { W, A, S };
}
