// Part 4: determinism and safety fuzz. 2-5 devices; copies = conversation symbols (+ visible "excluded" items); claims are SNAPSHOTS and copies may grow after;
// devices run the real relation duty (planRelation) on random partial views in random order; then every arrival order of the final entry set is decided.
import { describe, it, expect } from 'vitest';
import { Log, roster, DEVS, hexId, decide, planRelation, relatedPairs, convHeadOf, shuffled, rng, sha, CHAT, type ParsedEntry, type DeviceIdentity, type NewEntry } from './harness';

const SEED = sha('seed', CHAT);
interface Copy { dev: DeviceIdentity; conv: string[]; snap: number; noise: number; vis: string[] /* excluded-but-visible items (typed-while-busy, rename ...) at claim time */ }
const convAt = (c: Copy, k: number): string | null => { if (k > c.conv.length) return null; let h = SEED; for (let i = 0; i < k; i++) h = sha(h, c.conv[i]); return h; };
const claimOf = (c: Copy, ran: boolean): NewEntry => ({ kind: 'claim', host: c.dev.deviceId, ranHere: ran ? c.dev.deviceId : null, head: { segment: 0, lines: c.snap + c.noise + c.vis.length, hash: sha(SEED, c.conv.slice(0, c.snap).join(',') + '#' + c.noise + c.vis.join('+') + hexId(c.dev)) }, conv: convHeadOf({ conversationLines: c.snap, conversationHash: convAt(c, c.snap) as string, conversationChainStale: false }) });
const sig = (d: ReturnType<typeof decide>): string => JSON.stringify({ st: Object.fromEntries(Object.entries(d.status).sort()), rv: Object.fromEntries(Object.entries(d.relVoid).sort()), v: Object.values(d.versions).map((v) => [v.hostEntry, v.pending]).sort(), p: Object.values(d.versions).some((v) => v.pending) });
const RUNS = Number(process.env.COMBINE_FUZZ_RUNS ?? 3000);

async function history(seed: number, adversary: boolean) {
  const rnd = rng(seed * 7919 + 17); const n = 2 + Math.floor(rnd() * 4); const devs = DEVS.slice(0, n); const R = roster(devs);
  const trunk = Array.from({ length: 1 + Math.floor(rnd() * 8) }, (_, i) => `t${i}`); const tails = [['p0', 'p1', 'p2'], ['q0', 'q1', 'q2']];
  const copies: Copy[] = [];
  for (const dev of devs) {
    const cut = Math.floor(rnd() * (trunk.length + 1)); let conv = trunk.slice(0, cut);
    if (cut === trunk.length && rnd() < 0.4) conv = [...conv, ...tails[Math.floor(rnd() * 2)].slice(0, 1 + Math.floor(rnd() * 3))];
    if (conv.length === 0) continue;
    const vis = rnd() < 0.3 ? [`vis-${hexId(dev).slice(0, 4)}`] : [];
    copies.push({ dev, conv, snap: conv.length, noise: Math.floor(rnd() * 4), vis });
  }
  if (copies.length < 2) return null;
  const l = new Log(); const claims = new Map<string, Copy>();
  for (const c of copies) { const e = l.mk(c.dev, claimOf(c, rnd() < 0.3), []); claims.set(e.idHex, c); }
  // the copies keep growing after the claim (snapshot goes stale): continue the trunk, or diverge
  for (const c of copies) if (rnd() < 0.4) c.conv = [...c.conv, ...(rnd() < 0.5 ? trunk.slice(c.conv.length, c.conv.length + 2) : ['g' + hexId(c.dev).slice(0, 3)])];
  const advClaims: ParsedEntry[] = [];
  // random schedule: random device, random subset view; the duty runs on that view only
  for (let step = 0; step < 12; step++) {
    const c = copies[Math.floor(rnd() * copies.length)];
    const view = l.all.filter(() => rnd() < 0.85);
    const dec = decide(CHAT, view, R); const mv = dec.versions[dec.main];
    if (!mv?.pending || !mv.candidates) continue;
    const byId = new Map(view.map((e) => [e.idHex, e])); const have = relatedPairs(view); const cs = [...mv.candidates].sort();
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      if (have.has([cs[i], cs[j]].join('|'))) continue;
      const plan = await planRelation(byId.get(cs[i]) as ParsedEntry, byId.get(cs[j]) as ParsedEntry, hexId(c.dev), async (k) => convAt(c, k));
      if (plan.kind === 'write') l.mk(c.dev, { kind: 'relation', ...plan.relation }, 'all');
    }
  }
  // final sweep so every honest pair is covered
  for (let round = 0; round < 6; round++) for (const c of copies) {
    const dec = decide(CHAT, l.all, R); const mv = dec.versions[dec.main]; if (!mv?.pending || !mv.candidates) continue;
    const byId = new Map(l.all.map((e) => [e.idHex, e])); const have = relatedPairs(l.all); const cs = [...mv.candidates].sort();
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { if (have.has([cs[i], cs[j]].join('|'))) continue; const plan = await planRelation(byId.get(cs[i]) as ParsedEntry, byId.get(cs[j]) as ParsedEntry, hexId(c.dev), async (k) => convAt(c, k)); if (plan.kind === 'write') l.mk(c.dev, { kind: 'relation', ...plan.relation }); }
  }
  if (adversary) {
    const ids = [...claims.keys()];
    for (let k = 0; k < 1 + Math.floor(rnd() * 3); k++) {
      const who = devs[Math.floor(rnd() * devs.length)]; const a = ids[Math.floor(rnd() * ids.length)]; const b = ids[Math.floor(rnd() * ids.length)]; if (a === b) continue;
      l.mk(who, { kind: 'relation', a, b, prefix: rnd() < 0.5, ...(rnd() < 0.6 ? { basis: 'conversation' as const } : {}) });
    }
    void advClaims;
  }
  return { l, R, copies, claims };
}
const isPrefix = (x: string[], y: string[]): boolean => x.length <= y.length && x.every((s, i) => y[i] === s);

