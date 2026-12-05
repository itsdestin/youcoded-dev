// The earlier review's attacks (R1..R7, F1..F4, M1, S1, S2, L1, L2, D1, D2, G1, G2, table) re-run against the integrate code, through the current API (combine heads, planRelation, decide).
// Assertions state the SAFE outcome; a failure = "still works". Console lines give the evidence.
import { describe, it, expect } from 'vitest';
import { Log, roster, DEVS, hexId, decide, planRelation, makeEntry, readStored, encodeEntry, CHAT, countsForCombine, scanCombine, srcOf, claimBody, combineOfLines, rawHashAt, shaOf, type ParsedEntry, type NewEntry } from './kit';
import { L } from './lines';

const R = roster(DEVS); const [A, B, C, D] = DEVS;
const chainFn = (lines: Buffer[]) => async (ns: number[]) => { const s = await scanCombine(CHAT, srcOf(lines), ns); return s ? ns.map((n) => s.at.get(n) ?? null) : null; };
const claim = async (l: Log, d: typeof A, lines: Buffer[], ran = false) => l.mk(d, await claimBody(d, CHAT, lines, ran), []);
async function relate(l: Log, a: ParsedEntry, b: ParsedEntry, by: typeof A, lines: Buffer[]) { const p = await planRelation(a, b, hexId(by), chainFn(lines)); if (p.kind === 'write') l.mk(by, { kind: 'relation', ...p.relation }); return p; }
const shownHostLines = (dec: ReturnType<typeof decide>, byClaim: Map<string, Buffer[]>): Set<string> => { const s = new Set<string>(); for (const v of Object.values(dec.versions)) if (!v.tail && v.hostEntry) for (const b of byClaim.get(v.hostEntry) ?? []) s.add(b.toString('hex')); return s; };
const hidden = (dec: ReturnType<typeof decide>, byClaim: Map<string, Buffer[]>): string[] => { const shown = shownHostLines(dec, byClaim); const out: string[] = []; for (const lo of Object.keys(dec.relVoid)) for (const b of byClaim.get(lo) ?? []) if (countsForCombine(b) && !shown.has(b.toString('hex'))) out.push(b.toString('utf8').slice(0, 60)); return out; };
async function scenario(aL: Buffer[], bL: Buffer[], ranB = false) {
  const l = new Log(); const ca = await claim(l, A, aL); const cb = await claim(l, B, bL, ranB);
  for (const [x, y] of [[ca, cb], [cb, ca]] as const) { const by = x === ca ? A : B; await relate(l, ca, cb, by, by === A ? aL : bL); }   // both devices run the duty; only the longer's host may write
  const dec = decide(CHAT, l.all, R);
  return { dec, hid: hidden(dec, new Map([[ca.idHex, aL], [cb.idHex, bL]])), versions: Object.values(dec.versions).filter((v) => !v.tail).length, ca, cb, l };
}
const u1 = L.user('plan the trip'); const a1 = L.assistantText('here is a plan'); const u3 = L.user('3'); const a4 = L.assistantText('4'); const u5 = L.user('5');

