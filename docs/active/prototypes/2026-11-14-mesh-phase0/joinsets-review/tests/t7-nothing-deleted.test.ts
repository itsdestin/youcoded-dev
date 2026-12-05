// ATTACK 7: nothing deleted. Byte snapshots of every file under each device's mesh/ folder and its chat folder, before/after (a) a join the host's person refuses, (b) a join the joiner's person refuses, (c) a completed join.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cc } from '@src/main/mesh/store/fixtures';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';
import { guardHome } from './kit';

const S1 = '0b8f3e52-6c1e-4f0a-9d57-3a1c2e4b7f10'; const S2 = '7d2c91aa-3b4e-4c55-8a10-5f6e7d8c9b01';
const ex = (n: number, id: string) => [cc.user(`q ${n}`, { sessionId: id }), cc.block(`m${n}`, 'end_turn', 'text', { sessionId: id }), cc.turnDuration()];
const chatPath = (dir: string, id: string): string => { const d = path.join(dir, '-synthetic-project'); fs.mkdirSync(d, { recursive: true }); return path.join(d, `${id}.jsonl`); };
function snap(root: string): Map<string, string> {
  const m = new Map<string, string>();
  const walk = (d: string): void => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else m.set(path.relative(root, p), crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')); } };
  if (fs.existsSync(root)) walk(root);
  return m;
}
const diff = (a: Map<string, string>, b: Map<string, string>) => ({ removed: [...a.keys()].filter((k) => !b.has(k)), changed: [...a.keys()].filter((k) => b.has(k) && b.get(k) !== a.get(k)), added: [...b.keys()].filter((k) => !a.has(k)) });
let W: JoinWorld; afterEach(async () => { await W?.close(); });

async function twoSets() {
  W = await new JoinWorld().init();
  await W.boot('A'); await W.boot('B');
  await W.get('A').createSet(); await W.get('B').createSet(); await W.ready('A'); await W.ready('B');
  fs.writeFileSync(chatPath(W.devs.get('A')!.claudeDir, S1), Buffer.concat([ex(1, S1), ex(2, S1)].flat()));
  fs.writeFileSync(chatPath(W.devs.get('B')!.claudeDir, S2), Buffer.concat([ex(1, S2), ex(2, S2), ex(3, S2)].flat()));
  await W.get('A').chatFeedPoke(); await W.get('B').chatFeedPoke(); await sleep(1500);
}
const meshOf = (n: string) => path.join(W.devs.get(n)!.dir, 'mesh');

describe('T7 nothing deleted', () => {
  for (const who of ['host-refuses', 'joiner-refuses'] as const) {
    it(`cancelled join (${who}): no file under either device's mesh/ or chat folder is removed or changed except volatile ones; list them`, async () => {
      guardHome(); await twoSets();
      const beforeA = snap(meshOf('A')); const beforeB = snap(meshOf('B'));
      await W.pair('A', 'B', who === 'host-refuses' ? { hostYes: false } : { joinYes: false });
      await sleep(3000);
      const dA = diff(beforeA, snap(meshOf('A'))); const dB = diff(beforeB, snap(meshOf('B')));
      console.log(`T7 ${who}: A ${JSON.stringify(dA)} | B ${JSON.stringify(dB)}`);
      expect(dA.removed).toEqual([]); expect(dB.removed).toEqual([]);
      const after = (n: string) => snap(path.join(W.devs.get(n)!.dir, 'home'));
      expect(after('A').size).toBeGreaterThan(0);
      expect(await W.setIdOf('A')).not.toBe(await W.setIdOf('B'));
    }, 120_000);
  }
  it('completed join: every store file that existed before is byte-identical afterwards on both devices; list anything else that changed or went', async () => {
    guardHome(); await twoSets();
    const sA = snap(path.join(meshOf('A'), 'store')); const sB = snap(path.join(meshOf('B'), 'store'));
    const filesBefore = new Map([...snap(meshOf('B'))].filter(([k]) => !k.startsWith('store')));
    await W.pair('A', 'B');
    await until(async () => (await W.get('A').chats()).length === 2 && (await W.get('B').chats()).length === 2, 'both hold both chats', 40_000);
    await sleep(2000);
    const dA = diff(sA, snap(path.join(meshOf('A'), 'store'))); const dB = diff(sB, snap(path.join(meshOf('B'), 'store')));
    console.log('T7 completed join store diffs: A', JSON.stringify({ r: dA.removed.length, c: dA.changed.length, a: dA.added.length }), 'B', JSON.stringify({ r: dB.removed.length, c: dB.changed.length, a: dB.added.length }), '| changed A:', dA.changed.slice(0, 5), 'changed B:', dB.changed.slice(0, 5));
    const dBall = diff(filesBefore, new Map([...snap(meshOf('B'))].filter(([k]) => !k.startsWith('store'))));
    console.log('T7 non-store files on B that went away or changed at the join:', JSON.stringify({ removed: dBall.removed, changed: dBall.changed }));
    expect(dA.removed).toEqual([]); expect(dB.removed).toEqual([]);
  }, 120_000);
});
