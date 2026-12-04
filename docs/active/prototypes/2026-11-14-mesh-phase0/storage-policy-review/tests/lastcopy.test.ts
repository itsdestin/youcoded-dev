// Review scenario 1: last-copy. Each test asserts the SAFETY property (a member device still holds the lines, or the state is a loud named refusal) and logs what it saw.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { CHAT, DAY, SESSION, exchange, log, setup, walk, type Rig } from './lib';

let R: Rig; afterEach(async () => { await R?.W.stopAll(); });
const hexOf = (n: string): string => R.W.devs[n].svc.status().deviceId;
const storeFiles = (n: string, re: RegExp): string[] => walk(R.W.dirs[n], (p) => /\/store\/versions\//.test(p) && re.test(p));

describe('1. last copy', () => {
  it('1a: anchor A vouches, B and C let go; A (host) switches to recent: it must NOT let go (it hosts); a NON-host anchor that switches to recent lets go only to a device that really holds it', async () => {
    R = await setup(['D', 'A', 'B', 'C'], ['B', 'C']);        // D writes+hosts, D and A are anchors
    await R.age(31);
    const rb = await R.drive(R.W.devs.B.svc.storageSweep()); const rc = await R.drive(R.W.devs.C.svc.storageSweep());
    log('1a B', rb, 'C', rc);
    expect(rb.letGo).toEqual([CHAT]);
    await R.W.devs.A.svc.setStorageMode('recent');
    const ra = await R.drive(R.W.devs.A.svc.storageSweep());
    log('1a A (non-host anchor, now recent) sweep:', ra, 'stored A', await R.stored('A'));
    expect(await R.stored('D')).toBe('here'); expect(await R.bytes('D')).toEqual(R.file);
    // D (host) switches to recent: it hosts, never lets go
    await R.W.devs.D.svc.setStorageMode('recent');
    const rd = await R.drive(R.W.devs.D.svc.storageSweep());
    expect(rd.letGo).toEqual([]); expect(rd.kept[CHAT]).toBe('hosted-here');
    // B, C and A are stubs on 'everything'? B switches to everything: it becomes an anchor in name but holds nothing; D (recent host) is the only copy, nobody may rely on B
    await R.W.devs.B.svc.setStorageMode('everything');
    const rd2 = await R.drive(R.W.devs.D.svc.storageSweep());
    expect(rd2.letGo).toEqual([]);
    expect(await R.bytes('D')).toEqual(R.file);
  });

  it('1a2: a NON-host anchor chain: D hosts (everything). A (anchor, not host). B recent lets go on A. Then A -> recent: A may go only because D holds. Then D -> recent is host so stays. Nothing else is left to be let go.', async () => {
    R = await setup(['D', 'A', 'B'], ['B']);
    await R.age(31);
    expect((await R.drive(R.W.devs.B.svc.storageSweep())).letGo).toEqual([CHAT]);
    await R.W.devs.A.svc.setStorageMode('recent');
    log('1a2 A sweep', await R.drive(R.W.devs.A.svc.storageSweep()));
    // now a stub claiming everything is not an anchor for D either
    await R.W.devs.A.svc.setStorageMode('everything');
    await R.W.devs.D.svc.setStorageMode('recent');
    const r = await R.drive(R.W.devs.D.svc.storageSweep());
    expect(r.letGo).toEqual([]);
    expect(await R.bytes('D')).toEqual(R.file);
  });

  it('1b: the only anchor is REMOVED from the set after the recent devices let go: what do the remaining devices say?', async () => {
    R = await setup(['A', 'B', 'C'], ['B', 'C']);
    await R.age(31);
    expect((await R.drive(R.W.devs.B.svc.storageSweep())).letGo).toEqual([CHAT]);
    const out = await R.W.devs.C.svc.removeDevice(hexOf('A'));
    await R.W.elapse(60_000, 2_000);
    const open = await R.drive(R.W.devs.B.svc.openChat(CHAT));
    log('1b removed anchor: removeDevice =', out, 'B.openChat =', open, 'B row stored =', await R.stored('B'), 'B storageMode =', R.W.devs.B.svc.storageMode(), 'A still has bytes:', (await R.W.devs.A.svc.chats())[0]?.versions[0]?.stored);
    // what must hold: no WRONG success (restored from nowhere) and still listed
    expect(open.status).toBe('unreachable');
    expect(await R.row('B')).toBeTruthy();
  });

  it('1b2: an anchor that is already removed (still online) is not counted: nothing is let go', async () => {
    R = await setup(['A', 'B', 'C'], ['B', 'C']);
    await R.age(31);
    await R.W.devs.C.svc.removeDevice(hexOf('A'));          // C removes A
    await R.W.elapse(30_000, 2_000);
    const r = await R.drive(R.W.devs.B.svc.storageSweep());
    log('1b2 sweep after the only anchor was removed:', r);
    expect(r.letGo).toEqual([]);
    expect(await R.stored('B')).toBe('here');
  });

  it('1c: anchor restored from a backup older than the chat after it vouched', async () => {
    R = await setup(['A', 'B'], ['B'], { exchanges: 2 });
    // A's folder as of 10 lines
    await R.W.stop('A');
    const snap = fs.mkdtempSync('/tmp/claude-1000/sp-snap-'); fs.cpSync(R.W.dirs.A, snap, { recursive: true });
    await R.W.boot('A');
    await R.W.elapse(30_000, 1_000);
    // add a third exchange on A (host): 15 lines everywhere
    const f = R.fileOf('A'); fs.appendFileSync(f, Buffer.concat(exchange(3)));
    await R.W.devs.A.svc.chatFeedPoke();
    await R.W.until(async () => (await R.row('B'))?.versions[0]?.lines === 15, 'B has 15', 10_000);
    await R.age(31);
    expect((await R.drive(R.W.devs.B.svc.storageSweep())).letGo).toEqual([CHAT]);
    // A rolls back to the older folder (10 lines), the original .jsonl on A is deleted as well (the chat now lives only in the mesh)
    await R.W.stop('A'); fs.rmSync(R.W.dirs.A, { recursive: true, force: true }); fs.cpSync(snap, R.W.dirs.A, { recursive: true });
    fs.rmSync(f, { force: true });
    await R.W.boot('A'); await R.W.elapse(60_000, 2_000);
    const open = await R.drive(R.W.devs.B.svc.openChat(CHAT));
    const rowA = await R.row('A');
    log('1c rollback: B.openChat =', open, 'A lines =', rowA?.versions[0]?.lines, 'B stored =', await R.stored('B'));
    // lines 11..15 exist nowhere; the property under test: it is LOUD (named, unreachable), never a wrong restore
    expect(['unreachable']).toContain(open.status);
    expect(await R.stored('B')).toBe('evicted');
  });

  it('1d: the anchor loses its whole store (and its source file) after it vouched', async () => {
    R = await setup(['A', 'B'], ['B']);
    await R.age(31);
    expect((await R.drive(R.W.devs.B.svc.storageSweep())).letGo).toEqual([CHAT]);
    await R.W.stop('A');
    fs.rmSync(path.join(R.W.dirs.A, 'mesh', 'store'), { recursive: true, force: true }); fs.rmSync(R.fileOf('A'), { force: true });
    await R.W.boot('A'); await R.W.elapse(60_000, 2_000);
    const open = await R.drive(R.W.devs.B.svc.openChat(CHAT));
    log('1d anchor lost store: B.openChat =', open, 'B row =', JSON.stringify(((await R.row('B')) as any)?.versions));
    expect(open.status).toBe('unreachable'); expect(await R.row('B')).toBeTruthy();
  });

  it('1e: anchor holds the chat only as a let-go stub: it must not be counted', async () => {
    R = await setup(['D', 'A', 'B'], ['A', 'B']);           // D the only real anchor
    await R.age(31);
    expect((await R.drive(R.W.devs.A.svc.storageSweep())).letGo).toEqual([CHAT]);
    await R.W.devs.A.svc.setStorageMode('everything');       // A says "anchor" but holds nothing
    R.W.devs.D.carrier.setOnline(false); await R.W.elapse(30_000, 5_000);
    const r = await R.drive(R.W.devs.B.svc.storageSweep());
    log('1e stub anchor sweep (D offline):', r);
    expect(r.letGo).toEqual([]); expect(await R.stored('B')).toBe('here');
  });

  it('1f: two anchors that each switch to recent at the same moment, one real third copy (host D)', async () => {
    R = await setup(['D', 'A', 'E', 'B'], ['B']);
    await R.age(31);
    expect((await R.drive(R.W.devs.B.svc.storageSweep())).letGo).toEqual([CHAT]);
    await R.W.devs.A.svc.setStorageMode('recent'); await R.W.devs.E.svc.setStorageMode('recent');
    const [ra, re] = await Promise.all([R.drive(R.W.devs.A.svc.storageSweep()), R.drive(R.W.devs.E.svc.storageSweep())]);
    log('1f both anchors recent at once: A', ra, 'E', re, 'stored', await R.stored('A'), await R.stored('E'), await R.stored('D'));
    expect(await R.stored('D')).toBe('here');
    expect(await R.bytes('D')).toEqual(R.file);
  });

  it('1g: the writer is a recent device (phone P) that hosts; a takeover moves the host to computer D; P must still not let go', async () => {
    R = await setup(['P', 'D', 'B'], ['P', 'B']);
    await R.age(31);
    const rp = await R.drive(R.W.devs.P.svc.storageSweep());
    expect(rp.letGo).toEqual([]); expect(rp.kept[CHAT]).toBe('hosted-here');
    await R.W.devs.D.svc.takeOver(CHAT, { reason: 'chip' });
    await R.W.elapse(60_000, 2_000);
    const rp2 = await R.drive(R.W.devs.P.svc.storageSweep());
    log('1g after takeover P sweep:', rp2, 'rowP', JSON.stringify(((await R.row('P')) as any)?.versions?.map((v: any) => [v.lines, v.stored])));
    expect(rp2.letGo).toEqual([]);
    const rb = await R.drive(R.W.devs.B.svc.storageSweep());
    log('1g after takeover B sweep:', rb);
    expect(await R.bytes('D')).toBeTruthy();
  });
});