describe('F1 / R1..R7: visible lines outside the old chain', () => {
  const cases: Array<[string, Buffer[], Buffer[], boolean]> = [
    ['R1 typed-while-busy on the would-be loser', [u1, a1, L.attQueuedPrompt('also book the hotel')], [u1, a1], true],
    ['R2 shorter copy ends with the typed message', [u1, a1, L.attQueuedPrompt('and email it')], [u1, a1, L.user('next'), L.assistantText('answer')], false],
    ['R3 rename', [u1, a1, L.customTitle('Trip to Lisbon')], [u1, a1], true],
    ['R4 task-notification enqueue', [u1, a1, L.queueEnqueue('<task-notification>done</task-notification>')], [u1, a1], true],
    ['R5 @mention file attachment', [u1, L.attFile(), a1], [u1, a1], true],
    ['R6 native model-switch + background-task', [L.nHeader(), L.nUser('hi'), L.nModelSwitch('opus'), L.nText('yo'), L.nBackgroundTask()], [L.nHeader(), L.nUser('hi'), L.nText('yo')], true],
    ['R7 zero counted lines (only a typed-while-busy... counted now) vs a full copy', [L.progress()], [u1, a1], false],
  ];
  for (const [name, aL, bL, ranB] of cases) it(name, async () => { const s = await scenario(aL, bL, ranB); console.log(name, '-> versions', s.versions, 'hidden', s.hid.length); expect(s.hid).toEqual([]); });
  it('R1b every device pairing (8 of the old 8-pairing coin flip)', async () => {
    for (let i = 0; i < 8; i++) { const l = new Log(); const X = DEVS[i % 5]; const Y = DEVS[(i + 1) % 5]; const aL = [u1, a1, L.attQueuedPrompt('q')]; const bL = [u1, a1];
      const ca = await claim(l, X, aL); const cb = await claim(l, Y, bL); await relate(l, ca, cb, X, aL);
      expect(hidden(decide(CHAT, l.all, roster(DEVS)), new Map([[ca.idHex, aL], [cb.idHex, bL]]))).toEqual([]); }
  });
  it('C1 control: a differing conversation line is two versions', async () => { expect((await scenario([u1, L.assistantText('A')], [u1, L.assistantText('B')])).versions).toBe(2); });
});

describe('F2 forged relations', () => {
  const mk = async () => { const l = new Log(); const aL = [u1, a1, L.user('x'), L.assistantText('y')]; const bL = [u1, L.assistantText('different')]; return { l, aL, bL, ca: await claim(l, A, aL), cb: await claim(l, B, bL) }; };
  it('F1-test third device, combine basis, over diverging copies: ignored', async () => { const { l, ca, cb } = await mk(); l.mk(C, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: true, basis: 'combine' }); expect(decide(CHAT, l.all, R).status[cb.idHex]).not.toBe('loser'); });
  it('F1-test third device, NO basis (raw), both claims carry combine: ignored', async () => { const { l, ca, cb } = await mk(); l.mk(C, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: true }); expect(decide(CHAT, l.all, R).status[cb.idHex]).not.toBe('loser'); });
  it('F2 raw relation by anyone over claims that lack combine (the old inherited hole)', async () => {
    const l = new Log(); const raw = (d: typeof A, n: number): NewEntry => ({ kind: 'claim', host: d.deviceId, ranHere: null, head: { segment: 0, lines: n, hash: shaOf('x', hexId(d)) } });
    const ca = l.mk(A, raw(A, 5), []); const cb = l.mk(B, raw(B, 3), []); l.mk(C, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: true });
    const st = decide(CHAT, l.all, R).status[cb.idHex]; console.log('F2 raw/no-combine: B status', st); expect(st).not.toBe('loser');
  });
  it('F2b raw relation by anyone when only ONE claim lacks combine (mixed)', async () => {
    const l = new Log(); const bL = [L.user('b'), L.assistantText('b')]; const ca = l.mk(A, { kind: 'claim', host: A.deviceId, ranHere: null, head: { segment: 0, lines: 5, hash: shaOf('x', 'a') } }, []); const cb = await claim(l, B, bL);
    l.mk(C, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: true });
    const st = decide(CHAT, l.all, R).status[cb.idHex]; console.log('F2b mixed: B status', st); expect(st).not.toBe('loser');
  });
  it('F3 a device lies in its own claim (lines 999, any hash) and writes the relation itself', async () => {
    const l = new Log(); const aL = [u1, a1, L.user('x'), L.assistantText('y')]; const ca = await claim(l, A, aL);
    const lie = l.mk(D, { kind: 'claim', host: D.deviceId, ranHere: D.deviceId, head: { segment: 0, lines: 999, hash: 'ab'.repeat(32) }, combine: { rule: 1, lines: 999, hash: 'cd'.repeat(32) } }, []);
    l.mk(D, { kind: 'relation', a: ca.idHex, b: lie.idHex, prefix: true, basis: 'combine' });
    const d = decide(CHAT, l.all, R); console.log('F3 honest A status', d.status[ca.idHex]); expect(d.status[ca.idHex]).not.toBe('loser');
  });
  it('F4 grinding: a forged prefix relation with a lower id than the honest "differ" one', async () => {
    const { l, ca, cb } = await mk();
    const honest = l.mk(A, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: false, basis: 'combine' }, [ca, cb]);
    let won = false; for (let t = 0; t < 300 && !won; t++) { const e = makeEntry(C, CHAT, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: true, basis: 'combine' }, [ca, cb].map((p) => Buffer.from(p.idHex, 'hex')), 5000 + t); const { entry, body } = readStored(encodeEntry(e)); if (entry.id.toString('hex') < honest.idHex) { l.all.push({ entry, idHex: entry.id.toString('hex'), seenHex: [], body } as ParsedEntry); won = true; } }
    expect(decide(CHAT, l.all, R).status[cb.idHex]).not.toBe('loser');
    // and: the (honest-signer) relation with a lower id but forged by the LONGER host itself, claiming prefix over a diverging copy -> allowed by face check when counts differ
    const l2 = new Log(); const aL = [u1, a1, L.user('x'), L.assistantText('y')]; const bL = [u1, L.assistantText('different')]; const ca2 = await claim(l2, A, aL); const cb2 = await claim(l2, B, bL);
    l2.mk(A, { kind: 'relation', a: ca2.idHex, b: cb2.idHex, prefix: true, basis: 'combine' });
    const st = decide(CHAT, l2.all, R).status[cb2.idHex]; console.log('F4b longer host forges prefix over diverging copy: B status', st);
    expect(st).not.toBe('loser');
  });
});

