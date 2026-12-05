// Directed attacks on the NEW wiring: HostChange.claimOwnCopy, the relations duty (planRelation), decide, and chat-read's hiding rule. Real code, in-memory copies.
// Convention: a test whose name starts "LOSS:" asserts that a copy holding a counted line no listed copy holds EXISTS (the unacceptable outcome). Passing = the hole is real.
import { describe, it, expect } from 'vitest';
import { SimNet, SimDev, hiddenOnly, claimBody, combineOfLines, rawHashAt, CHAT, bytesKey, type NewEntry } from './kit';
import { L } from './lines';

const u1 = L.user('plan the trip'); const a1 = L.assistantText('here is a plan'); const u2 = L.user('and the hotel'); const a2 = L.assistantText('book the central one', 'msg_9');
const claimNow = async (d: SimDev, ran = false) => d.write(CHAT, await claimBody(d.id, CHAT, d.own!.lines, ran), []);
const listedWriters = async (d: SimDev) => (await d.list())[0].versions.map((v: { writer: string }) => v.writer);

describe('honest wiring', () => {
  it('H1 prefix copy: claimed by the second device, related by the host, hidden everywhere, nothing lost', async () => {
    const n = new SimNet(2); const [A, B] = n.devs;
    A.setOwn([u1, a1, u2, a2]); B.setOwn([u1, a1]);
    await claimNow(A, true); n.syncAll(); await n.dutiesAll();
    for (const d of n.devs) { const dec = await d.decision(); expect(Object.values(dec.versions).filter((v) => !v.tail)).toHaveLength(1); expect((await hiddenOnly(d)).counted).toEqual([]); }
    expect(await listedWriters(B)).toEqual([A.hex]);                      // B's prefix copy is absorbed
  });
  it('H2 typed-while-busy line on the SHORTER device (the old R1): longer device lacks it -> stays two versions, nothing hidden', async () => {
    const n = new SimNet(2); const [A, B] = n.devs; const q = L.attQueuedPrompt('also the hotel');
    A.setOwn([u1, a1, u2, a2]); B.setOwn([u1, a1, q]);
    await claimNow(A, true); n.syncAll(); await n.dutiesAll();
    for (const d of n.devs) expect((await hiddenOnly(d)).counted).toEqual([]);
  });
  it('H3 identical copies except deny-listed lines: one chat, and the deny-listed line IS unlisted (documented trade-off)', async () => {
    const n = new SimNet(2); const [A, B] = n.devs;
    A.setOwn([u1, a1]); B.setOwn([u1, L.fileHistory(), a1, L.tag()]);
    await claimNow(A, true); n.syncAll(); await n.dutiesAll();
    const h = await hiddenOnly(A);
    console.log('H3 viewer A: hidden counted', h.counted.length, 'hidden deny-listed', h.denied.length);
    expect(h.counted).toEqual([]); expect(h.denied.length).toBeGreaterThan(0);
  });
  it('H4 a copy that grows after being claimed is listed again (stopped)', async () => {
    const n = new SimNet(2); const [A, B] = n.devs;
    A.setOwn([u1, a1, u2, a2]); B.setOwn([u1, a1]);
    await claimNow(A, true); n.syncAll(); await n.dutiesAll();
    expect(await listedWriters(A)).toEqual([A.hex]);
    B.append([L.user('a private question B typed later')]); n.syncAll();
    expect((await listedWriters(A)).sort()).toEqual([A.hex, B.hex].sort());
    expect((await hiddenOnly(A)).counted).toEqual([]);
  });
  it('H5 restart between steps: claimOwnCopy memo lost, same result, no duplicate claims', async () => {
    const n = new SimNet(2); const [A, B] = n.devs;
    A.setOwn([u1, a1, u2, a2]); B.setOwn([u1, a1]);
    await claimNow(A, true); n.syncAll();
    await B.duties(); B.restart(); await B.duties(); B.restart(); await B.duties(); n.syncAll(); await n.dutiesAll();
    expect([...B.entries.values()].filter((e) => e.body?.kind === 'claim' && e.entry.device.equals(B.id.deviceId))).toHaveLength(1);
  });
  it('H6 claim arrives BEFORE the host copy has replicated: waits, never claims on a guess', async () => {
    const n = new SimNet(2); const [A, B] = n.devs;
    A.setOwn([u1, a1, u2, a2]); B.setOwn([u1, a1]);
    await claimNow(A, true); n.syncEntries(A, B); // entries only: B does not hold A's copy
    expect(await B.hc.claimOwnCopy(CHAT)).toBe('waiting');
  });
  it('H7 a DIFFERENT copy of equal length is not claimed (two versions)', async () => {
    const n = new SimNet(2); const [A, B] = n.devs;
    A.setOwn([u1, a1]); B.setOwn([u1, L.assistantText('another reply')]);
    await claimNow(A, true); n.syncAll();
    expect(await B.hc.claimOwnCopy(CHAT)).toBe('skipped');
  });
  it('H8 interleaved: each has a prefix of the other\'s history in different order -> both stay listed', async () => {
    const n = new SimNet(2); const [A, B] = n.devs;
    A.setOwn([u1, a1, u2]); B.setOwn([u1, u2, a1]);
    await claimNow(A, true); n.syncAll(); await n.dutiesAll();
    for (const d of n.devs) expect((await hiddenOnly(d)).counted).toEqual([]);
  });
});

