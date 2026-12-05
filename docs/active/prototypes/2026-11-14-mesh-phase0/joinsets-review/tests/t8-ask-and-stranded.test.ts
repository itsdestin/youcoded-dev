// ATTACK 2/3: (a) a companion that DECLINES in 'ask' mode; what it still holds and what the other set says about it. (b) a device admitted to Y after the moved entry: is it told anything?
import { afterEach, describe, expect, it } from 'vitest';
import { makeSet, guardHome } from './kit';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';
import { makeAddEntry, seenForNextEntry, verifyRosterLog } from '@src/main/mesh/crypto/roster';
import { generateIdentity } from '@src/main/mesh/crypto/identity';
import { openSecret } from '@src/main/mesh/crypto/keygen';
import { asMap } from '@src/main/mesh/crypto/cbor';
import { toHex } from '@src/main/mesh/crypto/bytes';
import { makeMovedEntry, movedBody, planJoin, readMoved } from '@src/main/mesh/join-sets';

let W: JoinWorld; afterEach(async () => { await W?.close(); });

describe('T8a ask mode: a companion that says NO', () => {
  it('stays in Y, but X lists it as an active member and its own log still contains X\'s secrets sealed to it', async () => {
    guardHome();
    W = await new JoinWorld().init();
    await W.boot('A'); await W.boot('B'); await W.boot('C', { moveConsent: 'ask' });
    await W.makeSet('A'); await W.makeSet('B', 'C');
    const aSet = await W.setIdOf('A');
    await W.pair('A', 'B');
    await until(() => !!W.get('C').pendingMove(), 'C is asked', 60_000);
    await W.get('C').decideMove(false);
    await until(async () => (await W.setIdOf('B')) === aSet, 'B merged', 60_000);
    await sleep(4000);
    const aSeesC = W.get('A').status().activeDevices.includes(W.deviceId('C'));
    const cStillY = (await W.setIdOf('C')) !== aSet;
    // what C can read from its own log (it holds the moved entry; its own key opens the sealed secrets)
    const Ck = (await W.get('C').keys.load())!;
    const moved = W.get('C').roster.entries.find((e) => e.kind === 'moved')!;
    const body = asMap(moved.body, 'moved'); const offers = asMap(body.offers, 'o'); const mine = asMap(offers[toHex(Ck.identity.deviceId)], 'm');
    const secret = openSecret(Ck.identity.agreeSecret, mine['1'] as Buffer, body.to as Buffer, 1, moved.device, Ck.identity.deviceId);
    const aKeys = (await W.get('A').keys.load())!;
    console.log('T8a C declined: A lists C as active member of X =', aSeesC, '| C still in Y =', cStillY, '| C holds a usable copy of X\'s secret =', secret.equals(aKeys.secrets.get(1)!));
    expect(secret.equals(aKeys.secrets.get(1)!)).toBe(true);
  }, 240_000);
});

describe('T8b a device admitted to Y after the moved entry', () => {
  it('is never offered anything: readMoved says null, and nothing tells it that its set was abandoned', () => {
    const X = makeSet(2, 'X'); const Y = makeSet(2, 'Y'); const J = Y.ids[0];
    const welcome = [...X.log, makeAddEntry(X.ids[0], { name: 'J', platform: 'linux', signKey: J.signKey, agreeKey: J.agreeKey }, seenForNextEntry(X.log, X.ids[0].deviceId), 10)];
    const plan = planJoin({ me: J, oldRoster: Y.log, welcomeRoster: welcome, secrets: new Map([[1, X.secret]]), stmts: new Map(), now: 20 });
    const moved = makeMovedEntry(J, movedBody({ me: J, plan, oldActive: verifyRosterLog(Y.log).active() }), seenForNextEntry(Y.log, J.deviceId), 30);
    const late = generateIdentity();
    const addLate = makeAddEntry(Y.ids[1], { name: 'late', platform: 'linux', signKey: late.signKey, agreeKey: late.agreeKey }, seenForNextEntry([...Y.log, moved], Y.ids[1].deviceId), 40);
    const v = verifyRosterLog([...Y.log, moved, addLate]);
    const o = readMoved({ entry: moved, me: late, v: v as never });
    console.log('T8b late device offer:', o);
    expect(o).toBeNull();
  });
});