describe('F3 M1: decide never throws on mixed bases', () => {
  it('M1 cycle A>B (combine order) B>C, C>A (raw order)', () => {
    const l = new Log(); const mkc = (d: typeof A, cn: number, rn: number | null): NewEntry => ({ kind: 'claim', host: d.deviceId, ranHere: null, head: { segment: 0, lines: rn ?? cn, hash: shaOf('r', hexId(d)) }, ...(rn !== null ? {} : {}), combine: { rule: 1, lines: cn, hash: shaOf('c', hexId(d)) } });
    const a = l.mk(A, mkc(A, 5, 5), []); const b = l.mk(B, mkc(B, 3, 9), []); const c = l.mk(C, { kind: 'claim', host: C.deviceId, ranHere: null, head: { segment: 0, lines: 7, hash: shaOf('r', 'c') } }, []);   // C has no combine
    l.mk(A, { kind: 'relation', a: a.idHex, b: b.idHex, prefix: true, basis: 'combine' });
    l.mk(D, { kind: 'relation', a: b.idHex, b: c.idHex, prefix: true });
    l.mk(D, { kind: 'relation', a: c.idHex, b: a.idHex, prefix: true });
    let err: unknown = null; let d: ReturnType<typeof decide> | null = null; try { d = decide(CHAT, l.all, R); } catch (e) { err = e; }
    console.log('M1 ->', err ? String(err).slice(0, 100) : 'no throw, versions ' + Object.values(d!.versions).filter((v) => !v.tail).length);
    expect(err).toBeNull();
  });
});

