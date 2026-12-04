// (b) acknowledgement trust, at the KeeperPath level, beyond the builder's four cases.
import { describe, expect, it, vi } from 'vitest';
import { generateIdentity } from '@src/main/mesh/crypto/identity';
import { KeeperPath, OFFER_GROUP } from '@src/main/mesh/keeper-path';
import type { Carrier } from '@src/main/mesh/link';

const hex = (b: Buffer): string => b.toString('hex');
function wire() {
  const ids = { a: generateIdentity(), s: generateIdentity(), x: generateIdentity() };
  const passes: Array<{ from: string; to: string; group: string; payload: Buffer }> = [];
  const cbs = new Map<string, Array<(g: string, from: string, f: Buffer) => void>>();
  const carrier = (me: string): Carrier => ({ connected: true, hold: async () => 'stored', fetchAfter: async () => ({ frames: [], more: false }), received: async () => undefined, ring: () => undefined, onRing: () => undefined, onConnected: () => undefined,
    pass: (group, to, frame) => { passes.push({ from: me, to, group, payload: Buffer.from(frame) }); return true; }, onPass: (cb) => { cbs.set(me, [...(cbs.get(me) ?? []), cb]); } });
  const keys = new Map<string, Buffer | undefined>(Object.values(ids).map((i) => [hex(i.deviceId), i.signKey]));
  const mk = (id: ReturnType<typeof generateIdentity>) => new KeeperPath({ relay: carrier(hex(id.deviceId)), identity: id, signKeyFor: (h) => keys.get(h), ackMs: 300 });
  const deliver = (p: { to: string; group: string; payload: Buffer; from: string }, as?: string, to?: string): void => { for (const cb of cbs.get(to ?? p.to) ?? []) cb(p.group, as ?? p.from, p.payload); };
  return { ids, mk, passes, deliver, keys };
}
const S = (w: ReturnType<typeof wire>) => hex(w.ids.s.deviceId); const A = (w: ReturnType<typeof wire>) => hex(w.ids.a.deviceId);

describe('(b) ack trust', () => {
  it('b1 an ack from a keeper the roster no longer lists is ignored (removed between offer and ack)', async () => {
    const w = wire(); const a = w.mk(w.ids.a); const s = w.mk(w.ids.s); s.setAcceptor(async () => true);
    const done = a.offer(S(w), 'g', Buffer.from('f1'));
    w.deliver(w.passes[0]); await vi.waitFor(() => expect(w.passes.length).toBe(2), { interval: 2 });
    w.keys.set(S(w), undefined);                       // S removed on A's roster now
    w.deliver(w.passes[1]);
    expect(await done).toBe(false);
  });
  it('b2 an offer from a device the receiver does not list is not even handed to the acceptor', async () => {
    const w = wire(); const s = w.mk(w.ids.s); const calls = vi.fn(async () => true); s.setAcceptor(calls);
    const a = w.mk(w.ids.a); w.keys.set(A(w), undefined);   // S no longer lists A
    void a.offer(S(w), 'g', Buffer.from('f1')); w.deliver(w.passes[0]);
    await new Promise((r) => setTimeout(r, 30)); expect(calls).not.toHaveBeenCalled(); expect(w.passes.length).toBe(1);
  });
  it('b3 the relay reflects A\'s offer back to A (as if from A): A acks itself, but never accepts that as the answer', async () => {
    const w = wire(); const a = w.mk(w.ids.a); a.setAcceptor(async () => true);
    const done = a.offer(S(w), 'g', Buffer.from('f1'));
    w.deliver(w.passes[0], A(w), A(w));                // reflected to A, stamped from A
    await vi.waitFor(() => expect(w.passes.length).toBe(2), { interval: 2 });
    w.deliver(w.passes[1], A(w), A(w));                // A's own ack reflected back to A
    expect(await done).toBe(false);
  });
  it('b4 an honest ack replayed after the offering device restarted (new KeeperPath, same identity) does nothing; nor does a replay for a new offer of the same bytes', async () => {
    const w = wire(); const a = w.mk(w.ids.a); const s = w.mk(w.ids.s); s.setAcceptor(async () => true);
    const first = a.offer(S(w), 'g', Buffer.from('same'));
    w.deliver(w.passes[0]); await vi.waitFor(() => expect(w.passes.length).toBe(2), { interval: 2 }); const ack = w.passes[1]; w.deliver(ack); expect(await first).toBe(true);
    const a2 = w.mk(w.ids.a);                          // restart
    const again = a2.offer(S(w), 'g', Buffer.from('same'));   // same bytes, new random id
    w.deliver(ack, undefined, A(w));                   // old ack arrives (delivered to every A callback; new instance has registered too)
    expect(await again).toBe(false);
  });
  it('b5 a non-keeper device acks honestly: accepted (only the offered-to device counts; "keeper" is a sender-side choice)', async () => {
    const w = wire(); const a = w.mk(w.ids.a); const x = w.mk(w.ids.x); x.setAcceptor(async () => true);
    const done = a.offer(hex(w.ids.x.deviceId), 'g', Buffer.from('f1'));
    w.deliver(w.passes[0]); await vi.waitFor(() => expect(w.passes.length).toBe(2), { interval: 2 }); w.deliver(w.passes[1]);
    expect(await done).toBe(true);
  });
  it('b6 THE GROUP IS NOT SIGNED: the same signed ack is valid for an offer whose group was changed in transit (relay rewrites group G to H)', async () => {
    const w = wire(); const a = w.mk(w.ids.a); const s = w.mk(w.ids.s);
    const seen: string[] = []; s.setAcceptor(async (group) => { seen.push(group); return true; });
    const done = a.offer(S(w), 'chat.real', Buffer.from('f1'));
    const p = w.passes[0]; const glen = p.payload[9]; const wireBytes = p.payload.subarray(10 + glen); const hg = Buffer.from('other.group');
    const rewritten = Buffer.concat([Buffer.from([1]), p.payload.subarray(1, 9), Buffer.from([hg.length]), hg, wireBytes]);
    w.deliver({ ...p, payload: rewritten });
    await vi.waitFor(() => expect(w.passes.length).toBe(2), { interval: 2 }); w.deliver(w.passes[1]);
    console.log('RESULT-B6 receiver was asked about group', seen, '-> A told delivered:', await done);
    expect(seen).toEqual(['other.group']);
    expect(await done).toBe(true);                     // documents the flaw: A is told "delivered" although the receiver judged a different group
  });
});
