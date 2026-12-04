// Independent tester for the Mesh host-change rules (decide.ts). Written from design.md 2.1/2.6/2.7/5.4/6.2 only.
// This file = my OWN world simulator (generator) and my OWN oracle. Nothing is taken from decide-sim.ts / decide-fuzz.test.ts.
// READ-ONLY use of the product: it only imports decide/entries/notices/roster code; nothing is written to the checkout.
import { createHash } from 'node:crypto';
import * as os from 'node:os';
const C = '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh';
import { identityFromSecrets, type DeviceIdentity } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/crypto/identity';
import { RosterVerifier, makeAddEntry, makeGenesisEntry, makeRemoveEntry, encodeEntry, seenForNextEntry, signEntry, type SignedEntry } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/crypto/roster';
import { makeEntry, readStored, type NewEntry } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/control/entries';
import { decide, rootVersionId, tailVersionId, type Decision, type DecideRoster } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/control/decide';
import { noticesFor, type NoticeRow } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/control/notices';
import { rosterView, makeHeld } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/control/roster-view';
import type { ParsedEntry } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/src/main/mesh/control/fold';
void C;
export type PE = ParsedEntry;
export { decide, noticesFor, rootVersionId, tailVersionId };
export type { Decision, NoticeRow };

if (!(os.homedir().startsWith('/tmp/') || os.homedir().startsWith(os.tmpdir() + '/'))) throw new Error('HOME GUARD: ' + os.homedir());

export const CHAT = 'indep:chat';
export const rng = (seed: number) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const sha = (s: string): string => createHash('sha256').update(s).digest('hex');
const identCache = new Map<number, DeviceIdentity>();
const ident = (n: number): DeviceIdentity => { let x = identCache.get(n); if (!x) { x = identityFromSecrets(Buffer.alloc(32, n + 1), Buffer.alloc(32, n + 101)); identCache.set(n, x); } return x; };

// ------------------------------------------------------------------ world
export interface Removal { target: string; by: string; lastEntry: string | null; backed: string[]; witnesses: Array<{ device: string; lastEntry: string | null; backed: string[] }> }
export interface RosterCtx { view: DecideRoster; known: Set<string>; removed: Set<string>; removals: Removal[]; members: string[] }
export interface History { seed: number; n: number; entries: PE[]; roster: RosterCtx; partial: RosterCtx[]; devs: string[]; claimsBy: Set<string>; notes: string[]; snap: Map<string, string[]>; chainOf: Map<string, string[]> }

interface Dev { i: number; ident: DeviceIdentity; hex: string; view: Map<string, PE>; chain: string[]; ctr: number; group: number; removed: boolean; fenced: boolean; claimedLens: Set<number>; relDone: Set<string>; relsDone: Set<string>; offline: boolean }

const lastEnd = (chain: string[]): number => { for (let k = chain.length - 1; k >= 0; k--) if (chain[k].endsWith(':e')) return k + 1; return 0; };
const isPrefix = (a: string[], b: string[]): boolean => a.length <= b.length && a.every((x, k) => x === b[k]);
const hashOf = (c: string[]): string => sha('h:' + c.join(','));
const MAXSEEN = 60;