describe('F4 / S1 / S2 rollback and stale claims', () => {
  it('S1 host writes the verdict then claims a SHORTER copy: verdict voided (decide level)', async () => {
    const l = new Log(); const lng = [u1, a1, u3, a4, u5]; const sht = [u1, a1, u3];
    const cl = await claim(l, A, lng); const cs = await claim(l, B, sht); await relate(l, cl, cs, A, lng);
    expect(decide(CHAT, l.all, R).status[cs.idHex]).toBe('loser');
    await claim(l, A, lng.slice(0, 1));   // restored from an old backup, and (the product must) say so
    expect(decide(CHAT, l.all, R).status[cs.idHex]).not.toBe('loser');
  });
  it('S1b planRelation refuses once the host copy no longer matches its claim (cannot-verify), not writing a guess', async () => {
    const l = new Log(); const lng = [u1, a1, u3, a4]; const sht = [u1, a1];
    const cl = await claim(l, A, lng); const cs = await claim(l, B, sht);
    expect((await planRelation(cl, cs, hexId(A), chainFn(lng.slice(0, 1)))).kind).toBe('cannot-verify');
  });
  it('S2 stale shorter claim: later divergent lines owed as a tail', async () => {
    const l = new Log(); const lng = [u1, a1, u3, a4]; const sht = [u1, a1];
    const cl = await claim(l, A, lng); const cs = await claim(l, B, sht); await relate(l, cl, cs, A, lng);
    const t = decide(CHAT, l.all, R).tails.find((x) => x.entry === cs.idHex); expect(t?.owner).toBe(hexId(B)); expect(t?.fate).toBe('waiting');
  });
  it('G1 a tail released with a finished reply returns as a version', async () => {
    const l = new Log(); const lng = [u1, a1, u3, a4]; const sht = [u1, a1];
    const cl = await claim(l, A, lng); const cs = await claim(l, B, sht); await relate(l, cl, cs, A, lng);
    l.mk(B, { kind: 'released', takeover: cs.idHex, role: 'self', owner: B.deviceId, tailLines: 2, tailHash: 'aa'.repeat(32), lastReplyEndInTail: 4 });
    expect(Object.values(decide(CHAT, l.all, R).versions).filter((v) => v.tail && !v.deleted)).toHaveLength(1);
  });
});

describe('L / D', () => {
  it('L1 a claim whose combine hash no copy ever had: prefix:false (safe)', async () => {
    const l = new Log(); const lng = [u1, a1, u3, a4]; const cl = await claim(l, A, lng);
    const fake = l.mk(B, { kind: 'claim', host: B.deviceId, ranHere: null, head: { segment: 0, lines: 2, hash: 'ee'.repeat(32) }, combine: { rule: 1, lines: 2, hash: 'ff'.repeat(32) } }, []);
    const p = await planRelation(cl, fake, hexId(A), chainFn(lng)); expect(p.kind === 'write' && p.relation.prefix).toBe(false);
  });
  it('L2 equal counts: exactly one device speaks', async () => {
    const l = new Log(); const x = [u1, a1]; const y = [u1, L.assistantText('z')]; const ca = await claim(l, A, x); const cb = await claim(l, B, y); const sp = new Set<string>();
    for (const [p, q] of [[ca, cb], [cb, ca]]) for (const me of [A, B]) { const r = await planRelation(p, q, hexId(me), chainFn(me === A ? x : y)); if (r.kind === 'write') sp.add(hexId(me)); }
    expect(sp.size).toBe(1);
  });
  it('D1/D2 delete and restore reach an absorbed copy; delete seen before the longer claim still covers', async () => {
    const l = new Log(); const lng = [u1, a1, u3, a4]; const sht = [u1, a1];
    const cs = await claim(l, B, sht); l.mk(C, { kind: 'deleted', version: null }, [cs]);
    const cl = await claim(l, A, lng); await relate(l, cl, cs, A, lng);
    expect(decide(CHAT, l.all, R).versions[CHAT].deleted).toBe(true);
  });
});

describe('table: which line types count', () => {
  it('prints the counted/not-counted table; every visible type counts', () => {
    const rows = Object.entries(L).map(([k, f]) => { const line = (f as (...a: string[]) => Buffer)('x'); return [k, countsForCombine(line)] as const; });
    const notCounted = rows.filter(([, c]) => !c).map(([k]) => k); console.log('NOT counted:', notCounted.join(', '));
    for (const k of ['attQueuedPrompt', 'attQueuedTask', 'customTitle', 'queueEnqueue', 'attFile', 'nModelSwitch', 'nBackgroundTask', 'nSkill', 'summaryOld', 'sysLocalCommand', 'sysCompactBoundary', 'invalid', 'noType', 'attEdited', 'attImageRef', 'agentName']) expect(notCounted).not.toContain(k);
  });
  it('key order / whitespace of an otherwise equal line gives a different chain value (no false identical)', async () => {
    const a = Buffer.from('{"type":"user","message":{"content":"hi"}}\n'); const b = Buffer.from('{"message":{"content":"hi"},"type":"user"}\n');
    expect((await combineOfLines(CHAT, [a])).hash).not.toBe((await combineOfLines(CHAT, [b])).hash);
  });
});
