// Independent review of mesh/move-chat.ts (ChatMover). Each test states the rule it attacks. "FINDING" tests PASS when the bug is present (they assert the bad behaviour so a fix turns them red on purpose).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatMover, GROUP_MOVE, type MoveRefusal, type MoveTargetPort } from '@src/main/mesh/move-chat';

const A = 'aa'.repeat(16); const B = 'bb'.repeat(16); const C = 'cc'.repeat(16); const D = 'dd'.repeat(16);
const CHAT = 'claude-code:abc';
class World {
  host = A; members = new Set([A, B, C, D]); movers = new Map<string, ChatMover>();
  drop: Array<(kind: string, to: string, from: string) => boolean> = [];
  takeOvers: string[] = []; started: string[] = [];
  take: Record<string, (chat: string) => Promise<{ ok: true } | { ok: false; reason: MoveRefusal }>> = {};
  runs = new Set<string>(); replying = new Set<string>(); waiting = new Set<string>();
  add(me: string, mutate: Partial<MoveTargetPort> = {}, opts: { tries?: number; waitMs?: number } = {}): ChatMover {
    const port: MoveTargetPort = {
      runsHere: () => this.runs.has(me), replyRunning: () => this.replying.has(me), messageWaiting: () => this.waiting.has(me), providerOf: () => null, hostNow: async () => this.host, alwaysAllow: async () => false,
      startHere: async () => { this.started.push(me); },
      takeOver: async (chat) => { this.takeOvers.push(me); if (this.take[me]) return this.take[me](chat); this.host = me; return { ok: true }; },
      precheck: async () => null, notes: async () => [], ...mutate,
    };
    const m = new ChatMover({
      self: me, port, nameOf: () => 'Dev', isMember: (h) => this.members.has(h), waitMs: opts.waitMs ?? 6000, tries: opts.tries ?? 3, hostOf: async () => this.host,
      setTimeout: (fn, ms) => { const t = setTimeout(fn, ms); return { cancel: () => clearTimeout(t) }; },
      link: { sendLive: ({ kind, body, to }) => {
        const dest = (to as Buffer).toString('hex');
        if (!this.movers.has(dest)) return false;
        if (this.drop.some((d) => d(kind, dest, me))) return true;
        queueMicrotask(() => { void this.movers.get(dest)!.onFrame({ group: GROUP_MOVE, header: { kind, from: Buffer.from(me, 'hex') }, body } as never).catch(() => undefined); });
        return true;
      } },
    });
    this.movers.set(me, m); return m;
  }
}
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const run = async (p: Promise<unknown>, ms = 60_000) => { const r = p.then((v) => v, (e) => e); await vi.advanceTimersByTimeAsync(ms); return r; };

// A request as a device sends it: every field the frame carries.
const ask = (o: { id: string; role: 'take' | 'hold' | 'release' | 'cancel'; from?: string; ref?: string; check?: boolean; at?: number }) => ({ chat: CHAT, check: false, from: A, at: Date.now(), prov: '-', ref: '-', ...o });

