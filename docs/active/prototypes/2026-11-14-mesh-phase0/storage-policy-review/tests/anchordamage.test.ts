// Review scenarios 2/4: the anchor's BYTES are damaged on disk (silent bit rot) and its own background scrub has not found it yet. The builder trusts a signed ack of CHAIN VALUES;
// design 5.8 wanted a re-proof of the BYTES. Expected result today: B lets go its only GOOD copy.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { CHAT, log, setup, walk, type Rig } from './lib';

let R: Rig; afterEach(async () => { await R?.W.stopAll(); });
const bodies = (n: string): string[] => walk(R.W.dirs[n], (p) => /\/store\/versions\/.*body-\d+\.bin$/.test(p));

it('F1: rot on the anchor A (not yet noticed by A), host W away for good: B lets go its good copy and can never get it back', async () => {
  R = await setup(['W', 'A', 'B'], ['B']);       // W writes+hosts; A (keep everything) only RECEIVED the chat, so it has no source file to heal from
  R.W.devs.W.carrier.setOnline(false);           // W is away (it will be destroyed below)
  await R.age(31);
  const V = Buffer.from((await R.row('A')).versions[0].version, 'hex');
  const f = bodies('A')[0]; const buf = fs.readFileSync(f); buf[40] ^= 0xff; fs.writeFileSync(f, buf);   // one flipped byte in A's copy of line 1
  const verifyBefore = await R.W.devs.A.svc.repVerify(V);
  const bGoodBefore = await R.bytes('B');
  const sw = await R.drive(R.W.devs.B.svc.storageSweep());
  log('F1 A.verify before sweep =', verifyBefore, '(false = A is damaged); B sweep =', sw);
  // W is destroyed: its store and its source file are gone
  await R.W.stop('W'); fs.rmSync(path.join(R.W.dirs.W, 'mesh', 'store'), { recursive: true, force: true }); fs.rmSync(R.fileOf('W'), { force: true });
  const open = await R.drive(R.W.devs.B.svc.openChat(CHAT));
  log('F1 B.openChat =', open, 'B stored =', await R.stored('B'), 'A.verify now =', await R.W.devs.A.svc.repVerify(V));
  expect(bGoodBefore).toEqual(R.file);
  expect(verifyBefore).toBe(false);
  expect(sw.letGo, 'B let go although the only anchor holds DAMAGED bytes: its signed ack was of chain values, not of readable bytes').toEqual([]);
});
