// Randomized search for the one unacceptable outcome: after ANY step, a viewer lists a set of copies such that a copy it holds (but does not list) has a COUNTED line no listed copy holds.
// Real HostChange duties + planRelation + decide + chat-read over in-memory copies. Modes add event kinds so each violation is attributable.
//   honest   : append, divergence, deny-listed noise, partial syncs, duties in any order, restarts, takeovers
//   rewrite  : + the app starts a new generation of a device's file (chat-feed nextGeneration)
//   rollback : + a device's own copy is truncated (restore from backup), no refill
//   forge    : honest + ONLY forged claims/relations (no rewrite, no rollback)
//   hostile  : + a paired device writes forged claims (any count/hash, copies of others' hashes) and forged relations (any basis)
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const out = (m: string): void => { fs.appendFileSync(process.env.FUZZ_OUT ?? '/dev/null', m + '\n'); };
import { SimNet, SimDev, hiddenOnly, claimBody, CHAT, type NewEntry } from './kit';
import { rng } from './harness';
import { L } from './lines';

const STATS = { removedCopies: 0, removedCopyHidden: 0, removedCopyListed: 0, removes: 0, repairs: 0, unsent: 0 };
const RUNS = Number(process.env.FUZZ_RUNS ?? 1500);
type Mode = 'honest' | 'hostile';
const REMOVE = process.env.FUZZ_REMOVE !== '0';

function tokens() {
  const cache = new Map<string, Buffer>();
  const make = (t: string): Buffer => {
    let b = cache.get(t); if (b) return b;
    const k = t[0]; const n = t.slice(1);
    b = k === 'c' ? (Number(n) % 2 === 0 ? L.user(`u${n}`) : L.assistantText(`r${n}`, `m${n}`))
      : k === 'v' ? [L.attQueuedPrompt(`typed ${n}`), L.customTitle(`title ${n}`), L.queueEnqueue(`<task-notification>${n}</task-notification>`), L.attFile()][Number(n) % 4]
      : k === 'd' ? [L.fileHistory(), L.aiTitle(`t${n}`), L.lastPrompt(), L.progress(), L.tag(), L.prLink()][Number(n) % 6]
      : L.user(`unique ${t}`);
    cache.set(t, b); return b;
  };
  return make;
}

