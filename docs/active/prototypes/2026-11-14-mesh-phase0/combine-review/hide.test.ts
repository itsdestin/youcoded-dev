// Part 2: byte-level REPRODUCTIONS through the real ChatStore (conversation chain + conversationHashAt), real claims, real planRelation, real decide.
// Each REPRO asserts the BAD outcome (content only in the absorbed copy, chat shown as one version without it). A test that PASSES here = the bug is real.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Log, roster, DEVS, hexId, decide, planRelation, relatedPairs, convHeadOf, type ParsedEntry, type DeviceIdentity, CHAT as CTL_CHAT } from './harness';
import { L } from './lines';
import { openWith, tmpRoot, V, CHAT as STORE_CHAT } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/combine/desktop/src/main/mesh/store/testkit';
import type { ChatStore } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/combine/desktop/src/main/mesh/store/store';

let t: Awaited<ReturnType<typeof tmpRoot>>;
beforeEach(async () => { t = await tmpRoot('combine-review-'); });
afterEach(async () => { await t.cleanup(); });

interface Dev { id: DeviceIdentity; store: ChatStore; lines: Buffer[] }
let k = 0;
async function device(id: DeviceIdentity, lines: Buffer[], runtime: 'claude-code' | 'native' = 'claude-code', chat = STORE_CHAT): Promise<Dev> {
  const s = await openWith(`${t.dir}/d${k++}`.replace(/^/, ''), V(1), {}, runtime, chat).catch(async () => { throw new Error('open failed'); });
  await s.append(V(1), 0, 0, lines);
  return { id, store: s, lines };
}
async function claim(l: Log, d: Dev, ran = false): Promise<ParsedEntry> {
  const h = await d.store.head(V(1));
  return l.mk(d.id, { kind: 'claim', host: d.id.deviceId, ranHere: ran ? d.id.deviceId : null, head: { segment: 0, lines: h.lines, hash: h.hash }, conv: convHeadOf(h) }, []);
}
/** every device runs the relation duty (the real planRelation with the real store) until quiet */
async function settle(l: Log, devs: Dev[], r: ReturnType<typeof roster>): Promise<void> {
  for (let round = 0; round < 10; round++) {
    let wrote = false;
    for (const d of devs) {
      const dec = decide(CTL_CHAT, l.all, r); const mv = dec.versions[dec.main];
      if (!mv?.pending || !mv.candidates) continue;
      const byId = new Map(l.all.map((e) => [e.idHex, e])); const have = relatedPairs(l.all); const c = [...mv.candidates].sort();
      for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) {
        if (have.has([c[i], c[j]].join('|'))) continue;
        const plan = await planRelation(byId.get(c[i]) as ParsedEntry, byId.get(c[j]) as ParsedEntry, hexId(d.id), (n) => d.store.conversationHashAt(V(1), n));
        if (plan.kind !== 'write') continue;
        l.mk(d.id, { kind: 'relation', ...plan.relation }); wrote = true; have.add([c[i], c[j]].join('|'));
      }
    }
    if (!wrote) break;
  }
}
const key = (b: Buffer): string => b.toString('hex');
/** Lines (any kind) that an absorbed copy holds and the shown copy does not. */
function hiddenLines(dec: ReturnType<typeof decide>, byClaim: Map<string, Dev>): Buffer[] {
  const out: Buffer[] = [];
  const shownHosts = new Set(Object.values(dec.versions).filter((v) => !v.tail).map((v) => v.hostEntry));
  const shownLines = new Set([...shownHosts].flatMap((h) => (byClaim.get(h as string)?.lines ?? []).map(key)));
  for (const [loser] of Object.entries(dec.relVoid)) for (const b of byClaim.get(loser)?.lines ?? []) if (!shownLines.has(key(b))) out.push(b);
  return out;
}
const R = roster(DEVS);
const [A, B] = DEVS;
const TXT = (b: Buffer): string => JSON.stringify(JSON.parse(b.toString('utf8')));

