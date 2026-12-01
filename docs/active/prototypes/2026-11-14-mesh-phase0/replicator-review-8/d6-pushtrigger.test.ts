// Review 8, D6 (item C): a hostile roster device sends ONE tiny complete-but-empty heads list every 31 s. Each one makes honest A push all its announcements (100/s). With the real relay's 300-messages/10 s close rule modelled, how often is A cut off, and what does honest D see?
import { describe, it } from 'vitest';
import { repWorld, wireId, lineSet, relayLimits } from './h8';
import { KIND_HEADS, headsBodyOf } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
const say = (...a: any[]) => console.log('R8', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
describe('d6', () => {
  it('trigger', async () => {
    const K = Number(process.env.K ?? 400); const LIMIT = process.env.NOLIMIT ? 0 : 1; const TRIG = process.env.NOTRIG ? 0 : 1;
    const w = await repWorld(['A', 'D', 'X'], { discoveryMs: 600_000 });
    try {
      w.devs.X.rep.stop();
      for (let i = 0; i < K; i++) { const V = wireId('p' + i); await w.create('A', V, { chatId: 'synthetic:p' + i }); await w.append('A', V, lineSet(2, 'p' + i)); if (i % 100 === 99) await w.settle(300_000, 15, 3); }
      await w.elapse(120_000, 10_000, true);
      const stat = LIMIT ? relayLimits(w, ['A', 'D', 'X']) : { closes: {}, overLimit: {} };
      const live = wireId('p0'); let seen = -1; let appended = -1;
      const c0 = w.devs.A.rep.counters();
      for (let t = 0; t < 300; t++) {
        if (TRIG && t % 31 === 0) w.devs.X.link.sendLive({ group: 'rep.live', kind: KIND_HEADS, body: headsBodyOf({ page: 0, of: 1, ask: false, heads: [] }) });
        if (t === 100) { appended = t; await w.append('A', live, lineSet(1, 'LIVE')); }
        await w.clock.advance(1000); await w.settle(120_000, 15, 3);
        if (appended >= 0 && seen < 0 && (await w.readAll('D', live)).some((l) => l.toString().includes('LIVE'))) seen = t + 1;
      }
      const c1 = w.devs.A.rep.counters();
      say('K', K, 'limit', LIMIT, 'trigger', TRIG, 'A closes', stat.closes, 'A overLimit', stat.overLimit, 'intro-pushed', (c1['intro-pushed'] ?? 0) - (c0['intro-pushed'] ?? 0), 'push starts', (c1['intro-push-started'] ?? 0) - (c0['intro-push-started'] ?? 0), 'honest line appended at s', appended, 'reached D at s', seen);
    } finally { await w.stopAll(); w.cleanup(); }
  }, 3_000_000);
});
