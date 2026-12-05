// KILL MATRIX over every step of the switch, joiner and companion, with a companion that answers yes ('ask' product mode; the test says yes). After each kill the victim is stopped and restarted on the same folders.
// Verdict per cell: all three devices end in ONE set (A's), rosters agree, notes flow both ways. Anything else is printed.
import { afterEach, describe, it } from 'vitest';
import { JoinWorld, until, sameRoster } from '@t/mesh/join-world';
import { SWITCH_STEPS } from '@src/main/mesh/join-sets';
import { guardHome } from './kit';

let W: JoinWorld; afterEach(async () => { await W?.close(); });
const answerAll = async (ns: string[]) => { for (const n of ns) if (W.get(n).pendingMove()) await W.get(n).decideMove(true); };
for (const who of ['joiner', 'companion'] as const) for (const step of SWITCH_STEPS) {
  it(`${who} killed at ${step}`, async () => {
    guardHome();
    W = await new JoinWorld().init();
    let hit = false;
    const crash = (s: string): void => { if (!hit && s === step) { hit = true; throw new Error('injected kill'); } };
    await W.boot('A', { moveConsent: 'ask' }); await W.makeSet('A');
    await W.boot('B', { moveConsent: 'ask', ...(who === 'joiner' ? { joinCrash: crash as never } : {}) });
    await W.boot('C', { moveConsent: 'ask', ...(who === 'companion' ? { joinCrash: crash as never } : {}) });
    await W.makeSet('B', 'C');
    const aSet = await W.setIdOf('A'); const victim = who === 'joiner' ? 'B' : 'C';
    const joined = W.pair('A', 'B', { waitDone: false }).catch(() => undefined);
    const t0 = Date.now(); let note = '';
    while (!hit && Date.now() - t0 < 45_000) { await answerAll(['C']); await new Promise((r) => setTimeout(r, 300)); }
    await joined;
    if (!hit) { console.log(`R5 ${who}@${step}: kill point never reached (step not on this path)`); }
    await W.stop(victim);
    await W.boot(victim, { moveConsent: 'ask', joinCrash: undefined as never });
    let ok = true;
    try {
      const t1 = Date.now();
      while (Date.now() - t1 < 60_000) { await answerAll(['A', 'B', 'C']); const s = await Promise.all(['A', 'B', 'C'].map((n) => W.setIdOf(n))); if (s.every((x) => x === aSet)) break; await new Promise((r) => setTimeout(r, 500)); }
      await W.settle(['A', 'B', 'C'], 45_000); await sameRoster(W, ['A', 'B', 'C']);
      await W.note('C', 'n-c'); await W.note('B', 'n-b'); await W.allHeard(['A', 'B', 'C'], { C: 'n-c', B: 'n-b' }, 30_000);
    } catch (e) { ok = false; note = (e as Error).message; }
    const sets = await Promise.all(['A', 'B', 'C'].map(async (n) => `${n}:${(await W.setIdOf(n)) === aSet ? 'A-set' : 'old'}`));
    console.log(`R5 ${who}@${step}: kill hit=${hit} converged=${ok} ${sets.join(' ')} ${note}`);
  }, 240_000);
}