describe('a reply that starts while a move is being prepared', () => {
  it('on the device the chat runs on: new messages are refused from before the checks, so a reply cannot start after the look', async () => {
    const w = new World(); w.runs.add(A); let heldDuringRead: string | null = null; let a!: ChatMover;
    a = w.add(A, { alwaysAllow: async () => { await Promise.resolve(); heldDuringRead = a.sendHeld(CHAT); return false; } }); w.add(B);
    expect(await run(a.move(B, CHAT))).toMatchObject({ ok: true });
    expect(heldDuringRead).not.toBeNull();            // the "Moving this chat to ..." answer was already in force
    expect(a.sendHeld(CHAT)).toBeNull();              // and it is let go when the move ends
  });
  it('on a THIRD device asked to hold: the same, inside the hold request', async () => {
    const w = new World(); w.host = C; w.runs.add(C); let heldDuringRead: string | null = null; let c!: ChatMover;
    c = w.add(C, { alwaysAllow: async () => { await Promise.resolve(); heldDuringRead = c.sendHeld(CHAT); return false; } });
    const a = w.add(A); w.add(B);
    expect(await run(a.move(B, CHAT))).toMatchObject({ ok: true });
    expect(heldDuringRead).not.toBeNull();
    expect(c.sendHeld(CHAT)).toBeNull();              // released by the asker when the move finished
  });
  it('a reply already running is refused, and the hold is let go again', async () => {
    const w = new World(); w.runs.add(A); w.replying.add(A); const a = w.add(A); w.add(B);
    expect(await run(a.move(B, CHAT))).toMatchObject({ ok: false, reason: 'reply-running' }); expect(a.sendHeld(CHAT)).toBeNull(); expect(w.takeOvers).toEqual([]);
  });
  it('a reply already running on a THIRD device is refused by that device and nothing is taken over', async () => {
    const w = new World(); w.host = C; w.runs.add(C); w.replying.add(C); const c = w.add(C); const a = w.add(A); w.add(B);
    expect(await run(a.move(B, CHAT))).toMatchObject({ ok: false, reason: 'reply-running' }); expect(c.sendHeld(CHAT)).toBeNull(); expect(w.takeOvers).toEqual([]);
  });
  it('a message waiting to be sent is refused the same way', async () => {
    const w = new World(); w.runs.add(A); w.waiting.add(A); const a = w.add(A); w.add(B);
    expect(await run(a.move(B, CHAT))).toMatchObject({ ok: false, reason: 'message-waiting' }); expect(a.sendHeld(CHAT)).toBeNull();
  });
  it('a control log that cannot be read refuses the move by name and takes nothing', async () => {
    const w = new World(); w.runs.add(A); w.replying.add(A);
    const a = w.add(A, {}); w.add(B);
    const m = new ChatMover({ self: A, port: { runsHere: () => true, replyRunning: () => true, messageWaiting: () => false, providerOf: () => null, hostNow: async () => A, alwaysAllow: async () => false, takeOver: async () => { w.takeOvers.push(A); return { ok: true }; }, precheck: async () => null, notes: async () => [] },
      isMember: () => true, hostOf: async () => { throw new Error('log unreadable'); }, waitMs: 100, tries: 1,
      setTimeout: (fn, ms) => { const t = setTimeout(fn, ms); return { cancel: () => clearTimeout(t) }; }, link: { sendLive: () => true } });
    expect(await run(m.move(B, CHAT))).toMatchObject({ ok: false, reason: 'error' }); expect(w.takeOvers).toEqual([]);
  });
});

