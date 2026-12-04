// Review-8 randomized schedules (adapted from my review-7 generator; oracles for the local unlisted view added; recovery-mark oracles removed). OWN generator and oracle (shape borrowed from review 6, extended). Real replicator; project world as transport only.
// Devices: A = writer of chat V; honest copies B..; hostile roster devices X0.. (fork+forge, self-labelled marks, want floods, hand-forged frames, forged roots).
// Oracles: O1 acked line listed somewhere (unless a restore destroyed its last copy); O2 no dup line in a version; O3 healed: writer can write, no honest faulted/stuck, no non-writer diverged on honest versions;
//   O4/O5 in-sync => equal bytes; O6 no forged line in V; O7 quiet hour changes little; O8 no in-sync-with-nothing; O9 <400 frames/instant;
//   O10 marks: classify (hostile self-label, honest-recovered version with forged lines labelled writer-verified); O11 status()/recoveredVersions() agree on every recovered version;
//   O12 END-STATE classification: every (version) ends all-in-sync-identical, or a truthful named state; a state that is neither in-sync nor named and does not change in the last hour is a QUIET STALL.
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { describe, it } from 'vitest';
import { createRoot, createFork, repWorld, lineSet, snap, restore, down, rng, dirSize, type World } from './h10';
import { KIND_WANT, wantBodyOf, KIND_HEADS, headsBodyOf, KIND_NAK, nakBodyOf, KIND_ACK, ackBodyOf, ackMessage, KIND_LINES, linesBody, headMessage } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
import { chatGroup } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/ctx'; import { chainStep } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store'; import { signWith } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/crypto/identity';
import { randomBytes } from 'node:crypto';
import { deriveRootId } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/directory';
import { line as mkline } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/tests/mesh/replicator-world';
export const CLASS: Record<string, number> = {}; const bumpC = (k: string) => { CLASS[k] = (CLASS[k] ?? 0) + 1; };
const KS = ['store', 'replicator', 'witness'];
const LOUD = new Set(['diverged', 'faulted', 'stuck', 'peer-repairing', 'stale', 'uncomparable']);
function grepDisk(dirs: string[], needle: string): boolean { const st = [...dirs]; while (st.length) { const d = st.pop()!; let es: fs.Dirent[]; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; } for (const e of es) { const p = nodePath.join(d, e.name); if (e.isDirectory()) st.push(p); else { try { if (fs.statSync(p).size < 4_000_000 && fs.readFileSync(p).includes(needle)) return true; } catch { /* skip */ } } } } return false; }
export async function oneSchedule(seed: number, steps: number, hostile: boolean, rb: number): Promise<string[]> {
  const R = rng(seed * 7919 + 13); const NH = Number(process.env.NH ?? 3); const NHOST = hostile ? Number(process.env.NHOST ?? 1) : 0;
  const honest = Array.from({ length: NH }, (_, i) => String.fromCharCode(65 + i)); const hostNames = Array.from({ length: NHOST }, (_, i) => 'X' + i); const names = [...honest, ...hostNames]; const problems: string[] = [];
  const world = await repWorld(names, { discoveryMs: 600_000, bound: true });
  const LM = process.env.LIAR ?? ''; let lieOn = true;
  if (LM) for (const n of names) { const c: any = world.devs[n].carrier; const orig = c.fetchAfter.bind(c); const Rl = rng(seed * 17 + n.charCodeAt(0)); c.fetchAfter = async (g: string, seq: number) => { const r = await orig(g, seq); if (!lieOn) return r; const all: any[] = (world.hub.groups.get(g) ?? []).map((f: any) => ({ seq: f.seq, bytes: Buffer.from(f.bytes), writer: f.from })); let fr: any[] = r.frames.slice(); if (LM.includes('renum') && Rl() < 0.5) { for (const f of all) if (f.seq <= seq && Rl() < 0.3) fr.push({ ...f, seq: seq + 1 + Math.floor(Rl() * 3) }); } if (LM.includes('dup') && Rl() < 0.5) for (const f of r.frames) if (Rl() < 0.3) fr.push({ ...f }); if (LM.includes('shuf')) for (let i = fr.length - 1; i > 0; i--) { const j = Math.floor(Rl() * (i + 1)); [fr[i], fr[j]] = [fr[j], fr[i]]; } return { ...r, frames: fr }; }; }
  const snapsAll: string[] = []; const log: string[] = []; const L = (s: string) => { log.push(s); };
  const cls: string[] = [];
  try {
    const V = await createRoot(world, 'A'); let acked: string[] = []; const attempted = new Set<string>(); const forged = new Set<string>(); let counter = 0; const snaps: Array<{ dev: string; dir: string }> = []; const online = new Set(names);
    const lns = (tag: string, k: number) => lineSet(k, tag + seed + '-' + (counter++) + '-', 0).map((b, i) => Buffer.from(b.toString().replace(/\n$/, '') + ' #' + counter + '.' + i + '\n'));
    const say = async (k: number) => { const ls = lns('Q', k); ls.forEach((l) => attempted.add(l.toString())); try { const r = await world.append('A', V, ls); if (r.result === 'saved' || r.result === 'already-saved') { acked.push(...ls.map(String)); L('append ' + k + ' saved'); } else L('append ' + r.result); } catch (e) { L('append refused ' + (e as Error).message.slice(0, 60)); } };
    const viewLines = async (n: string): Promise<Array<{ lines: string[]; verified: string }>> => { const out: Array<{ lines: string[]; verified: string }> = []; try { for (const u of await (world.devs[n].rep as any).unlistedView()) { const id = Buffer.from(u.copies[0], 'hex'); const h = await world.devs[n].store.head(id); const r = h.lines ? await world.devs[n].store.read(id, 0, 0, h.lines) : []; out.push({ lines: r === 'evicted' ? [] : r.map(String), verified: '' }); } } catch { /* benign: store busy */ } return out; };
    const listedLines = async (viewToo = true): Promise<Set<string>> => { const have = new Set<string>(); for (const n of names) { try { for (const v of world.devs[n].rep.versions()) for (const l of await world.readAll(n, v)) have.add(l.toString()); if (viewToo) for (const e of await viewLines(n)) for (const l of e.lines) have.add(l); } catch { /* benign: a copy mid-repair */ } } return have; };
    const find = async () => { const have = await listedLines(); const strict = await listedLines(false); for (const a of acked) if (have.has(a) && !strict.has(a)) bumpC('U:acked line held ONLY in a local view'); return acked.filter((a) => !have.has(a)); };
    await world.append('A', V, []).catch(() => 0);
    const hostiles: Array<{ h: string; F: Buffer }> = []; let hn = 0;
    for (let s = 0; s < steps; s++) {
      const r = R();
      if (r < 0.24) await say(1 + Math.floor(R() * 4));
      else if (r < 0.32) { const n = honest[Math.floor(R() * honest.length)]; const f = nodePath.join(world.dirs.A, '..', 'sn' + seed + '-' + snaps.length); snap(world, n, f); snaps.push({ dev: n, dir: f }); snapsAll.push(f); L('snapshot ' + n); }
      else if (r < 0.32 + rb && snaps.length) {
        const sn = snaps[Math.floor(R() * snaps.length)]; const kind = R(); const kinds = kind < 0.35 ? KS : kind < 0.5 ? ['store'] : kind < 0.8 ? ['replicator'] : kind < 0.9 ? ['store', 'witness'] : ['introlost'];
        await down(world, sn.dev);
        if (kinds[0] === 'introlost') { for (const d of ['intro', 'intro-copy']) fs.rmSync(nodePath.join(world.dirs[sn.dev], 'replicator', d), { recursive: true, force: true }); }
        else restore(world, sn.dev, sn.dir, kinds);
        await world.restart(sn.dev, { graceful: false, start: false });
        const lost = await find(); if (lost.length) acked = acked.filter((a) => !lost.includes(a)); L('restore ' + sn.dev + ' ' + kinds.join('+') + ' lost ' + lost.length);
        await world.devs[sn.dev].rep.start();
      }
      else if (r < 0.54) { const n = honest[Math.floor(R() * honest.length)]; const g = R() < 0.5; await down(world, n); if (n === 'A' && R() < 0.3 && process.env.RECGARBAGE) { const hv = await world.heads('A', V).catch(() => ({ lines: 0 })); void hv; const hd = await (async () => { try { const { OwnRecords } = await import('/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/own-record'); const { realFs } = await import('/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/fsio'); const o = new OwnRecords(realFs, nodePath.join(world.dirs.A, 'replicator', 'own'), nodePath.join(world.dirs.A, 'witness')); const ev = await o.read(V, false); if (ev.effective && ev.effective.lines > 0) { const ln = 1 + Math.floor(R() * ev.effective.lines); await o.save(V, { lines: ln, hash: randomBytes(32).toString('hex') }); return ln; } } catch { /* benign: fuzz op skipped */ } return 0; })(); L('record garbage at ' + hd); bumpC('recgarbage ' + (hd ? 'applied' : 'skipped')); } await world.restart(n, { graceful: g }); L('restart ' + n + (g ? '' : ' kill')); }
      else if (r < 0.62) { const mode = R(); const maxd = R() < 0.3 ? 3000 : 1500; for (const n of names) world.devs[n].carrier.passFilter = mode < 0.3 ? null : () => { const x = R(); return x < 0.1 ? 'drop' : x < 0.2 ? 'dup' : x < 0.4 ? Math.floor(R() * maxd) : 'deliver'; }; L('chaos'); }
      else if (r < 0.67) { const n = names[Math.floor(R() * names.length)]; if (online.has(n)) { world.devs[n].carrier.setOnline(false); online.delete(n); L('offline ' + n); } else { world.devs[n].carrier.setOnline(true); online.add(n); L('online ' + n); } }
      else if (r < 0.80 && hostNames.length) {
        const h = hostNames[Math.floor(R() * hostNames.length)]; const k = R();
        try {
          if (k < 0.1) { const tn = honest[Math.floor(R() * honest.length)]; const hv = await world.heads(tn, V); if (hv.lines > 0) { world.devs[h].link.sendLive({ group: 'rep.live', kind: KIND_HEADS, body: headsBodyOf({ page: 0, of: 1, ask: false, heads: [{ version: V, lines: hv.lines, hash: Buffer.from(hv.hash, 'hex'), conversationHash: Buffer.from(hv.conv, 'hex'), stamp: 1, state: 'ok' }] }) }); L(h + ' echoes ' + tn + ' head ' + hv.lines); } }
          else if (k < 0.3) { const mine = hostiles.filter((x) => x.h === h); if (mine.length && R() < 0.5) { const F = mine[Math.floor(R() * mine.length)].F; const ls = lns('FORGED', 1 + Math.floor(R() * 3)); ls.forEach((l) => forged.add(l.toString())); await world.append(h, F, ls); L(h + ' appends'); } else { const hv = await world.heads(h, V); if (hv.lines > 0) { const p = Math.floor(R() * (hv.lines + 1)); const tag = R() < 0.4 ? 'recovered:writer-verified:' + randomBytes(4).toString('hex') : 'f' + hn++; const F = await createFork(world, h, V, p, tag); hostiles.push({ h, F }); const ls = lns('FORGED', 1 + Math.floor(R() * 3)); ls.forEach((l) => forged.add(l.toString())); await world.append(h, F, ls); L(h + ' forks at ' + p + ' ' + tag.slice(0, 9)); } } }
          else if (k < 0.45) { const target = honest[Math.floor(R() * honest.length)]; const z = await world.devs[h].store.hashAt((await world.localOf(h, V)) ?? Buffer.alloc(1), 0, 0).catch(() => null); if (z) for (let j = 0, nj = (R() < 0.3 ? 120 : 12); j < nj; j++) world.devs[h].link.sendLive({ group: 'rep.live', kind: KIND_WANT, to: world.ids[target].deviceId, body: wantBodyOf({ version: V, haveLines: 0, haveHash: Buffer.from(z, 'hex'), through: null, intro: false, round: 0, cover: null }) }); L(h + ' want-flood ' + target); }
          else if (k < 0.55) { world.devs[h].link.sendLive({ group: 'rep.live', kind: KIND_HEADS, body: headsBodyOf({ page: 0, of: 1, ask: false, heads: [{ version: V, lines: Math.floor(R() * 500), hash: randomBytes(32), conversationHash: randomBytes(32), stamp: 1, state: 'ok' }] }) }); L(h + ' lying-heads'); }
          else if (k < 0.62) { world.devs[h].link.sendLive({ group: 'rep.live', kind: KIND_NAK, body: nakBodyOf({ version: V, at: Math.floor(R() * 20), why: (['not-a-prefix', 'gap', 'unavailable', 'evicted'] as const)[Math.floor(R() * 4)], hashAtYourCount: R() < 0.5 ? randomBytes(32) : null }) }); L(h + ' lying-nak'); }
          else if (k < 0.69) { const hh = randomBytes(32); world.devs[h].link.sendLive({ group: 'rep.live', kind: KIND_ACK, body: ackBodyOf({ version: V, lines: Math.floor(R() * 50), hash: hh, round: 0, sig: signWith(world.ids[h], ackMessage(world.ids[h].deviceId, V, 1, hh)) }) }); L(h + ' lying-ack'); }
          else if (k < 0.8) { const forgedL = [mkline('forged ' + counter++, 0)]; const hh = chainStep(Buffer.alloc(32, 1), forgedL[0]); void world.devs[h].link.sendDurable({ group: chatGroup(world.setId, 'synthetic:chat-1'), kind: KIND_LINES, line: true, body: linesBody({ version: V, from: Math.floor(R() * 5), lines: forgedL, head: { lines: 1, hash: hh, sig: signWith(world.ids[h], headMessage(V, 1, hh)) } }) }).catch(() => undefined); L(h + ' forged-lines-frame'); }
          else { const nonce = randomBytes(16); const RR = deriveRootId(world.setId, 'synthetic:chat-1', world.ids[h].deviceId, nonce); const tok = R() < 0.5 ? world.ids[h].deviceId.toString('hex') + ':recovered:writer-verified:' + randomBytes(4).toString('hex') : null; await world.devs[h].rep.createVersion({ version: RR, chatId: 'synthetic:chat-1', runtime: 'claude-code', parent: null, forkLine: null, forkHash: null, token: tok, nonce } as any); const ls = lns('FORGED', 2); ls.forEach((l) => forged.add(l.toString())); await world.append(h, RR, ls); L(h + ' forged-root ' + (tok ? 'marked' : 'plain')); }
        } catch (e) { L(h + ' op failed ' + (e as Error).message.slice(0, 50)); }
      }
      else await world.elapse(500 + Math.floor(R() * 40_000), 1_000, true);
      await world.settle(20_000, 4, 3);
    }
    if (!process.env.LIAR_FOREVER) lieOn = false;
    for (const n of names) { world.devs[n].carrier.setOnline(true); world.devs[n].carrier.passFilter = null; }
    await world.elapse(900_000, 15_000, true);
    const m = await find();
    if (m.length) { const dirs = names.map((n) => nodePath.join(world.dirs[n], 'store')); const onDisk = m.filter((a) => grepDisk(dirs, a.slice(0, a.length - 1))); problems.push((onDisk.length ? 'O1b ON-DISK-UNLISTED ' + onDisk.length + '/' : 'O1 GONE ') + m.length + ' e.g. ' + m[0].slice(0, 28)); }
    const hostIds = new Set(hostNames.map((x) => world.ids[x].deviceId.toString('hex')));
    for (const n of honest) for (const v of world.devs[n].rep.versions()) {
      const d = world.devs[n].rep.describe(v)!; const ls = (await world.readAll(n, v)).map(String); const seen = new Set<string>();
      { let pc = -1, pi = -1; for (const l of ls) { const m = l.match(/ #(\d+)\.(\d+)\n?$/); if (!m) continue; const c = +m[1], i = +m[2]; if (c < pc || (c === pc && i <= pi)) { problems.push('O-ORD wrong order in ' + n + '/' + v.toString('hex').slice(0, 8) + ': #' + c + '.' + i + ' after #' + pc + '.' + pi); break; } pc = c; pi = i; } }
      for (const l of ls) { if (seen.has(l)) problems.push('O2 duplicate ' + n + '/' + v.toString('hex').slice(0, 8) + ' ' + l.slice(0, 24)); seen.add(l); }
      if (v.equals(V)) for (const l of ls) { if (forged.has(l)) problems.push('O6 FORGED LINE IN WRITER ROOT on ' + n + ' ' + l.slice(0, 30)); else if (!attempted.has(l)) problems.push('O6 line from nowhere in V on ' + n); }
    }
    for (const n of honest) {
      const vw: any[] = await (world.devs[n].rep as any).unlistedView().catch((e: Error) => { problems.push('U0 unlistedView threw on ' + n + ' ' + e.message.slice(0, 60)); return []; });
      if (vw.length) bumpC('U:honest device ends with a non-empty view (' + (vw.length > 1 ? 'many' : 'one') + ')');
      for (const u of vw) {
        const id = Buffer.from(u.copies[0], 'hex'); const h = await world.devs[n].store.head(id); const ls = h.lines ? ((await world.devs[n].store.read(id, 0, 0, h.lines)) as Buffer[]).map(String) : [];
        if (ls.some((l) => forged.has(l))) bumpC('U:view entry holds hostile lines '); else if (ls.length && !ls.every((l) => attempted.has(l))) problems.push('U2b view entry holds a line from nowhere on ' + n);
        // U3: an entry that is a prefix of a listed copy on the same device should have been hidden
        for (const v of world.devs[n].rep.versions()) { const lv = await world.readAll(n, v); if (lv.length >= ls.length && ls.length > 0 && ls.every((l, i) => lv[i].toString() === l)) problems.push('U3 view entry is a prefix/equal of listed ' + v.toString('hex').slice(0, 8) + ' on ' + n); }
        if (u.heldBy !== world.ids[n].deviceId.toString('hex')) problems.push('U4 heldBy wrong');
      }
    }
    for (const n of honest) for (const v of world.devs[n].rep.versions()) { const d = world.devs[n].rep.describe(v)!; if (!hostIds.has(d.writer.toString('hex'))) { const st = await world.devs[n].rep.status(v); if (['faulted', 'stuck'].includes(st.state) || (st.state === 'diverged')) { let extra = ''; if (st.state === 'diverged') { const mine = (await world.readAll(n, v)).map(String).join(''); const others = []; for (const o of honest) if (o !== n && world.devs[o].rep.versions().some((x) => x.equals(v))) others.push(o + (mine === (await world.readAll(o, v)).map(String).join('') ? '=same-bytes' : '=different-bytes')); extra = ' [vs peers: ' + others.join(',') + ']'; } problems.push('O3 ' + n + '/' + v.toString('hex').slice(0, 8) + ' ' + st.state + ' ' + st.reason + extra); } } }
    try { const r = await world.append('A', V, lineSet(1, 'post')); if (r.result !== 'saved') problems.push('O3 writer post-heal ' + r.result); } catch (e) { problems.push('O3 writer refuses after heal: ' + (e as Error).message.slice(0, 90)); }
    await world.elapse(120_000, 10_000, true);
    const snapStates = async () => { const o = new Map<string, string>(); for (const n of honest) for (const v of world.devs[n].rep.versions()) { const st = await world.devs[n].rep.status(v); o.set(n + '/' + v.toString('hex'), st.state + '/' + st.lines); } return o; };
    const s1 = await snapStates();
    for (const v of world.devs.A.rep.versions()) {
      const info: Array<{ n: string; st: string; lines: Buffer[] }> = [];
      for (const n of honest) { const st = await world.devs[n].rep.status(v); info.push({ n, st: st.state, lines: await world.readAll(n, v) }); }
      for (const a of info) for (const b of info) if (a.n < b.n && a.st === 'in-sync' && b.st === 'in-sync') { if (a.lines.length === b.lines.length && !a.lines.every((l, i) => l.equals(b.lines[i]))) problems.push('O4 in-sync but different ' + a.n + b.n); else if (a.lines.length !== b.lines.length) { for (const q of [a, b]) { const st5: any = await world.devs[q.n].rep.status(v); console.log('O5DBG', q.n, q.lines.length, st5.state, st5.reason, JSON.stringify(world.devs[q.n].rep.counters())); } problems.push('O5 in-sync, different counts ' + a.n + a.lines.length + ' ' + b.n + b.lines.length + ' ' + v.toString('hex').slice(0, 8)); } }
      for (const a of info) if (a.st === 'in-sync') { const mx = Math.max(...info.map((x) => x.lines.length)); if (a.lines.length === 0 && mx > 0) problems.push('O8 in-sync with NOTHING while another holds ' + mx + ' ' + a.n + ' ' + v.toString('hex').slice(0, 8)); }
    }
    { const size = (): number => names.reduce((t, x) => t + dirSize(world.dirs[x]), 0); const sz0 = size(); const c0 = names.map((x) => JSON.stringify(world.devs[x].rep.counters())); await world.elapse(3_600_000, 120_000, true); const sz1 = size();
      if (sz1 - sz0 > 20_000) problems.push('O7 quiet-hour disk growth ' + (sz1 - sz0));
      for (let i = 0; i < names.length; i++) { const a = world.devs[names[i]].rep.counters(); const b = JSON.parse(c0[i]) as Record<string, number>; for (const k of Object.keys(a)) if ((a[k] - (b[k] ?? 0)) > 400 && !/^(sum-equal|want-held-back|scrub)/.test(k)) problems.push('O7 quiet-hour counter ' + names[i] + ' ' + k + ' +' + (a[k] - (b[k] ?? 0))); } }
    { const rs = world.relayStats(); for (const n of honest) { const r = rs[n]; if (r.closes > 0) problems.push('R1 honest ' + n + ' was CUT OFF by the relay ' + r.closes + ' times; ' + JSON.stringify((world.devs[n].carrier as any).relayStats.lastClose)); if (r.overLimit > 0) bumpC('R1b honest hold refused over-limit x' + r.overLimit); } for (const n of hostNames) bumpC('R-info hostile closes ' + Math.min(5, rs[n].closes)); }
    // O12: end-state classification over every version listed by any honest device
    for (const n of honest) for (const v of world.devs[n].rep.versions()) { const st: any = await world.devs[n].rep.status(v); if (st.incarnation > 7) { bumpC('INC>7 (world helper cannot see this copy)'); if (st.incarnation >= 24) bumpC('INC>=24'); problems.push('INC ' + n + '/' + v.toString('hex').slice(0, 6) + ' incarnation ' + st.incarnation + ' (the world probes only 0..7)'); } }
    const s2 = await snapStates(); const vers = new Set<string>(); for (const n of honest) for (const v of world.devs[n].rep.versions()) vers.add(v.toString('hex'));
    for (const vh of vers) {
      const v = Buffer.from(vh, 'hex'); const rows: Array<{ n: string; state: string; reason: string | null; text: string; moved: boolean }> = [];
      for (const n of honest) { if (!world.devs[n].rep.versions().some((x) => x.equals(v))) { rows.push({ n, state: 'absent', reason: null, text: '', moved: false }); continue; } const st = await world.devs[n].rep.status(v); rows.push({ n, state: st.state, reason: st.reason, text: (await world.readAll(n, v)).map(String).join(''), moved: s1.get(n + '/' + vh) !== s2.get(n + '/' + vh) }); }
      const insync = rows.filter((x) => x.state === 'in-sync'); const others = rows.filter((x) => x.state !== 'in-sync');
      if (others.length === 0) { bumpC(new Set(insync.map((x) => x.text)).size === 1 ? 'ok:all-in-sync-identical' : 'BAD:in-sync-but-different'); continue; }
      for (const o of others) { if (o.state === 'absent') bumpC('absent (version listed by others, not by ' + o.n + ')'); else if (LOUD.has(o.state)) bumpC('loud:' + o.state + '/' + (o.reason ?? '').split(' ')[0]); else bumpC((o.moved ? 'MOVING:' : 'QUIET-STALL:') + o.state + '/' + (o.reason ?? '').split(' ')[0]); }
      cls.push(vh.slice(0, 6) + ':' + others.map((o) => o.n + '=' + o.state + '(' + (o.reason ?? '').slice(0, 30) + ')').join(','));
    }
    if (process.env.LATE) { await world.elapse(6 * 3_600_000, 60_000, true); try { const r = await world.append('A', V, lineSet(1, 'late')); problems.push('LATE append after +7h more: ' + r.result); } catch (e) { problems.push('LATE append after +7h more STILL REFUSED: ' + (e as Error).message.slice(0, 80)); } const stA = await world.devs.A.rep.status(V); problems.push('LATE A status ' + stA.state + ' ' + stA.reason); }
    for (const n of honest) { const c = world.devs[n].rep.counters(); if (c['own-record-rederived-from-peers']) { bumpC('REPOINT fired (honest dev)'); L('REPOINT fired on ' + n); } if (c['own-record-follows-refill']) bumpC('record-follows-refill fired'); }
    const w0 = world.worstInstant(); if (w0.n > 400) { if (hostNames.includes(w0.dev)) bumpC('O9-info: hostile device itself passed >400 frames at one instant (my flood op)'); else problems.push('O9 frames at one instant ' + w0.n + ' from HONEST ' + w0.dev + ' (' + names.length + ' devices)'); }
    if (cls.some((x) => /QUIET|comparing|pulling|refilling|unknown|serving/.test(x))) problems.push('O12 non-loud end state: ' + cls.join(' ; '));
    if (problems.length && process.env.DUMP) { for (const n of names) { const d = world.devs[n]; console.log('DEV ' + n + ' counters ' + JSON.stringify(d.rep.counters())); for (const v of d.rep.versions()) { const st = await d.rep.status(v); const dd = d.rep.describe(v); console.log('  ' + v.toString('hex').slice(0, 8) + ' writer=' + dd?.writer.toString('hex').slice(0, 4) + ' parent=' + (dd?.parent ? dd.parent.toString('hex').slice(0, 8) : '-') + ' lines=' + (await world.readAll(n, v)).length + ' ' + st.state + ' ' + st.reason); } } }
    { const seenP = new Set<string>(); for (let i = problems.length - 1; i >= 0; i--) { if (seenP.has(problems[i])) problems.splice(i, 1); else seenP.add(problems[i]); } }
    if (problems.length) problems.push('LOG: ' + log.join(' | '));
  } catch (e) { problems.push('EXC ' + (e as Error).stack?.split('\n').slice(0, 4).join(' / ') + ' LOG: ' + log.join(' | ')); }
  finally { await world.stopAll(); world.cleanup(); for (const sn of snapsAll) fs.rmSync(sn, { recursive: true, force: true }); }
  return problems;
}
describe('fuzz10', () => {
  it('schedules', async () => {
    const from = Number(process.env.SEED0 ?? 1); const n = Number(process.env.NSEEDS ?? 20); const steps = Number(process.env.STEPS ?? 18); const hostile = process.env.HOSTILE !== '0'; const rb = Number(process.env.RBIAS ?? 0.15);
    let bad = 0; const out: string[] = []; const outf = process.env.OUTF ?? '/dev/null';
    for (let s = from; s < from + n; s++) { if (process.env.TRACE) fs.writeFileSync(process.env.TRACE, `${s} ${Date.now()}\n`); const p = await oneSchedule(s, steps, hostile, rb); if (p.length) { bad++; const t = 'SEED ' + s + ' ' + p.join('\n   '); out.push(t); fs.appendFileSync(outf, t + '\n'); } }
    console.log('SCHEDULES from=' + from + ' run=' + n + ' bad=' + bad + ' CLASS=' + JSON.stringify(CLASS) + '\n' + out.join('\n').slice(0, 6000)); fs.appendFileSync(outf, 'range ' + from + '+' + n + ' hostile=' + hostile + ' rbias=' + rb + ' NH=' + (process.env.NH ?? 3) + ' NHOST=' + (process.env.NHOST ?? 1) + ' bad=' + bad + ' CLASS=' + JSON.stringify(CLASS) + '\n');
  }, 3_000_000);
});
