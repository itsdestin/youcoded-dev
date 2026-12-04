// Review 10, item 2 (the new start-time exit of the writer's gate): the own record names history X at 10 lines; the store holds ANOTHER history Y (12 lines). The exit re-points the record when "every
// answering device holds exactly the store's head". Attack: ONE hostile roster device (stopped replicator, forged heads frame echoing the store's head) while honest B,C (who hold X at 10 lines) answer
// or are away. Own oracle: after a long time, is every line of both histories held in a listed version (or the local unlisted view) on some honest device, what is the writer's status, can it write.
import * as nodePath from 'node:path';
import { describe, it } from 'vitest';
import { repWorld, lineSet, createRoot, down, snap, restore, KS } from './h10';
import { KIND_HEADS, headsBodyOf } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
const say = (...a: any[]) => console.log('R10', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
const mk = (tag: string, from: number, k: number) => Array.from({ length: k }, (_, i) => Buffer.from(JSON.stringify({ type: 'user', message: { content: `${tag}${from + i}` } }) + '\n'));
const tagOf = (l: Buffer) => l.toString().match(/[A-Z]\d+/)?.[0] ?? '?';
async function dump(w: any, names: string[], tag: string) {
  for (const n of names) {
    const d = w.devs[n]; const rows: string[] = [];
    for (const v of d.rep.versions()) { const st = await d.rep.status(v); const ls = (await w.readAll(n, v)).map(tagOf).join(','); rows.push(v.toString('hex').slice(0, 6) + ':' + st.state + (st.reason ? '(' + st.reason.slice(0, 50) + ')' : '') + ' [' + ls + ']'); }
    let uv = ''; try { uv = JSON.stringify((await d.rep.unlistedView()).map((x: any) => x.lines)); } catch { /* */ }
    say(tag, n, rows.join(' ; '), 'unlisted', uv);
  }
}
describe('d1', () => {
  for (const mode of ['echo-honest-away', 'echo-honest-online', 'control-honest-away', 'control-honest-online']) it(mode, async () => {
    const echo = mode.startsWith('echo'); const honestOnline = mode.endsWith('honest-online');
    const w = await repWorld(['A', 'B', 'C', 'E'], { discoveryMs: 60_000, bound: true });
    try {
      w.devs.E.carrier.setOnline(false); w.devs.E.rep.stop();
      const V = await createRoot(w, 'A');
      await w.append('A', V, mk('X', 1, 6)); await w.elapse(30_000, 5000, true);
      const sn6 = nodePath.join(w.dirs.A, '..', 'r10d1-sn6-' + process.pid + mode); snap(w, 'A', sn6);
      await w.append('A', V, mk('X', 7, 4)); await w.elapse(30_000, 5000, true);
      const snRec = nodePath.join(w.dirs.A, '..', 'r10d1-rec-' + process.pid + mode); snap(w, 'A', snRec, ['replicator', 'witness']);
      const EXTRA = Number(process.env.EXTRA ?? 0); if (EXTRA) { await w.append('A', V, mk('X', 11, EXTRA)); await w.elapse(30_000, 5000, true); }
      say('B has', (await w.heads('B', V)).lines, 'C has', (await w.heads('C', V)).lines);
      for (const n of ['B', 'C']) w.devs[n].carrier.setOnline(false);
      await down(w, 'A'); restore(w, 'A', sn6, KS); w.hub.groups.clear(); await w.restart('A', { graceful: false });
      await w.elapse(400_000, 5000, true);
      const r = await w.append('A', V, mk('Y', 7, 6)); say('A writes history Y (6 lines)', r.result, 'head', (await w.heads('A', V)).lines);
      await w.elapse(30_000, 5000, true);
      await down(w, 'A'); restore(w, 'A', snRec, ['replicator', 'witness']);          // the record now names X at 10; the store holds Y at 12
      w.hub.groups.clear();
      if (honestOnline) for (const n of ['B', 'C']) w.devs[n].carrier.setOnline(true);
      { const { OwnRecords } = await import('/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/own-record'); const { realFs } = await import('/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/fsio'); const ev = await new OwnRecords(realFs, nodePath.join(w.dirs.A, 'replicator', 'own'), nodePath.join(w.dirs.A, 'witness')).read(V, false); say('record before restart', ev.effective?.lines, ev.effective?.hash.slice(0, 8), 'store', (await w.heads('A', V)).lines); }
      const A2 = await w.restart('A', { graceful: false });
      if (process.env.PRE) await w.elapse(Number(process.env.PRE), 5000, true);
      if (echo) {
        w.devs.E.carrier.setOnline(true);
        const hv = await w.heads('A', V);
        for (let i = 0; i < 6; i++) { w.devs.E.link.sendLive({ group: 'rep.live', kind: KIND_HEADS, body: headsBodyOf({ page: 0, of: 1, ask: false, heads: [{ version: V, lines: hv.lines, hash: Buffer.from(hv.hash, 'hex'), conversationHash: Buffer.from(hv.conv, 'hex'), stamp: 1, state: 'ok' }] }) }); await w.elapse(10_000, 5000, true); }
      }
      await w.elapse(120_000, 5000, true);
      const st = await A2.rep.status(V); say(mode, 'A status after start', st.state, st.reason?.slice(0, 80), 'counters', Object.fromEntries(Object.entries(A2.rep.counters()).filter(([k]) => /own|rederived|gate|alone|writ|fork|equiv/.test(k))));
      let wrote = 'refused';
      try { const r2 = await w.append('A', V, mk('Z', 13, 1)); wrote = r2.result; } catch (e) { wrote = 'refused: ' + (e as Error).message.slice(0, 70); }
      say(mode, 'append at that moment:', wrote);
      await dump(w, ['A', 'B', 'C'], 'before-honest-return');
      for (const n of ['B', 'C']) w.devs[n].carrier.setOnline(true);
      await w.elapse(1_800_000, 15_000, true); await dump(w, ['A', 'B', 'C'], 'late');
      let later = 'ok';
      try { const r3 = await w.append('A', V, mk('W', 1, 1)); later = r3.result; } catch (e) { later = 'refused: ' + (e as Error).message.slice(0, 70); }
      say(mode, 'append 30 min after honest devices back:', later);
      await w.elapse(900_000, 15_000, true); await dump(w, ['A', 'B', 'C'], 'end');
      const held = new Set<string>(); for (const n of ['A', 'B', 'C']) { for (const v of w.devs[n].rep.versions()) for (const l of await w.readAll(n, v)) held.add(tagOf(l)); try { for (const u of await w.devs[n].rep.unlistedView()) { const id = Buffer.from(u.copies[0], 'hex'); const h = await w.devs[n].store.head(id); const ls = await w.devs[n].store.read(id, 0, 0, h.lines); if (ls !== 'evicted') for (const l of ls) held.add('u:' + tagOf(l)); } } catch { /* */ } }
      const need = ['X1', 'X7', 'X10', 'Y7', 'Y12', ...(EXTRA ? ['X' + (10 + EXTRA)] : [])]; const gone = need.filter((x) => !held.has(x)); say(mode, 'GONE:', gone.length ? gone : 'none', 'extra-held', [...held].filter((x) => x.startsWith('u:')).length);
      const listedOnly = new Set<string>(); for (const n of ['A', 'B', 'C']) for (const v of w.devs[n].rep.versions()) for (const l of await w.readAll(n, v)) listedOnly.add(tagOf(l));
      say(mode, 'LISTED-ONLY missing:', need.filter((x) => !listedOnly.has(x)));
    } finally { await w.stopAll(); w.cleanup(); }
  }, 3_000_000);
});
