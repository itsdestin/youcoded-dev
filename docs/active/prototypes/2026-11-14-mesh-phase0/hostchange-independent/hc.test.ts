import { it, expect } from 'vitest';
import { appendFileSync } from 'node:fs';
import { closeUnder, explain, buildHistory, ALL_CHECKS, checkOrder, checkHostStable, deleteStableAcross, shrink, describe as desc, decide, CHAT, rng, type PE, type RosterCtx, type Check, type History } from './hc';

const FROM = Number(process.env.HC_FROM ?? 1); const TO = Number(process.env.HC_TO ?? 40); const OUT = process.env.HC_OUT ?? '/tmp/claude-1000/hc-failures.jsonl';
const tally: Record<string, number> = {}; const shrunk: Record<string, number> = {}; const fails: Array<{ seed: number; prop: string; msg: string }> = [];
const bump = (k: string): void => { tally[k] = (tally[k] ?? 0) + 1; };
function report(h: History, prop: string, msg: string, es: PE[], rc: RosterCtx, pred: (e: PE[]) => boolean): void {
  const ck = prop + ':' + msg.slice(0, 18).replace(/[0-9a-f]{8}/g, ''); const nth = (shrunk[ck] = (shrunk[ck] ?? 0) + 1); tally['fail:' + ck] = nth;
  fails.push({ seed: h.seed, prop, msg });
  if (nth > 3) { appendFileSync(OUT, JSON.stringify({ seed: h.seed, prop, msg, size: es.length, minSize: es.length, minimal: '(not shrunk)', explain: '', removed: 0 }) + '\n'); return; }
  let min = es; try { min = shrink(es, pred); } catch { /* keep unshrunk */ }
  appendFileSync(OUT, JSON.stringify({ seed: h.seed, prop, msg, size: es.length, minSize: min.length, minimal: desc(min, rc), explain: explain(min, rc), removed: [...rc.removed].length }) + '\n');
}
it(`histories ${FROM}..${TO}`, () => {
  const realNow = Date.now; const RealDate = Date;
  for (let seed = FROM; seed <= TO; seed++) {
    const h = buildHistory(seed); bump('histories'); bump('entries:' + (h.entries.length > 60 ? 'big' : 'small'));
    const R = rng(seed * 7 + 1);
    { const d0 = decide(CHAT, h.entries, h.roster.view); const k = (n: string) => bump('cov:' + n);
      if (h.entries.some((e) => e.body?.kind === 'takeover')) k('has-takeover'); if (h.entries.filter((e) => e.body?.kind === 'takeover').length > 2) k('3+takeovers');
      if (Object.values(d0.versions).filter((v) => !v.tail).length > 1) k('2+live-versions'); if (Object.values(d0.versions).some((v) => v.tail)) k('tail-version'); if (d0.void.length) k('has-void'); if (d0.unbacked.length) k('has-unbacked');
      if (Object.values(d0.versions).some((v) => v.deleted)) k('deleted'); if (d0.leftLive.length) k('leftLive'); if (d0.tails.some((t) => t.fate === 'unfinished')) k('unfinished-tail'); if (d0.tails.some((t) => t.loser)) k('loser-tail'); if (h.roster.removed.size) k('removal'); if (d0.versions[CHAT].host === null && d0.versions[CHAT].hostRemoved) k('host-removed'); if (h.claimsBy.size > 1) k('multi-claim'); if (h.entries.some((e) => e.body?.kind === 'restored')) k('restored');
      if (h.entries.some((e) => e.body?.kind === 'takeover' && (e.body as { reason: string }).reason === 'chip')) k('chip'); if (h.entries.some((e) => e.body?.kind === 'takeover' && (e.body as { knowing: boolean }).knowing)) k('knowing'); tally.entriesTotal = (tally.entriesTotal ?? 0) + h.entries.length; }
    // P6: decide must not read the clock or randomness: make both throw while it runs.
    const origRandom = Math.random;
    const guardClock = <T,>(f: () => T): T => { (globalThis as { Date: unknown }).Date = new Proxy(RealDate, { construct() { throw new Error('clock read'); }, get(t, p) { if (p === 'now') throw new Error('clock read'); return (t as never)[p]; } }); Math.random = () => { throw new Error('random read'); }; try { return f(); } finally { (globalThis as { Date: unknown }).Date = RealDate; Math.random = origRandom; Date.now = realNow; } };
    const rcs: RosterCtx[] = [h.roster, ...h.partial];
    for (let ri = 0; ri < rcs.length; ri++) {
      const rc = rcs[ri]; const full = ri === 0;
      for (const [name, chk] of ALL_CHECKS) {
        if (!full && !['parked', 'settled', 'void', 'delete'].includes(name)) continue;
        const subsets: PE[][] = [h.entries];
        for (let k = 0; k < (full ? 2 : 1); k++) { const cut = Math.floor(R() * h.entries.length); subsets.push(h.entries.slice(0, cut)); subsets.push(closeUnder(h.entries.filter(() => R() < 0.7))); }
        for (const es of subsets) {
          bump('check:' + name);
          let msg: string | null = null; try { msg = guardClock(() => chk(es, rc, h)); } catch (e) { msg = 'THROW ' + String((e as Error).message).slice(0, 120); }
          if (msg) { report(h, name, msg, es, rc, (x) => { try { const m = chk(x, rc, h); return !!m && m.slice(0, 22) === msg!.slice(0, 22); } catch { return true; } }); break; }
        }
      }
      // P1 order and duplicates
      for (const es of [h.entries, closeUnder(h.entries.filter(() => R() < 0.6))]) { bump('check:order'); let m: string | null = null; try { m = guardClock(() => checkOrder(es, rc, seed + ri, full ? 4 : 2)); } catch (e) { m = 'THROW ' + (e as Error).message.slice(0, 100); } if (m) { report(h, 'order', m, es, rc, (x) => { try { return !!checkOrder(x, rc, seed + ri, 4); } catch { return true; } }); break; } }
      if (!full) continue;
      // P3 host stability
      bump('check:hoststable'); const multi = h.claimsBy.size > 1;
      let m3: string | null = null; try { m3 = guardClock(() => checkHostStable(h.entries, rc, multi)); } catch (e) { m3 = 'THROW ' + (e as Error).message.slice(0, 100); }
      if (m3) report(h, 'hoststable', m3 + (multi ? ' [multi-claim]' : ''), h.entries, rc, (x) => { try { return !!checkHostStable(x, rc, multi); } catch { return true; } });
      // P4b delete stays across growth
      bump('check:deletestable');
      for (let k = 0; k < 3; k++) { const c1 = Math.floor(R() * h.entries.length); const s1 = h.entries.slice(0, c1); const s2 = h.entries; let m4: string | null = null; try { m4 = guardClock(() => deleteStableAcross(s1, s2, rc)); } catch (e) { m4 = 'THROW ' + (e as Error).message; } if (m4) { report(h, 'deletestable', m4, s2, rc, (x) => { try { return !!deleteStableAcross(x.slice(0, Math.min(x.length, c1)), x, rc); } catch { return true; } }); break; } }
    }
  }
  console.log('TALLY', JSON.stringify(tally), 'FAILS', fails.length); appendFileSync(OUT + '.tally', JSON.stringify({ FROM, TO, tally }) + '\n');
  if (fails.length) console.log('FAILSUMMARY', JSON.stringify(fails.slice(0, 15)));
  expect(fails.length).toBe(0);
});
