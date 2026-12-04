// Review 10, items 3 and 4: hostile roster devices (14 of 16) flood honest device A with wants for DISTINCT versions (random ids: fills the new table of kept answers) and valid wants that are never acknowledged
// (hold serving slots), while honest B (joins at the start of the flood) needs 30 chats from A. Own oracle: A never cut off, B's chat count over time (flood, then after the flood stops), counters.
import { describe, it } from 'vitest';
import { randomBytes, createHash } from 'node:crypto';
import { repWorld, lineSet, createRoot } from './h10';
import { KIND_WANT, wantBodyOf, KIND_HEADS, headsBodyOf } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
const say = (...a: any[]) => console.log('R10', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
describe('d4b', () => {
  for (const cfg of (process.env.CFGS ?? '14:random:link').split(',')) it(cfg, async () => {
    const [nh, kind, via] = cfg.split(':'); const nHost = Number(nh);
    const hostile = Array.from({ length: nHost }, (_, i) => 'X' + i); const names = ['A', 'B', ...hostile];
    const w = await repWorld(names, { discoveryMs: 60_000, bound: true });
    try {
      w.devs.B.carrier.setOnline(false); const Vs: Buffer[] = []; const chats = Number(process.env.CHATS ?? 30);
      for (let c = 0; c < chats; c++) { const V = await createRoot(w, 'A', 'synthetic:chat-' + c); Vs.push(V); await w.append('A', V, lineSet(3 + (c % 4), 'c' + c)); }
      for (let k = 0; k < 60; k++) { await w.clock.advance(2_000); await sleep(60); }
      // hostile devices: replicators stopped (they only speak what the test makes them say)
      for (const h of hostile) w.devs[h].rep.stop();
      const zh: Buffer[] = []; for (const V of Vs) zh.push(Buffer.from((await w.devs.A.store.hashAt(await w.local('A', V), 0, 0)) as string, 'hex'));
      const raw = via === 'raw'; const zero = Buffer.alloc(32); let tick = 0;
      const mem0 = process.memoryUsage().heapUsed;
      const got = async () => { let g = 0; for (const V of Vs) if ((await w.heads('B', V)).lines > 0) g++; return g; };
      const known = () => w.devs.B.rep.versions().length;
      const flood = async (rounds: number) => {
        for (let t = 0; t < rounds; t++) {
          for (const h of hostile) {
            const send = (k: string, body: any) => { const l = w.devs[h].link; if (raw) void l.sendDurable({ group: 'rep.live', kind: k, body } as any).catch(() => 0); else l.sendLive({ group: 'rep.live', kind: k, to: w.ids.A.deviceId, body } as any); };
            for (let j = 0; j < 20; j++) {
              if (kind === 'random') send(KIND_WANT, wantBodyOf({ version: randomBytes(32), haveLines: 0, haveHash: zero, through: null, intro: j % 2 === 0, round: 0, cover: null }));
              else send(KIND_WANT, wantBodyOf({ version: Vs[(tick * 3 + j) % chats], haveLines: 0, haveHash: zh[(tick * 3 + j) % chats], through: null, intro: false, round: 0, cover: null }));
            }
          }
          tick++; for (let k = 0; k < 5; k++) { await w.clock.advance(1_000); await sleep(40); }
        }
      };
      if (process.env.CLEAR === '1') (w as any).hub.groups.clear();
      const marks: string[] = []; await flood(Number(process.env.PRE ?? 0)); w.devs.B.carrier.setOnline(true);
      const census = async () => { const st: Record<string, number> = {}; for (const V of w.devs.B.rep.versions()) { const x = await w.devs.B.rep.status(V); const k = x.state + '/' + (x.reason ?? '').slice(0, 40); st[k] = (st[k] ?? 0) + 1; } return st; };
      const PH = Number(process.env.PH ?? 20); let liveLag = 0; for (let phase = 0; phase < PH; phase++) { await flood(3); if (process.env.LIVE) { await w.append('A', Vs[0], lineSet(1, 'live' + phase)); await w.clock.advance(1000); await sleep(40); const a = (await w.heads('A', Vs[0])).lines; const b = (await w.heads('B', Vs[0])).lines; liveLag = Math.max(liveLag, a - b); if (phase % 5 === 4) marks.push(`live lag ${a - b}`); } if (process.env.RESTARTA && phase === Number(process.env.RESTARTA)) { await w.restart('A', { graceful: false }); say(cfg, 'A restarted (killed) at phase', phase); } if (phase % 4 === 3) marks.push(`+${(phase + 1) * 15}s:${await got()}/${chats}`); if (phase % 20 === 19) say(cfg, 'mid-flood B status census at +' + (phase + 1) * 15 + 's (listed ' + known() + ')', await census()); }
      const cA = () => Object.fromEntries(Object.entries(w.devs.A.rep.counters()).filter(([k]) => /rate|serve|paced|answer|ask|queue|intro/.test(k)));
      if (process.env.LIVE) say(cfg, 'max live lag (lines) during flood', liveLag);
      say(cfg, 'during flood', marks, 'A counters', cA(), 'A relay', w.relayStats().A);
      for (let k = 0; k < 40; k++) { await w.clock.advance(5_000); await sleep(50); if (k % 4 === 3) say(cfg, `flood stopped +${(k + 1) * 5}s: B listed ${known()} held ${await got()}/${chats}`); }
      for (let k = 0; k < 60; k++) { await w.clock.advance(10_000); await sleep(50); if (k % 20 === 19) say(cfg, `flood stopped +${200 + (k + 1) * 10}s: B listed ${known()} held ${await got()}/${chats}`); }
      say(cfg, 'FINAL B held', await got(), '/', chats, 'A relay', w.relayStats().A, 'heap growth MB', Math.round((process.memoryUsage().heapUsed - mem0) / 1e6), 'A counters', cA());
      const st: Record<string, number> = {}; for (const V of w.devs.B.rep.versions()) { const s = await w.devs.B.rep.status(V); st[s.state + '/' + (s.reason ?? '').split(' ')[0]] = (st[s.state + '/' + (s.reason ?? '').split(' ')[0]] ?? 0) + 1; } say(cfg, 'B statuses', st);
    } finally { await w.stopAll(); w.cleanup(); }
  }, 3_000_000);
});
