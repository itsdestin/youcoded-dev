// ATTACK 3, end to end with REAL services over the stand-in relay: B (compromised ordinary member) of set {A,B,C} signs a `moved` entry that names an attacker set Z.
// Question: does C (default consent 'auto') leave the owner's set with no person asked? And does A?
import { afterEach, describe, expect, it } from 'vitest';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';
import { generateIdentity, setIdFor } from '@src/main/mesh/crypto/identity';
import { makeAddEntry, makeGenesisEntry, seenForNextEntry, entryToValue } from '@src/main/mesh/crypto/roster';
import { sealSecretTo } from '@src/main/mesh/crypto/keygen';
import { newSetSecret } from '@src/main/mesh/crypto/keys';
import { toHex } from '@src/main/mesh/crypto/bytes';
import { makeMovedEntry } from '@src/main/mesh/join-sets';
import { guardHome } from './kit';

let W: JoinWorld;
afterEach(async () => { await W?.close(); });

describe('T5 kidnap through real services', () => {
  for (const consent of ['auto', 'ask'] as const) {
    it(`consent=${consent}: B signs a moved entry to attacker set Z`, async () => {
      guardHome();
      W = await new JoinWorld().init();
      await W.boot('A', { moveConsent: consent }); await W.boot('B', { moveConsent: consent }); await W.boot('C', { moveConsent: consent });
      await W.makeSet('A', 'B', 'C');
      const before = await W.setIdOf('C');
      const Bk = (await W.get('B').keys.load())!; const B = Bk.identity;
      const Cid = (await W.get('C').keys.load())!.identity; const Aid = (await W.get('A').keys.load())!.identity;
      const atk = generateIdentity();
      const zlog = [makeGenesisEntry(atk, 'attacker-box', 'linux', 1)];
      for (const [n, d] of [['B', B], ['A', Aid], ['C', Cid]] as const) zlog.push(makeAddEntry(atk, { name: n, platform: 'linux', signKey: d.signKey, agreeKey: d.agreeKey }, seenForNextEntry(zlog, atk.deviceId), 2));
      const zSet = setIdFor(atk.signKey); const zSecret = newSetSecret();
      const offers: Record<string, unknown> = {};
      for (const d of [Aid, Cid]) offers[toHex(d.deviceId)] = { '1': sealSecretTo(d.agreeKey, zSet, 1, zSecret, B.deviceId, d.deviceId) };
      const entry = makeMovedEntry(B, { to: zSet, roster: zlog.map(entryToValue), stmts: {}, offers } as never, seenForNextEntry(W.get('B').roster.entries, B.deviceId), Date.now());
      await W.get('B').roster.append(entry);
      await (W.get('B') as any).publishRoster([entry]);
      await sleep(consent === 'auto' ? 6000 : 4000);
      const cNow = await W.setIdOf('C'); const aNow = await W.setIdOf('A');
      console.log(`T5 consent=${consent}: C set changed=${cNow !== before} (now ${cNow === toHex(zSet) ? 'ATTACKER SET Z' : cNow.slice(0, 8)}), A set changed=${aNow !== before}, C pendingMove=${JSON.stringify(W.get('C').pendingMove()?.fromName ?? null)}`);
      if (consent === 'auto') { expect(cNow).toBe(toHex(zSet)); expect(aNow).toBe(toHex(zSet)); }
      else { expect(cNow).toBe(before); expect(W.get('C').pendingMove()).not.toBeNull(); }
    }, 90_000);
  }
});