async function history(seed: number, mode: Mode) {
  const rnd = rng(seed * 2654435761 + 7); const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const nd = 2 + Math.floor(rnd() * 2); const net = new SimNet(nd + 1); const spare = net.devs[nd]; let removedIdx = -1; const tok = tokens();
  const trunk: string[] = Array.from({ length: 2 + Math.floor(rnd() * 7) }, (_, i) => (rnd() < 0.2 ? `v${i}` : `c${i}`));
  const trace: string[] = []; let uniq = 0;
  const own = (d: SimDev) => d.own;
  for (const d of net.devs.slice(0, nd)) {
    if (rnd() < 0.15) continue;
    const cut = Math.floor(rnd() * (trunk.length + 1)); let tk = trunk.slice(0, cut);
    if (cut === trunk.length && rnd() < 0.3) tk = [...tk, `x${seed}-${d.idx}-${uniq++}`];
    const withNoise: string[] = []; for (const t of tk) { if (rnd() < 0.2) withNoise.push(`d${Math.floor(rnd() * 6)}`); withNoise.push(t); }
    if (withNoise.length) d.setOwn(withNoise.map(tok));
  }
  const holders = net.devs.filter((d) => own(d));
  if (holders.length < 2) return null;
  const violations: Array<{ step: number; viewer: number; lines: number; kind: string; trace: string[] }> = [];
  const check = async (step: number) => {
    for (const v of net.devs) {
      if (v.idx === removedIdx) continue;
      let h; try { h = await hiddenOnly(v); } catch (e) { violations.push({ step, viewer: v.idx, lines: -1, kind: 'throw:' + String(e).slice(0, 60), trace: [...trace] }); continue; }
      if (removedIdx >= 0) { const rw = Buffer.alloc(16); for (const x of v.held.values()) if (x.writer === removedIdx) { rw[0] = x.writer + 1; rw[1] = x.gen; STATS.removedCopies++; if (!h.listedWires.includes(rw.toString('hex'))) STATS.removedCopyHidden++; else STATS.removedCopyListed++; } }
      if (h.counted.length) {
        const dec = await v.decision(); const host = dec.control.host; const hd = net.devs.find((x) => x.hex === host);
        const hostLines = new Set((hd?.own?.lines ?? []).map((b) => b.toString('hex')));
        const lag = h.counted.every((k) => hostLines.has(k));
        violations.push({ step, viewer: v.idx, lines: h.counted.length, kind: lag ? 'lag' : 'REAL', trace: [...trace] });
      }
    }
  };
  // first claims in a random order, with partial syncs between
  for (const d of [...holders].sort(() => rnd() - 0.5)) {
    const dec = await d.decision();
    if (dec.control.host === null) { d.write(CHAT, await claimBody(d.id, CHAT, own(d)!.lines, rnd() < 0.5), []); trace.push(`claim${d.idx}`); } else { await d.duties(); trace.push(`duties${d.idx}`); }
    if (rnd() < 0.6) { const o = pick(net.devs); net.syncEntries(d, o); net.replicate(d, o); net.replicate(o, d); }
  }
  const steps = 8 + Math.floor(rnd() * 14);
  for (let s = 0; s < steps; s++) {
    const d = pick(net.devs); const o = pick(net.devs); const r = rnd();
    const cut = mode === 'honest' && removedIdx >= 0 && (d.idx === removedIdx || o.idx === removedIdx);
    if (REMOVE && r > 0.95 && removedIdx < 0 && own(net.devs[0]) && rnd() < 0.7) { const t = pick(net.devs.slice(0, nd)); removedIdx = t.idx; for (const v of net.devs) if (rnd() < 0.7 || true) v.removedSeen.add(t.hex); trace.push(`REMOVE${t.idx}`); await check(s); continue; }
    if (REMOVE && removedIdx >= 0 && !spare.own && r > 0.88 && r <= 0.95) { const src = net.devs[removedIdx].own; if (src) { const extra = rnd() < 0.5 ? [tok(`x${seed}-unsent-${s}`)] : []; spare.setOwn([...src.lines, ...extra]); trace.push(`REPAIR${spare.idx}${extra.length ? '+unsent' : ''}`); } await check(s); continue; }
    if (cut && r < 0.52) { trace.push('cut'); await check(s); continue; }
    if (r < 0.28) { net.syncEntries(d, o); net.replicate(d, o); net.replicate(o, d); trace.push(`sync${d.idx}-${o.idx}`); }
    else if (r < 0.52) { await d.duties(); trace.push(`duties${d.idx}`); }
    else if (r < 0.62 && own(d)) { const k = rnd(); d.append([tok(k < 0.5 ? `c${trunk.length + s}` : k < 0.7 ? `d${s}` : k < 0.85 ? `v${s}` : `x${seed}-${d.idx}-${uniq++}`)]); trace.push(`append${d.idx}`); }
    else if (r < 0.68) { d.restart(); trace.push(`restart${d.idx}`); }
    else if (r < 0.72) { try { await d.hc.takeOver(CHAT, { reason: 'chip' }); trace.push(`takeover${d.idx}`); } catch { trace.push(`takeover-refused${d.idx}`); } }
    else if (r < 0.78 && (mode === 'rewrite' || mode === 'rollback' || mode === 'hostile') && own(d)) { const g = own(d)!.gen + 1; if (g < 4) { d.setOwn([tok(`x${seed}-g${g}-${d.idx}`), tok(`c${g}`)].slice(0, 1 + Math.floor(rnd() * 2)), g); trace.push(`REWRITE${d.idx}`); } }
    else if (r < 0.84 && (mode === 'rollback' || mode === 'hostile') && own(d) && own(d)!.lines.length > 1) { own(d)!.lines.splice(Math.floor(rnd() * own(d)!.lines.length)); trace.push(`ROLLBACK${d.idx}`); }
    else if (r < 0.95 && (mode === 'hostile' || mode === 'forge')) {
      const claims = [...d.entries.values()].filter((e) => e.body?.kind === 'claim');
      if (rnd() < 0.5 || claims.length < 2) { const copyOf = claims.length ? (pick(claims).body as { combine?: { hash: string }; head: { hash: string } }) : null; const ln = 1 + Math.floor(rnd() * 12);
        d.write(CHAT, { kind: 'claim', host: d.id.deviceId, ranHere: rnd() < 0.3 ? d.id.deviceId : null, head: { segment: 0, lines: ln, hash: copyOf && rnd() < 0.5 ? copyOf.head.hash : 'ab'.repeat(32) }, ...(rnd() < 0.8 ? { combine: { rule: 1, lines: ln, hash: copyOf?.combine && rnd() < 0.5 ? copyOf.combine.hash : 'cd'.repeat(32) } } : {}) } as NewEntry, []); trace.push(`FORGEDCLAIM${d.idx}`); }
      else { const a = pick(claims); const b = pick(claims); if (a !== b) { d.write(CHAT, { kind: 'relation', a: a.idHex, b: b.idHex, prefix: rnd() < 0.8, ...(rnd() < 0.5 ? { basis: 'combine' as const } : {}) }); trace.push(`FORGEDREL${d.idx}`); } }
    }
    await check(s);
  }
  // quiesce: everything arrives, duties until quiet, then check again (and in-flight: every partial state was checked above)
  net.syncAll(); await net.dutiesAll(); trace.push('quiesce'); await check(steps);
  return { violations, trace };
}