describe('fuzz', () => {
  it(`honest histories (${RUNS}): same verdict in every arrival order and duplicates; no absorbed claim is anything but a conversation prefix/equal of its winner at claim time; never throws`, async () => {
    let ran = 0, absorbed = 0, visHidden = 0, pending = 0, throwsN = 0;
    for (let s = 0; s < RUNS; s++) {
      const h = await history(s, false); if (!h) continue; ran++;
      let base: ReturnType<typeof decide>; try { base = decide(CHAT, h.l.all, h.R); } catch (e) { throwsN++; throw e; }
      if (Object.values(base.versions).some((v) => v.pending)) pending++;
      const ref = sig(base);
      for (let k = 0; k < 4; k++) expect(sig(decide(CHAT, shuffled([...h.l.all, ...h.l.all.filter((_, i) => (i + k + s) % 3 === 0)], s * 13 + k), h.R)), `seed ${s} order ${k}`).toBe(ref);
      for (const [loser, winner] of Object.entries(base.relVoid)) {
        absorbed++;
        const lc = h.claims.get(loser) as Copy; const wc = h.claims.get(winner) as Copy;
        expect(isPrefix(lc.conv.slice(0, lc.snap), wc.conv.slice(0, wc.snap)), `seed ${s}: absorbed copy is not a conversation prefix of its winner`).toBe(true);
        if (lc.vis.length && !wc.vis.includes(lc.vis[0])) visHidden++;
      }
    }
    console.log(`honest fuzz: ${ran} histories decided, ${absorbed} absorptions, ${pending} still pending (cannot-verify), ${throwsN} throws, ${visHidden} absorptions that hid a visible-but-unchained item`);
    expect(ran).toBeGreaterThan(RUNS * 0.8);
  });
  it(`adversarial histories (${RUNS}): forged relations by any member. Deterministic across orders always; counts how often a forged relation absorbs a copy that is NOT a prefix (expected: it can), and how often decide throws`, async () => {
    let ran = 0, wrongAbsorb = 0, thrown = 0, nondet = 0;
    for (let s = 0; s < RUNS; s++) {
      const h = await history(s + 100000, true); if (!h) continue; ran++;
      let ref: string;
      try { ref = sig(decide(CHAT, h.l.all, h.R)); } catch { thrown++; ref = 'THROW'; }
      for (let k = 0; k < 3; k++) { let v: string; try { v = sig(decide(CHAT, shuffled([...h.l.all, ...h.l.all], s * 7 + k), h.R)); } catch { v = 'THROW'; } if (v !== ref) nondet++; }
      if (ref !== 'THROW') { const base = decide(CHAT, h.l.all, h.R); for (const [loser, winner] of Object.entries(base.relVoid)) { const lc = h.claims.get(loser) as Copy; const wc = h.claims.get(winner) as Copy; if (!isPrefix(lc.conv.slice(0, lc.snap), wc.conv.slice(0, wc.snap))) { wrongAbsorb++; break; } } }
    }
    console.log(`adversarial fuzz: ${ran} histories; ${wrongAbsorb} had a wrong absorb (forged relation); ${thrown} made decide throw; ${nondet} order-dependent results`);
    expect(nondet).toBe(0);
  });
});
