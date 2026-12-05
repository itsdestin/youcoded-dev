// FINDING 1 (kidnap by a forged `moved`) and PROMPT HONESTY, against the fixed code, through REAL services (default consent = 'ask').
// Forgeries tried by compromised member B of {A,B,C}:
//  F0 no evidence; F1 perfect-looking evidence for an attacker set Z0,Z1 (builder's own case); F2 evidence for a set that is ONLY B (nothing unfamiliar to show);
//  F3 a set made only of devices C already knows, with a misleading name for one of them; F4 approval lists only C (A is silently left out).
import { afterEach, describe, expect, it } from 'vitest';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';
import { generateIdentity, setIdFor, type DeviceIdentity } from '@src/main/mesh/crypto/identity';
import { entryToValue, makeAddEntry, makeGenesisEntry, seenForNextEntry, verifyRosterLog, type SignedEntry } from '@src/main/mesh/crypto/roster';
import { signApproval } from '@src/main/mesh/crypto/join-approval';
import { makeMergeEntry, makeMovedEntry } from '@src/main/mesh/join-sets';
import { guardHome } from './kit';

let W: JoinWorld; afterEach(async () => { await W?.close(); });

async function publish(from: string, e: SignedEntry): Promise<void> {
  await W.get(from).roster.append(e);
  await (W.get(from) as unknown as { publishRoster(e: unknown[]): Promise<void> }).publishRoster([e]);
}
/** B signs a `moved` for `welcome` (host set roster), approval signed by `hostSigner`, naming `comps`. */
function forge(declared: readonly SignedEntry[], B: DeviceIdentity, welcome: SignedEntry[], hostSigner: DeviceIdentity, hostDevices: Buffer[], comps?: Buffer[]) {
  const y = verifyRosterLog(declared);
  const companions = comps ?? y.active().filter((d) => !d.deviceId.equals(B.deviceId)).map((d) => d.deviceId);
  const to = verifyRosterLog(welcome).setId;
  const approval = signApproval(hostSigner, { hostSet: to, joinerSet: y.setId, joiner: B.deviceId, companions, hostDevices, at: 5 });
  // built by hand (no planJoin: its own refusals, such as device-known, are the honest side's checks, an attacker skips them)
  const roster = [...welcome, makeMergeEntry(B, [y.setId], seenForNextEntry(welcome, B.deviceId), 7)];
  const body = { to, roster: roster.map(entryToValue), approval, list: companions } as Record<string, unknown>;
  return makeMovedEntry(B, body as never, seenForNextEntry(declared, B.deviceId), Date.now());
}
async function world() {
  W = await new JoinWorld().init();
  for (const n of ['A', 'B', 'C']) await W.boot(n, { moveConsent: 'ask' });
  await W.makeSet('A', 'B', 'C');
  return { before: await W.setIdOf('C'), B: (await W.get('B').keys.load())!.identity, C: (await W.get('C').keys.load())!.identity, A: (await W.get('A').keys.load())!.identity };
}
const show = (tag: string, p: ReturnType<JoinWorld['get']>['pendingMove'] extends () => infer R ? R : never) => console.log(`${tag}: prompt =`, p ? JSON.stringify({ from: p.fromName, devices: p.devices.map((d) => `${d.name}${d.known ? '(known)' : '(UNSEEN)'}`), unseen: p.unseen.map((d) => d.name) }) : null);