for (const mode of (process.env.FUZZ_MODES ?? 'honest,hostile').split(',') as Mode[]) {
  describe(`hide-fuzz ${mode}`, () => {
    it(`${RUNS} histories`, async () => {
      let ran = 0; let withReal = 0; let withLag = 0; let thrown = 0; const causes = new Map<string, number>(); let sample: { seed: number; v: unknown } | null = null;
      for (let s = 0; s < RUNS; s++) {
        const h = await history(s, mode); if (!h) continue; ran++;
        if (h.trace.some((x) => x.startsWith('REMOVE'))) STATS.removes++; if (h.trace.some((x) => x.startsWith('REPAIR'))) STATS.repairs++; if (h.trace.some((x) => x.includes('unsent'))) STATS.unsent++;
        const real = h.violations.filter((v) => v.kind === 'REAL'); if (real.length) withReal++;
        if (h.violations.some((v) => v.kind === 'lag')) withLag++;
        if (h.violations.some((v) => v.kind.startsWith('throw'))) thrown++;
        if (real.length) { const t = real[0].trace; const key = ['REWRITE', 'ROLLBACK', 'FORGEDCLAIM', 'FORGEDREL', 'takeover', 'restart'].filter((k) => t.some((x) => x.startsWith(k))).join('+') || 'plain'; causes.set(key, (causes.get(key) ?? 0) + 1); if (!sample || (mode === 'honest' && !sample)) sample = { seed: s, v: real[0] }; }
      }
      out('STATS ' + mode + ' ' + JSON.stringify(STATS));
      out(`FUZZ ${mode}: ${ran} histories, with a REAL hidden counted line: ${withReal}, with transient lag-only: ${withLag}, throws: ${thrown}, causes ${JSON.stringify([...causes])}`);
      if (sample) out(`FUZZ ${mode} sample`, JSON.stringify(sample).slice(0, 700));
      out('DONE ' + mode + ' real=' + withReal); if (mode === 'honest') expect(withReal).toBe(0);
      expect(thrown).toBe(0);
    });
  });
}
