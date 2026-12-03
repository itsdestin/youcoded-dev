// Review 9, item 3: an HONEST holder (B) is delivering a writer's missing lines for many chats; catch-up is ~1 chat/s, so late chats wait more than OWN_LINES_WAIT_MS (5 min) after B's first claim.
// Oracle: does any chat show `stuck(own-newer-lines-missing ... claimed but not delivered ...)` at a time when it is later delivered (a false "nothing is coming")?
import * as nodePath from 'node:path';
import { describe, it } from 'vitest';
import { repWorld, lineSet, createRoot, down, snap, restore, KS } from './h9';
const say = (...a: any[]) => console.log('R9', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
describe('d7', () => {
  it('many chats refilled by an honest holder', async () => {
    const N = Number(process.env.NCHATS ?? 340);
    const w = await repWorld(['A', 'B'], { discoveryMs: 60_000, bound: true });
    try {
      const sA = nodePath.join(w.dirs.A, '..', 'r9d7-sA-' + process.pid); snap(w, 'A', sA, ['store']);
      const Vs: Buffer[] = [];
      for (let c = 0; c < N; c++) { const V = await createRoot(w, 'A', 'synthetic:chat-' + c); Vs.push(V); await w.append('A', V, lineSet(2, 'c' + c)); if (c % 50 === 0) await w.elapse(1000, 500, true); }
      await w.elapse(900_000, 20_000, true);
      say('B holds', (await w.heads('B', Vs[N - 1])).lines);
      await down(w, 'A'); restore(w, 'A', sA, ['store']); w.devs.B.carrier.setOnline(false);   // B offline while A restarts so A sees the claim late? no: B back immediately
      await w.restart('A', { graceful: false }); w.devs.B.carrier.setOnline(true);
      const falseStuck = new Set<number>(); const everStuck = new Map<number, number>(); let t = 0;
      for (; t < 1500; t += 20) {
        await w.elapse(20_000, 5000, true);
        for (let c = 0; c < N; c += 1) { const st = await w.devs.A.rep.status(Vs[c]); if (st.state === 'stuck' && !everStuck.has(c)) everStuck.set(c, t + 20); }
        const done = await w.heads('A', Vs[N - 1]); if (done.lines >= 2 && t > 400) { break; }
      }
      let healedLater = 0; for (const [c] of everStuck) { const st = await w.devs.A.rep.status(Vs[c]); if (st.state === 'in-sync') healedLater++; }
      let missing = 0; for (const V of Vs) if ((await w.heads('A', V)).lines < 2) missing++;
      say('chats', N, 'ever shown stuck', everStuck.size, 'of which later in-sync', healedLater, 'still missing', missing, 'virtual seconds', t);
      const first = [...everStuck.entries()].slice(0, 3); say('first stuck at', first);
      const st = everStuck.size ? await w.devs.A.rep.status(Vs[[...everStuck.keys()][0]]) : null; say('example', st?.state, st?.reason);
    } finally { await w.stopAll(); w.cleanup(); }
  }, 3_000_000);
});
