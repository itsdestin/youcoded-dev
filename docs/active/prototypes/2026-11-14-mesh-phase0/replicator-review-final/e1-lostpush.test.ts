// Final review: a writer's push of a new line is lost by the relay (hold says stored, drops it). How long do the writer and the other device both say in-sync with different counts?
import { describe, it } from 'vitest';
import { repWorld, createRoot, lineSet } from './h10';
describe('e1', () => { it('window', async () => {
  const w = await repWorld(['A', 'B'], { discoveryMs: 30_000, bound: true });
  try {
    const V = await createRoot(w, 'A'); await w.append('A', V, lineSet(3, 'a')); await w.elapse(20_000, 2000, true);
    w.hub.holdFilter = () => 'drop'; for (const n of ['A','B']) w.devs[n].carrier.passFilter = () => 'drop';
    await w.append('A', V, lineSet(1, 'lost')); await w.elapse(1000, 500, true); w.hub.holdFilter = null; for (const n of ['A','B']) w.devs[n].carrier.passFilter = null;
    let t = 0; const rows: string[] = [];
    for (let i = 0; i < 40; i++) { await w.elapse(15_000, 5000, true); t += 15; const sa = await w.devs.A.rep.status(V), sb = await w.devs.B.rep.status(V); rows.push(`${t}s A=${sa.state} ${(await w.readAll('A', V)).length} B=${sb.state} ${(await w.readAll('B', V)).length}`); }
    console.log('RF ' + rows.filter((_, i) => i % 3 === 0 || i < 4).join('\nRF '));
  } finally { await w.stopAll(); w.cleanup(); }
}, 600000); });
