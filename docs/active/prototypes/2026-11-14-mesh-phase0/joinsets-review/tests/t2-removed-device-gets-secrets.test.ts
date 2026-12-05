// ATTACK 2: a device the owner already removed from Y (by an entry J has not seen) still gets X's secrets, and is added to X by J.
import { describe, expect, it } from 'vitest';
import { makeSet } from './kit';
import { makeAddEntry, makeRemoveEntry, seenForNextEntry, verifyRosterLog } from '@src/main/mesh/crypto/roster';
import { openSecret } from '@src/main/mesh/crypto/keygen';
import { planJoin, movedBody, removalsToReissue, readMoved, makeMovedEntry, legacySetIds } from '@src/main/mesh/join-sets';
import { toHex } from '@src/main/mesh/crypto/bytes';

describe('T2 removed-in-Y device still receives X secrets', () => {
  it('Q removed R in Y while J (asleep/behind) had not heard: J seals X\'s secrets to R and signs R into X', () => {
    const X = makeSet(2, 'X'); const Y = makeSet(3, 'Y'); // J = Y0, Q = Y1, R = Y2
    const J = Y.ids[0]; const R = Y.ids[2]; const Q = Y.ids[1];
    const qRemovesR = makeRemoveEntry(Q, R.deviceId, seenForNextEntry(Y.log, Q.deviceId), 50);
    const jView = Y.log;                       // J does not have Q's removal yet
    const secrets = new Map([[1, X.secret]]);
    const welcome = [...X.log];                // (host H admitted J first; simplified: J appended by H not needed for this check)
    // J must be in the welcome roster for planJoin's own checks: add J to X via H
    welcome.push(makeAddEntry(X.ids[0], { name: 'J', platform: 'linux', signKey: J.signKey, agreeKey: J.agreeKey }, seenForNextEntry(welcome, X.ids[0].deviceId), 10));
    const plan = planJoin({ me: J, oldRoster: jView, welcomeRoster: welcome, secrets, stmts: new Map(), now: 20 });
    const merged = verifyRosterLog(plan.roster);
    const rActive = merged.active().some((d) => d.deviceId.equals(R.deviceId));
    const body = movedBody({ me: J, plan, oldActive: verifyRosterLog(jView).active() }) as any;
    const sealedForR = body.offers[toHex(R.deviceId)]['1'];
    const opened = openSecret(R.agreeSecret, sealedForR, plan.toSetId, 1, J.deviceId, R.deviceId);
    console.log('T2a: R (removed in Y by Q) is active in X roster:', rActive, '; R opens X secret:', opened.equals(X.secret));
    expect(rActive).toBe(true); expect(opened.equals(X.secret)).toBe(true);
    // the "re-sign removals" step only covers removals J SIGNED. Q's removal is not J's, so J never re-signs it:
    const reissue = removalsToReissue({ me: J, oldRoster: [...Y.log, qRemovesR], newRoster: plan.roster });
    console.log('T2b: J re-signs removals of:', reissue.length, 'devices (J did not sign Q\'s removal)');
    expect(reissue).toEqual([]);
    // Q would re-sign it only when Q follows (consent ask + decline: never)
    const qReissue = removalsToReissue({ me: Q, oldRoster: [...Y.log, qRemovesR], newRoster: plan.roster });
    console.log('T2c: Q re-signs (only after Q itself moves):', qReissue.length);
  });
  it('a companion removed in Y AFTER the moved entry still holds the sealed X secrets (it may open them with its own key); no new generation is minted by the join', () => {
    const X = makeSet(2, 'X'); const Y = makeSet(3, 'Y'); const J = Y.ids[0]; const C = Y.ids[2];
    const welcome = [...X.log, makeAddEntry(X.ids[0], { name: 'J', platform: 'linux', signKey: J.signKey, agreeKey: J.agreeKey }, seenForNextEntry(X.log, X.ids[0].deviceId), 10)];
    const plan = planJoin({ me: J, oldRoster: Y.log, welcomeRoster: welcome, secrets: new Map([[1, X.secret]]), stmts: new Map(), now: 20 });
    const body = movedBody({ me: J, plan, oldActive: verifyRosterLog(Y.log).active() }) as any;
    const entry = makeMovedEntry(J, body, seenForNextEntry(Y.log, J.deviceId), 30);
    const rm = makeRemoveEntry(Y.ids[1], C.deviceId, seenForNextEntry([...Y.log, entry], Y.ids[1].deviceId), 40);
    const v = verifyRosterLog([...Y.log, entry, rm]);
    expect(readMoved({ entry, me: C, v: v as never })).toBeNull(); // the product refuses to follow...
    // ...but the sealed secret is in the entry C already holds and opens with C's own key
    const sealed = body.offers[toHex(C.deviceId)]['1'];
    expect(openSecret(C.agreeSecret, sealed, plan.toSetId, 1, J.deviceId, C.deviceId).equals(X.secret)).toBe(true);
    console.log('T2d: removed-in-Y companion can still open X secret from the moved entry: true');
  });
});
