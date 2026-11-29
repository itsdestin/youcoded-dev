// D8 (item 6c): what does the store answer when a read asks past the head? The writer's batch builder loops `while (end < cap)` and only advances on lines it gets back.
import { afterEach, describe, it } from 'vitest';
import { createRoot, repWorld, lineSet, type World } from './h6';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
describe('D8', () => {
  it('read past the head', async () => {
    w = await repWorld(['A'], { discoveryMs: 600_000, bound: true }); const world = w;
    const V = await createRoot(world, 'A'); await world.append('A', V, lineSet(8)); const lv = await world.local('A', V);
    for (const [a, b] of [[8, 11], [5, 11], [0, 8], [9, 12]] as const) { try { const r = await world.devs.A.store.read(lv, 0, a, b); console.log(`read(${a},${b}) ->`, r === 'evicted' ? r : r.length + ' lines'); } catch (e) { console.log(`read(${a},${b}) THROWS`, (e as any).code, (e as Error).message.slice(0, 80)); } }
  });
});