describe('the message hold', () => {
  it('the running device grants ONE move hold at a time: a second asker is refused busy and gets no hold; a renewal by the first asker is let through; one asker\'s release never drops another\'s', async () => {
    const w = new World(); w.host = C; w.runs.add(C); const c = w.add(C); w.add(A); w.add(D);
    await c.serve(A, ask({ id: 'req00001', role: 'hold' }));
    await c.serve(A, ask({ id: 'req00001', role: 'hold' }));                   // the first asker's own renewal
    await c.serve(D, ask({ id: 'req00002', role: 'hold' }));                   // a second move: refused, takes no hold
    await c.serve(D, ask({ id: 'req00003', role: 'release', ref: 'req00002' })); // ...and its release cannot drop the first's hold
    expect(c.sendHeld(CHAT)).not.toBeNull();
    await c.serve(A, ask({ id: 'req00004', role: 'release', ref: 'req00001' }));
    expect(c.sendHeld(CHAT)).toBeNull();                                        // nothing was left behind by the refused one
  });
  it('a hold whose asker vanished (crash) lets go by itself after 20 s, so the chat can be typed into and moved again', async () => {
    const w = new World(); w.host = C; w.runs.add(C); const c = w.add(C); w.add(A);
    await c.serve(A, ask({ id: 'req00011', role: 'hold' })); expect(c.sendHeld(CHAT)).not.toBeNull();
    await vi.advanceTimersByTimeAsync(20_001); expect(c.sendHeld(CHAT)).toBeNull();
    await c.serve(A, ask({ id: 'req00012', role: 'hold' })); expect(c.sendHeld(CHAT)).not.toBeNull();   // a later move gets its hold
  });
  it('a renewal of a hold on a third device that finds a reply running drops that hold (the device\'s own rule)', async () => {
    const w = new World(); w.host = C; w.runs.add(C); const c = w.add(C); w.add(A);
    await c.serve(A, ask({ id: 'req00021', role: 'hold' })); expect(c.sendHeld(CHAT)).not.toBeNull();
    w.replying.add(C);                                         // a reply begins by itself (a helper or an automation), not from a held message
    await c.serve(A, ask({ id: 'req00021', role: 'hold' }));
    expect(c.sendHeld(CHAT)).toBeNull();
  });
  it('asker side: when a renewal is refused because a reply began, the asker cancels the take; if the target has not committed the move ends as "reply-running" and the target never commits', async () => {
    const w = new World(); w.host = C; w.runs.add(C); w.add(C); const a = w.add(A); let letPre!: () => void;
    w.add(B, { precheck: () => new Promise((res) => { letPre = () => res(null); }) });
    const p = a.move(B, CHAT); void p.catch(() => undefined);
    await vi.advanceTimersByTimeAsync(2000); w.replying.add(C);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await p).toMatchObject({ ok: false, reason: 'reply-running' });
    letPre(); await vi.advanceTimersByTimeAsync(50);
    expect(w.takeOvers).toEqual([]); expect(w.host).toBe(C);
  });
  it('FINDING-LOW: when that refusal comes while the target is already committing, the cancel is not acknowledged, the asker stops renewing and simply carries on: the move completes over the running reply', async () => {
    const w = new World(); w.host = C; w.runs.add(C); w.add(C); const a = w.add(A); let finish!: () => void;
    w.add(B, { takeOver: () => new Promise((res) => { finish = () => { w.host = B; res({ ok: true }); }; }) });
    const p = a.move(B, CHAT); void p.catch(() => undefined);
    await vi.advanceTimersByTimeAsync(2000); w.replying.add(C);
    await vi.advanceTimersByTimeAsync(10_000); finish(); await vi.advanceTimersByTimeAsync(5000);
    expect(await p).toMatchObject({ ok: true }); expect(w.replying.has(C)).toBe(true);
  });
  it('a target that has not reached its commit when the asker gives up is told not to: it never commits, and the asker says "no answer"', async () => {
    const w = new World(); w.runs.add(A); const a = w.add(A);
    let letPrecheck!: () => void;
    w.add(B, { precheck: () => new Promise((res) => { letPrecheck = () => res(null); }) });
    const p = a.move(B, CHAT);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(await p).toMatchObject({ ok: false, reason: 'no-answer' });
    expect(a.sendHeld(CHAT)).toBeNull();
    letPrecheck(); await vi.advanceTimersByTimeAsync(10);
    expect(w.takeOvers).toEqual([]); expect(w.host).toBe(A);       // a late commit never happens
  });
  it('a target that is already committing keeps the hold until it answers; the late answer is then reported as the move', async () => {
    const w = new World(); w.runs.add(A); const a = w.add(A);
    let finish!: () => void;
    w.add(B, { takeOver: () => new Promise((res) => { finish = () => { w.host = B; res({ ok: true }); }; }) });
    const p = a.move(B, CHAT);
    await vi.advanceTimersByTimeAsync(25_000);
    expect(a.sendHeld(CHAT)).not.toBeNull();             // past the 20 s of one hold: renewed while it waits
    finish(); await vi.advanceTimersByTimeAsync(5_000);
    expect(await p).toMatchObject({ ok: true }); expect(a.sendHeld(CHAT)).toBeNull();
  });
  it('the hold ends by itself after 20 s', async () => {
    const w = new World(); const a = w.add(A); a.holdSends(CHAT); await vi.advanceTimersByTimeAsync(20_001); expect(a.sendHeld(CHAT)).toBeNull();
  });
  it('the hold is renewed every few seconds for the whole ask, so a slow target and the cancel never leave a gap', async () => {
    const w = new World(); w.runs.add(A); const a = w.add(A);
    w.add(B, { takeOver: () => new Promise(() => undefined) }, { tries: 3, waitMs: 6000 });
    w.drop.push((kind, to) => kind === 'move.answer' && to === A);   // the cancel is never answered either
    const p = a.move(B, CHAT); void p.catch(() => undefined);
    for (const t of [10_000, 21_000, 30_000]) { await vi.advanceTimersByTimeAsync(t - (t === 10_000 ? 0 : t === 21_000 ? 10_000 : 21_000)); expect(a.sendHeld(CHAT), `at ${t} ms`).not.toBeNull(); }
    await vi.advanceTimersByTimeAsync(60_000); expect(a.sendHeld(CHAT)).toBeNull();   // let go once the asker gives up
  });
  it('a failure of the asker\'s own hand-over call is logged and does not undo the move (the hand-over retries by itself)', async () => {
    const w = new World(); w.runs.add(A); const log: string[] = [];
    const m = new ChatMover({ self: A, port: { runsHere: () => true, replyRunning: () => false, messageWaiting: () => false, providerOf: () => null, hostNow: async () => w.host, alwaysAllow: async () => false, takeOver: async () => ({ ok: true }), precheck: async () => null, notes: async () => [] },
      isMember: () => true, hostOf: async () => A, onMoved: async () => { throw new Error('could not end'); }, log: (e) => { log.push(e); }, waitMs: 100, tries: 1,
      setTimeout: (fn, ms) => { const t = setTimeout(fn, ms); return { cancel: () => clearTimeout(t) }; },
      link: { sendLive: ({ body }) => { queueMicrotask(() => { void m.onFrame({ group: GROUP_MOVE, header: { kind: 'move.answer', from: Buffer.from(B, 'hex') }, body: { id: (body as { id: string }).id, ok: true } } as never); }); return true; } } });
    expect(await run(m.move(B, CHAT))).toMatchObject({ ok: true }); expect(log).toContain('move-end-failed');
  });
});

