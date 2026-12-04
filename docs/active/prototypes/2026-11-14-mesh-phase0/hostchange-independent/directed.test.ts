// Directed histories (from design 2.7 / 5.4 outcomes), each written by hand with real signed entries and a real roster.
import { it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { identityFromSecrets, type DeviceIdentity } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/crypto/identity';
import { RosterVerifier, makeAddEntry, makeGenesisEntry, makeRemoveEntry, encodeEntry, seenForNextEntry, type SignedEntry } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/crypto/roster';
import { makeEntry, readStored, type NewEntry } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/control/entries';
import { rosterView, makeHeld } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/control/roster-view';
import { decide, noticesFor, type PE } from './hc';
const CH = 'directed:chat';
const ids = [1, 2, 3, 4, 5].map((n): DeviceIdentity => identityFromSecrets(Buffer.alloc(32, n + 40), Buffer.alloc(32, n + 90)));
const [A, B, C, D, E] = ids; const hx = (d: DeviceIdentity) => d.deviceId.toString('hex');
const H = (s: string) => createHash('sha256').update('x' + s).digest('hex');
function roster(rem: Array<{ by: DeviceIdentity; target: DeviceIdentity; last: string | null; backed: string[] }> = []) {
  const v = new RosterVerifier('first-admitted'); const l: SignedEntry[] = []; const push = (e: SignedEntry) => { v.add(e); l.push(e); };
  push(makeGenesisEntry(A, 'a', 't', 1)); ids.slice(1).forEach((d, i) => push(makeAddEntry(ids[i], { name: 'x', platform: 't', signKey: d.signKey, agreeKey: d.agreeKey }, seenForNextEntry(l, ids[i].deviceId), 2)));
  for (const r of rem) push(makeRemoveEntry(r.by, r.target.deviceId, seenForNextEntry(l, r.by.deviceId), 3, makeHeld({ [CH]: { lastEntry: r.last, backed: r.backed } })));
  return rosterView(v, l);
}
class Log {
  all: PE[] = []; n = 0;
  mk(who: DeviceIdentity, ne: NewEntry, seen: PE[] = []): PE {
    const e = makeEntry(who, CH, ne, seen.map((p) => Buffer.from(p.idHex, 'hex')), 100 + this.n++);
    const { entry, body } = readStored(encodeEntry(e)); const p: PE = { entry, idHex: entry.id.toString('hex'), seenHex: entry.seen.map((s) => s.toString('hex')), body }; this.all.push(p); return p;
  }
}
const claim = (w: DeviceIdentity, lines: number): NewEntry => ({ kind: 'claim', host: w.deviceId, ranHere: w.deviceId, head: { segment: 0, lines, hash: H('c' + lines) } });
const take = (w: DeviceIdentity, parent: PE[], at: number, reason: 'chip' | 'host-offline' | 'host-removed' | 'no-connection' = 'host-offline'): NewEntry => ({ kind: 'takeover', parent: parent.map((p) => p.idHex), to: w.deviceId, segment: 0, atLines: at, atHash: H('t' + at), reason, knowing: false });
const rel = (a: PE, b: PE, prefix: boolean): NewEntry => ({ kind: 'relation', a: a.idHex, b: b.idHex, prefix });
const live = (d: ReturnType<typeof decide>) => Object.values(d.versions).filter((v) => !v.tail);

it('D1 three devices take over the same host concurrently and every pair differs: three versions must survive', () => {
  const l = new Log(); const c = l.mk(A, claim(A, 4));
  const tb = l.mk(B, take(B, [c], 4), [c]); const tc = l.mk(C, take(C, [c], 4), [c]); const td = l.mk(D, take(D, [c], 4), [c]);
  l.mk(B, rel(tb, tc, false), [tb, tc]); l.mk(B, rel(tb, td, false), [tb, td, tc]); l.mk(B, rel(tc, td, false), [tc, td, tb]);
  const d = decide(CH, l.all, roster());
  console.log('D1 live versions:', live(d).length, live(d).map((v) => v.id.slice(0, 6) + ':' + String(v.host).slice(0, 4)).join(' '), 'hosts B/C/D =', hx(B).slice(0, 4), hx(C).slice(0, 4), hx(D).slice(0, 4));
  expect(live(d).length).toBe(3);
});

it('D2 version ids are stable: a late third fork must not change which hosts the OTHER two versions have, nor reuse an id', () => {
  const l = new Log(); const c = l.mk(A, claim(A, 4));
  const tb = l.mk(B, take(B, [c], 4), [c]); const tc = l.mk(C, take(C, [c], 4), [c]);
  l.mk(B, rel(tb, tc, false), [tb, tc]);
  const d1 = decide(CH, l.all, roster()); const ids1 = live(d1).map((v) => v.id).sort();
  const td = l.mk(D, take(D, [c], 4), [c]); l.mk(B, rel(tb, td, false), [tb, td, tc]); l.mk(B, rel(tc, td, false), [tc, td, tb]);
  const d2 = decide(CH, l.all, roster()); const ids2 = live(d2).map((v) => v.id);
  for (const id of ids1) expect(ids2).toContain(id);
});

it('D3 delete of the chat, then the other cluster arrives with a lower root: the deleted content must stay deleted and the unseen one must not vanish', () => {
  // two starters; A deletes what it saw; B's claim (never seen by A) arrives later.
  const l = new Log(); const ca = l.mk(A, claim(A, 4)); const cb = l.mk(B, claim(B, 4));
  const [lo, hi] = ca.idHex < cb.idHex ? [ca, cb] : [cb, ca]; const hiDev = hi === ca ? A : B;
  const s1 = [hi]; const del = l.mk(hiDev, { kind: 'deleted', version: null }, [hi]);
  const before = decide(CH, [hi, del], roster());
  l.mk(C, rel(lo, hi, false), [lo, hi, del]);
  const after = decide(CH, l.all, roster());
  console.log('D3 before: main deleted =', before.versions[before.main].deleted, '; after: versions', JSON.stringify(live(after).map((v) => ({ id: v.id.slice(0, 6), host: String(v.host).slice(0, 4), deleted: v.deleted, from: v.entry }))), 'hi host', hx(hiDev).slice(0, 4), 'lo host', hx(hiDev === A ? B : A).slice(0, 4));
  const hiVer = after.entryVersion[hi.idHex]; const loVer = after.entryVersion[lo.idHex];
  expect(after.versions[hiVer].deleted).toBe(true);   // what the deleter saw stays deleted
  expect(after.versions[loVer].deleted).toBe(false);  // what the deleter never saw is not deleted
  void s1;
});

it('D4 a removed device that was the host: the version has no host, anyone may take over, nobody is host by itself', () => {
  const l = new Log(); const c = l.mk(B, claim(B, 4));
  const r = roster([{ by: A, target: B, last: c.idHex, backed: [c.idHex] }]);
  const d = decide(CH, l.all, r); expect(d.versions[CH].host).toBeNull();
  const t = l.mk(C, take(C, [c], 4, 'host-removed'), [c]);
  const d2 = decide(CH, l.all, r); expect(d2.versions[CH].host).toBe(hx(C)); void t;
});

it('D5 removed device late entries: a late takeover by the removed device changes nothing', () => {
  const l = new Log(); const c = l.mk(A, claim(A, 4));
  const r = roster([{ by: A, target: B, last: null, backed: [] }]);
  const before = decide(CH, l.all, r);
  l.mk(B, take(B, [c], 4), [c]);
  const after = decide(CH, l.all, r);
  expect(after.versions[CH].host).toBe(hx(A)); expect(after.void.length).toBe(1); expect(after.control.host).toBe(before.control.host);
});

it('D6 host returning: A kept writing after B took over (finished reply); version is kept, never dropped, and A (old host) is told', () => {
  const l = new Log(); const c = l.mk(A, claim(A, 4)); const t = l.mk(B, take(B, [c], 4), [c]);
  l.mk(A, { kind: 'released', takeover: t.idHex, role: 'parent', owner: A.deviceId, segment: 0, tailLines: 3, tailHash: H('r'), lastReplyEndInTail: 3 }, [c]);
  const d = decide(CH, l.all, roster());
  expect(d.versions[CH].host).toBe(hx(B)); expect(live(d).length + Object.values(d.versions).filter((v) => v.tail).length).toBe(2);
  const rows = noticesFor(d, { self: hx(A), hostOnline: true, localLines: 7 }).map((x) => x.row);
  console.log('D6 rows for old host:', rows.join(','));
});

it('D8 the chat id follows the CURRENT winner id of two forks of one claim (rule 8 says versions are named by roots, never by the current winner)', () => {
  const l = new Log(); const c = l.mk(A, claim(A, 4));
  const tb = l.mk(B, take(B, [c], 4), [c]); const tc = l.mk(C, take(C, [c], 4), [c]);
  const r1 = l.mk(D, rel(tb, tc, false), [tb, tc]);
  const d1 = decide(CH, l.all, roster()); const mainHostBefore = d1.versions[CH].host;
  // device E now takes over the version whose host is NOT main (a normal 'Continue here' on that version), naming its tip
  const sideTip = mainHostBefore === hx(B) ? tc : tb; const mainTip = mainHostBefore === hx(B) ? tb : tc;
  const flipped: number[] = [];
  for (let at = 5; at < 40; at++) {
    const l2 = new Log(); l2.all = [...l.all]; l2.n = 100 + 50 + at;
    const te = l2.mk(E, take(E, [sideTip], at), [sideTip, r1]);
    const r2 = l2.mk(E, rel(te, mainTip, false), [te, mainTip, r1]); void r2;
    const d2 = decide(CH, l2.all, roster());
    if (d2.versions[CH].host !== mainHostBefore) flipped.push(at);
  }
  console.log('D8: main host before =', String(mainHostBefore).slice(0, 4), '; E taking over the OTHER fork flips which fork owns the chat id for', flipped.length, 'of 35 takeover variants');
  expect(flipped.length).toBe(0);
});

it('D9 a takeover that names a removed device\'s (void) takeover as parent: the chain still leads to its author, who is the host and owes no "lost-race"', () => {
  const l = new Log(); const c = l.mk(A, claim(A, 4));
  const tb = l.mk(B, take(B, [c], 4, 'chip'), [c]);
  const td = l.mk(C, take(C, [tb], 4, 'chip'), [tb]);      // C takes over, then is removed WITHOUT this entry in the cut-off
  const tb2 = l.mk(B, take(B, [td], 4, 'chip'), [td]);     // B (who saw C's takeover before the removal) takes it back
  l.mk(B, rel(tb, tb2, true), [tb2]);  // the duty of rule 5: the author of the longer copy settles the pair
  const r = roster([{ by: A, target: C, last: null, backed: [] }]);
  const d = decide(CH, l.all, r);
  const rows = noticesFor(d, { self: hx(B), hostOnline: true, localLines: 4 }).map((x) => x.row);
  console.log('D9 host =', d.versions[CH].host === hx(B) ? 'B (correct)' : d.versions[CH].host, '; B tails:', JSON.stringify(d.tails.filter((t) => t.owner === hx(B)).map((t) => ({ loser: t.loser, fate: t.fate }))), '; rows for B:', rows.join(',') || '-', '; void:', d.void.length);
  expect(d.versions[CH].host).toBe(hx(B));
  expect(rows).not.toContain('lost-race');
  expect(d.tails.filter((t) => t.owner === hx(B) && t.loser).length).toBe(0);
  void tb2;
});
