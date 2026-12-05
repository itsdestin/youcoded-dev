// Part 3: evidence. Forged / replayed / competing relations, stale claims, a rolled-back longer copy. Symbolic copies (a copy = list of conversation symbols) + real signed entries + real decide.
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { Log, roster, DEVS, hexId, decide, planRelation, relatedPairs, convHeadOf, makeEntry, readStored, encodeEntry, shuffled, summary, CHAT, sha, type ParsedEntry, type DeviceIdentity, type NewEntry } from './harness';

const R = roster(DEVS); const [A, B, C, D] = DEVS;
const SEED = sha('seed', CHAT);
interface Copy { dev: DeviceIdentity; conv: string[]; noise: number }
const convAt = (c: Copy, k: number): string | null => { if (k > c.conv.length) return null; let h = SEED; for (let i = 0; i < k; i++) h = sha(h, c.conv[i]); return h; };
const claimOf = (c: Copy, ran = false, withConv = true): NewEntry => ({ kind: 'claim', host: c.dev.deviceId, ranHere: ran ? c.dev.deviceId : null, head: { segment: 0, lines: c.conv.length + c.noise, hash: sha(SEED, c.conv.join(',') + '#' + c.noise + hexId(c.dev)) }, ...(withConv ? { conv: convHeadOf({ conversationLines: c.conv.length, conversationHash: convAt(c, c.conv.length) as string, conversationChainStale: false }) } : {}) });
const lines = (n: number, tag = 'm'): string[] => Array.from({ length: n }, (_, i) => `${tag}${i}`);
const shownHosts = (d: ReturnType<typeof decide>): (string | null)[] => Object.values(d.versions).filter((v) => !v.tail).map((v) => v.hostEntry);

describe('forged / replayed / competing relations', () => {
  it('F1 a paired device that authors neither claim writes "prefix:true, basis conversation" over two DIVERGING copies: decide absorbs one (decide never checks who signed a relation)', () => {
    const a: Copy = { dev: A, conv: ['x', 'y', 'z'], noise: 0 }; const b: Copy = { dev: B, conv: ['x', 'q'], noise: 0 };
    const l = new Log(); const ca = l.mk(A, claimOf(a), []); const cb = l.mk(B, claimOf(b), []);
    l.mk(C, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: true, basis: 'conversation' });
    const d = decide(CHAT, l.all, R);
    expect(d.status[cb.idHex]).toBe('loser');           // B's divergent copy ('x','q') is absorbed though it is NOT a prefix of A's
    expect(Object.values(d.versions).filter((v) => !v.tail)).toHaveLength(1);
  });
  it('F2 the same through a relation by the shorter copy\'s OWN device or a third device, with a RAW basis (the pre-existing rule has the same hole)', () => {
    const a: Copy = { dev: A, conv: ['x', 'y', 'z'], noise: 0 }; const b: Copy = { dev: B, conv: ['x', 'q'], noise: 0 };
    const l = new Log(); const ca = l.mk(A, claimOf(a, false, false), []); const cb = l.mk(B, claimOf(b, false, false), []);
    l.mk(C, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: true });
    expect(decide(CHAT, l.all, R).status[cb.idHex]).toBe('loser');
  });
  it('F3 a device that LIES in its claim (conv.lines huge, any hash, ran-here) and writes the relation itself absorbs another device\'s real copy', () => {
    const honest: Copy = { dev: A, conv: lines(6), noise: 0 };
    const l = new Log(); const ca = l.mk(A, claimOf(honest), []);
    const lie = l.mk(D, { kind: 'claim', host: D.deviceId, ranHere: D.deviceId, head: { segment: 0, lines: 999, hash: 'ab'.repeat(32) }, conv: { lines: 999, hash: 'cd'.repeat(32) } }, []);
    // honest A would refuse (D's chain value is not on A's chain at 999: planRelation only checks the LONGER copy's host = D itself)
    l.mk(D, { kind: 'relation', a: ca.idHex, b: lie.idHex, prefix: true, basis: 'conversation' });
    const d = decide(CHAT, l.all, R);
    expect(d.status[ca.idHex]).toBe('loser'); expect(d.versions[CHAT].host).toBe(hexId(D));
  });
  it('F4 two competing relations for one pair (honest "differ" vs forged "prefix"): the LOWEST ENTRY ID wins, and a member can grind the id by choosing the entry time until its forgery is lowest', () => {
    const a: Copy = { dev: A, conv: ['x', 'y', 'z'], noise: 0 }; const b: Copy = { dev: B, conv: ['x', 'q'], noise: 0 };
    const l = new Log(); const ca = l.mk(A, claimOf(a), []); const cb = l.mk(B, claimOf(b), []);
    const honest = l.mk(A, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: false, basis: 'conversation' }, [ca, cb]);
    let tries = 0; let forged: ParsedEntry | null = null;
    for (; tries < 200; tries++) {
      const e = makeEntry(C, CHAT, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: true, basis: 'conversation' }, [ca, cb].map((p) => Buffer.from(p.idHex, 'hex')), 5_000 + tries);
      const { entry, body } = readStored(encodeEntry(e)); const p: ParsedEntry = { entry, idHex: entry.id.toString('hex'), seenHex: entry.seen.map((s) => s.toString('hex')), body };
      if (p.idHex < honest.idHex) { forged = p; break; }
    }
    expect(forged).not.toBeNull(); console.log(`F4 grinding: forged relation id beat the honest one after ${tries + 1} tries`);
    l.all.push(forged as ParsedEntry);
    const ref = summary(decide(CHAT, l.all, R));
    expect(decide(CHAT, l.all, R).status[cb.idHex]).toBe('loser');
    for (let s = 0; s < 20; s++) expect(summary(decide(CHAT, shuffled([...l.all, ...l.all], s), R))).toBe(ref);   // deterministic: every device agrees (on the wrong answer)
  });
  it('F5 a basis:conversation relation naming claims WITHOUT conv is ignored (builder claim holds)', () => {
    const a: Copy = { dev: A, conv: lines(3), noise: 0 }; const b: Copy = { dev: B, conv: lines(2), noise: 0 };
    const l = new Log(); const ca = l.mk(A, claimOf(a, false, false), []); const cb = l.mk(B, claimOf(b), []);
    l.mk(C, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: true, basis: 'conversation' });
    expect(decide(CHAT, l.all, R).versions[CHAT].pending).toBe(true);
  });
  it('F6 a relation replayed from ANOTHER chat (same claim ids cannot exist there): ignored, entries are chat-bound', () => {
    const a: Copy = { dev: A, conv: lines(3), noise: 0 }; const b: Copy = { dev: B, conv: lines(2), noise: 0 };
    const l = new Log(); const ca = l.mk(A, claimOf(a), []); const cb = l.mk(B, claimOf(b), []);
    const r = l.mk(A, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: true, basis: 'conversation' }, [ca, cb]);
    // the same entry delivered into a chat whose log lacks the claims: relation is held but names unknown claims, nothing absorbed
    const d = decide(CHAT, [r], R); expect(Object.keys(d.status)).toHaveLength(0);
  });
});