async function scenario(name: string, aLines: Buffer[], bLines: Buffer[], opts: { ranB?: boolean; runtime?: 'claude-code' | 'native'; chat?: string } = {}) {
  const l = new Log(); const a = await device(A, aLines, opts.runtime, opts.chat); const b = await device(B, bLines, opts.runtime, opts.chat);
  const ca = await claim(l, a); const cb = await claim(l, b, opts.ranB);
  await settle(l, [a, b], R);
  const dec = decide(CTL_CHAT, l.all, R);
  const byClaim = new Map([[ca.idHex, a], [cb.idHex, b]]);
  return { dec, hidden: hiddenLines(dec, byClaim), a, b, ca, cb, l, versions: Object.values(dec.versions).filter((v) => !v.tail).length, host: dec.versions[dec.main].host };
}

describe('REPRO: a copy that differs ONLY in lines the conversation chain skips is called identical, and one of them is hidden', () => {
  const u1 = L.user('plan the trip'); const a1 = L.assistantText('here is a plan');
  it('R1 identical-verdict, typed-while-busy message (attachment/queued_command) exists only on the copy that loses', async () => {
    const q = L.attQueuedPrompt('also book the hotel near the station');
    const s = await scenario('R1', [u1, a1, q], [u1, a1], { ranB: true });      // B (no typed message) is marked ran-here, so it wins the identical tie
    expect(s.versions).toBe(1); expect(s.host).toBe(hexId(B));
    expect(s.hidden.map(TXT)).toContain(TXT(q));                                  // the typed message is in no shown copy
  });
  it('R1b the same without ran-here: whichever claim id is lower wins; try both ways round, at least one hides it (outcome is a coin flip on claim id)', async () => {
    const q = L.attQueuedPrompt('also book the hotel near the station'); let hid = 0; const N = 8;
    for (let i = 0; i < N; i++) { // different device pair each time = different claim ids
      const l = new Log(); const D = [DEVS[i % 5], DEVS[(i + 1) % 5]];
      const a = await device(D[0], [u1, a1, q]); const b = await device(D[1], [u1, a1]);
      const ca = await claim(l, a); const cb = await claim(l, b); await settle(l, [a, b], R);
      const dec = decide(CTL_CHAT, l.all, R); if (hiddenLines(dec, new Map([[ca.idHex, a], [cb.idHex, b]])).length) hid++;
    }
    console.log(`R1b hid the typed message in ${hid} of ${N} pairings`);
    expect(hid).toBeGreaterThan(0);
  });
  it('R2 prefix-verdict: shorter copy ends with the typed message, longer copy lacks it', async () => {
    const q = L.attQueuedPrompt('and also email it to me');
    const s = await scenario('R2', [u1, a1, q], [u1, a1, L.user('next question'), L.assistantText('answer')]);
    expect(s.versions).toBe(1); expect(s.host).toBe(hexId(B));
    expect(s.hidden.map(TXT)).toContain(TXT(q));
  });
  it('R3 a rename (custom-title) made on the copy that loses', async () => {
    const ct = L.customTitle('Trip to Lisbon');
    const s = await scenario('R3', [u1, a1, ct], [u1, a1], { ranB: true });
    expect(s.hidden.map(TXT)).toContain(TXT(ct));
  });
  it('R4 background-task finished notice (queue-operation enqueue) only on the loser', async () => {
    const qo = L.queueEnqueue('<task-notification><task-id>b1</task-id><status>completed</status><summary>Background command "build" completed (exit code 0)</summary></task-notification>');
    const s = await scenario('R4', [u1, a1, qo], [u1, a1], { ranB: true });
    expect(s.hidden.map(TXT)).toContain(TXT(qo));
  });
  it('R5 file the model was shown (@mention attachment) and a hook result only on the loser', async () => {
    const f = L.attFile();
    const s = await scenario('R5', [u1, f, a1], [u1, a1], { ranB: true });
    expect(s.hidden.map(TXT)).toContain(TXT(f));
  });
  it('R6 native chat: a "Model switched to ..." marker and a finished background task exist only on the loser', async () => {
    const nu = L.nUser('hi'); const nt = L.nText('yo'); const ms = L.nModelSwitch('opus'); const bt = L.nBackgroundTask();
    const s = await scenario('R6', [L.nHeader(), nu, ms, nt, bt], [L.nHeader(), nu, nt], { ranB: true, runtime: 'native', chat: 'native:review-1' });
    expect(s.versions).toBe(1);
    const h = s.hidden.map(TXT); expect(h).toContain(TXT(ms)); expect(h).toContain(TXT(bt));
  });
  it('R7 a chat whose file holds NO conversation lines yet (only a typed-while-busy message) is "a prefix of everything": absorbed by any copy', async () => {
    const q = L.attQueuedPrompt('first thing I typed');
    const s = await scenario('R7', [q], [u1, a1]);
    expect(s.versions).toBe(1); expect(s.hidden.map(TXT)).toContain(TXT(q));
  });
  it('control: a copy that differs in a CONVERSATION line is never absorbed (two versions)', async () => {
    const s = await scenario('C1', [u1, L.assistantText('A reply')], [u1, L.assistantText('B reply')]);
    expect(s.versions).toBe(2);
  });
});