describe('prefix is judged by content or by a claimed number?', () => {
  it('P1 an honest claimOwnCopy compares real held content (a claimed host number alone cannot make it claim a divergent copy)', async () => {
    const n = new SimNet(2); const [A, B] = n.devs;
    A.setOwn([u1, a1, u2, a2]); B.setOwn([u1, L.assistantText('different'), u2]);   // 3 lines, host claims 4
    await claimNow(A, true); n.syncAll();
    expect(await B.hc.claimOwnCopy(CHAT)).toBe('skipped');
  });
  it('P2 equal-length case compares hash CLAIMED by the host, not the held copy: a host whose claim hash is forged to equal B\'s copy gets B to claim "identical"', async () => {
    const n = new SimNet(2); const [A, B] = n.devs;
    A.setOwn([u1, L.assistantText('A real content')]); B.setOwn([u1, a1]);
    const forged = await combineOfLines(CHAT, B.own!.lines);                            // A signs B's chain value though it holds other lines
    A.write(CHAT, { kind: 'claim', host: A.id.deviceId, ranHere: A.id.deviceId, head: { segment: 0, lines: 2, hash: rawHashAt(A.own!.lines, 2)! }, combine: forged }, []);
    n.syncAll();
    const r = await B.hc.claimOwnCopy(CHAT);
    console.log('P2 claimOwnCopy ->', r);
    expect(r).toBe('claimed');           // true = content of A's copy was never consulted (only the signed number/hash)
  });
  it('P3 chat-read\'s hide test compares a claimed line COUNT with the stored line count, never content', async () => {
    // B signs a claim for a copy that is a prefix of A, but B actually holds different lines of the same length: it is hidden.
    const n = new SimNet(2); const [A, B] = n.devs;
    A.setOwn([u1, a1, u2, a2]); B.setOwn([L.user('SOMETHING ELSE'), L.assistantText('completely different')]);
    await claimNow(A, true);
    const honestPrefix = await combineOfLines(CHAT, [u1, a1]);
    B.write(CHAT, { kind: 'claim', host: B.id.deviceId, ranHere: null, head: { segment: 0, lines: 2, hash: rawHashAt([u1, a1], 2)! }, combine: honestPrefix }, []);   // B lies about its own copy
    n.syncAll(); await n.dutiesAll();
    const h = await hiddenOnly(A);
    console.log('P3 hidden counted lines at A:', h.counted.length);
    expect(h.counted.length).toBeGreaterThan(0);                    // LOSS (needs B itself to lie in its own claim)
  });
});

