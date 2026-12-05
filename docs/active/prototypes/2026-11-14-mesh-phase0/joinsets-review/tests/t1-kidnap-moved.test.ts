// ATTACK 3: a `moved` entry as a kidnap tool. A compromised MEMBER (M) of the honest set Y signs a `moved` entry pointing Y's other devices at an ATTACKER set Z.
import { describe, expect, it } from 'vitest';
import { makeSet } from './kit';
import { makeAddEntry, makeGenesisEntry, makeRemoveEntry, seenForNextEntry, verifyRosterLog, entryToValue } from '@src/main/mesh/crypto/roster';
import { generateIdentity, setIdFor } from '@src/main/mesh/crypto/identity';
import { sealSecretTo } from '@src/main/mesh/crypto/keygen';
import { newSetSecret } from '@src/main/mesh/crypto/keys';
import { toHex } from '@src/main/mesh/crypto/bytes';
import { makeMovedEntry, readMoved } from '@src/main/mesh/join-sets';

/** What a malicious M builds by hand: an attacker set Z (genesis by the attacker, M and the victims added with their PUBLIC keys), and sealed Z secrets for each victim. */
function forge(Y: ReturnType<typeof makeSet>, mIdx: number, victims: number[], opts: { zRosterSignerIsM?: boolean } = {}) {
  const M = Y.ids[mIdx];
  const atk = generateIdentity();
  const zlog = [makeGenesisEntry(atk, 'attacker-box', 'linux', 1)];
  zlog.push(makeAddEntry(atk, { name: 'M', platform: 'linux', signKey: M.signKey, agreeKey: M.agreeKey }, seenForNextEntry(zlog, atk.deviceId), 2));
  for (const v of victims) zlog.push(makeAddEntry(atk, { name: Y.names[v], platform: 'linux', signKey: Y.ids[v].signKey, agreeKey: Y.ids[v].agreeKey }, seenForNextEntry(zlog, atk.deviceId), 3));
  const zSet = setIdFor(atk.signKey); const zSecret = newSetSecret();
  const offers: Record<string, unknown> = {};
  for (const v of victims) offers[toHex(Y.ids[v].deviceId)] = { '1': sealSecretTo(Y.ids[v].agreeKey, zSet, 1, zSecret, M.deviceId, Y.ids[v].deviceId) };
  const body = { to: zSet, roster: zlog.map(entryToValue), stmts: {}, offers };
  return { entry: makeMovedEntry(M, body as never, seenForNextEntry(Y.log, M.deviceId), 100), zSet, zSecret, atk };
}

describe('T1 moved-entry kidnap', () => {
  it('a compromised ordinary member of Y moves its companions into an attacker set (no person asked, nothing from the victims signed)', () => {
    const Y = makeSet(4, 'Y'); // Y0..Y3; M = Y2 is the compromised one
    const f = forge(Y, 2, [0, 1, 3]);
    const v = verifyRosterLog([...Y.log, f.entry]);
    const offers = [0, 1, 3].map((i) => readMoved({ entry: f.entry, me: Y.ids[i], v: v as never }));
    for (const o of offers) { expect(o).not.toBeNull(); expect(o!.toSetId.equals(f.zSet)).toBe(true); expect(o!.secrets.get(1)!.equals(f.zSecret)).toBe(true); }
  });
  it('a member that was REMOVED before the entry became known cannot (control)', () => {
    const Y = makeSet(4, 'Y'); const f = forge(Y, 2, [0, 1, 3]);
    const rm = makeRemoveEntry(Y.ids[0], Y.ids[2].deviceId, seenForNextEntry(Y.log, Y.ids[0].deviceId), 50);
    const v = verifyRosterLog([...Y.log, rm, f.entry]);
    expect(readMoved({ entry: f.entry, me: Y.ids[1], v: v as never })).toBeNull();
  });
  it('removing M AFTERWARDS does not bring the victim back: the victim already left (it no longer reads Y), and the entry stays valid for any victim that reads Y late only if M was removed first', () => {
    const Y = makeSet(3, 'Y'); const f = forge(Y, 2, [0, 1]);
    // victim learns of M's removal and the moved entry in the other order: removal first -> refused ; moved first -> kidnapped. Both orders, one roster each.
    const rm = makeRemoveEntry(Y.ids[0], Y.ids[2].deviceId, seenForNextEntry([...Y.log, f.entry], Y.ids[0].deviceId), 60);
    const vAfter = verifyRosterLog([...Y.log, f.entry, rm]);
    // the entry M signed BEFORE its removal is still honoured by the verifier (removal does not retroactively void earlier entries unless the mutual rule says so)
    const o = readMoved({ entry: f.entry, me: Y.ids[1], v: vAfter as never });
    console.log('T1c: moved-then-removed, victim reads both -> offer', o ? 'ACCEPTED (kidnap survives M\'s removal)' : 'refused');
  });
  it('two moved entries to different sets: the victim follows the first one in log order', () => {
    const Y = makeSet(4, 'Y'); const f1 = forge(Y, 2, [0, 1]); const f2 = forge(Y, 3, [0, 1]);
    const v = verifyRosterLog([...Y.log, f1.entry, f2.entry]);
    const a = readMoved({ entry: f1.entry, me: Y.ids[0], v: v as never }); const b = readMoved({ entry: f2.entry, me: Y.ids[0], v: v as never });
    expect(a && b).toBeTruthy();
    console.log('T1d: both offers valid; whichever sorts first in v.entries wins');
  });
});
