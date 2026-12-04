// Work on hostile / long entry sets (a paired device may order and forge, not flood; this still measures how far honest growth goes).
import { it } from 'vitest';
import { createHash } from 'node:crypto';
import { identityFromSecrets } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/crypto/identity';
import { RosterVerifier, makeAddEntry, makeGenesisEntry, encodeEntry, seenForNextEntry, type SignedEntry } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/crypto/roster';
import { makeEntry, readStored, type NewEntry } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/control/entries';
import { rosterView } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/control/roster-view';
import { decide, type PE } from './hc';
const CH = 'scale:chat'; const ids = [1, 2, 3].map((n) => identityFromSecrets(Buffer.alloc(32, n + 60), Buffer.alloc(32, n + 110)));
const v = new RosterVerifier('first-admitted'); const rl: SignedEntry[] = []; const rp = (e: SignedEntry) => { v.add(e); rl.push(e); };
rp(makeGenesisEntry(ids[0], 'a', 't', 1)); ids.slice(1).forEach((d, i) => rp(makeAddEntry(ids[i], { name: 'x', platform: 't', signKey: d.signKey, agreeKey: d.agreeKey }, seenForNextEntry(rl, ids[i].deviceId), 2)));
const view = rosterView(v, rl);
const H = (s: string) => createHash('sha256').update(s).digest('hex');
const mkE = (who: number, ne: NewEntry, seen: PE[], n: number): PE => { const e = makeEntry(ids[who], CH, ne, seen.map((p) => Buffer.from(p.idHex, 'hex')), n); const { entry, body } = readStored(encodeEntry(e)); return { entry, idHex: entry.id.toString('hex'), seenHex: entry.seen.map((s) => s.toString('hex')), body }; };
const time = (label: string, f: () => unknown): void => { const m0 = process.memoryUsage().heapUsed; const t = performance.now(); let res = 'ok'; try { f(); } catch (e) { res = 'THROW ' + String((e as Error).message).slice(0, 80); } console.log(`SCALE ${label}: ${Math.round(performance.now() - t)} ms, heap +${Math.round((process.memoryUsage().heapUsed - m0) / 1e6)} MB, ${res}`); };
it('chain of summaries (the busiest honest case: one entry per finished reply)', () => {
  for (const N of [1000, 4000, 12000]) { const es: PE[] = []; let prev: PE[] = []; for (let i = 0; i < N; i++) { const e = i === 0 ? mkE(0, { kind: 'claim', host: ids[0].deviceId, ranHere: ids[0].deviceId, head: { segment: 0, lines: 2, hash: H('c') } }, [], 1) : mkE(0, { kind: 'summary', lastLineAt: i, lines: i, replyEndLines: i }, prev, 1 + i); es.push(e); prev = [e]; } time(`decide, ${N} summaries in a line`, () => decide(CH, es, view)); }
}, 600_000);
it('chain of takeovers (deep parent links): stack depth', () => {
  for (const N of [300, 1500, 5000, 12000]) { const es: PE[] = []; const c = mkE(0, { kind: 'claim', host: ids[0].deviceId, ranHere: null, head: { segment: 0, lines: 2, hash: H('c') } }, [], 1); es.push(c); let prev = c;
    for (let i = 0; i < N; i++) { const w = (i + 1) % 2 ? 1 : 2; const t = mkE(w, { kind: 'takeover', parent: [prev.idHex], to: ids[w].deviceId, segment: 0, atLines: 2, atHash: H('t'), knowing: false, reason: 'chip' }, [prev], 2 + i); es.push(t); prev = t; }
    time(`decide, ${N} takeovers in a chain`, () => decide(CH, es, view)); }
}, 600_000);
it('many concurrent tips needing pairwise relations', () => {
  for (const M of [8, 16, 30]) { const c = mkE(0, { kind: 'claim', host: ids[0].deviceId, ranHere: null, head: { segment: 0, lines: 2, hash: H('c') } }, [], 1); const es: PE[] = [c]; const tips: PE[] = [];
    for (let i = 0; i < M; i++) { const w = 1 + (i % 2); const t = mkE(w, { kind: 'takeover', parent: [c.idHex], to: ids[w].deviceId, segment: 0, atLines: 2 + i, atHash: H('t' + i), knowing: false, reason: 'host-offline' }, [c], 2 + i); tips.push(t); es.push(t); }
    let k = 100; for (let i = 0; i < M; i++) for (let j = i + 1; j < M; j++) es.push(mkE(0, { kind: 'relation', a: tips[i].idHex, b: tips[j].idHex, prefix: false }, [tips[i], tips[j]], k++));
    time(`decide, ${M} concurrent forks all 'differ' (${es.length} entries)`, () => { const d = decide(CH, es, view); console.log('   live versions', Object.values(d.versions).filter((x) => !x.tail).length, 'expected', M); }); }
}, 600_000);
