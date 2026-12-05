// (b) acknowledgement trust, at the KeeperPath level, beyond the builder's four cases.
import { describe, expect, it, vi } from 'vitest';
import { generateIdentity } from '@src/main/mesh/crypto/identity';
import { KeeperPath, OFFER_GROUP } from '@src/main/mesh/keeper-path';
import type { Carrier } from '@src/main/mesh/link';
import { sealedFrame } from '@t/mesh/keeper-path-frames';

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

const SAME = sealedFrame('g');
describe('(b) ack trust (recheck, real sealed frames)', () => {
  it('b1 an ack from a keeper the roster no longer lists is ignored (removed between offer and ack)', async () => {
    const w = wire(); const a = w.mk(w.ids.a); const s = w.mk(w.ids.s); s.setAcceptor(async () => true);
    const done = a.offer(S(w), 'g', sealedFrame('g'));
    w.deliver(w.passes[0]); await vi.waitFor(() => expect(w.passes.length).toBe(2), { interval: 2 });
    w.keys.set(S(w), undefined);                       // S removed on A's roster now
    w.deliver(w.passes[1]);
    expect(await done).toBe(false);
  });
  it('b2 an offer from a device the receiver does not list is not even handed to the acceptor', async () => {
    const w = wire(); const s = w.mk(w.ids.s); const calls = vi.fn(async () => true); s.setAcceptor(calls);
    const a = w.mk(w.ids.a); w.keys.set(A(w), undefined);   // S no longer lists A
    void a.offer(S(w), 'g', sealedFrame('g')); w.deliver(w.passes[0]);
    await new Promise((r) => setTimeout(r, 30)); expect(calls).not.toHaveBeenCalled(); expect(w.passes.length).toBe(1);
  });
  it('b3 the relay reflects A\'s offer back to A (as if from A): A acks itself, but never accepts that as the answer', async () => {
    const w = wire(); const a = w.mk(w.ids.a); a.setAcceptor(async () => true);
    const done = a.offer(S(w), 'g', sealedFrame('g'));
    w.deliver(w.passes[0], A(w), A(w));                // reflected to A, stamped from A
    await vi.waitFor(() => expect(w.passes.length).toBe(2), { interval: 2 });
    w.deliver(w.passes[1], A(w), A(w));                // A's own ack reflected back to A
    expect(await done).toBe(false);
  });
  it('b4 an honest ack replayed after the offering device restarted (new KeeperPath, same identity) does not make a new offer of the SAME frame count as taken', async () => {
    const w = wire(); const a = w.mk(w.ids.a); const s = w.mk(w.ids.s); s.setAcceptor(async () => true);
    const first = a.offer(S(w), 'g', SAME);
    w.deliver(w.passes[0]); await vi.waitFor(() => expect(w.passes.length).toBe(2), { interval: 2 }); const ack = w.passes[1]; w.deliver(ack); expect(await first).toBe(true);
    const a2 = w.mk(w.ids.a);                          // restart: new instance, same identity
    const again = a2.offer(S(w), 'g', SAME);           // same bytes, new random id, NOT delivered to S (S is "asleep"), keeper holds nothing new
    w.deliver(ack, undefined, A(w));                   // the old ack arrives (every A callback sees it, new instance included)
    expect(await again).toBe(false);
  });
  it('b4b same instance: the old ack is replayed three times and for an offer of the same frame to the same keeper (the keeper is not reached)', async () => {
    const w = wire(); const a = w.mk(w.ids.a); const s = w.mk(w.ids.s); s.setAcceptor(async () => true);
    const first = a.offer(S(w), 'g', SAME);
    w.deliver(w.passes[0]); await vi.waitFor(() => expect(w.passes.length).toBe(2), { interval: 2 }); const ack = w.passes[1]; w.deliver(ack); expect(await first).toBe(true);
    const again = a.offer(S(w), 'g', SAME);
    for (let i = 0; i < 3; i++) w.deliver(ack);                                  // verbatim replay
    // and with the id swapped to the new offer's id (the relay sees the new offer go by)
    const id2 = w.passes[2].payload.subarray(1, 9);
    w.deliver({ ...ack, payload: Buffer.concat([Buffer.from([2]), id2, ack.payload.subarray(9)]) });
    expect(await again).toBe(false);
  });
  it('b5 a non-keeper device X signs an ack for an offer that was sent to the keeper S: stamped as from S, stamped as from X, and X answering an offer relayed to it', async () => {
    const w = wire(); const a = w.mk(w.ids.a); const x = w.mk(w.ids.x); x.setAcceptor(async () => true); w.mk(w.ids.s);
    // the relay copies A's offer (meant for S) to X; X really holds the frame and signs an ack naming ITSELF
    const one = a.offer(S(w), 'g', sealedFrame('g'));
    w.deliver(w.passes[0], undefined, hex(w.ids.x.deviceId));
    await vi.waitFor(() => expect(w.passes.length).toBe(2), { interval: 2 }); const xAck = w.passes[1];
    w.deliver(xAck, S(w), A(w));                       // relay stamps X's ack as from S
    expect(await one).toBe(false);                     // signature is X's, S's key is checked -> refused
    const two = a.offer(S(w), 'g', sealedFrame('g'));
    w.deliver(w.passes[2], undefined, hex(w.ids.x.deviceId));
    await vi.waitFor(() => expect(w.passes.length).toBe(4), { interval: 2 });
    w.deliver(w.passes[3], hex(w.ids.x.deviceId), A(w)); // honestly stamped from X: offer was sent to S, so ignored
    expect(await two).toBe(false);
  });
  it('b5b control: an offer sent to X (a non-keeper) and acked by X is accepted: only the offered-to device counts (whether it is a keeper is a sender-side decision, see PathCarrier targets)', async () => {
    const w = wire(); const a = w.mk(w.ids.a); const x = w.mk(w.ids.x); x.setAcceptor(async () => true);
    const done = a.offer(hex(w.ids.x.deviceId), 'g', sealedFrame('g'));
    w.deliver(w.passes[0]); await vi.waitFor(() => expect(w.passes.length).toBe(2), { interval: 2 }); w.deliver(w.passes[1]);
    expect(await done).toBe(true);
  });
  it('b6 relay rewrites the group G to H in transit: acceptor never sees it, ack (if any) refused', async () => {
    const w = wire(); const a = w.mk(w.ids.a); const s = w.mk(w.ids.s);
    const seen: string[] = []; s.setAcceptor(async (group) => { seen.push(group); return true; });
    const done = a.offer(S(w), 'chat.real', sealedFrame('chat.real'));
    const p = w.passes[0]; const glen = p.payload[9]; const wireBytes = p.payload.subarray(10 + glen); const hg = Buffer.from('other.group');
    const rewritten = Buffer.concat([Buffer.from([1]), p.payload.subarray(1, 9), Buffer.from([hg.length]), hg, wireBytes]);
    w.deliver({ ...p, payload: rewritten });
    await vi.waitFor(() => expect(w.passes.length).toBe(2), { interval: 2 }); w.deliver(w.passes[1]);
    console.log('RESULT-B6 receiver asked about groups', seen, '-> A told delivered:', await done);
    expect(seen).toEqual([]);
    expect(await done).toBe(false);
  });
});