describe('growth after the verdict: does an absorbed copy come back when it later holds lines the winner lacks?', () => {
  it('G1 the loser device appends more lines after the relation: decide shows them only through a "released" tail entry, and only if a reply FINISHED', async () => {
    const u1 = L.user('q1'); const a1 = L.assistantText('r1');
    const l = new Log(); const s = await device(A, [u1, a1]); const w = await device(B, [u1, a1, L.user('q2'), L.assistantText('r2')]);
    const cs = await claim(l, s); const cw = await claim(l, w); await settle(l, [s, w], R);
    const d0 = decide(CTL_CHAT, l.all, R);
    expect(d0.status[cs.idHex]).toBe('loser');
    const tailOf = (dd: typeof d0) => dd.tails.find((x) => x.entry === cs.idHex);
    expect(tailOf(d0)?.owner).toBe(hexId(A)); expect(tailOf(d0)?.fate).toBe('waiting');   // an owed tail is recorded; nothing written yet
    // the loser device appends a DIFFERENT finished exchange; its duty writes a release with the raw count past its claim
    const h0 = await s.store.head(V(1));
    await s.store.append(V(1), 0, h0.lines, [L.user('different q3'), L.assistantText('different r3')]);
    const h1 = await s.store.head(V(1));
    l.mk(A, { kind: 'released', takeover: cs.idHex, role: 'self', owner: A.deviceId, tailLines: h1.lines - h0.lines, tailHash: h1.hash, lastReplyEndInTail: h1.lines });
    const d1 = decide(CTL_CHAT, l.all, R);
    expect(tailOf(d1)?.fate).toBe('version'); expect(Object.values(d1.versions).filter((v) => v.tail && !v.deleted)).toHaveLength(1);
  });
  it('G2 the loser later types a message that gets no finished reply: the tail is only "set aside" (not shown as a version)', async () => {
    const u1 = L.user('q1'); const a1 = L.assistantText('r1');
    const l = new Log(); const s = await device(A, [u1, a1]); const w = await device(B, [u1, a1, L.user('q2'), L.assistantText('r2')]);
    const cs = await claim(l, s); await claim(l, w); await settle(l, [s, w], R);
    l.mk(A, { kind: 'released', takeover: cs.idHex, role: 'self', owner: A.deviceId, tailLines: 1, tailHash: 'aa'.repeat(32), lastReplyEndInTail: null });
    const d = decide(CTL_CHAT, l.all, R);
    expect(d.tails.find((x) => x.entry === cs.idHex)?.fate).toBe('unfinished');
    expect(Object.values(d.versions).filter((v) => v.tail)).toHaveLength(0);
  });
});
