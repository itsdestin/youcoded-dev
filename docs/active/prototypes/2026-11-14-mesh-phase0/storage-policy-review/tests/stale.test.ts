// Review scenario 2: stale / replayed evidence. A hostile (or just slow) relay HOLDS the anchor's answers from one sweep and hands them over during a LATER sweep, when the anchor is gone.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Replicator } from '@src/main/mesh/replicator';
import { CHAT, log, setup, type Rig } from './lib';

let R: Rig; const origSol0 = (Replicator.prototype as any).solicitAcks; afterEach(async () => { (Replicator.prototype as any).solicitAcks = origSol0; await R?.W.stopAll(); });

describe('stale evidence', () => {
  it('2a: answers of sweep 1 (held by the relay) released during sweep 2 after the only anchor is gone', async () => {
    R = await setup(['A', 'B'], ['B']);
    await R.age(31);
    const held: Array<{ g: string; to: string; f: Buffer }> = []; let capture = true;
    const A = R.W.devs.A; const bHex = R.W.devs.B.svc.status().deviceId;
    A.carrier.passFilter = (g, to, f) => { if (capture && (to === bHex || to === 'all')) { held.push({ g, to, f }); return 'drop'; } return 'deliver'; };
    const s1 = await R.drive(R.W.devs.B.svc.storageSweep());
    log('2a sweep 1 (A answers held):', s1, 'held frames', held.length);
    expect(s1.letGo).toEqual([]);                                   // no live answer: nothing goes
    // A is gone for good (wiped / lost); the relay now hands over what it held
    capture = false; let releasing = false; A.carrier.passFilter = () => (releasing ? 'deliver' : 'drop'); const aHex = A.svc.status().deviceId; R.W.devs.B.carrier.passFilter = (g, to) => (to === aHex || to === 'all' ? 'drop' : 'deliver');   // A is dead to B: nothing it says reaches B, nothing B says reaches it
    let released = false;
    // the relay hands over what it held exactly when sweep 2 has just sent its own solicit (so the frames arrive inside sweep 2's wait)
    const origSol = (Replicator.prototype as any).solicitAcks;
    (Replicator.prototype as any).solicitAcks = async function (this: unknown, ...a: unknown[]) { const r = await origSol.apply(this, a); if (!released) { released = true; releasing = true; for (const h of held) A.carrier.pass(h.g, h.to, h.f); } return r; };
    const p = R.W.devs.B.svc.storageSweep(); const rel = Promise.resolve();
    const s2 = await R.drive(p); await rel;
    log('2a sweep 2 (released held frames, A offline):', s2, 'released', released);
    if (s2.letGo.length) log('2a LOSS: B let go with its only anchor offline; A destroyed = chat on no device');
    if (s2.letGo.length) {
      // now the anchor really is destroyed (its store and its source file), the relay behaves again
      await R.W.stop('A'); fs.rmSync(path.join(R.W.dirs.A, 'mesh', 'store'), { recursive: true, force: true }); fs.rmSync(R.fileOf('A'), { force: true });
      R.W.devs.B.carrier.passFilter = null; await R.W.boot('A'); await R.W.elapse(60_000, 2_000);
      const open = await R.drive(R.W.devs.B.svc.openChat(CHAT));
      log('2a after A destroyed: B.openChat =', open, 'B stored =', await R.stored('B'));
    }
    expect(s2.letGo, 'B let go on answers that were signed BEFORE this sweep began').toEqual([]);
  });
});
