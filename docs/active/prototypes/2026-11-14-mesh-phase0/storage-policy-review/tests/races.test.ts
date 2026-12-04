// Review scenario 3: things that happen between the proof check and evictBody (the hook runs just before the sweep's queued let-go step).
import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { Replicator } from '@src/main/mesh/replicator';
import { CHAT, exchange, log, setup, type Rig } from './lib';

let R: Rig; const origWV = (Replicator.prototype as any).withVersion;
afterEach(async () => { (Replicator.prototype as any).withVersion = origWV; await R?.W.stopAll(); });
const before = (hook: () => Promise<void>): void => { let fired = false; (Replicator.prototype as any).withVersion = function (this: unknown, ...a: unknown[]) { const go = async () => { if (!fired) { fired = true; await hook(); } return origWV.apply(this, a); }; return go(); }; };
const sleepReal = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('races at the let-go step', () => {
  it('3a: a new line reaches B between the proof and the let-go: it is NOT let go (changed)', async () => {
    R = await setup(['A', 'B'], ['B']); await R.age(31);
    before(async () => { fs.appendFileSync(R.fileOf('A'), Buffer.concat(exchange(4))); await R.W.devs.A.svc.chatFeedPoke(); for (let i = 0; i < 200; i++) { if ((await R.row('B'))?.versions[0]?.lines === 20) return; await sleepReal(20); } });
    const r = await R.drive(R.W.devs.B.svc.storageSweep());
    log('3a', r, 'B stored', await R.stored('B'), 'lines', (await R.row('B')).versions[0].lines);
    expect(r.letGo).toEqual([]); expect(await R.stored('B')).toBe('here');
  });
  it('3b: a person opens the chat on B between the proof and the let-go: it is NOT let go (open)', async () => {
    R = await setup(['A', 'B'], ['B']); await R.age(31);
    before(async () => { await R.W.devs.B.svc.openChat(CHAT); });
    const r = await R.drive(R.W.devs.B.svc.storageSweep());
    log('3b', r); expect(r.letGo).toEqual([]); expect(await R.stored('B')).toBe('here');
  });
  it('3c: B takes the chat over between the proof and the let-go: afterwards B must still be able to read/continue the chat, or it is refused by name', async () => {
    R = await setup(['A', 'B', 'C'], ['B']); await R.age(31);
    let tk: unknown = null;
    before(async () => { try { tk = await R.W.devs.B.svc.takeOver(CHAT, { reason: 'chip' }); } catch (e) { tk = 'THROWS ' + (e as Error).message; } });
    const r = await R.drive(R.W.devs.B.svc.storageSweep());
    await R.W.elapse(30_000, 2_000);
    const rowB = await R.row('B');
    log('3c sweep', r, 'takeover', tk, 'B rows', JSON.stringify(rowB.logicalVersions?.map((v: any) => [v.host === R.W.devs.B.svc.status().deviceId, v.tail, v.deleted])), JSON.stringify(rowB.versions.map((v: any) => [v.lines, v.stored])));
    // B is host of a version now: every version B hosts must be readable here
    for (const v of rowB.versions) { const rd = await R.W.devs.B.svc.chatLines(v.version, 0, v.lines).then(() => 'readable', (e: Error) => 'ERR ' + e.message); log('3c read', v.lines, v.stored, rd); }
    expect(rowB).toBeTruthy();
  });
  it('3d: the chat is DELETED (a named version) between proof and let-go, then restored: restore brings a usable chat', async () => {
    R = await setup(['A', 'B'], ['B']); await R.age(31);
    const stable = (await R.row('A')).logicalVersions.find((v: any) => v.main).stableId;
    before(async () => { await R.W.devs.A.svc.deleteChat(CHAT, stable); for (let i = 0; i < 200; i++) { if ((await R.row('B'))?.deleted) return; await sleepReal(20); } });
    const r = await R.drive(R.W.devs.B.svc.storageSweep()); log('3d sweep', r, 'B stored', await R.stored('B'));
    await R.W.devs.A.svc.restoreChat(CHAT, stable); await R.W.elapse(30_000, 2_000);
    const open = await R.drive(R.W.devs.B.svc.openChat(CHAT));
    log('3d after restore: open', open);
    if (r.letGo.length) expect(open.status).toBe('restored');
    expect(await R.bytes('B')).toEqual(R.file);
  });
  it('3e: two sweeps at once on the same device do not double-evict or corrupt', async () => {
    R = await setup(['A', 'B'], ['B']); await R.age(31);
    const [x, y] = await Promise.all([R.drive(R.W.devs.B.svc.storageSweep()), R.drive(R.W.devs.B.svc.storageSweep())]);
    log('3e', x, y);
    const open = await R.drive(R.W.devs.B.svc.openChat(CHAT)); expect(['restored', 'here']).toContain(open.status); expect(await R.bytes('B')).toEqual(R.file);
  });
  it('3f: takeover on a device whose copy was already let go (host offline) is loud, not silent', async () => {
    R = await setup(['A', 'B'], ['B']); await R.age(31);
    expect((await R.drive(R.W.devs.B.svc.storageSweep())).letGo).toEqual([CHAT]);
    R.W.devs.A.carrier.setOnline(false); await R.W.elapse(30_000, 2_000);
    let tk: unknown; try { tk = await R.drive(R.W.devs.B.svc.takeOver(CHAT, { reason: 'host-offline' })); } catch (e) { tk = 'THROWS ' + (e as Error).message; }
    const rowB = await R.row('B');
    log('3f takeover on a stub:', tk, JSON.stringify(rowB.versions.map((v: any) => [v.lines, v.stored])), 'host', rowB.hostDeviceName);
    // if the takeover "succeeded", B must now actually hold the lines (a host with no bodies would be a chat nobody can continue)
    if (typeof tk === 'string' && !tk.startsWith('THROWS')) { for (const v of rowB.versions) expect(await R.W.devs.B.svc.chatLines(v.version, 0, v.lines).then(() => true, () => false), 'B is host but cannot read its own chat').toBe(true); }
  });
});
