// B/C/F: real services over the stand-in relay.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';
import { signRosterStatement } from '@src/main/mesh/crypto/relay-auth';
import { setIdFor } from '@src/main/mesh/crypto/identity';

let W: JoinWorld;
afterEach(async () => { await W?.close(); });
const hex = (b: Uint8Array): string => Buffer.from(b).toString('hex');
const stmt = (signer: any, target: Buffer, room: Buffer) => { const entry = randomBytes(32); const seen = [randomBytes(32)];
  const { sig } = signRosterStatement(signer, { kind: 'remove', room, target, targetKey: null, entry, seen, at: 1 } as never);
  return { kind: 'remove', signer: hex(signer.deviceId), target: hex(target), entry: hex(entry), seen: seen.map(hex), at: 1, sig: hex(sig) }; };

describe('A8 service level: a removed member\'s key + a hostile relay vs a device whose roster is stale', () => {
  it('C (away) lists B; A removes B; B\'s key signs "remove C"; the relay hands only that to C. C believes, persists it, and a later join makes it drop its identity while the group still lists it', async () => {
    W = await new JoinWorld().init();
    for (const n of ['A', 'B', 'C', 'Z']) await W.boot(n);
    await W.makeSet('A', 'B', 'C');
    const bId = (await W.get('B').keys.load())!.identity; const room = (await W.get('C').keys.load())!.setId as Buffer;
    const cOld = W.deviceId('C');
    await W.stop('C');
    await W.get('A').removeDevice(W.deviceId('B'));
    await sleep(300);
    W.relay.removalMode = 'withhold';
    const C = await W.boot('C');
    const staleAtCall = !C.roster.isRemoved(Buffer.from(W.deviceId('B'), 'hex'));
    await (C as any).takeRemovalStatement({ chain: [stmt(bId, Buffer.from(cOld, 'hex'), room)] });
    console.log('RESULT A8-service staleAtCall=', staleAtCall, 'removedHere=', C.removedHere(), 'removalJson=', fs.existsSync(path.join(W.devs.get('C')!.dir, 'mesh', 'removal.json')), 'groupStillListsC=', W.get('A').status().activeDevices.includes(cOld));
    expect(staleAtCall).toBe(true);
    expect(C.removedHere()).toBe(true); // THE HOLE (documented): believed
    await W.get('Z').createSet(); await W.ready('Z');
    await W.pair('Z', 'C');
    console.log('RESULT A8-service after join: newIdentity=', W.deviceId('C') !== cOld, ' A still lists old C active=', W.get('A').status().activeDevices.includes(cOld));
  }, 240_000);
});

describe('F: a relay "no longer listed" signal alone never makes a listed device removed or drop anything', () => {
  it('live 4003 closes on a listed device (relay lies, no chain): it is never removed, keeps identity, join with its own set stays a normal two-set join', async () => {
    W = await new JoinWorld().init();
    for (const n of ['A', 'B', 'Z']) await W.boot(n);
    await W.makeSet('A', 'B'); await W.get('Z').createSet(); await W.ready('Z');
    const id = W.deviceId('B');
    for (let i = 0; i < 3; i++) { for (const c of (W.relay as any).conns) if (c.dev === id) c.ws.close(4003, 'device removed'); await sleep(400); }
    await sleep(800);
    expect(W.get('B').removedHere()).toBe(false);
    expect(fs.existsSync(path.join(W.devs.get('B')!.dir, 'mesh', 'removal.json'))).toBe(false);
    await W.pair('Z', 'B');
    expect(W.deviceId('B')).toBe(id);
  }, 240_000);
});

describe('G: off switch', () => {
  it('a device that never joined a set creates no removal.json / sets/ on start or stop', async () => {
    W = await new JoinWorld().init();
    await W.boot('A'); await sleep(300); await W.stop('A');
    const d = path.join(W.devs.get('A')!.dir, 'mesh');
    const list: string[] = []; const walk = (x: string) => { if (!fs.existsSync(x)) return; for (const e of fs.readdirSync(x, { withFileTypes: true })) { const f = path.join(x, e.name); list.push(path.relative(d, f)); if (e.isDirectory()) walk(f); } }; walk(d);
    console.log('RESULT G files:', list.join(','));
    expect(list.some((f) => /removal\.json|^sets/.test(f))).toBe(false);
  }, 60_000);
});
