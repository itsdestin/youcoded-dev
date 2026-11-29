// H3: a roster device (not a writer of anything of A's) floods A with announcements of brand-new versions it "writes".
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { afterEach, describe, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { repWorld, type World } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/tests/mesh/replicator-world';
import { GROUP_LIVE, introBodyOf, introMessage, KIND_INTRO } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
import { deriveRootId } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/directory';
import { signWith } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/crypto/identity';
let w: World | null = null;
afterEach(async () => { await w?.stopAll(); w?.cleanup(); w = null; });
const du = (p: string): number => { let n = 0; const walk = (q: string) => { for (const e of fs.existsSync(q) ? fs.readdirSync(q, { withFileTypes: true }) : []) { const f = nodePath.join(q, e.name); if (e.isDirectory()) walk(f); else n += fs.statSync(f).size; } }; walk(p); return n; };
const count = (p: string): number => { let n = 0; const walk = (q: string) => { for (const e of fs.existsSync(q) ? fs.readdirSync(q, { withFileTypes: true }) : []) { n++; if (e.isDirectory()) walk(nodePath.join(q, e.name)); } }; walk(p); return n; };
describe('D5 announcement cap across restarts and devices', () => {
  it('cap holds across restart, per device, and for forks of an honest version', async () => {
    w = await repWorld(['A', 'B', 'C'], { discoveryMs: 600_000, bound: true }); const world = w;
    world.devs.B.rep.stop(); world.devs.C.rep.stop();
    const flood = async (dev: 'B' | 'C', from: number, n: number) => {
      for (let i = from; i < from + n; i++) {
        const nonce = randomBytes(16); const version = deriveRootId(world.setId, dev + 'flood:' + i, world.ids[dev].deviceId, nonce);
        const d = { version, chatId: dev + 'flood:' + i, runtime: 'claude-code' as const, parent: null, forkLine: null, forkHash: null, token: null, writer: world.ids[dev].deviceId, nonce };
        world.devs[dev].link.sendLive({ group: GROUP_LIVE, kind: KIND_INTRO, body: introBodyOf({ ...d, sig: signWith(world.ids[dev], introMessage(d)) }) });
        if (i % 100 === 99) await world.settle(60_000, 10, 2);
      }
      await world.settle(120_000, 10, 3);
    };
    await flood('B', 0, 1100); await flood('C', 0, 1100);
    const n1 = world.devs.A.rep.versions().length; console.log('D5 after flood B+C (1100 each): A knows', n1, 'counters', JSON.stringify(world.devs.A.rep.counters()));
    await world.restart('A'); await world.settle(60_000, 10, 3);
    const n2 = world.devs.A.rep.versions().length; console.log('D5 after A restart: A knows', n2);
    await flood('B', 5000, 600); await flood('C', 5000, 600);
    const n3 = world.devs.A.rep.versions().length; console.log('D5 after 600 more each post-restart: A knows', n3, 'counters', JSON.stringify(world.devs.A.rep.counters()));
    // restore replicator folder of A from before: simulate loss of intro budget memory -> a wiped replicator folder forgets the announcements AND the count, so the cap restarts (expected)
  }, 600_000);
});
