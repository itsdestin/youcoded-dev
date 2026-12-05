// ATTACK 6: finer kill than the builder's hook. prepare() writes keys.bin into next/ (PREPARED) and ONLY THEN writes plan.json (who the relay must be told about, removals to repeat, the role).
// A kill in that gap leaves a prepared folder with no plan.json. Reproduce by taking the builder's own kill point "next-keys-written" (plan.json already there) and deleting plan.json before the restart.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { JoinWorld, until, sleep, sameRoster } from '@t/mesh/join-world';
import { guardHome } from './kit';

let W: JoinWorld; afterEach(async () => { await W?.close(); });
for (const who of ['joiner', 'companion'] as const) {
  it(`${who}: prepared folder without plan.json after a kill`, async () => {
    guardHome();
    W = await new JoinWorld().init();
    let dead = false; let hit = false;
    const crash = (s: string): void => { if (dead || s === 'next-keys-written') { dead = true; hit = true; throw new Error('injected kill'); } };
    await W.boot('A'); await W.makeSet('A');
    await W.boot('B', who === 'joiner' ? { joinCrash: crash as never } : {}); await W.boot('C', who === 'companion' ? { joinCrash: crash as never } : {});
    await W.makeSet('B', 'C');
    const victim = who === 'joiner' ? 'B' : 'C';
    const aSet = await W.setIdOf('A');
    const joined = W.pair('A', 'B', { waitDone: false }).catch(() => undefined);
    await until(() => hit, 'kill point', 40_000); await joined;
    await W.stop(victim);
    const plan = path.join(W.devs.get(victim)!.dir, 'mesh', 'next', 'plan.json');
    console.log(`T9 ${who}: plan.json present before restart:`, fs.existsSync(plan), '->', fs.existsSync(plan) ? fs.readFileSync(plan, 'utf8') : '');
    fs.rmSync(plan, { force: true });
    dead = false; await W.boot(victim, { joinCrash: undefined });
    let ok = true;
    try {
      await until(async () => (await W.setIdOf(victim)) === aSet, `${victim} merged`, 40_000);
      await W.settle(['A', 'B', 'C'], 45_000);
      await sameRoster(W, ['A', 'B', 'C']);
      await W.note('C', 'after-kill-c'); await W.note('B', 'after-kill-b');
      await W.allHeard(['A', 'B', 'C'], { C: 'after-kill-c', B: 'after-kill-b' }, 30_000);
    } catch (e) { ok = false; console.log(`T9 ${who}: did NOT converge:`, (e as Error).message); }
    console.log(`T9 ${who}: converged and notes flow in all directions =`, ok, '| states', ['A', 'B', 'C'].map((n) => `${n}:${W.get(n).status().relay}/${W.get(n).status().activeDevices.length}`).join(' '));
  }, 240_000);
}
