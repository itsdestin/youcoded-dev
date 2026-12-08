// B: kill sweep over forgetRemovedSet with an UNSENT-LINES chat on the removed device; after each kill: restart, chat file bytes untouched, chat still listed on C, secret bytes check,
// re-pair, every device lists it with all lines. Whole kills before each write-open / rename / rm under the device's folder (the module's only disk-changing calls; writes are tmp+rename).
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InjectedCrash } from '@src/main/mesh/store/fault-fs';
import { cc } from '@src/main/mesh/store/fixtures';
import { JoinWorld, until } from '@t/mesh/join-world';

let W: JoinWorld;
afterEach(async () => { vi.restoreAllMocks(); await W?.close(); });
const WRITE = (f: unknown): boolean => (typeof f === 'string' ? /[wax+]/.test(f) : typeof f === 'number' ? (f & (fs.constants.O_WRONLY | fs.constants.O_RDWR | fs.constants.O_APPEND | fs.constants.O_CREAT)) !== 0 : false);
const S2 = '7d2c91aa-3b4e-4c55-8a10-5f6e7d8c9b01';
const ex = (n: number) => [cc.user(`question ${n}`, { sessionId: S2 }), cc.block(`m${n}a`, 'end_turn', 'text', { sessionId: S2 }), cc.turnDuration()];
const rows = async (n: string) => (await W.get(n).chats()).map((c) => `${c.chatId.slice(-6)}:${c.versions.length}:${c.versions.map((v) => v.lines).join('/')}`).sort();
function scan(dir: string, needle: Buffer): string[] { const out: string[] = []; const w = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) w(f); else if (fs.readFileSync(f).includes(needle)) out.push(path.relative(dir, f)); } }; w(dir); return out; }

async function scenario(killAt: number | null): Promise<{ ops: number; killed: boolean; notes: string[] }> {
  W = await new JoinWorld().init(); const notes: string[] = [];
  let armed = false; let ops = 0; let dead = false; let killed = false; let dir = '';
  const tick = (what: string, p: unknown): void => { if (typeof p !== 'string' || !dir || !p.startsWith(dir)) return; if (dead) throw new InjectedCrash(ops, 'after'); if (!armed) return; ops++; if (killAt !== null && ops === killAt) { dead = true; killed = true; throw new InjectedCrash(ops, what); } };
  const real = { open: fs.promises.open.bind(fs.promises), rename: fs.promises.rename.bind(fs.promises), rm: fs.promises.rm.bind(fs.promises) };
  vi.spyOn(fs.promises, 'open').mockImplementation(((p: never, f: never, m: never) => { if (WRITE(f)) tick('open', p); return real.open(p, f, m); }) as never);
  vi.spyOn(fs.promises, 'rename').mockImplementation(((a: never, b: never) => { tick('rename', b); return real.rename(a, b); }) as never);
  vi.spyOn(fs.promises, 'rm').mockImplementation(((p: never, o: never) => { tick('rm', p); return real.rm(p, o); }) as never);
  for (const n of ['A', 'B', 'C']) await W.boot(n);
  await W.makeSet('A', 'B', 'C');
  dir = path.join(W.devs.get('C')!.dir, 'mesh'); const cdir = W.devs.get('C')!.dir;
  const chatDir = path.join(W.devs.get('C')!.claudeDir, '-synthetic-project'); fs.mkdirSync(chatDir, { recursive: true });
  const file = path.join(chatDir, `${S2}.jsonl`);
  fs.writeFileSync(file, Buffer.concat([...ex(1)]));
  await W.get('C').chatFeedPoke();
  await until(async () => (await rows('A')).length === 1, 'A has it', 60_000);
  const k0 = (await W.get('C').keys.load())!; const secret = k0.secrets.get(1)!; const seed = k0.identity.signSeed; const oldId = W.deviceId('C'); const oldSet = await W.setIdOf('C');
  await W.get('A').removeDevice(oldId);
  await until(() => W.get('C').removedHere(), 'C knows', 30_000);
  fs.appendFileSync(file, Buffer.concat(ex(2))); // UNSENT lines written after removal, before it leaves
  const bytes = fs.readFileSync(file);
  armed = true;
  const done = W.get('C').forgetRemovedSet().then(() => 'done', (e: Error) => e.message);
  await done; armed = false;
  if (killAt !== null && !killed) return { ops, killed: false, notes };
  if (killAt !== null) { await W.stop('C').catch(() => undefined); dead = false; await W.boot('C'); }
  else await W.get('C').chatFeedPoke().catch(() => undefined);
  expect(fs.readFileSync(file).equals(bytes)).toBe(true);
  const k2 = await W.get('C').keys.load();
  if (k2?.setId === null) {
    const s1 = scan(cdir, secret); const s2 = scan(cdir, seed);
    if (s1.length) notes.push(`set secret bytes still on disk: ${s1.join(',')}`);
    if (s2.length) notes.push(`old identity seed still on disk: ${s2.join(',')}`);
    expect(W.deviceId('C')).not.toBe(oldId);
  }
  const before = await rows('C').catch((e: Error) => ['THROWS: ' + e.message]); if (before.length !== 1) notes.push('C chat list before re-pair: ' + before.join(';'));
  await W.pair('A', 'C'); await W.settle(['A', 'B', 'C']);
  for (const n of ['A', 'B', 'C']) { try { await until(async () => { const r = await rows(n); return r.length === 1 && /:1:6$/.test(r[0]); }, `${n} lists one chat with 6 lines`, 60_000); } catch { notes.push(`${n} rows after repair: ${(await rows(n)).join(';')}`); } }
  expect(fs.readFileSync(file).equals(bytes)).toBe(true);
  void oldSet;
  return { ops, killed: true, notes };
}

describe('B kill sweep', () => {
  it('calibrate then every kill point', async () => {
    const base = await scenario(null); console.log('RESULT B calibrate ops=', base.ops, base.notes);
    await W.close(); vi.restoreAllMocks();
    const all: string[] = [];
    for (let k = 1; k <= base.ops; k++) { const r = await scenario(k); if (!r.killed) all.push(`k${k} not reached`); for (const n of r.notes) all.push(`k${k}: ${n}`); await W.close(); vi.restoreAllMocks(); }
    console.log('RESULT B sweep notes:\n' + all.join('\n'));
  }, 3_000_000);
});
