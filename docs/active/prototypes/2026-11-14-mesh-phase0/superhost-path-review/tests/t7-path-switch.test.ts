// (d) direct -> keeper-over-relay -> relay holding, with kills and restarts of sender, keeper and receiver at each step. Exact line counts, byte-identical, nothing doubled.
import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { serviceWorld } from '@t/mesh/service-world';
import { bytesOn, chatFile, exchange, linesOn, nl, SESSION, CHAT, three, type World, type Dev } from './kit';

let W: World;
afterEach(async () => { await W?.stopAll(); });

describe('(d) path switching', () => {
  for (const seed of (process.env.SEEDS ?? '1,2').split(',').map(Number)) it(`schedule ${seed}: every phase appends one exchange; everything converges byte-identical with exact line counts`, async () => {
    const r = await three((n, o) => (W = serviceWorld(n, o)), { keeperPath: true, keepers: ['S'], direct: true });
    let A = r.A; let S = r.S; let B = r.B; W = r.W;
    const file = chatFile(A, SESSION); let k = 0;
    const write = async (): Promise<void> => { k++; fs.appendFileSync(file, Buffer.concat(exchange(SESSION, k))); await A.svc.chatFeedPoke(); };
    const all = async (what: string, devs: Dev[]): Promise<void> => {
      await W.until(async () => { const want = fs.readFileSync(file); for (const d of devs) if (!(await bytesOn(d, CHAT)).equals(want)) return false; return true; }, what, 120_000, 500);
      for (const d of devs) expect(await linesOn(d, CHAT)).toBe(nl(fs.readFileSync(file)));
    };
    const alive = new Set(['A', 'S', 'B']); const get = (): Dev[] => ['A', 'S', 'B'].filter((n) => alive.has(n)).map((n) => ({ A, S, B } as Record<string, Dev>)[n]);
    const down = async (n: string): Promise<void> => { await W.stop(n); alive.delete(n); };
    const up = async (n: string): Promise<Dev> => { const d = await W.boot(n); alive.add(n); if (n === 'A') A = d; if (n === 'S') S = d; if (n === 'B') B = d; return d; };
    await write(); await all('phase 1 direct+relay', get());
    const P: Record<string, () => Promise<void>> = {
      cut: async () => { for (const d of get()) d.svc.directCut(); await write(); },
      Skill: async () => { await write(); await down('S'); await write(); },
      Sup: async () => { await up('S'); await write(); },
      Akill: async () => { await write(); await down('A'); await up('A'); await write(); },
      Bkill: async () => { await down('B'); await write(); await up('B'); await write(); },
      both: async () => { await down('S'); await down('B'); await write(); await W.elapse(30_000, 5_000); await down('A'); await up('A'); await write(); await up('S'); await up('B'); },
    };
    const order = seed === 1 ? ['cut', 'Skill', 'Sup', 'Akill', 'Bkill', 'both'] : ['Bkill', 'Akill', 'Skill', 'cut', 'Sup', 'both'];
    for (const name of order) { await P[name](); await all(`after: ${name}`, get()).catch(async (e) => { console.log('RESULT-D FAIL', seed, name, String(e).slice(0, 100), 'want', nl(fs.readFileSync(file)), 'have', JSON.stringify(await Promise.all(get().map(async (d) => [d.name, await linesOn(d, CHAT), d.svc.status().waitingForSuperHost, d.svc.status().holding, d.svc.status().directPeers.length])))); console.log('LOGTAIL', W.logs.filter((l) => !/started|direct-/.test(l)).slice(-12).join(' || ')); throw e; }); console.log('RESULT-D ok', seed, name, 'lines', nl(fs.readFileSync(file)), 'alive', [...alive].join('')); }
  });
});