describe('duplicate / replayed / late requests', () => {
  it('a target that RESTARTED refuses an old request for a chat that has moved on since (the asker named the device it saw running the chat)', async () => {
    const w = new World(); const b2 = w.add(B);          // fresh process: empty memory
    w.host = C;                                          // the chat has since moved to C
    await b2.serve(A, ask({ id: 'req00001', role: 'take', from: A }));
    expect(w.takeOvers).toEqual([]); expect(w.host).toBe(C);
  });
  it('a request older than two minutes is refused whatever the log says', async () => {
    const w = new World(); const b = w.add(B);
    await b.serve(A, ask({ id: 'req00002', role: 'take', from: A, at: Date.now() - 121_000 }));
    expect(w.takeOvers).toEqual([]);
  });
  it('a request for a chat that is already this device\'s is answered ok and does nothing', async () => {
    const w = new World(); w.host = B; const b = w.add(B);
    await b.serve(A, ask({ id: 'req00003', role: 'take', from: A }));
    expect(w.takeOvers).toEqual([]);
  });
  it('a replayed request that named NO running device ("-") is refused once the chat has a host; it is taken only while nobody runs the chat', async () => {
    const w = new World(); const b2 = w.add(B); w.host = C;
    await b2.serve(A, ask({ id: 'req00004', role: 'take', from: '-' }));
    expect(w.takeOvers).toEqual([]);
    (w as unknown as { host: string | null }).host = null;
    await b2.serve(A, ask({ id: 'req00005', role: 'take', from: '-' }));
    expect(w.takeOvers).toEqual([B]);
  });
  it('a target whose own take-over lost (the log, read again, does not name it) answers "stale", not "moved", and does not start the chat', async () => {
    const w = new World(); let reads = 0; let started = 0;
    const b = w.add(B, { hostNow: async () => (++reads === 1 ? A : C), startHere: async () => { started++; } });
    const a = w.add(A); w.runs.add(A);
    expect(await run(a.move(B, CHAT))).toMatchObject({ ok: false, reason: 'stale' }); expect(started).toBe(0); void b;
  });
  it('a removed device\'s frames are dropped - ask, hold and release alike', async () => {
    const w = new World(); const b = w.add(B); w.members.delete(A);
    for (const role of ['take', 'hold', 'release'] as const) await b.onFrame({ group: GROUP_MOVE, header: { kind: 'move.ask', from: Buffer.from(A, 'hex') }, body: { id: 'req0000' + role.length, chat: CHAT, check: false, role, from: A, at: Date.now(), prov: '-', ref: '-' } } as never);
    expect(w.takeOvers).toEqual([]); expect(b.sendHeld(CHAT)).toBeNull();
  });
  it('a duplicate request while the first is still being worked on starts nothing second', async () => {
    const w = new World(); let n = 0; const b = w.add(B, { takeOver: async () => { n++; await new Promise((r) => setTimeout(r, 50)); w.host = B; return { ok: true }; } });
    const a1 = ask({ id: 'req00005', role: 'take', from: A });
    const p1 = b.serve(A, a1); const p2 = b.serve(A, a1); await vi.advanceTimersByTimeAsync(100); await Promise.all([p1, p2]);
    expect(n).toBe(1);
  });
  it('a second request for another chat while one take-over runs is told busy', async () => {
    const w = new World(); let n = 0; const b = w.add(B, { takeOver: async () => { n++; await new Promise((r) => setTimeout(r, 50)); w.host = B; return { ok: true }; } });
    const p1 = b.serve(A, ask({ id: 'req00006', role: 'take', from: A })); const p2 = b.serve(D, ask({ id: 'req00007', role: 'take', from: A }));
    await vi.advanceTimersByTimeAsync(100); await Promise.all([p1, p2]);
    expect(n).toBe(1);
  });
  it('two of the person\'s devices moving one chat to two different devices at once: the second target sees the first take-over and refuses "stale", so only one is told "moved"', async () => {
    const w = new World(); w.runs.add(A); const a = w.add(A); const d = w.add(D); w.add(B); w.add(C);
    const [r1, r2] = await run(Promise.all([a.move(B, CHAT), d.move(C, CHAT)])) as Array<{ ok: boolean; reason?: string }>;
    expect([r1.ok, r2.ok].filter(Boolean)).toHaveLength(1);
    expect(w.takeOvers).toHaveLength(1); expect(w.host === B ? r1.ok : r2.ok).toBe(true);
  });
  it('the same two moves while the second target\'s copy of the log has not yet received the first take-over: the running device still grants only one hold, the other is told busy', async () => {
    const w = new World(); w.runs.add(A); const a = w.add(A); const d = w.add(D); w.add(B); w.add(C, { hostNow: async () => A });
    const [r1, r2] = await run(Promise.all([a.move(B, CHAT), d.move(C, CHAT)])) as Array<{ ok: boolean; reason?: string }>;
    expect([r1.ok, r2.ok].filter(Boolean)).toHaveLength(1);
    expect([r1, r2].find((r) => !r.ok)).toMatchObject({ reason: 'busy' }); expect(w.takeOvers).toHaveLength(1);
  });
  it('FINDING-LOW: two "Continue here" moves of an OFF device\'s chat from two devices at once have no running device to serialise them: both take over and, each seeing only its own entry, both are told done', async () => {
    const w = new World(); w.host = A;              // A is off: no mover for it
    let rb = 0; let rc = 0;   // each target sees only ITS OWN entry after writing it (the other's has not arrived)
    w.add(B, { hostNow: async () => (rb++ === 0 ? A : B) }); w.add(C, { hostNow: async () => (rc++ === 0 ? A : C) });
    const x = w.add(D);
    const [r1, r2] = await run(Promise.all([x.ask(B, CHAT), x.ask(C, CHAT)])) as Array<{ ok: boolean }>;
    expect(r1.ok && r2.ok).toBe(true); expect(w.takeOvers.sort()).toEqual([B, C]);
  });
});
