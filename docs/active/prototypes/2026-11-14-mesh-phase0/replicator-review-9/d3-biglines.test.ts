// Review 9, item 2: big lines (parts) under the relay's real rates. Does a device that asks for a big line (60 MiB, 120 parts) ever get it? Is the session released by the 30 s stall timer while its parts are still being sent,
// so that the asker's next ask starts a SECOND stream of the same line into the outbox (parts interleave, "part-out-of-order")?
import { describe, it } from 'vitest';
import { repWorld, createRoot } from './h9';
const say = (...a: any[]) => console.log('R9', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
const big = (mb: number, tag: string) => Buffer.from(JSON.stringify({ type: 'user', message: { content: tag + 'y'.repeat(mb * 1024 * 1024) } }) + '\n');
describe('d3', () => {
  for (const [names, mb, k] of [[['A', 'B'], 60, 1], [['A', 'B', 'C'], 60, 1], [['A', 'B', 'C'], 30, 3]] as Array<[string[], number, number]>) it(`${names.length} devices, ${k} line(s) of ${mb} MiB`, async () => {
    const w = await repWorld(names, { discoveryMs: 60_000, bound: true });
    try {
      for (const n of names.slice(1)) w.devs[n].carrier.setOnline(false);
      const V = await createRoot(w, 'A');
      for (let i = 0; i < k; i++) await w.append('A', V, [big(mb, 'L' + i)]);
      await w.elapse(20_000, 5000, true);
      for (const n of names.slice(1)) w.devs[n].carrier.setOnline(true);
      let done = -1;
      for (let t = 1; t <= 90; t++) {
        await w.elapse(20_000, 5_000, true);
        const have = await Promise.all(names.slice(1).map((n) => w.heads(n, V).then((h) => h.lines)));
        if (have.every((x) => x >= k)) { done = t * 20; break; }
      }
      const cA = w.devs.A.rep.counters(); const pick = (c: Record<string, number>) => Object.fromEntries(Object.entries(c).filter(([x]) => /part|serve|stall|rate|want|ack/.test(x)));
      say(names.length + 'dev', mb + 'MiB x' + k, 'done at virtual seconds', done, 'A', pick(cA));
      for (const n of names.slice(1)) say(n, pick(w.devs[n].rep.counters()), JSON.stringify(w.relayStats()[n]));
    } finally { await w.stopAll(); w.cleanup(); }
  }, 3_000_000);
});