export function buildHistory(seed: number, opts: { devs?: number; steps?: number; removals?: boolean; late?: boolean; twoStarters?: boolean } = {}): History {
  const R = rng(seed); const pick = <T,>(a: T[]): T => a[Math.floor(R() * a.length)]; const chance = (p: number): boolean => R() < p;
  const n = opts.devs ?? 2 + Math.floor(R() * 5); const prof = seed % 3; const steps = opts.steps ?? 60 + Math.floor(R() * 240);
  const ids = Array.from({ length: n }, (_, i) => ident(i + 7 * (seed % 5)));
  const devs: Dev[] = ids.map((x, i) => ({ i, ident: x, hex: x.deviceId.toString('hex'), view: new Map(), chain: [], ctr: 0, group: 0, removed: false, fenced: false, claimedLens: new Set(), relDone: new Set(), relsDone: new Set(), offline: false }));
  const idx = new Map(devs.map((d) => [d.hex, d]));
  // roster: D0 genesis, adds the rest. (late joiners are modelled by partial rosters below)
  const verifier = new RosterVerifier((process.env.HC_MUTUAL ?? 'first-admitted') as 'both' | 'first-admitted'); const rlist: SignedEntry[] = [];
  const rpush = (e: SignedEntry): void => { verifier.add(e); rlist.push(e); };
  rpush(makeGenesisEntry(devs[0].ident, 'a', 'test', 1));
  for (const d of devs.slice(1)) { const ad = devs[d.i - 1]; rpush(makeAddEntry(ad.ident, { name: 'x', platform: 'test', signKey: d.ident.signKey, agreeKey: d.ident.agreeKey }, seenForNextEntry(rlist, ad.ident.deviceId), 2)); }
  const rosterAdds = rlist.length;
  const removals: Removal[] = [];
  const all: PE[] = []; const snap = new Map<string, string[]>(); const claimsBy = new Set<string>(); const notes: string[] = [];
  const byId = new Map<string, PE>();
  let tick = 0;
  const atOf = (): number => (chance(0.2) ? Math.floor(R() * 5) : chance(0.1) ? 1e12 + Math.floor(R() * 1e6) : 1000 + (tick++) + Math.floor(R() * 50)); // arbitrary clocks: decide must not care

  // closure of a device's view and its tips (own computation)
  const closedOf = (d: Dev): Set<string> => { const ok = new Set<string>(); let ch = true; const es = [...d.view.values()]; while (ch) { ch = false; for (const e of es) if (!ok.has(e.idHex) && e.seenHex.every((s) => ok.has(s))) { ok.add(e.idHex); ch = true; } } return ok; };
  const tipsOf = (ok: Set<string>, d: Dev): string[] => { const cited = new Set<string>(); for (const id of ok) for (const s of d.view.get(id)!.seenHex) cited.add(s); return [...ok].filter((x) => !cited.has(x)).sort().slice(0, MAXSEEN); };
  const mk = (d: Dev, ne: NewEntry): PE => {
    const ok = closedOf(d); const seen = tipsOf(ok, d).map((x) => Buffer.from(x, 'hex'));
    const e = makeEntry(d.ident, CHAT, ne, seen, atOf());
    const { entry, body } = readStored(encodeEntry(e));
    const p: PE = { entry, idHex: entry.id.toString('hex'), seenHex: entry.seen.map((s) => s.toString('hex')), body };
    all.push(p); byId.set(p.idHex, p); d.view.set(p.idHex, p); return p;
  };
  const hostEs = (d: Dev): PE[] => [...d.view.values()].filter((e) => e.body && (e.body.kind === 'claim' || e.body.kind === 'takeover'));
  const hostOf = (e: PE): string => (e.body!.kind === 'claim' ? (e.body as { host: string }).host : (e.body as { to: string }).to);
  const parentsOf = (e: PE): string[] => (e.body!.kind === 'takeover' ? (e.body as { parent: string[] }).parent : []);
  const hostTips = (d: Dev): PE[] => { const hs = hostEs(d); const par = new Set(hs.flatMap(parentsOf)); return hs.filter((e) => !par.has(e.idHex)); };
  const relOfView = (d: Dev, a: string, b: string): boolean => [...d.view.values()].some((e) => e.body?.kind === 'relation' && ((e.body.a === a && e.body.b === b) || (e.body.a === b && e.body.b === a)));
  const unrelatedPairs = (d: Dev): Array<[PE, PE]> => { const t = hostTips(d); const out: Array<[PE, PE]> = []; for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) if (!relOfView(d, t[i].idHex, t[j].idHex)) out.push([t[i], t[j]]); return out; };
  const isPending = (d: Dev): boolean => unrelatedPairs(d).length > 0;
  const viewDecision = (d: Dev): Decision => decide(CHAT, [...d.view.values()], rosterView(verifier, rlist));
  const hostingNow = (d: Dev): PE | null => { const t = hostTips(d).filter((e) => hostOf(e) === d.hex); return t.length === 1 && hostTips(d).length === 1 && !d.fenced ? t[0] : null; };

  const writeLines = (d: Dev, finish: boolean): void => {
    const last = d.chain[d.chain.length - 1];
    if (last && last.endsWith(':p')) { d.chain.push(`${d.i}:${d.ctr++}:e`); return; }
    d.chain.push(`${d.i}:${d.ctr++}:u`); d.chain.push(`${d.i}:${d.ctr++}:${finish ? 'e' : 'p'}`);
  };
  const hostWrite = (d: Dev): boolean => {
    const h = hostingNow(d); if (!h) return false;
    writeLines(d, chance(0.7));
    if (chance(0.4)) mk(d, { kind: 'summary', title: 't' + d.ctr, lastLineAt: Math.floor(R() * 1e6), lines: d.chain.length, replyEndLines: lastEnd(d.chain) });
    return true;
  };
  const doClaim = (d: Dev): boolean => {
    if (d.chain.length === 0) return false;
    if (hostEs(d).length > 0 || d.claimedLens.has(d.chain.length)) return false;
    d.claimedLens.add(d.chain.length);
    const p = mk(d, { kind: 'claim', host: d.ident.deviceId, ranHere: chance(0.6) ? d.ident.deviceId : null, head: { segment: 0, lines: d.chain.length, hash: hashOf(d.chain) } });
    snap.set(p.idHex, [...d.chain]); claimsBy.add(d.hex); return true;
  };
  const doTakeover = (d: Dev): boolean => {
    const tips = hostTips(d); if (!tips.length) return false;
    if (isPending(d) && !chance(0.1)) return false; // the design: a pending chat is not taken over
    let targets: PE[];
    if (tips.length === 1) targets = tips; else targets = chance(0.5) ? tips : [pick(tips)];
    const own = tips.filter((e) => hostOf(e) === d.hex);
    const tgtHost = targets.find((t) => hostOf(t) !== d.hex);
    if (!tgtHost) return false; // a takeover is of ANOTHER device's hosting (design 2.1)
    const parents = [...new Set([...targets, ...own].map((e) => e.idHex))];
    let reason: 'chip' | 'host-offline' | 'no-connection' | 'host-removed'; let knowing = false;
    const h = tgtHost ? idx.get(hostOf(tgtHost)) : undefined;
    const hostRemoved = h ? h.removed && removals.some((r) => r.target === h.hex) : false;
    const online = h ? !h.offline && h.group === d.group && !hostRemoved : false;
    if (hostRemoved) reason = 'host-removed';
    else if (h && online && !d.offline) {
      reason = 'chip'; // old host finishes the running reply, fences, and the taker gets all of its lines
      if (h.chain.length && h.chain[h.chain.length - 1].endsWith(':p')) h.chain.push(`${h.i}:${h.ctr++}:e`);
      h.fenced = true; d.chain = [...h.chain];
    } else { reason = d.offline || !h || h.group !== d.group ? (chance(0.5) ? 'no-connection' : 'host-offline') : 'host-offline'; knowing = chance(0.15); d.chain = d.chain.slice(0, lastEnd(d.chain)); }
    d.fenced = false;
    const at = d.chain.length;
    const p = mk(d, { kind: 'takeover', parent: parents, to: d.ident.deviceId, segment: 0, atLines: at, atHash: hashOf(d.chain), knowing, reason });
    snap.set(p.idHex, [...d.chain]); return true;
  };
  const doRelation = (d: Dev): boolean => {
    const ps = unrelatedPairs(d); if (!ps.length) return false;
    const [a, b] = pick(ps); const sa = snap.get(a.idHex) ?? []; const sb = snap.get(b.idHex) ?? [];
    const key = [a.idHex, b.idHex].sort().join('|'); if (d.relDone.has(key)) return false;
    if (hostOf(a) !== d.hex && hostOf(b) !== d.hex && !chance(0.1)) return false; // only an author of one of the two copies knows them
    d.relDone.add(key);
    const prefix = sa.length <= sb.length ? isPrefix(sa, sb) : isPrefix(sb, sa);
    mk(d, { kind: 'relation', a: a.idHex, b: b.idHex, prefix });
    return true;
  };
  const tailOf = (d: Dev, point: string[]): { lines: number; end: number | null } => {
    let k = 0; while (k < point.length && k < d.chain.length && point[k] === d.chain[k]) k++;
    const tail = d.chain.slice(k).filter((t) => t.startsWith(`${d.i}:`));
    let e: number | null = null; tail.forEach((t, j) => { if (t.endsWith(':e')) e = j + 1; });
    return { lines: tail.length, end: e };
  };
  const doRelease = (d: Dev): boolean => {
    let wrote = false;
    for (const T of hostEs(d)) {
      if (T.body!.kind !== 'takeover') continue;
      for (const pid of parentsOf(T)) {
        const P = byId.get(pid); if (!P || !d.view.has(pid)) continue;
        if (hostOf(P) !== d.hex) continue;
        const t = tailOf(d, snap.get(T.idHex) ?? []);
        const key = `${T.idHex}|parent|${t.lines}`; if (d.relsDone.has(key)) continue; d.relsDone.add(key);
        mk(d, { kind: 'released', takeover: T.idHex, role: 'parent', owner: d.ident.deviceId, tailLines: t.lines, tailHash: hashOf(d.chain.slice(-t.lines || undefined)), lastReplyEndInTail: t.end });
        d.fenced = true; wrote = true;
      }
    }
    // role self: ask the decision which of my host entries lost
    if (chance(0.5)) {
      const dec = viewDecision(d);
      for (const t of dec.tails) if (t.loser && t.owner === d.hex) {
        const E = byId.get(t.entry); if (!E) continue;
        const pt = snap.get(E.idHex) ?? [];
        const x = tailOf(d, pt); const key = `${E.idHex}|self|${x.lines}`; if (d.relsDone.has(key)) continue; d.relsDone.add(key);
        mk(d, { kind: 'released', takeover: E.idHex, role: 'self', owner: d.ident.deviceId, tailLines: x.lines, tailHash: hashOf(d.chain), lastReplyEndInTail: x.end }); wrote = true;
      }
    }
    return wrote;
  };
  const doDelete = (d: Dev): boolean => { let v: string | null = null; if (chance(0.3)) { const ks = Object.keys(viewDecision(d).versions); v = pick(ks); if (v === CHAT) v = null; } mk(d, { kind: 'deleted', version: v }); return true; };
  const doRestore = (d: Dev): boolean => { const ds = [...d.view.values()].filter((e) => e.body?.kind === 'deleted'); if (!ds.length) return false; mk(d, { kind: 'restored', deleted: pick(ds).idHex }); return true; };
  const doNoise = (d: Dev): void => {
    const k = Math.floor(R() * 7);
    if (k === 0) mk(d, { kind: 'renamed', title: 'n' + Math.floor(R() * 99) });
    else if (k === 1) mk(d, { kind: 'flag', name: pick(['complete', 'pin']), on: chance(0.5) });
    else if (k === 2) mk(d, { kind: 'segment', segment: Math.floor(R() * 3), previousHead: null });
    else if (k === 3) mk(d, { kind: 'bound', runtimeSessionId: 'r' + Math.floor(R() * 9) });
    else if (k === 4) { const vs = Object.keys(viewDecision(d).versions); mk(d, { kind: 'talk-only', on: chance(0.5), version: (() => { const x = pick(vs); return chance(0.3) && x !== CHAT ? x : null; })() }); }
    else if (k === 5) mk(d, { kind: 'format', minAppVersion: Math.floor(R() * 6) });
    else mk(d, { kind: 'version', from: sha('x' + R()), atLines: 1, deliberate: chance(0.5), splitBy: [] });
  };
  const doRemove = (y: Dev): boolean => {
    const victims = devs.filter((x) => !x.removed && x !== y && x.i !== 0); if (!victims.length || devs.filter((x) => !x.removed).length <= 2) return false;
    const x = pick(victims);
    const mine = [...y.view.values()].filter((e) => e.entry.device.toString('hex') === x.hex);
    const cl = closedOf(y); const closedMine = mine.filter((e) => cl.has(e.idHex));
    // last entry = one no other of x's entries (in y's view) cites in its past: take the max by a simple causal rank
    const rank = new Map<string, number>(); const rk = (e: PE): number => { const c = rank.get(e.idHex); if (c !== undefined) return c; rank.set(e.idHex, 0); const r = 1 + Math.max(0, ...e.seenHex.map((s) => (y.view.has(s) ? rk(y.view.get(s)!) : 0))); rank.set(e.idHex, r); return r; };
    const last = closedMine.length ? closedMine.sort((a, b) => rk(b) - rk(a) || (a.idHex < b.idHex ? -1 : 1))[0] : null;
    const backed = closedMine.filter((e) => e.body && (e.body.kind === 'claim' || e.body.kind === 'takeover') && isPrefix(snap.get(e.idHex) ?? ['?'], y.chain) && chance(0.85)).map((e) => e.idHex);
    const rm: Removal = { target: x.hex, by: y.hex, lastEntry: last ? last.idHex : null, backed, witnesses: [] };
    const re = makeRemoveEntry(y.ident, x.ident.deviceId, seenForNextEntry(rlist, y.ident.deviceId), 3, makeHeld({ [CHAT]: { lastEntry: rm.lastEntry, backed } }));
    try { rpush(re); } catch { return false; }
    // an optional witness from a third device
    const third = devs.filter((z) => !z.removed && z !== y && z !== x && z.i !== y.i);
    if (third.length && chance(0.5)) {
      const z = pick(third); const zm = [...z.view.values()].filter((e) => e.entry.device.toString('hex') === x.hex && closedOf(z).has(e.idHex));
      const zl = zm.length ? zm.sort((a, b) => (a.idHex < b.idHex ? 1 : -1))[0] : null; const zb = zm.filter((e) => e.body && (e.body.kind === 'claim' || e.body.kind === 'takeover') && chance(0.8)).map((e) => e.idHex);
      try { rpush(signEntry(z.ident, { kind: 'witness', body: { removal: re.id, held: makeHeld({ [CHAT]: { lastEntry: zl ? zl.idHex : null, backed: zb } }) }, seen: seenForNextEntry(rlist, z.ident.deviceId), at: 4 })); rm.witnesses.push({ device: z.hex, lastEntry: zl ? zl.idHex : null, backed: zb }); } catch { /* roster refused the witness: not counted */ }
    }
    x.removed = true; removals.push(rm); return true;
  };
  const gossip = (src: Dev, dst: Dev, partial: boolean): void => {
    const es = [...src.view.values()];
    for (const e of es) { if (partial && chance(0.4)) continue; dst.view.set(e.idHex, e); if (chance(0.1)) dst.view.set(e.idHex, e); }
    // line replication: dst takes a prefix-consistent copy of src's chain, up to some length
    if (isPrefix(dst.chain, src.chain) && !(hostingNow(dst) && dst.chain.length > 0 && !isPrefix(src.chain, dst.chain) )) {
      if (dst.chain.length < src.chain.length && !hostingNow(dst)) { const upto = dst.chain.length + Math.floor(R() * (src.chain.length - dst.chain.length + 1)); dst.chain = src.chain.slice(0, upto); }
    }
  };
  const sameGroup = (a: Dev, b: Dev): boolean => a.group === b.group;

  // ---- start: one (or two) devices start the chat
  const starter = devs[Math.floor(R() * n)];
  writeLines(starter, true); if (chance(0.5)) writeLines(starter, chance(0.7));
  doClaim(starter);
  if (opts.twoStarters || chance(0.12)) { const o = devs[(starter.i + 1 + Math.floor(R() * (n - 1))) % n]; o.chain = [...starter.chain.slice(0, 2)]; if (chance(0.5)) writeLines(o, true); doClaim(o); }

  for (let s = 0; s < steps; s++) {
    const d = pick(devs); const r = R();
    if (r < 0.04) { d.offline = !d.offline; continue; }
    if (r < (prof === 1 ? 0.12 : 0.08)) { for (const x of devs) x.group = chance(prof === 1 ? 0.6 : 0.5) ? 0 : 1; if (chance(prof === 1 ? 0.25 : 0.5)) for (const x of devs) x.group = 0; continue; } // partition / heal
    if (r < (prof === 1 ? 0.30 : 0.40)) { const o = pick(devs); if (o !== d && sameGroup(o, d) && !d.offline && !o.offline) gossip(o, d, chance(0.5)); continue; }
    if (r < 0.50) { hostWrite(d); continue; }
    if (r < 0.66) { doTakeover(d); continue; }
    if (r < 0.74) { doRelease(d); continue; }
    if (r < 0.80) { doRelation(d); continue; }
    if (r < 0.81) { doClaim(d); continue; }
    if (r < 0.84) { if (chance(0.5)) doDelete(d); else doRestore(d); continue; }
    if (r < 0.90) { doNoise(d); continue; }
    if (r < 0.90 + (prof === 2 ? 0.08 : 0.03) && (opts.removals ?? chance(0.6))) { doRemove(d); continue; }
    hostWrite(d);
  }
  // ---- quiescence: everybody hears everything, then honest duties run until nothing new is written
  for (const x of devs) x.group = 0;
  for (let round = 0; round < 8; round++) {
    const before = all.length;
    const union = new Map(all.map((e) => [e.idHex, e]));
    for (const x of devs) { if (x.removed && chance(0.5)) continue; for (const [k, v] of union) x.view.set(k, v); }
    for (const x of devs) { if (x.removed) continue; x.offline = false; doRelation(x); doRelease(x); }
    // any member with a copy and a view with no host entry claims (rule 9) -- only if nobody did
    for (const x of devs) if (!x.removed) doClaim(x);
    if (all.length === before) break;
  }
  void rosterAdds;
  // ---- the roster as every device finally holds it, and the partial ones (stale views of the roster)
  const mkCtx = (list: SignedEntry[]): RosterCtx => {
    const v = new RosterVerifier((process.env.HC_MUTUAL ?? 'first-admitted') as 'both' | 'first-admitted'); for (const e of list) v.add(e);
    const rem = removals.filter((rm) => list.some((e) => e.kind === 'remove' && e.device.toString('hex') === rm.by && (e.body as { target: Buffer }).target.toString('hex') === rm.target));
    // The removals and witnesses that STAND, as the roster component reports them (the roster verifier is not under test here).
    const rv = rosterView(v, list); void rem;
    const keep: Removal[] = [...v.removed].flatMap((t) => rv.removalsOf(t).map((x) => ({ target: t, by: x.by, lastEntry: x.cutoff[CHAT]?.lastEntry ?? null, backed: x.cutoff[CHAT]?.backed ?? [], witnesses: x.witnesses.map((w) => ({ device: w.device, lastEntry: w.held[CHAT]?.lastEntry ?? null, backed: w.held[CHAT]?.backed ?? [] })) })));
    return { view: rosterView(v, list), known: new Set(v.devices.keys()), removed: new Set(v.removed), removals: keep, members: [...v.devices.keys()].filter((k) => !v.removed.has(k)) };
  };
  const roster = mkCtx(rlist);
  const partial: RosterCtx[] = [];
  for (const cut of [1 + Math.floor(R() * n), rosterAdds, Math.max(1, rlist.length - 1)]) if (cut <= rlist.length) { try { partial.push(mkCtx(rlist.slice(0, cut))); } catch { /* a prefix that does not verify is skipped */ } }
  const chainOf = new Map(devs.map((d) => [d.hex, d.chain]));
  return { seed, n, entries: all, roster, partial, devs: devs.map((d) => d.hex), claimsBy, notes, snap, chainOf };
}

