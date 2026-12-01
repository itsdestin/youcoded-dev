// Review 8, D2 (item C): can one hostile roster device use the freed slot / 60-a-second hold limit to make an honest device send a flood of big frames?
// X (own replicator stopped) sends 100 small wants a second for BIG chat; measure bytes A puts on the relay per virtual second, and whether honest D (empty, wants 40 small chats) is delayed.
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { describe, it, vi } from 'vitest';
vi.mock('/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/budget', async (orig: any) => { const m = await orig(); return process.env.HOLDS ? { ...m, MAX_HOLDS_PER_SECOND: Number(process.env.HOLDS) } : m; });
import { repWorld, wireId, lineSet, mkline, down, KS } from './h8';
import { GROUP_LIVE, KIND_WANT, wantBodyOf } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/wire';
const say = (...a: any[]) => console.log('R8', ...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
const NX = Number(process.env.NX ?? 1); const FLOOD = process.env.NOFLOOD ? 0 : 1; const BIGN = Number(process.env.BIGN ?? 200);
describe('d2', () => {
  it('flood', async () => {
    const hn = Array.from({ length: NX }, (_, i) => 'X' + i);
    const w = await repWorld(['A', 'D', ...hn], { discoveryMs: 600_000 });
    try {
      for (const h of hn) w.devs[h].rep.stop();
      // RELAYLIMIT=1: model the REAL relay's hold limit (relay-room.ts flood(): RATE_MAX_HOLDS=100 per RATE_WINDOW_MS=10 s per connection, over-limit => the link keeps the frame and retries). Modelled as back-pressure: a hold waits (virtual time) until the sliding window has room.
      if (process.env.RELAYLIMIT) for (const n of ['A', 'D', ...hn]) { const c: any = w.devs[n].carrier; const orig = c.hold.bind(c); const win: number[] = []; c.hold = async (...a: any[]) => { for (;;) { const now = w.clock.now(); while (win.length && now - win[0] >= 10_000) win.shift(); if (win.length < 100) { win.push(now); break; } await new Promise<void>((r) => w.clock.setTimeout(() => r(), 250)); } return orig(...a); }; }
      const BIG = wireId('big'); await w.create('A', BIG, { chatId: 'synthetic:big' });
      for (let i = 0; i < BIGN; i += 50) await w.append('A', BIG, Array.from({ length: 50 }, (_, j) => mkline('big ' + (i + j) + ' ' + 'y'.repeat(12000), i + j)));
      const small: Buffer[] = []; for (let i = 0; i < 40; i++) { const V = wireId('s' + i); await w.create('A', V, { chatId: 'synthetic:s' + i }); await w.append('A', V, lineSet(10, 's' + i)); small.push(V); }
      await w.elapse(60_000, 5000, true);
      // D wipes
      const snapD = w.dirs.D + '-empty'; fs.rmSync(snapD, { recursive: true, force: true }); fs.mkdirSync(snapD, { recursive: true });
      await down(w, 'D'); for (const k of KS) { fs.rmSync(nodePath.join(w.dirs.D, k), { recursive: true, force: true }); }
      w.hub.stored.length = 0;
      const zero = (await w.devs.A.store.hashAt((await w.localOf('A', BIG)) as Buffer, 0, 0)) as string; const aId = w.ids.A.deviceId;
      const b0 = (): number => w.hub.stored.reduce((n, b) => n + b.length, 0);
      await w.restart('D');
      let lineAt = -1; let appended = false; const SM0 = small[0];
      let doneAt = -1; const T = 120; let peakStored = 0;
      for (let t = 0; t < T; t++) {
        if (FLOOD) for (const h of hn) for (let k = 0; k < 100; k++) w.devs[h].link.sendLive({ group: GROUP_LIVE, kind: KIND_WANT, to: aId, body: wantBodyOf({ version: BIG, haveLines: 0, haveHash: Buffer.from(zero, 'hex'), through: null, intro: false, round: 0, cover: null }) });
        if (t === 20 && !appended) { appended = true; await w.append('A', SM0, lineSet(1, 'LIVE')); }
        await w.clock.advance(1000); await w.settle(120_000, 15, 3);
        if (appended && lineAt < 0) { const ls = await w.readAll('D', SM0); if (ls.some((l) => l.toString().includes('LIVE'))) lineAt = t + 1; }
        let have = 0; for (const V of small) { const l = await w.devs.D.rep.localId(V).catch(() => null); if (l) have += (await w.devs.D.store.head(l).catch(() => ({ lines: 0 }))).lines; }
        if (have === 400 && doneAt < 0) doneAt = t + 1;
        if (t === 9 || t === 29 || t === T - 1) say('t=' + (t + 1), 'relay bytes so far', b0(), 'frames', w.hub.stored.length, 'D small lines', have, 'A counters', Object.fromEntries(Object.entries(w.devs.A.rep.counters()).filter(([k]) => /want|serve|session|stall|queue/.test(k))));
      }
      { let have = 0; for (const V of small) { const l = await w.devs.D.rep.localId(V).catch(() => null); if (l) have += (await w.devs.D.store.head(l).catch(() => ({ lines: 0 }))).lines; } say('D small lines at end', have, 'of 400'); }
      say('honest live line appended at virtual s 20 reached D at virtual s', lineAt); say('NX', NX, 'flood', FLOOD, 'D got all 40 small chats at virtual s', doneAt, 'total relay MiB', (b0() / 1048576).toFixed(1), 'per virtual s MiB', (b0() / 1048576 / T).toFixed(2), 'A sessions', w.devs.A.rep.stateSizes());
    } finally { await w.stopAll(); w.cleanup(); }
  }, 1_800_000);
});
