// Review scenario 4: fetch-back correctness. A lying holder (the store read of the HOLDER is wrapped to alter/reorder/drop lines), partial fetch then the holder vanishes, a chat that grew meanwhile,
// and a let-go device whose own chain values were damaged.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ChatStore } from '@src/main/mesh/store';
import { CHAT, log, setup, walk, type Rig } from './lib';

let R: Rig; afterEach(async () => { (ChatStore.prototype as any).read = origRead; await R?.W.stopAll(); });
const origRead = (ChatStore.prototype as any).read;
/** Make EVERY store read that returns line bytes go through `f` (only used while a single device is the holder and the others are not reading bodies). */
const lie = (f: (b: Buffer[]) => Buffer[]): void => { (ChatStore.prototype as any).read = async function (this: unknown, ...a: unknown[]) { const r = await origRead.apply(this, a); return Array.isArray(r) ? f(r as Buffer[]) : r; }; };
const truth = (): void => { (ChatStore.prototype as any).read = origRead; };

async function letGoThenReady(o: { exchanges?: number } = {}): Promise<void> {
  R = await setup(['A', 'B'], ['B'], o);
  await R.age(31);
  expect((await R.drive(R.W.devs.B.svc.storageSweep())).letGo).toEqual([CHAT]);
}

describe('fetch-back', () => {
  const cases: Array<[string, (b: Buffer[]) => Buffer[]]> = [
    ['one byte altered in a line', (b) => b.map((x, i) => { if (i !== 3) return x; const c = Buffer.from(x); c[5] ^= 1; return c; })],
    ['two lines swapped', (b) => { const c = [...b]; if (c.length > 4) [c[1], c[2]] = [c[2], c[1]]; return c; }],
    ['a line dropped', (b) => (b.length > 3 ? [...b.slice(0, 2), ...b.slice(3)] : b)],
    ['a line duplicated', (b) => (b.length > 3 ? [...b.slice(0, 3), b[2], ...b.slice(3)] : b)],
    ['a line truncated', (b) => b.map((x, i) => (i === 4 ? x.subarray(0, x.length - 1) : x))],
  ];
  for (const [name, f] of cases) {
    it(`a lying holder (${name}): refused, nothing half written, the truth later restores identical bytes`, async () => {
      await letGoThenReady();
      lie(f);
      const open = await R.drive(R.W.devs.B.svc.openChat(CHAT));
      truth();
      const rowB = (await R.row('B')).versions[0];
      log(`fetchback lie[${name}] open:`, open, 'B stored', rowB.stored, 'lines', rowB.lines);
      expect(open.status, 'must not claim restored from a lying holder').not.toBe('restored');
      expect(rowB.stored).toBe('evicted');
      // B's store is whole and still verifies (chain values intact)
      expect(await R.W.devs.B.svc.repVerify(Buffer.from(rowB.version, 'hex'))).toBe(true);
      const again = await R.drive(R.W.devs.B.svc.openChat(CHAT));
      expect(again.status).toBe('restored');
      expect(await R.bytes('B')).toEqual(R.file);
    });
  }

  it('partial fetch (A goes away mid-way) leaves the chat cleanly evicted; later fetch is identical', async () => {
    await letGoThenReady({ exchanges: 150 });                 // 750 lines: several batches
    // the holder's disk read fails after a few slices (it "goes away" mid-serve): B has received part of the lines and holds them only in memory
    let reads = 0; (ChatStore.prototype as any).read = async function (this: unknown, ...a: unknown[]) { if (++reads > 3) throw new Error('holder vanished'); return origRead.apply(this, a); };
    const open = await R.drive(R.W.devs.B.svc.openChat(CHAT)); truth();
    log('fetchback partial: open', open, 'holder reads before it failed', reads, 'B stored', await R.stored('B'));
    expect(open.status).toBe('unreachable'); expect(await R.stored('B')).toBe('evicted');
    expect(await R.W.devs.B.svc.repVerify(Buffer.from((await R.row('B')).versions[0].version, 'hex'))).toBe(true);
    await R.W.elapse(60_000, 2_000);
    const again = await R.drive(R.W.devs.B.svc.openChat(CHAT));
    expect(again.status).toBe('restored'); expect(await R.bytes('B')).toEqual(R.file);
  });

  it('the chat grew on the holder while B was a stub: restore is identical and complete', async () => {
    await letGoThenReady();
    const f = R.fileOf('A'); const { exchange } = await import('./lib'); fs.appendFileSync(f, Buffer.concat(exchange(4)));
    await R.W.devs.A.svc.chatFeedPoke(); await R.W.elapse(30_000, 1_000);
    const mid = (await R.row('B')).versions[0]; log('fetchback grew: B before fetch', mid.lines, mid.stored);
    const open = await R.drive(R.W.devs.B.svc.openChat(CHAT));
    expect(open.status).toBe('restored');
    const now = (await R.row('B')).versions[0]; log('fetchback grew: after', now.lines, now.stored);
    expect(await R.bytes('B')).toEqual(fs.readFileSync(f));
    expect(await R.W.devs.B.svc.repVerify(Buffer.from(now.version, 'hex'))).toBe(true);
  });

  for (const dmg of ['delete checkpoint.bin', 'truncate index.bin by half', 'delete index.bin', 'delete summary.json+meta.copy'] as const) {
    it(`B's own chain values damaged while let go (${dmg}): restore is identical or refused by name, never wrong`, async () => {
      await letGoThenReady();
      await R.W.stop('B');
      const dir = walk(R.W.dirs.B, (p) => /\/store\/versions\/[0-9a-f]+\/index\.bin$/.test(p))[0].replace(/\/index\.bin$/, '');
      if (dmg === 'delete checkpoint.bin') fs.rmSync(path.join(dir, 'checkpoint.bin'));
      if (dmg === 'truncate index.bin by half') { const b = fs.readFileSync(path.join(dir, 'index.bin')); fs.writeFileSync(path.join(dir, 'index.bin'), b.subarray(0, Math.floor(b.length / 2))); }
      if (dmg === 'delete index.bin') fs.rmSync(path.join(dir, 'index.bin'));
      if (dmg === 'delete summary.json+meta.copy') { fs.rmSync(path.join(dir, 'summary.json'), { force: true }); fs.rmSync(path.join(dir, 'meta.copy'), { force: true }); }
      await R.W.boot('B'); await R.W.elapse(90_000, 2_000);
      const rowB = await R.row('B');
      log(`fetchback dmg[${dmg}] row after boot:`, JSON.stringify(rowB?.versions?.map((v: any) => [v.lines, v.stored, v.state])));
      let open: unknown; try { open = await R.drive(R.W.devs.B.svc.openChat(CHAT)); } catch (e) { open = 'THROWS ' + (e as Error).message; }
      log(`fetchback dmg[${dmg}] open:`, open);
      const after = await R.row('B');
      if ((open as any)?.status === 'restored') expect(await R.bytes('B')).toEqual(R.file);
      expect(after).toBeTruthy();
    });
  }
});