describe('stale claims, rollback', () => {
  it('S1 claim is a snapshot: the longer copy\'s device is rolled back to an older backup AFTER writing the relation: the relation stays; the absorbed copy is now LONGER than the host\'s real copy', async () => {
    const longCopy: Copy = { dev: A, conv: lines(8), noise: 0 }; const short: Copy = { dev: B, conv: lines(5), noise: 0 };
    const l = new Log(); const cl = l.mk(A, claimOf(longCopy), []); const cs = l.mk(B, claimOf(short), []);
    const plan = await planRelation(cl, cs, hexId(A), async (n) => convAt(longCopy, n));
    expect(plan.kind).toBe('write'); if (plan.kind === 'write') l.mk(A, { kind: 'relation', ...plan.relation });
    const rolledBack: Copy = { dev: A, conv: lines(2), noise: 0 };               // restored from an old backup
    // the duty would now refuse (copy differs/does not hold the count) ...
    expect((await planRelation(cl, cs, hexId(A), async (n) => convAt(rolledBack, n))).kind).toBe('cannot-verify');
    // ... but the relation already written still decides: B's 5 lines are absorbed by a host that now holds 2
    const d = decide(CHAT, l.all, R); expect(d.status[cs.idHex]).toBe('loser'); expect(d.versions[CHAT].host).toBe(hexId(A));
  });
  it('S2 stale SHORTER claim: the shorter device has since appended DIVERGENT conversation; a relation written from the old claim still absorbs the claim, the new lines come back only via the owed tail', async () => {
    const longCopy: Copy = { dev: A, conv: lines(8), noise: 0 }; const shortThen: Copy = { dev: B, conv: lines(5), noise: 0 };
    const l = new Log(); const cl = l.mk(A, claimOf(longCopy), []); const cs = l.mk(B, claimOf(shortThen), []);
    const plan = await planRelation(cl, cs, hexId(A), async (n) => convAt(longCopy, n)); if (plan.kind === 'write') l.mk(A, { kind: 'relation', ...plan.relation });
    const d = decide(CHAT, l.all, R);
    expect(d.status[cs.idHex]).toBe('loser');
    const t = d.tails.find((x) => x.entry === cs.idHex); expect(t?.owner).toBe(hexId(B)); expect(t?.fate).toBe('waiting');  // the new lines are owed as a tail, not lost
  });
});