describe('hostile paired device', () => {
  it('X1 third device C forges a raw relation (no basis) over A and B where A\'s claim carries no combine head: absorbs B, hidden everywhere', async () => {
    const n = new SimNet(3); const [A, B, C] = n.devs;
    A.setOwn([u1, a1, u2, a2]); B.setOwn([L.user('B private'), L.assistantText('B reply')]);
    const raw = (d: SimDev): NewEntry => ({ kind: 'claim', host: d.id.deviceId, ranHere: null, head: { segment: 0, lines: d.own!.lines.length, hash: rawHashAt(d.own!.lines, d.own!.lines.length)! } });
    const ca = A.write(CHAT, raw(A), []); const cb = B.write(CHAT, await claimBody(B.id, CHAT, B.own!.lines), []);
    n.syncAll();
    C.write(CHAT, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: true });
    n.syncAll();
    const h = await hiddenOnly(A);
    console.log('X1 hidden counted at A:', h.counted.length);
    expect(h.counted.length).toBeGreaterThan(0);                    // LOSS: signer not checked on the raw path
  });
  it('X2 same forgery but BOTH claims carry combine: ignored (stopped)', async () => {
    const n = new SimNet(3); const [A, B, C] = n.devs;
    A.setOwn([u1, a1, u2, a2]); B.setOwn([L.user('B private'), L.assistantText('B reply')]);
    const ca = A.write(CHAT, await claimBody(A.id, CHAT, A.own!.lines), []); const cb = B.write(CHAT, await claimBody(B.id, CHAT, B.own!.lines), []);
    n.syncAll();
    for (const basis of [undefined, 'combine' as const]) C.write(CHAT, { kind: 'relation', a: ca.idHex, b: cb.idHex, prefix: true, ...(basis ? { basis } : {}) });
    n.syncAll();
    expect((await hiddenOnly(A)).counted).toEqual([]);
  });
  it('X3 hostile H signs a LONGER fake claim (any hash) and the relation itself: absorbs the victim\'s real copy; H\'s real copy lacks those lines', async () => {
    const n = new SimNet(2); const [V, H] = n.devs;
    V.setOwn([u1, a1, u2, a2]); H.setOwn([L.user('H own thing')]);
    const cv = await claimNow(V);
    const fake = H.write(CHAT, { kind: 'claim', host: H.id.deviceId, ranHere: H.id.deviceId, head: { segment: 0, lines: 99, hash: 'ab'.repeat(32) }, combine: { rule: 1, lines: 99, hash: 'cd'.repeat(32) } }, []);
    n.syncEntries(V, H);
    H.write(CHAT, { kind: 'relation', a: cv.idHex, b: fake.idHex, prefix: true, basis: 'combine' }); n.syncAll();
    const h = await hiddenOnly(V); console.log('X3 hidden counted at V:', h.counted.length);
    expect(h.counted.length).toBeGreaterThan(0);                    // LOSS (documented trust limit: a paired device lies in its own claim)
  });
  it('X4 the forgery of X3 with the shorter claim ALREADY listed to the user: the victim sees their chat vanish from the list with no notice rows?', async () => {
    const n = new SimNet(2); const [V, H] = n.devs;
    V.setOwn([u1, a1, u2, a2]); H.setOwn([L.user('H own thing')]);
    const cv = await claimNow(V);
    const before = (await V.list())[0].versions.length;
    const fake = H.write(CHAT, { kind: 'claim', host: H.id.deviceId, ranHere: null, head: { segment: 0, lines: 99, hash: 'ab'.repeat(32) }, combine: { rule: 1, lines: 99, hash: 'cd'.repeat(32) } }, []);
    n.syncEntries(V, H); H.write(CHAT, { kind: 'relation', a: cv.idHex, b: fake.idHex, prefix: true, basis: 'combine' }); n.syncAll();
    const rows = await V.list();
    console.log('X4 versions listed at victim before/after', before, rows[0].versions.length, 'notices', rows[0].notices.length);
  });
  it('X5 relation naming basis "conversation" (old reviewer forgery): refused loudly at entry-reading', async () => {
    const n = new SimNet(2); const [A] = n.devs;
    let err: unknown = null; try { A.write(CHAT, { kind: 'relation', a: 'aa'.repeat(32), b: 'bb'.repeat(32), prefix: true, basis: 'conversation' } as never); } catch (e) { err = e; }
    console.log('X5 ->', err ? String(err).slice(0, 80) : 'accepted'); expect(err).not.toBeNull();
  });
});

describe('rewrite and rollback', () => {
  it('RW1 LOSS: the absorbed device\'s file is rewritten (new generation, new lines, <= claimed count): the new generation is hidden under the old verdict', async () => {
    const n = new SimNet(2); const [A, B] = n.devs;
    A.setOwn([u1, a1, u2, a2]); B.setOwn([u1, a1, u2]);
    await claimNow(A, true); n.syncAll(); await n.dutiesAll();
    expect(await listedWriters(B)).toEqual([A.hex]);
    B.setOwn([L.user('after a rewrite: new first message'), L.assistantText('new reply')], 1);       // the app starts generation 1 from line zero (chat-feed nextGeneration)
    n.syncAll();
    const h = await hiddenOnly(B); console.log('RW1 hidden counted at B:', h.counted.length);
    expect(h.counted.length).toBeGreaterThan(0);
  });
  it('RB1 host rolled back below what it absorbed: the verdict stays (no duty writes a shorter claim); absorbed copy hidden while host copy is shorter', async () => {
    const n = new SimNet(2); const [A, B] = n.devs;
    A.setOwn([u1, a1, u2, a2]); B.setOwn([u1, a1, u2]);
    await claimNow(A, true); n.syncAll(); await n.dutiesAll();
    A.own!.lines.splice(1); A.restart(); await A.duties(); n.syncEntries(A, B);   // A restored from an old backup (1 line); B's replica of A is also stale-free in this model
    B.held.delete(`${A.idx}:0`); B.held.set(`${A.idx}:0`, { writer: A.idx, gen: 0, lines: [...A.own!.lines] });
    const h = await hiddenOnly(B); console.log('RB1 hidden counted at B:', h.counted.length, 'claims by A:', [...A.entries.values()].filter((e) => e.body?.kind === 'claim' && e.entry.device.equals(A.id.deviceId)).length);
    expect(h.counted.length).toBeGreaterThan(0);
  });
});
