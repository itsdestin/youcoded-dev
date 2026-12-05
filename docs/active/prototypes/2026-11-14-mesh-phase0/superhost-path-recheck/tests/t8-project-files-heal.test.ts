// RECHECK of t8. The original awaited pump() inside the dropping window; this version never blocks on pump, so the hang itself is observable and the HEAL verdict is reachable.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { serviceWorld } from '@t/mesh/service-world';
import { tmp } from '@t/mesh/helpers';
import { OFFER, two, type World } from './kit';
const say = (...a: unknown[]): void => { fs.appendFileSync(path.join(__dirname, '..', 'results.log'), a.map(String).join(' ') + '\n'); };

let W: World;
afterEach(async () => { await W?.stopAll(); });

describe('project files + keeper path (recheck)', () => {
  const CASES = [
    { name: 'control: no dropping', drop: false, rounds: 0, mode: 'none' },
    { name: 'offers rewritten in transit for 60 virtual s, then restored', drop: true, rounds: 12, mode: 'rewrite' },
    { name: 'offers rewritten in transit for 5 virtual s only, then restored', drop: true, rounds: 1, mode: 'rewrite' },
    { name: 'offers silently swallowed (path blip) for 5 virtual s, then restored', drop: true, rounds: 1, mode: 'swallow' },
    { name: 'NO interference at all: second edit 5 virtual s after the first', drop: true, rounds: 1, mode: 'none' },
    { name: 'rewrite 60 s, then restored, ONLY A edits once (single file, S pumps only when a frame arrives)', drop: true, rounds: 12, mode: 'rewrite', one: true },
  ];
  for (const C of CASES) it(C.name, async () => {
    const drop = C.drop;
    const r = await two((n, o) => (W = serviceWorld(n, o)), { keeperPath: true, keepers: ['S'], files: true }); const { A, S } = r; W = r.W;
    const spaceOf = (n: string) => { const root = path.join(tmp(`files-${n}-`), 'work'); fs.mkdirSync(root, { recursive: true }); return { id: 'project:p1', kind: 'project' as const, root }; };
    const sa = spaceOf('A'); const ss = spaceOf('S');
    const pa = await A.svc.registerProject(sa, 'p1'); const ps = await S.svc.registerProject(ss, 'p1');
    // a round that never blocks the test: only starts one when the last has finished, remembers whether it is still running
    const state = { aBusy: false, aStarted: 0, aDone: 0, sBusy: false };
    const roundA = (): void => { if (state.aBusy) return; state.aBusy = true; state.aStarted++; void pa.pump().then(() => { state.aDone++; }, () => { state.aDone++; }).finally(() => { state.aBusy = false; }); };
    const roundS = (): void => { if ((C as { one?: boolean }).one) return; if (state.sBusy) return; state.sBusy = true; void ps.pump().catch(() => undefined).finally(() => { state.sBusy = false; }); };
    await W.until(() => W.hub.holdingOn === false, 'holding off', 60_000, 500);
    let dropping = drop; let n = 0;
    const seen: Record<string, number> = {};
    for (const [nm, dev] of [['A', A], ['S', S]] as const) { const o2 = dev.carrier.pass.bind(dev.carrier); dev.carrier.pass = (g: string, to: string, f: Uint8Array) => { if (g === OFFER) { const k = f[0] === 1 ? `${nm} offer ${Buffer.from(f.subarray(10, 10 + f[9])).toString()}` : `${nm} ack(${f[9]})`; if (!dropping || nm !== 'A') seen[k] = (seen[k] ?? 0) + 1; } return o2(g, to, f); }; }
    const orig = A.carrier.pass.bind(A.carrier);
    A.carrier.pass = (g: string, to: string, f: Uint8Array) => {
      if (dropping && g === OFFER && f[0] === 1 && C.mode === 'swallow') { n++; return true; }
      if (dropping && C.mode === 'rewrite' && g === OFFER && f[0] === 1) { const glen = f[9]; const wire = Buffer.from(f.subarray(10 + glen)); const ng = Buffer.from('roster'); n++; return orig(g, to, Buffer.concat([Buffer.from([1]), Buffer.from(f.subarray(1, 9)), Buffer.from([ng.length]), ng, wire])); }
      return orig(g, to, f);
    };
    const files: Record<string, string> = (C as { one?: boolean }).one ? { 'notes.txt': 'written on A\n' } : { 'notes.txt': 'written on A\n', 'second.txt': 'second file ' + 'x'.repeat(3000) + '\n' };
    fs.writeFileSync(path.join(sa.root, 'notes.txt'), files['notes.txt']);
    for (let i = 0; i < Math.max(C.rounds, drop ? 1 : 12); i++) { roundA(); roundS(); await W.elapse(5_000, 1_000); if (i === 5 && files['second.txt']) fs.writeFileSync(path.join(sa.root, 'second.txt'), files['second.txt']); }
    if (files['second.txt'] && !fs.existsSync(path.join(sa.root, 'second.txt'))) fs.writeFileSync(path.join(sa.root, 'second.txt'), files['second.txt']); // an edit made during/at the end of the outage (a short window never reaches round 5)
    const status = A.svc.status();
    say('RESULT8', C.name, '|', 'offers rewritten', n, '| A rounds started', state.aStarted, 'finished', state.aDone, '| A round still running after window:', state.aBusy,
      '| S has files:', Object.keys(files).filter((f) => fs.existsSync(path.join(ss.root, f))), '| A says waitingForSuperHost:', status.waitingForSuperHost, '| A waitingFor:', JSON.stringify(A.svc.waitingFor?.() ?? 'n/a'));
    const hungDuring = state.aBusy;
    dropping = false;
    const same = (): boolean => Object.entries(files).every(([f, c]) => fs.existsSync(path.join(ss.root, f)) && fs.readFileSync(path.join(ss.root, f), 'utf8') === c);
    const t = await W.until(async () => { roundA(); roundS(); return same(); }, 'every file reaches S whole', 300_000, 1000).then((x) => x, () => -1);
    // anything extra or wrong on S (conflict copies, partial files)?
    say('FILES', C.name, '| on S:', JSON.stringify(fs.readdirSync(ss.root).map((x) => [x, fs.statSync(path.join(ss.root, x)).isFile() ? fs.statSync(path.join(ss.root, x)).size : 'dir'])), '| on A:', JSON.stringify(fs.readdirSync(sa.root).map((x) => [x, fs.statSync(path.join(sa.root, x)).isFile() ? fs.statSync(path.join(sa.root, x)).size : 'dir'])));
    if (t < 0) { const c: Record<string, number> = {}; for (const l of W.logs) { const k = l.split(' {')[0]; c[k] = (c[k] ?? 0) + 1; } say('OFFERSEEN(after-drop-start, excl A during drop)', JSON.stringify(seen)); say('LOGCOUNTS', JSON.stringify(c)); say('LOGTAIL', W.logs.slice(-12).map((l) => l.slice(0, 160)).join('\n')); say('A rounds', state.aStarted, state.aDone, 'offers rewritten', n); }
    const extra = fs.readdirSync(ss.root).filter((f) => !(f in files) && !f.startsWith('.'));
    say('RESULT8', C.name, '|', 'hungDuringWindow=', hungDuring, 'after restoring: all files whole on S in', t, 'virtual ms (-1 = never within 300 s); extra entries on S:', extra);
    expect(t).toBeGreaterThanOrEqual(0);
    expect(extra).toEqual([]);
  });
});