describe('claim lies are not checked by anyone', () => {
  it('L1 planRelation never sees the shorter copy\'s bytes: a claim with a conv hash that no copy ever had, at a count within the longer copy, gives prefix:false (safe direction)', async () => {
    const longCopy: Copy = { dev: A, conv: lines(8), noise: 0 };
    const l = new Log(); const cl = l.mk(A, claimOf(longCopy), []);
    const fake = l.mk(B, { kind: 'claim', host: B.deviceId, ranHere: null, head: { segment: 0, lines: 4, hash: 'ee'.repeat(32) }, conv: { lines: 4, hash: 'ff'.repeat(32) } }, []);
    const plan = await planRelation(cl, fake, hexId(A), async (n) => convAt(longCopy, n));
    expect(plan.kind === 'write' && plan.relation.prefix).toBe(false);
  });
  it('L2 equal counts, one device rewrites its relation order: planRelation(A,B) and planRelation(B,A) agree on which device speaks', async () => {
    const a: Copy = { dev: A, conv: lines(4), noise: 0 }; const b: Copy = { dev: B, conv: lines(4), noise: 1 };
    const l = new Log(); const ca = l.mk(A, claimOf(a), []); const cb = l.mk(B, claimOf(b), []);
    const speakers = new Set<string>();
    for (const [x, y] of [[ca, cb], [cb, ca]]) for (const me of [A, B]) { const p = await planRelation(x, y, hexId(me), async (n) => convAt(me === A ? a : b, n)); if (p.kind === 'write') speakers.add(hexId(me)); }
    expect(speakers.size).toBe(1);
  });
});

describe('mixed relation bases', () => {
  it('M1 three claims, relations of MIXED basis whose directions disagree (conv order vs raw order): the "dominates" relation has a cycle, no copy is top, and decide THROWS', () => {
    // A: conv 5 raw 5   B: conv 3 raw 9   C: conv 2 raw 7.  (A,B) conversation basis: A dominates B (5>3).  (B,C) raw: B dominates C (9>7).  (C,A) raw: C dominates A (7>5).
    const mk = (dev: DeviceIdentity, convN: number, rawN: number) => ({ kind: 'claim', host: dev.deviceId, ranHere: null, head: { segment: 0, lines: rawN, hash: sha(SEED, 'raw' + hexId(dev)) }, conv: { lines: convN, hash: sha(SEED, 'conv' + hexId(dev)) } }) as NewEntry;
    const l = new Log(); const a = l.mk(A, mk(A, 5, 5), []); const b = l.mk(B, mk(B, 3, 9), []); const c = l.mk(C, mk(C, 2, 7), []);
    l.mk(D, { kind: 'relation', a: a.idHex, b: b.idHex, prefix: true, basis: 'conversation' });
    l.mk(D, { kind: 'relation', a: b.idHex, b: c.idHex, prefix: true });
    l.mk(D, { kind: 'relation', a: c.idHex, b: a.idHex, prefix: true });
    let err: unknown = null; try { decide(CHAT, l.all, R); } catch (e) { err = e; }
    console.log('M1 decide ->', err ? String(err).slice(0, 120) : 'no throw');
    expect(err).not.toBeNull();
  });
});

describe('delete / restore reach an absorbed copy', () => {
  const mkCopies = () => ({ lng: { dev: A, conv: lines(6), noise: 0, snap: 6, vis: [] as string[] }, sht: { dev: B, conv: lines(3), noise: 2, snap: 3, vis: [] as string[] } });
  it('D1 deleting the (single visible) chat deletes the absorbed copy with it: one version, deleted, the loser owes no tail; restore brings the one chat back, the absorbed claim does not reappear as its own version', async () => {
    const { lng, sht } = mkCopies(); const l = new Log();
    const cl = l.mk(A, claimOf(lng), []); const cs = l.mk(B, claimOf(sht), []);
    const plan = await planRelation(cl, cs, hexId(A), async (n) => convAt(lng, n)); if (plan.kind === 'write') l.mk(A, { kind: 'relation', ...plan.relation });
    const d0 = decide(CHAT, l.all, R); expect(d0.status[cs.idHex]).toBe('loser');
    const del = l.mk(C, { kind: 'deleted', version: d0.versions[CHAT].stableId });
    const d1 = decide(CHAT, l.all, R); expect(d1.versions[CHAT].deleted).toBe(true); expect(Object.keys(d1.versions)).toEqual([CHAT]);
    expect(d1.tails.find((t) => t.entry === cs.idHex)?.fate).not.toBe('version');
    l.mk(C, { kind: 'restored', deleted: del.idHex });
    const d2 = decide(CHAT, l.all, R); expect(d2.versions[CHAT].deleted).toBe(false); expect(Object.keys(d2.versions)).toEqual([CHAT]);
  });
  it('D2 a delete written by a device that had seen ONLY the shorter claim still covers the chat after the longer claim and the relation arrive', async () => {
    const { lng, sht } = mkCopies(); const l = new Log();
    const cs = l.mk(B, claimOf(sht), []); l.mk(C, { kind: 'deleted', version: null }, [cs]);
    const cl = l.mk(A, claimOf(lng), []);
    const plan = await planRelation(cl, cs, hexId(A), async (n) => convAt(lng, n)); if (plan.kind === 'write') l.mk(A, { kind: 'relation', ...plan.relation });
    const d = decide(CHAT, l.all, R); expect(d.versions[CHAT].deleted).toBe(true);
  });
});
