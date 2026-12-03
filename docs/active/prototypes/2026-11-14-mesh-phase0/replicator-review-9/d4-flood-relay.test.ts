// Review 9, item 1/2: hostile roster devices flood an honest device (A) that holds many chats with wants, heads asks and intro asks, while an honest device (B) catches up.
// Own oracle: A must never be cut off by the relay (closes==0) nor have holds refused; B must finish; hostile's own closes are irrelevant. Hostile traffic is sent through the real Link of the hostile device (so it is paced by ITS budget
// -- hostile devices can also bypass: the test calls the carrier directly when RAW=1 to model a modified client).
import { describe, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { repWorld, lineSet, createRoot } from './h9';
import { KIND_WANT, wantBodyOf, KIND_HEADS, headsBodyOf } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
const say = (...a: any[]) => console.log('R9', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
describe('d4', () => {
  for (const nHost of (process.env.NHOSTS ?? '13').split(',').map(Number)) it(`${nHost} hostile askers`, async () => {
    const hostile = Array.from({ length: nHost }, (_, i) => 'X' + i); const names = ['A', 'B', ...hostile];
    const w = await repWorld(names, { discoveryMs: 60_000, bound: true });
    try {
      w.devs.B.carrier.setOnline(false);
      const Vs: Buffer[] = []; const chats = Number(process.env.CHATS ?? 40);
      for (let c = 0; c < chats; c++) { const V = await createRoot(w, 'A', 'synthetic:chat-' + c); Vs.push(V); await w.append('A', V, lineSet(3 + (c % 4), 'c' + c)); }
      for (let k = 0; k < 90; k++) { await w.clock.advance(2_000); await new Promise((r) => setTimeout(r, 80)); }
      for (const h of hostile) w.devs[h].rep.stop();
      w.devs.B.carrier.setOnline(true);
      const zero = Buffer.alloc(32);
      const raw = process.env.RAW === '1';
      let tick = 0;
      for (let t = 0; t < 40; t++) {                       // 40 rounds of 5 virtual seconds under flood
        for (const h of hostile) {
          const send = (kind: string, body: any) => { const l = w.devs[h].link; if (raw) { void l.sendDurable({ group: 'rep.live', kind, body } as any).catch(() => 0); } else l.sendLive({ group: 'rep.live', kind, to: w.ids.A.deviceId, body } as any); };
          for (const V of Vs.slice((tick * 7) % 40, (tick * 7) % 40 + 20)) { send(KIND_WANT, wantBodyOf({ version: V, haveLines: 0, haveHash: Buffer.from(require('node:crypto').createHash('sha256').update('x').digest()), through: null, intro: false, round: 0, cover: null })); }
          for (const V of Vs.slice(0, 5)) send(KIND_WANT, wantBodyOf({ version: V, haveLines: 0, haveHash: zero, through: null, intro: true, round: 0, cover: null }));
          send(KIND_HEADS, headsBodyOf({ page: 0, of: 1, ask: true, heads: [] }));
        }
        tick++; for (let k = 0; k < 5; k++) { await w.clock.advance(1_000); await new Promise((r) => setTimeout(r, 40)); }
      }
      for (let k = 0; k < 60; k++) { await w.clock.advance(5_000); await new Promise((r) => setTimeout(r, 60)); }
      await w.settle(120_000, 50, 6).catch((e) => say('no settle', String(e).slice(0, 80)));
       let got = 0; for (const V of Vs) if ((await w.heads('B', V)).lines > 0) got++;
      const rs = w.relayStats();
      say(nHost + ' hostile', 'raw', raw, 'A relay', rs.A, 'B relay', rs.B, 'B has chats', got + '/' + chats, 'A counters', Object.fromEntries(Object.entries(w.devs.A.rep.counters()).filter(([k]) => /rate|serve|paced|answer|ask/.test(k))));
      say('A lastClose', JSON.stringify((w.devs.A.carrier as any).relayStats.lastClose));
    } finally { await w.stopAll(); w.cleanup(); }
  }, 3_000_000);
});
