// Review 8, D4 (item C): the new catch-up rates (80 asks/s, 100 announcements/s, 60 holds/s) against the REAL relay's per-connection limits (300 messages / 10 s => close; 100 holds / 10 s).
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { describe, it } from 'vitest';
import { repWorld, wireId, lineSet, down, KS, relayLimits } from './h8';
import { KIND_HEADS, headsBodyOf } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
const say = (...a: any[]) => console.log('R8', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
const K = Number(process.env.K ?? 300); const LIMIT = process.env.NOLIMIT ? 0 : 1;
describe('d4', () => {
  it('catch-up of K tiny chats by a device that lost everything, relay limits modelled', async () => {
    const w = await repWorld(['A', 'D'], { discoveryMs: Number(process.env.DISC ?? 600_000) });
    try {
      const vs: Buffer[] = []; for (let i = 0; i < K; i++) { const V = wireId('rl' + i); await w.create('A', V, { chatId: 'synthetic:rl' + i }); await w.append('A', V, lineSet(30, 'c' + i)); vs.push(V); if (i % 50 === 49) await w.settle(300_000, 15, 3); }
      const linesOf = async (n: string): Promise<number> => { let have = 0; for (const V of vs) { const l = await w.devs[n].rep.localId(V).catch(() => null); if (l) have += (await w.devs[n].store.head(l).catch(() => ({ lines: 0 }))).lines; } return have; };
      for (let t = 0; t < 240 && (await linesOf('D')) < K * 30; t++) { await w.clock.advance(5000); await w.settle(300_000, 15, 3); }
      await down(w, 'D'); for (const k of KS) fs.rmSync(nodePath.join(w.dirs.D, k), { recursive: true, force: true });
      w.hub.stored.length = 0;
      const stat = LIMIT ? relayLimits(w, ['A', 'D']) : { closes: {}, overLimit: {} };
      await w.restart('D');
      let doneAt = -1;
      for (let t = 0; t < 600; t++) { await w.clock.advance(1000); await w.settle(300_000, 15, 3); if ((await linesOf('D')) === K * 30) { doneAt = t + 1; break; } if (t % 60 === 59) say('t', t + 1, 'D lines', await linesOf('D'), 'closes', stat.closes, 'overLimit', stat.overLimit); }
      say('K', K, 'limit', LIMIT, 'D complete at virtual s', doneAt, 'closes', stat.closes, 'overLimit', stat.overLimit, 'D counters', Object.fromEntries(Object.entries(w.devs.D.rep.counters()).filter(([k]) => /want|push|intro|paced/.test(k))));
    } finally { await w.stopAll(); w.cleanup(); }
  }, 3_600_000);
});
