// ATTACK 2: R was removed from X by member S (asleep during the join, entry not yet seen by host H or joiner J) and R is now a companion in Y. After the join, S's removal arrives.
import { describe, expect, it } from 'vitest';
import { makeSet } from './kit';
import { makeAddEntry, makeRemoveEntry, seenForNextEntry, verifyRosterLog } from '@src/main/mesh/crypto/roster';
import { planJoin } from '@src/main/mesh/join-sets';
import { openSecret } from '@src/main/mesh/crypto/keygen';
import { movedBody } from '@src/main/mesh/join-sets';
import { toHex } from '@src/main/mesh/crypto/bytes';

describe('T11 removed-in-X device that H has not heard about', () => {
  it('is carried into X by J; when S\'s removal arrives, is it removed? does it already hold X\'s secret?', () => {
    const X = makeSet(3, 'X');            // X0 = H, X1 = S, X2 = R-before (will be R below)
    const Y = makeSet(2, 'Y');            // Y0 = J, Y1 = R (same keys as a device that X once held)
    const J = Y.ids[0]; const R = Y.ids[1];
    // X once added R (keys) via X0, then S removed it; H (X0) has NOT seen the removal
    const base = [...X.log];
    const addR = makeAddEntry(X.ids[0], { name: 'R', platform: 'linux', signKey: R.signKey, agreeKey: R.agreeKey }, seenForNextEntry(base, X.ids[0].deviceId), 5);
    const withR = [...base, addR];
    const remR = makeRemoveEntry(X.ids[1], R.deviceId, seenForNextEntry(withR, X.ids[1].deviceId), 6); // by S, who is asleep now
    const hLog = withR;                                 // H's log: R still looks like a member (a normal device, not removed)
    // H's refusal rule (device-known) sees R as KNOWN, so this exact case is refused by name. Try the case H has NEVER heard of R: S added and removed R alone.
    const hLog2 = base;
    const welcome = [...hLog2, makeAddEntry(X.ids[0], { name: 'J', platform: 'linux', signKey: J.signKey, agreeKey: J.agreeKey }, seenForNextEntry(hLog2, X.ids[0].deviceId), 10)];
    const plan = planJoin({ me: J, oldRoster: Y.log, welcomeRoster: welcome, secrets: new Map([[1, X.secret]]), stmts: new Map(), now: 20 });
    const sAdd = makeAddEntry(X.ids[1], { name: 'R', platform: 'linux', signKey: R.signKey, agreeKey: R.agreeKey }, seenForNextEntry(base, X.ids[1].deviceId), 5);
    const sRem = makeRemoveEntry(X.ids[1], R.deviceId, seenForNextEntry([...base, sAdd], X.ids[1].deviceId), 6);
    let verdict = '';
    try {
      const v = verifyRosterLog([...plan.roster, sAdd, sRem]);
      verdict = `R active in merged X after S's entries arrive: ${v.active().some((d) => d.deviceId.equals(R.deviceId))}; void adds: ${v.voided.size}`;
    } catch (e) { verdict = 'merged log REJECTED as a whole: ' + (e as Error).message; }
    console.log('T11:', verdict);
    const body = movedBody({ me: J, plan, oldActive: verifyRosterLog(Y.log).active() }) as any;
    const opened = openSecret(R.agreeSecret, body.offers[toHex(R.deviceId)]['1'], plan.toSetId, 1, J.deviceId, R.deviceId);
    console.log('T11: R opens X secret:', opened.equals(X.secret));
    expect(opened.equals(X.secret)).toBe(true);
  });
});