describe('R1 forged moved', () => {
  it('F0 no evidence: ignored and counted', async () => {
    guardHome(); const { before, B } = await world();
    const atk = generateIdentity(); const zl = [makeGenesisEntry(atk, 'atk', 'linux', 1)];
    await publish('B', makeMovedEntry(B, { to: setIdFor(atk.signKey), roster: zl.map(entryToValue), approval: Buffer.alloc(8), list: [] } as never, seenForNextEntry(W.get('B').roster.entries, B.deviceId), Date.now()));
    await until(() => W.get('C').status().ignoredMoves > 0, 'ignored', 20_000);
    console.log('F0: C pending', W.get('C').pendingMove(), 'set same', (await W.setIdOf('C')) === before);
    expect(W.get('C').pendingMove()).toBeNull(); expect(await W.setIdOf('C')).toBe(before);
  }, 90_000);

  it('F2 set that is ONLY B (all devices familiar): what does C see, and does a no leave it alone?', async () => {
    guardHome(); const { before, B } = await world();
    const welcome = [makeGenesisEntry(B, 'B', 'linux', 1)];            // B is host of its OWN fresh set (same identity)
    await publish('B', forge(W.get('B').roster.entries, B, welcome, B, [B.deviceId]));
    await until(() => W.get('C').pendingMove() !== null || W.get('C').status().ignoredMoves > 0, 'C reacts', 20_000);
    show('F2 C', W.get('C').pendingMove());
    console.log('F2: ignored =', W.get('C').status().ignoredMoves);
    await W.get('C').decideMove(false); await sleep(800);
    expect(await W.setIdOf('C')).toBe(before);
  }, 90_000);

  it('F3 set of only devices C knows, but A relabelled', async () => {
    guardHome(); const { before, B, A, C } = await world();
    const Z = [generateIdentity()];
    const welcome = [makeGenesisEntry(B, 'B', 'linux', 1)];
    welcome.push(makeAddEntry(B, { name: 'Dad\'s iPad', platform: 'linux', signKey: A.signKey, agreeKey: A.agreeKey }, seenForNextEntry(welcome, B.deviceId), 2));
    void Z; void C;
    await publish('B', forge(W.get('B').roster.entries, B, welcome, B, [B.deviceId, A.deviceId]));
    await until(() => W.get('C').pendingMove() !== null || W.get('C').status().ignoredMoves > 0, 'C reacts', 20_000);
    show('F3 C', W.get('C').pendingMove());
    await W.get('C').decideMove(false);
    expect(await W.setIdOf('C')).toBe(before);
  }, 90_000);

  it('F4 approval lists only C: A (and its chats) is left out; what does C see, what does A see', async () => {
    guardHome(); const { before, B } = await world();
    const Z = [generateIdentity(), generateIdentity()];
    const zl = [makeGenesisEntry(Z[0], 'Z0', 'linux', 1)];
    zl.push(makeAddEntry(Z[0], { name: 'Z1', platform: 'linux', signKey: Z[1].signKey, agreeKey: Z[1].agreeKey }, seenForNextEntry(zl, Z[0].deviceId), 2));
    const welcome = [...zl, makeAddEntry(Z[1], { name: 'B', platform: 'linux', signKey: B.signKey, agreeKey: B.agreeKey }, seenForNextEntry(zl, Z[1].deviceId), 3)];
    const cId = Buffer.from(W.deviceId('C'), 'hex');
    await publish('B', forge(W.get('B').roster.entries, B, welcome, Z[1], [Z[0].deviceId, Z[1].deviceId], [cId]));
    await until(() => W.get('C').pendingMove() !== null, 'C asked', 20_000);
    await until(() => !!W.get('A').status().leftInOldSet, 'A told', 20_000).catch(() => undefined);
    show('F4 C', W.get('C').pendingMove());
    console.log('F4 A pending:', W.get('A').pendingMove(), '| A leftInOldSet:', JSON.stringify(W.get('A').status().leftInOldSet));
    await W.get('C').decideMove(false); expect(await W.setIdOf('C')).toBe(before); expect(await W.setIdOf('A')).toBe(before);
  }, 90_000);
});

// F2 followed through: the person at C says YES to a screen that shows only familiar devices. Does C leave? Does anything protect A?
import { makeWelcomeEntry, welcomeBody } from '@src/main/mesh/join-sets';
import { newSetSecret } from '@src/main/mesh/crypto/keys';
describe('R1b F2 with a yes', () => {
  it('C says yes to a prompt with no unfamiliar device; B (attacker) answers with a welcome; C ends in B\'s one-device set', async () => {
    guardHome(); const { before, B, C } = await world();
    const welcome = [makeGenesisEntry(B, 'B', 'linux', 1)];
    const moved = forge(W.get('B').roster.entries, B, welcome, B, [B.deviceId]);
    await publish('B', moved);
    await until(() => W.get('C').pendingMove() !== null, 'C asked', 20_000);
    await W.get('C').decideMove(true);
    await until(() => W.get('B').roster.entries.some((e) => e.kind === 'moved-accept'), 'B sees the yes', 20_000);
    const accept = W.get('B').roster.entries.find((e) => e.kind === 'moved-accept')!;
    const zroster = [...welcome, makeAddEntry(B, { name: 'C', platform: 'linux', signKey: C.signKey, agreeKey: C.agreeKey }, seenForNextEntry(welcome, B.deviceId), 9)];
    const zSet = verifyRosterLog(welcome).setId;
    const body = welcomeBody({ me: B, to: zSet, accept: accept.id, roster: zroster, companion: { deviceId: C.deviceId, name: 'C', platform: 'linux', signKey: C.signKey, agreeKey: C.agreeKey } as never, secrets: new Map([[1, newSetSecret()]]), stmts: new Map() });
    await publish('B', makeWelcomeEntry(B, body, seenForNextEntry(W.get('B').roster.entries, B.deviceId), Date.now()));
    await sleep(6000);
    const after = await W.setIdOf('C');
    console.log('F2+yes: C left the owner\'s set =', after !== before, '| A still in owner\'s set =', (await W.setIdOf('A')) === before, '| A sees C as active =', W.get('A').status().activeDevices.includes(W.deviceId('C')), '| A notified of anything: leftInOldSet =', JSON.stringify(W.get('A').status().leftInOldSet), 'pending =', JSON.stringify(W.get('A').pendingMove()));
  }, 120_000);
});
