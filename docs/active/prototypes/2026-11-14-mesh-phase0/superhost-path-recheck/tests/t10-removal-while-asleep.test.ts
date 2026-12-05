// A removes a (stolen) device X while B sleeps; then both A and the keeper are away when B wakes. Does B learn the removal? Contrast: no super-host (the relay holds removal frames).
import { afterEach, describe, it } from 'vitest';
import { serviceWorld } from '@t/mesh/service-world';
import type { World } from './kit';

let W: World;
afterEach(async () => { await W?.stopAll(); });

for (const withKeeper of [true, false]) describe(`removal while B sleeps (${withKeeper ? 'keeper' : 'no keeper'})`, () => {
  it('B wakes with A and S away', async () => {
    W = serviceWorld(['A', 'S', 'B', 'X'], withKeeper ? { keeperPath: true, keepers: ['S'] } : { keeperPath: true });
    const A = await W.boot('A'); const S = await W.boot('S'); await W.boot('B'); const X = await W.boot('X');
    await A.svc.createSet(); await W.pair('A', 'S'); await W.pair('A', 'B'); await W.pair('A', 'X');
    await W.until(() => [A, S, X].every((d) => d.svc.status().rosterCount >= 7), 'all know all', 180_000);
    if (withKeeper) { await W.until(() => A.svc.status().keepers.length === 1, 'marker', 30_000); await W.until(() => W.hub.holdingOn === false, 'holding off', 60_000, 500); }
    const xHex = X.svc.status().deviceId;
    await W.stop('B');
    await A.svc.removeDevice(xHex);
    await W.until(() => (S.svc.status().removedDevices as string[]).length > 0, 'S knows', 120_000, 500);
    await W.stop('S'); await W.stop('A');
    const B = await W.boot('B');
    await W.elapse(180_000, 5_000);
    console.log(`RESULT10 ${withKeeper ? 'keeper' : 'no-keeper'}: B knows X removed?`, (B.svc.status().removedDevices as string[]).includes(xHex), '| relay frames held since:', W.hub.stored.length);
  });
});
