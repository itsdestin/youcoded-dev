// Attack A: the chain check (removal-chain.ts). Pure function, real signatures (the app's own rosterStatementMessage / verifySig).
import { describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { generateIdentity, setIdFor, deviceIdFor, type DeviceIdentity } from '@src/main/mesh/crypto/identity';
import { signRosterStatement, rosterStatementMessage } from '@src/main/mesh/crypto/relay-auth';
import { checkRemovalChain } from '@src/main/mesh/removal-chain';

const hex = (b: Uint8Array): string => Buffer.from(b).toString('hex');
type S = Record<string, unknown>;
function st(signer: DeviceIdentity, kind: 'add' | 'remove', target: DeviceIdentity, room: Buffer, o: { entry?: Buffer; seen?: Buffer[]; at?: number } = {}): S {
  const entry = o.entry ?? randomBytes(32); const seen = o.seen ?? [randomBytes(32)]; const at = o.at ?? 5;
  const { sig } = signRosterStatement(signer, { kind, room, target: target.deviceId, targetKey: kind === 'add' ? target.signKey : null, entry, seen, at } as never);
  return { kind, signer: hex(signer.deviceId), target: hex(target.deviceId), ...(kind === 'add' ? { targetKey: hex(target.signKey) } : {}), entry: hex(entry), seen: seen.map(hex), at, sig: hex(sig) };
}
const A = generateIdentity(); const room = setIdFor(A.signKey);
const V = generateIdentity(); // the honest victim
const X = generateIdentity(); // a member the victim's (stale) roster lists
const trusted = new Map([[hex(A.deviceId), A.signKey], [hex(X.deviceId), X.signKey], [hex(V.deviceId), V.signKey]]);
const chk = (chain: unknown, r = room, t = trusted) => checkRemovalChain({ room: r, self: V.deviceId, trusted: t, chain });

describe('A: can a hostile relay make an honest listed device believe it was removed?', () => {
  it('A1 wrong group: a REAL removal of V signed by A in another group (other room) is not believed', () => {
    const otherRoom = setIdFor(generateIdentity().signKey);
    expect(chk([st(A, 'remove', V, otherRoom)])).toMatchObject({ ok: false });
  });
  it('A2 different target: A removing someone else is not a removal of V', () => {
    const o = generateIdentity();
    expect(chk([st(A, 'remove', o, room)])).toMatchObject({ ok: false });
  });
  it('A3 statement kind swapped / field confusion: add presented as remove, targetKey on a remove, remove with targetKey null', () => {
    const o = generateIdentity();
    const add = st(A, 'add', o, room);
    expect(chk([{ ...add, kind: 'remove', target: hex(V.deviceId) }])).toMatchObject({ ok: false });
    const rm = st(A, 'remove', V, room);
    expect(chk([{ ...rm, targetKey: hex(V.signKey) }])).toMatchObject({ ok: false });
    expect(chk([{ ...rm, targetKey: null }])).toMatchObject({ ok: false });
    // upper-case hex of a valid statement must not verify differently / pass
    expect(chk([{ ...rm, sig: (rm.sig as string).toUpperCase() }])).toMatchObject({ ok: false });
    // a removal's seen/entry/at modified: signature breaks
    expect(chk([{ ...rm, at: 6 }])).toMatchObject({ ok: false });
    expect(chk([{ ...rm, seen: [...(rm.seen as string[]), '00'.repeat(32)] }])).toMatchObject({ ok: false });
    expect(chk([{ ...rm, entry: '00'.repeat(32) }])).toMatchObject({ ok: false });
    // extra unknown fields are ignored (not part of the signed bytes): harmless but note it
    expect(chk([{ ...rm, extra: 'x' }])).toMatchObject({ ok: true });
  });
  it('A4 CBOR-ish encoding: at as float / negative / huge; seen with duplicates', () => {
    const rm = st(A, 'remove', V, room);
    for (const at of [5.5, -1, 2 ** 60, NaN, '5']) expect(chk([{ ...rm, at }])).toMatchObject({ ok: false });
    // seen duplicates: relay rejects them; the app signs what it was given. A statement a member really signed with duplicate seen still verifies
    const dup = randomBytes(32);
    expect(chk([st(A, 'remove', V, room, { seen: [dup, dup] })])).toMatchObject({ ok: true });
  });
  it('A5 duplicates and replays: same removal twice; add then the same add again; remove then re-add then remove', () => {
    const o = generateIdentity();
    const addO = st(A, 'add', o, room);
    expect(chk([addO, addO, st(o, 'remove', V, room)])).toMatchObject({ ok: true }); // duplicate add is harmless
    const rmV = st(A, 'remove', V, room);
    expect(chk([rmV, rmV])).toMatchObject({ ok: true, by: hex(A.deviceId) });
  });
  it('A6 reorder: the relay moves the removal of the remover in front (the remover looks already removed) -> refused; moved after -> believed (the relay may always present a LATER removal of the remover after)', () => {
    const b = generateIdentity();
    const add = st(A, 'add', b, room); const bRemovesV = st(b, 'remove', V, room); const aRemovesB = st(A, 'remove', b, room);
    expect(chk([add, aRemovesB, bRemovesV])).toMatchObject({ ok: false });
    expect(chk([add, bRemovesV, aRemovesB])).toMatchObject({ ok: true });
  });
  it('A7 the signer is only trusted via the victim\'s OWN roster: a signer the victim never heard of, with no add, is not believed', () => {
    const stranger = generateIdentity();
    expect(chk([st(stranger, 'remove', V, room)])).toMatchObject({ ok: false });
  });
  it('A8 THE STALE-ROSTER HOLE: X is listed in V\'s (old) roster. X was later removed. X (or a thief with its key) signs "remove V" any time later; a hostile relay hands over just that one statement (no need to include X\'s own removal). V believes it.', () => {
    // note: nothing about this statement ever passed the real relay; it is signed fresh, at will, by a key that is no longer a member
    const chain = [st(X, 'remove', V, room, { at: 1 })];
    expect(chk(chain)).toEqual({ ok: true, by: hex(X.deviceId) });
  });
  it('A8b same, but the victim\'s roster is current (X already removed there): the same statement is not believed', () => {
    const cur = new Map(trusted); cur.delete(hex(X.deviceId));
    expect(chk([st(X, 'remove', V, room)], room, cur)).toMatchObject({ ok: false });
  });
  it('A9 self-signed: V\'s own key signing a removal of itself (or an add of itself) is ignored', () => {
    expect(chk([st(V, 'remove', V, room)])).toMatchObject({ ok: false });
  });
  it('A10 trusted map including V itself: an add of V by A followed by a removal signed by a key whose id collides? (target must equal deviceIdFor(targetKey))', () => {
    const o = generateIdentity();
    const bad = st(A, 'add', o, room); // forge: claim o\'s key but a different target
    const p = { ...bad, target: hex(deviceIdFor(V.signKey)) };
    expect(chk([p, st(o, 'remove', V, room)])).toMatchObject({ ok: false });
  });
  it('A11 an add statement for a different room replayed: signature covers room', () => {
    const o = generateIdentity(); const r2 = setIdFor(generateIdentity().signKey);
    expect(chk([st(A, 'add', o, r2), st(o, 'remove', V, room)])).toMatchObject({ ok: false });
  });
  it('A12 only-one-trusted-member power: A (a real current member) can remove V by one signature. Members can do this by design (not new power)', () => {
    expect(chk([st(A, 'remove', V, room)])).toMatchObject({ ok: true });
  });
  it('A13 sizes: seen > 64 or empty, chain of non-objects, null entries', () => {
    const rm = st(A, 'remove', V, room);
    expect(chk([{ ...rm, seen: [] }])).toMatchObject({ ok: false });
    expect(chk([null])).toMatchObject({ ok: false });
    expect(chk([1, 2])).toMatchObject({ ok: false });
    void rosterStatementMessage;
  });
});