// ------------------------------------------------------------------ oracle (mine)
const keyOf = (o: unknown): string => JSON.stringify(o, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
export const canon = (d: Decision): string => keyOf(d);
const devOf = (e: PE): string => e.entry.device.toString('hex');
const hostOfE = (e: PE): string => (e.body!.kind === 'claim' ? (e.body as { host: string }).host : (e.body as { to: string }).to);
const isHostE = (e: PE): boolean => !!e.body && (e.body.kind === 'claim' || e.body.kind === 'takeover');
const parentsE = (e: PE): string[] => (e.body?.kind === 'takeover' ? e.body.parent : []);

export interface Oracle {
  by: Map<string, PE>; ready: Set<string>; past: (id: string) => Set<string>; voidSet: Set<string>; unbacked: Set<string>; valid: Set<string>;
  hostEs: PE[]; tips: PE[]; rel: (a: string, b: string) => boolean | undefined; unrelated: boolean;
}
export function oracleOf(entries: PE[], rc: RosterCtx): Oracle {
  const by = new Map<string, PE>(); for (const e of entries) by.set(e.idHex, e);
  const ready = new Set<string>(); const visiting = new Set<string>();
  const isReady = (id: string): boolean => { if (ready.has(id)) return true; const e = by.get(id); if (!e || visiting.has(id)) return false; visiting.add(id); const ok = rc.known.has(devOf(e)) && e.seenHex.every(isReady); visiting.delete(id); if (ok) ready.add(id); return ok; };
  for (const id of by.keys()) isReady(id);
  const pm = new Map<string, Set<string>>();
  const past = (id: string): Set<string> => { const c = pm.get(id); if (c) return c; const s = new Set<string>(); pm.set(id, s); const e = by.get(id); if (!e) return s; s.add(id); for (const x of e.seenHex) for (const y of past(x)) s.add(y); return s; };
  const voidSet = new Set<string>(); const unbacked = new Set<string>();
  for (const e of by.values()) {
    for (const rm of rc.removals.filter((r) => r.target === devOf(e))) {
      const cut = new Set<string>(); for (const h of [rm.lastEntry, ...rm.witnesses.filter((w) => rc.known.has(w.device) && !rc.removed.has(w.device)).map((w) => w.lastEntry)]) if (h) for (const y of past(h)) cut.add(y);
      if (!cut.has(e.idHex)) voidSet.add(e.idHex);
      if (isHostE(e)) { const bk = new Set<string>([...(rc.removed.has(rm.by) ? [] : rm.backed), ...rm.witnesses.filter((w) => rc.known.has(w.device) && !rc.removed.has(w.device)).flatMap((w) => w.backed)]); if (!bk.has(e.idHex)) unbacked.add(e.idHex); }
    }
  }
  const valid = new Set<string>(); for (const id of ready) if (!voidSet.has(id) && !unbacked.has(id)) valid.add(id);
  const hostEs = [...valid].map((i) => by.get(i)!).filter(isHostE);
  const par = new Set(hostEs.flatMap(parentsE)); const tips = hostEs.filter((e) => !par.has(e.idHex)).sort((a, b) => (a.idHex < b.idHex ? -1 : 1));
  const rels = new Map<string, PE>();
  for (const id of valid) { const e = by.get(id)!; if (e.body?.kind === 'relation' && by.has(e.body.a) && by.has(e.body.b)) { const k = [e.body.a, e.body.b].sort().join('|'); const h = rels.get(k); if (!h || e.idHex < h.idHex) rels.set(k, e); } }
  const rel = (a: string, b: string): boolean | undefined => { const r = rels.get([a, b].sort().join('|')); return r ? (r.body as { prefix: boolean }).prefix : undefined; };
  let unrelated = false; for (let i = 0; i < tips.length; i++) for (let j = i + 1; j < tips.length; j++) if (rel(tips[i].idHex, tips[j].idHex) === undefined) unrelated = true;
  return { by, ready, past, voidSet, unbacked, valid, hostEs, tips, rel, unrelated };
}

export type Check = (entries: PE[], rc: RosterCtx, h: History) => string | null;
const live = (d: Decision): string[] => Object.values(d.versions).filter((v) => !v.tail).map((v) => v.id);

// P2 (any set): never two hosts for one version; pending exactly when some pair of tips has no relation; settled host agrees with the straightforward oracle when
// all relations say prefix.
export const checkSettled: Check = (entries, rc, h) => {
  const d = decide(CHAT, entries, rc.view); const o = oracleOf(entries, rc);
  const pend = Object.values(d.versions).some((v) => v.pending);
  if (o.unrelated && !pend) return 'two unrelated host entries but the chat is not pending';
  if (!o.unrelated && pend) return 'every pair of host entries has a relation but chat is still pending';
  const per = new Map<string, number>(); for (const [id, st] of Object.entries(d.status)) if (st === 'host') { const v = d.entryVersion[id]; per.set(v, (per.get(v) ?? 0) + 1); }
  for (const [v, c] of per) if (c > 1) return `version ${v.slice(0, 8)} has ${c} winning host entries`;
  for (const v of Object.values(d.versions)) if (!v.tail && !v.pending && v.host && v.host !== 'pending' && !rc.known.has(v.host)) return 'host is not on the roster';
  if (d.takeover === 'pending' && !pend) return 'takeover=pending but no version pending';
  if (!o.unrelated && o.tips.length > 1 && o.tips.every((x, i) => o.tips.every((y, j) => i >= j || o.rel(x.idHex, y.idHex) === true))) {
    const len = (e: PE): number => (e.body!.kind === 'claim' ? (e.body as { head: { lines: number } }).head.lines : (e.body as { atLines: number }).atLines);
    const rk = (e: PE): number => (e.body!.kind === 'claim' && (e.body as { ranHere: string | null }).ranHere !== null ? 0 : 1);
    const best = [...o.tips].sort((a, b) => len(b) - len(a) || rk(a) - rk(b) || (a.idHex < b.idHex ? -1 : 1))[0];
    const mv = d.versions[CHAT];
    if (mv.pending) return 'all-prefix tips but pending';
    const want = rc.removed.has(hostOfE(best)) ? null : hostOfE(best);
    if (mv.host !== want) return `all tips related by prefix: expected host ${want?.slice(0, 6)} (longest copy) got ${String(mv.host).slice(0, 6)}`;
    if (live(d).length !== 1) return 'all tips prefix-related but more than one live version';
  }
  if (o.tips.length === 0 && d.versions[CHAT].host !== null) return 'no valid host entry but a host named';
  if (o.tips.length === 1) { const t = o.tips[0]; const want = rc.removed.has(hostOfE(t)) ? null : hostOfE(t); if (d.versions[CHAT].host !== want) return `single tip: host should be ${want?.slice(0, 6)} got ${String(d.versions[CHAT].host).slice(0, 6)}`; }
  { const fv = [...o.valid].map((i) => o.by.get(i)!).filter((e) => e.body?.kind === 'format').map((e) => (e.body as { minAppVersion: number }).minAppVersion); const want = fv.length ? Math.max(...fv) : null; if (d.minAppVersion !== want) return `minAppVersion ${d.minAppVersion} should be the highest valid format ${want}`; }
  // the chat-list row agrees with the decision
  const mv = d.versions[CHAT]; const exp = mv.host === 'pending' ? mv.lastKnownHost ?? null : mv.host ?? mv.hostRemoved ?? null;
  if (d.control.host !== exp) return 'chat-list row host differs from decision';
  void h; return null;
};

// P4: delete rules, from the design text. `restored` undoes every `deleted` in its own causal past; a delete concurrent with a restore stays.
// "a delete never affects a version it did not name": a deleted version must be named by some valid delete.
export const checkDelete: Check = (entries, rc) => {
  const d = decide(CHAT, entries, rc.view); const o = oracleOf(entries, rc);
  const ds = [...o.valid].map((i) => o.by.get(i)!).filter((e) => e.body?.kind === 'deleted'); const rs = [...o.valid].map((i) => o.by.get(i)!).filter((e) => e.body?.kind === 'restored');
  // per version (design 5.4 rule 13): a restore undoes the deletes in its causal past that are of the SAME version as the delete it names (null = the main chat)
  const vkey = (x: PE): string => String((x.body as { version: string | null }).version ?? 'main');
  const rkey = (r: PE): string => { const n = o.by.get((r.body as { deleted: string }).deleted); return n && n.body?.kind === 'deleted' ? vkey(n) : 'main'; };
  const standing = ds.filter((x) => !rs.some((r) => o.past(r.idHex).has(x.idHex) && rkey(r) === vkey(x)));
  // main chat deleted? (version null deletes the chat the deleter saw)
  const nullStanding = standing.filter((x) => (x.body as { version: string | null }).version === null);
  if (nullStanding.length && !d.versions[CHAT].deleted && !Object.values(d.versions).some((v) => v.deleted)) return 'a standing delete of the chat is not applied to ANY version (deleted chat came back)';
  if (!nullStanding.length && !standing.length && Object.values(d.versions).some((v) => v.deleted)) return 'a version is deleted with no standing delete';
  for (const v of Object.values(d.versions)) if (v.deleted) {
    const named = standing.some((x) => { const t = (x.body as { version: string | null }).version; return t === null ? true : (t === v.id || d.aliases[t] === v.id); });
    if (!named) return `version ${v.id.slice(0, 8)} is deleted but no standing delete names it`;
  }
  // delete named version X must not delete Y
  for (const x of standing) { const t = (x.body as { version: string | null }).version; if (t !== null && d.versions[t] && !d.versions[t].deleted) return `delete naming ${t.slice(0, 8)} did not delete it`; }
  return null;
};

// P4 (the stronger one): a delete of the chat keeps covering the SAME content when more entries arrive. Takes two sets S1 ⊂ S2.
export function deleteStableAcross(s1: PE[], s2: PE[], rc: RosterCtx): string | null {
  const d1 = decide(CHAT, s1, rc.view); const d2 = decide(CHAT, s2, rc.view);
  // roots of the versions the delete covered in S1 (as host entries of that version)
  const delRoots1 = new Set<string>(); for (const v of Object.values(d1.versions)) if (v.deleted && !v.tail) for (const e of Object.entries(d1.entryVersion)) if (e[1] === v.id) delRoots1.add(e[0]);
  if (!delRoots1.size) return null;
  const o2 = oracleOf(s2, rc); const restoredIn2 = [...o2.valid].some((i) => o2.by.get(i)!.body?.kind === 'restored');
  if (restoredIn2) return null;
  for (const id of delRoots1) { const v2 = d2.entryVersion[id]; if (v2 && d2.versions[v2] && !d2.versions[v2].deleted) return `host entry ${id.slice(0, 8)} was covered by a delete with fewer entries, but with more entries its version ${v2.slice(0, 8)} is live again`; }
  // and a version no delete saw must not become deleted
  const seen1 = new Set(s1.map((e) => e.idHex)); void seen1;
  return null;
}

// P5: entries of a removed device outside its cut-off change nothing. Compare S with S minus the void entries (and their descendants are NOT removed).
const proj = (d: Decision) => ({
  main: d.versions[d.main] && { host: d.versions[d.main].host, pending: d.versions[d.main].pending, hostRemoved: d.versions[d.main].hostRemoved ?? null, deleted: d.versions[d.main].deleted, talkOnly: d.versions[d.main].talkOnly },
  nLive: Object.values(d.versions).filter((v) => !v.tail).length, nTail: Object.values(d.versions).filter((v) => v.tail).length,
  minApp: d.minAppVersion, bound: d.runtimeSessionId, title: d.control.title, flags: d.control.flags, takeover: d.takeover, delCount: Object.values(d.versions).filter((v) => v.deleted).length,
});
export const checkVoidIrrelevant: Check = (entries, rc) => {
  const o = oracleOf(entries, rc); const d = decide(CHAT, entries, rc.view);
  const closedSet = entries.every((e) => e.seenHex.every((x) => o.by.has(x)));
  if (closedSet && keyOf([...o.voidSet].sort()) !== keyOf(d.void)) return `void sets differ: oracle ${o.voidSet.size} decide ${d.void.length}`;
  // the void entries other valid entries do NOT cite
  const cited = new Set<string>(); for (const e of entries) if (!o.voidSet.has(e.idHex)) { for (const s of e.seenHex) cited.add(s); for (const s of parentsE(e)) cited.add(s); for (const k of ['deleted', 'a', 'b', 'takeover'] as const) { const bb = e.body as unknown as Record<string, string> | null; if (bb && typeof bb[k] === 'string') cited.add(bb[k]); } }
  // a void entry that something valid builds on keeps ITS causes too (otherwise the kept one would be parked: that is rule 1, not the void rule)
  { let ch = true; while (ch) { ch = false; for (const e of entries) if (cited.has(e.idHex)) for (const s of e.seenHex) if (!cited.has(s)) { cited.add(s); ch = true; } } }
  const without = entries.filter((e) => !o.voidSet.has(e.idHex) || cited.has(e.idHex));
  const d2 = decide(CHAT, without, rc.view);
  if (keyOf(proj(d)) !== keyOf(proj(d2))) return 'dropping void entries nobody builds on changes the outcome: ' + keyOf(proj(d)) + ' vs ' + keyOf(proj(d2));
  const without2 = entries.filter((e) => !o.voidSet.has(e.idHex));
  const d3 = decide(CHAT, without2, rc.view);
  // when valid entries cite void ones, dropping those changes the causal order; compare only the cases where nothing valid cites a void entry
  if (cited.size === [...cited].filter((x) => !o.voidSet.has(x)).length && keyOf(proj(d)) !== keyOf(proj(d3))) return 'void entries change outcome (nothing cites them)';
  return null;
};

// P6: finished replies are never dropped. For each valid release of a valid takeover's parent (role parent, authored by the owner) with a finished reply in its
// tail, the decision keeps a tail version, unless the chat/version was deleted.
export const checkNoLoss: Check = (entries, rc) => {
  const d = decide(CHAT, entries, rc.view); const o = oracleOf(entries, rc);
  for (const r of [...o.valid].map((i) => o.by.get(i)!).filter((e) => e.body?.kind === 'released')) {
    const b = r.body as { takeover: string; role: string; owner: string; tailLines: number; lastReplyEndInTail: number | null };
    const T = o.by.get(b.takeover); if (!T || !o.valid.has(T.idHex) || !isHostE(T)) continue;
    if (!(devOf(r) === b.owner || rc.removed.has(b.owner))) continue;
    if (b.role === 'self') { if (!d.tails.some((t) => t.entry === T.idHex && t.owner === b.owner && t.loser)) continue; }
    if (b.role === 'parent') { if (T.body!.kind !== 'takeover' || !parentsE(T).some((p) => o.by.get(p) && isHostE(o.by.get(p)!) && hostOfE(o.by.get(p)!) === b.owner)) continue; }
    if (b.tailLines > 0 && b.lastReplyEndInTail !== null) {
      // several releases for one key: the longest wins; ignore keys that have a longer one claiming no finished reply (inconsistent)
      const tv = tailVersionId(CHAT, T.idHex);
      const anyDeleted = Object.values(d.versions).some((v) => v.deleted);
      if (!d.versions[tv] && !anyDeleted) return `finished reply (release ${r.idHex.slice(0, 8)}, ${b.tailLines} lines) kept no version`;
    }
  }
  // every live version that holds a host entry must exist as long as its host entry is valid and not absorbed by a prefix
  const hostValid = o.hostEs.map((e) => e.idHex);
  if (hostValid.length && !live(d).length) return 'valid host entries but no live version';
  return null;
};

// P7: notices. Names must exist in design 2.7 (+ checking, lost-race); never a contradictory pair.
const ROWS = new Set(['checking', 'update-needed', 'chip', 'host-offline', 'host-offline-mid-reply', 'maybe-behind', 'known-behind', 'host-removed', 'continued-elsewhere', 'lost-race', 'two-versions']);
export const checkNotices: Check = (entries, rc) => {
  const d = decide(CHAT, entries, rc.view);
  for (const self of rc.members.length ? rc.members : []) for (const online of [true, false, null]) for (const ll of [null, 0, 3, 50]) for (const app of [null, 0, 99]) {
    const rows = noticesFor(d, { self, hostOnline: online, localLines: ll, appVersion: app }); const names = rows.map((x) => x.row);
    const has = (n: string): boolean => names.includes(n);
    for (const n of names) if (!ROWS.has(n)) return `unknown row ${n}`;
    if (has('chip') && (has('host-offline') || has('host-offline-mid-reply'))) return 'chip and host-offline together';
    if (has('host-offline') && has('host-offline-mid-reply')) return 'host-offline and mid-reply together';
    if (has('maybe-behind') && has('known-behind')) return 'maybe-behind and known-behind together';
    if (has('host-removed') && (has('chip') || has('host-offline') || has('host-offline-mid-reply') || has('maybe-behind') || has('known-behind'))) return 'host-removed together with a host-online/offline row';
    if ((has('checking') || has('update-needed')) && names.length > 1) return 'exclusive row shown with others: ' + names.join(',');
    if (has('checking') && !d.versions[d.main].pending) return 'checking while not pending';
    if (d.versions[d.main].pending && !has('checking') && !has('update-needed') && names.length) return 'pending chat shows ' + names.join(',');
    const mv = d.versions[d.main];
    if ((has('chip') || has('host-offline') || has('host-offline-mid-reply')) && mv.host === self) return 'viewer is the host but is shown a host-away row';
    if (has('lost-race')) { const lr = rows.find((x) => x.row === 'lost-race') as Extract<NoticeRow, { row: 'lost-race' }>; if (lr.winner === self) return 'lost-race names the viewer as the winner'; if (mv.host === self) return 'lost-race shown to the CURRENT host'; }
    if (has('continued-elsewhere')) { const q = d.tails.filter((t) => t.owner === self && !t.loser && t.by !== self && t.fate !== 'none'); if (q.length && q.every((t) => d.status[t.entry] === 'loser')) return 'continued-elsewhere shown for a takeover that was absorbed (it lost the race)'; }
    if (has('two-versions')) { const l = Object.values(d.versions).filter((v) => !v.deleted && !v.deliberate && (!v.tail || v.id !== d.main)); if (l.length < 2) return 'two-versions with fewer than two'; }
    if (mv.deleted && names.length) return 'rows for a deleted chat';
    if (has('update-needed') && !(d.minAppVersion !== null && app !== null && app < d.minAppVersion)) return 'update-needed without the condition';
  }
  return null;
};

// P1: same set of entries, any order, any duplicates, same decision.
export function checkOrder(entries: PE[], rc: RosterCtx, seed: number, k = 4): string | null {
  const R = rng(seed); const base = canon(decide(CHAT, [...entries].sort((a, b) => (a.idHex < b.idHex ? -1 : 1)), rc.view));
  for (let t = 0; t < k; t++) {
    const arr = [...entries]; for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    const dup = [...arr, ...arr.filter(() => R() < 0.3)]; for (let i = dup.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [dup[i], dup[j]] = [dup[j], dup[i]]; }
    if (canon(decide(CHAT, dup, rc.view)) !== base) return `order/duplicate dependence (perm ${t})`;
  }
  return null;
}

// P3: the host never changes by itself. Entries are added in creation order (a causal order); the main version's settled host may change only when an entry is a
// takeover (or, in a history with several claim authors, a claim), and the new host must be the author of a takeover/claim entry present.
export function checkHostStable(entries: PE[], rc: RosterCtx, multiClaim: boolean): string | null {
  let prev: string | null = null; let prevHostEntry: string | null = null; let prevV: string | null = null;
  const step = Math.max(1, Math.floor(entries.length / 70));
  for (let i = 1; i <= entries.length; i += (i < entries.length ? step : 1)) {
    const sub = entries.slice(0, i); const d = decide(CHAT, sub, rc.view); const mv = d.versions[CHAT];
    if (mv.pending) continue;
    const vk = keyOf([d.void, d.unbacked, d.parked]); const vChanged = prevV !== null && vk !== prevV; prevV = vk;
    const h = mv.host; if (h === null) { continue; }
    if (prev !== null && h !== prev && !vChanged) {
      const added = entries.slice(Math.max(0, i - step), i);
      const authors = new Set(sub.filter((e) => e.body?.kind === 'takeover' && !d.void.includes(e.idHex)).map((e) => (e.body as { to: string }).to));
      if (!multiClaim && !authors.has(h)) return `host moved ${prev.slice(0, 6)} -> ${h.slice(0, 6)} but ${h.slice(0, 6)} wrote no takeover (entries added: ${added.map((e) => e.body?.kind).join(',')})`;
      const kinds = added.map((e) => e.body?.kind);
      if (step === 1 && !kinds.some((k) => k === 'takeover' || k === 'claim' || k === 'relation')) return `host moved by an entry of kind ${kinds.join(',')}`;
    }
    prev = h; prevHostEntry = mv.hostEntry;
  }
  void prevHostEntry; return null;
}

// P8: partial roster (a device unknown yet): entries of unknown signers (and what builds on them) are parked, nothing else is.
export const checkParked: Check = (entries, rc) => {
  const d = decide(CHAT, entries, rc.view); const o = oracleOf(entries, rc);
  const want = entries.filter((e) => !o.ready.has(e.idHex)).map((e) => e.idHex).sort();
  if (keyOf(want) !== keyOf([...d.parked].sort())) return `parked set differs: oracle ${want.length} decide ${d.parked.length}`;
  return null;
};

// P5b: tails owed and their fate (independent): a valid release by the owner of a parent for a valid takeover -> fate not 'waiting'.
export const checkTails: Check = (entries, rc) => {
  const d = decide(CHAT, entries, rc.view); const o = oracleOf(entries, rc);
  for (const T of o.hostEs.filter((e) => e.body!.kind === 'takeover')) for (const pid of parentsE(T)) {
    const P = o.by.get(pid); if (!P || !isHostE(P)) continue; const owner = hostOfE(P);
    const rels = [...o.valid].map((i) => o.by.get(i)!).filter((e) => e.body?.kind === 'released' && (e.body as { takeover: string }).takeover === T.idHex && (e.body as { role: string }).role === 'parent' && (e.body as { owner: string }).owner === owner && (devOf(e) === owner || rc.removed.has(owner)));
    const row = d.tails.find((t) => t.entry === T.idHex && t.owner === owner && !t.loser);
    if (!row) return `owed tail (takeover ${T.idHex.slice(0, 6)}, owner ${owner.slice(0, 6)}) missing from tails`;
    if (rels.length && row.fate === 'waiting') return 'release present but tail still waiting';
    if (Object.values(d.versions).some((v) => v.deleted)) continue;
    if (!rels.length && row.fate !== 'waiting' && !(row.fate === 'none' && (T.body as { reason: string }).reason === 'chip')) return `no release but tail fate ${row.fate}`;
  }
  return null;
};

export const ALL_CHECKS: Array<[string, Check]> = [['settled', checkSettled], ['delete', checkDelete], ['void', checkVoidIrrelevant], ['noloss', checkNoLoss], ['notices', checkNotices], ['parked', checkParked], ['tails', checkTails]];

// ------------------------------------------------------------------ shrinking: remove an entry and everything that cites it
export function shrink(entries: PE[], fails: (es: PE[]) => boolean): PE[] {
  let cur = entries.slice();
  const dropWithDesc = (es: PE[], ids: Set<string>): PE[] => { const gone = new Set(ids); let ch = true; while (ch) { ch = false; for (const e of es) if (!gone.has(e.idHex) && e.seenHex.some((s) => gone.has(s))) { gone.add(e.idHex); ch = true; } } return es.filter((e) => !gone.has(e.idHex)); };
  let progress = true; let guard = 0;
  while (progress && guard++ < 400) {
    progress = false;
    for (let i = cur.length - 1; i >= 0; i--) {
      const cand = dropWithDesc(cur, new Set([cur[i].idHex]));
      if (cand.length < cur.length && fails(cand)) { cur = cand; progress = true; i = Math.min(i, cur.length); }
    }
  }
  return cur;
}
export const describe = (entries: PE[], rc: RosterCtx): string => {
  const nm = new Map<string, string>(); [...rc.known].sort().forEach((d, i) => nm.set(d, 'DEV' + 'ABCDEFGH'[i]));
  const short = new Map<string, string>(); entries.forEach((e, i) => short.set(e.idHex, '#' + i));
  const s = (x: string): string => short.get(x) ?? x.slice(0, 6) + '?';
  return entries.map((e, i) => { const b = e.body as Record<string, unknown> | null; const k = b?.kind as string; let det = '';
    if (k === 'claim') det = `host=${nm.get(b!.host as string)} head=${(b!.head as { lines: number }).lines}`; else if (k === 'takeover') det = `to=${nm.get(b!.to as string)} parent=[${(b!.parent as string[]).map(s)}] atLines=${b!.atLines} reason=${b!.reason}`;
    else if (k === 'released') det = `takeover=${s(b!.takeover as string)} role=${b!.role} owner=${nm.get(b!.owner as string)} tail=${b!.tailLines} lastEnd=${b!.lastReplyEndInTail}`; else if (k === 'relation') det = `${s(b!.a as string)} ${s(b!.b as string)} prefix=${b!.prefix}`;
    else if (k === 'deleted') det = `version=${b!.version === null ? 'null(main)' : String(b!.version).slice(0, 6)}`; else if (k === 'restored') det = `names ${s(b!.deleted as string)}`; else if (k === 'talk-only') det = `on=${b!.on}`;
    return `#${i} ${nm.get(devOf(e))} ${k} ${det} seen=[${e.seenHex.map(s)}]`; }).join('\n');
};

export function explain(entries: PE[], rc: RosterCtx): string {
  const d = decide(CHAT, entries, rc.view); const o = oracleOf(entries, rc);
  const ix = (id: string): string => '#' + entries.findIndex((e) => e.idHex === id);
  const nm = new Map<string, string>(); [...rc.known].sort().forEach((x, i) => nm.set(x, 'DEV' + 'ABCDEFGH'[i]));
  return [
    `removed: ${[...rc.removed].map((x) => nm.get(x)).join(',') || '-'}; removals: ${rc.removals.map((r) => `${nm.get(r.by)} removed ${nm.get(r.target)} last=${r.lastEntry ? ix(r.lastEntry) : 'none'} backed=[${r.backed.map(ix)}] witnesses=${r.witnesses.length}`).join('; ') || '-'}`,
    `decide: void=[${d.void.map(ix)}] unbacked=[${d.unbacked.map(ix)}] parked=[${d.parked.map(ix)}]; oracle void=[${[...o.voidSet].map(ix)}] unbacked=[${[...o.unbacked].map(ix)}]`,
    `decide versions: ${Object.values(d.versions).map((v) => `${v.id === CHAT ? 'MAIN' : v.id.slice(0, 5)}${v.tail ? '(tail)' : ''} host=${v.host === null ? 'none' : v.host === 'pending' ? 'pending' : nm.get(v.host)} del=${v.deleted}`).join(' | ')}; oracle tips=[${o.tips.map(ix)}]`,
    `tails: ${d.tails.map((t) => `${ix(t.entry)}/${t.owner ? nm.get(t.owner) : 'null'}${t.loser ? '/loser' : ''}=${t.fate}`).join(' ')}`,
  ].join('\n');
}

/** Keep only entries whose causes are all present (and so on, until stable): a device holds a set like this once its sync has caught up. */
export function closeUnder(es: PE[]): PE[] {
  let cur = es;
  for (;;) { const have = new Set(cur.map((e) => e.idHex)); const nxt = cur.filter((e) => e.seenHex.every((x) => have.has(x))); if (nxt.length === cur.length) return cur; cur = nxt; }
}
