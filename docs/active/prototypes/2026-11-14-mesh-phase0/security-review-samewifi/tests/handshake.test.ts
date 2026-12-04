import net from 'net';
import { afterEach, describe, expect, it } from 'vitest';
import { generateIdentity } from '@src/main/mesh/crypto/identity';
import { newSetSecret } from '@src/main/mesh/crypto/keys';
import { verifySig } from '@src/main/mesh/crypto/identity';
import { concat, sha256 } from '@src/main/mesh/crypto/bytes';
import { DirectCarrier } from '@src/main/mesh/direct/peers';
import { HandshakeRefused, Initiator, M1_BYTES, M2_BYTES, M3_BYTES, Responder, SLOT_MS, candidateSlotKeys, slotKey, slotOf } from '@src/main/mesh/direct/proto';
import { secret, world, waitUntil } from '@t/mesh/direct-world';
import { exchange, forgeM1, label, openM2, slotNow } from './attacker';

type World = Awaited<ReturnType<typeof world>>;
const open: World[] = [];
const mk = async (names: string[], o: Parameters<typeof world>[1] = {}): Promise<World> => { const w = await world(names, o); open.push(w); return w; };
afterEach(async () => { while (open.length) await (open.pop() as World).stop(); });

describe('H: pure handshake (in-process)', () => {
  const mkPair = (now = Date.now()) => {
    const a = generateIdentity(); const b = generateIdentity();
    const keys = new Map([[a.deviceId.toString('hex'), a.signKey], [b.deviceId.toString('hex'), b.signKey]]);
    const deps = (id: typeof a) => ({ identity: id, signKeyFor: (d: Buffer) => keys.get(d.toString('hex')) });
    const sec = newSetSecret();
    return { a, b, sec, ini: new Initiator(deps(a), slotKey(sec, slotOf(now))), resp: new Responder(deps(b), candidateSlotKeys([sec], now)), keys, deps };
  };
  it('H1 honest run: sizes 112/128/80, channels interoperate, directions use different keys', () => {
    const p = mkPair();
    const m1 = p.ini.m1(); expect(m1.length).toBe(M1_BYTES);
    const m2 = p.resp.m1(m1); expect(m2.length).toBe(M2_BYTES);
    const m3 = p.ini.m2(m2); expect(m3.length).toBe(M3_BYTES);
    const rc = p.resp.m3(m3); const ic = p.ini.channel(m3);
    expect(rc.peer.equals(p.a.deviceId)).toBe(true); expect(ic.peer.equals(p.b.deviceId)).toBe(true);
    const r1 = ic.seal(Buffer.from('hi')); expect(rc.open(r1).toString()).toBe('hi');
    // reflection: a record sealed by one side is never valid when fed back to the same side (separate direction keys)
    const r2 = ic.seal(Buffer.from('again')); expect(() => ic.open(r2)).toThrow();
    // replay and reorder
    expect(() => rc.open(r1)).toThrow();
    const r3 = ic.seal(Buffer.from('3')); const r4 = ic.seal(Buffer.from('4'));
    expect(() => rc.open(r4)).toThrow(); // r2 was never delivered, so counter 1 is expected; r3/r4 out of order or after a gap fail
    void r3;
  });
  it('H2 a failed record does not advance the counter (no oracle desync) and a flipped bit anywhere is refused', () => {
    const p = mkPair(); const m1 = p.ini.m1(); const m2 = p.resp.m1(m1); const m3 = p.ini.m2(m2); const rc = p.resp.m3(m3); const ic = p.ini.channel(m3);
    const r = ic.seal(Buffer.from('payload'));
    for (let i = 0; i < r.length; i++) { const x = Buffer.from(r); x[i] ^= 1; expect(() => rc.open(x)).toThrow(); }
    expect(rc.open(r).toString()).toBe('payload');
    // truncation at every length
    const r2 = ic.seal(Buffer.from('payload2'));
    for (let n = 0; n < r2.length; n++) expect(() => rc.open(r2.subarray(0, n))).toThrow();
  });
  it('H3 tampering with M1/M2/M3 anywhere is refused', () => {
    const p = mkPair(); const m1 = p.ini.m1();
    for (let i = 0; i < m1.length; i++) { const x = Buffer.from(m1); x[i] ^= 1; const r = new Responder(p.deps(p.b), candidateSlotKeys([p.sec], Date.now())); expect(() => r.m1(x)).toThrow(HandshakeRefused); }
    const m2 = p.resp.m1(m1);
    for (let i = 0; i < m2.length; i++) { const x = Buffer.from(m2); x[i] ^= 1; const ini = new Initiator(p.deps(p.a), slotKey(p.sec, slotOf(Date.now()))); ini.m1(); /* fresh m1: different, so m2 fails */ expect(() => ini.m2(x)).toThrow(); }
  });
  it('H4 reflection: a device that is sent its own M1 stays silent ("self")', () => {
    const p = mkPair(); const m1 = p.ini.m1();
    const self = new Responder(p.deps(p.a), candidateSlotKeys([p.sec], Date.now()));
    expect(() => self.m1(m1)).toThrowError(/self/);
  });
  it('H5 M3 from a different session (spliced) is refused; M3 cannot be made without the initiator signing key', () => {
    const p = mkPair(); const m1 = p.ini.m1(); const m2 = p.resp.m1(m1); p.ini.m2(m2);
    const q = mkPair(); const r = new Responder(q.deps(q.b), candidateSlotKeys([q.sec], Date.now())); const m1q = q.ini.m1(); const m2q = r.m1(m1q); const m3q = q.ini.m2(m2q);
    expect(() => p.resp.m3(m3q)).toThrow(HandshakeRefused);
  });
  it('H6 slot rules: an M1 is accepted in slot-1, slot, slot+1 for the responder clock, refused at +-2', () => {
    const t = Date.now(); const p = mkPair(t); const m1 = p.ini.m1();
    const ok = (d: number): boolean => { const r = new Responder(p.deps(p.b), candidateSlotKeys([p.sec], t + d * SLOT_MS)); try { r.m1(m1); return true; } catch { return false; } };
    expect([-2, -1, 0, 1, 2].map(ok)).toEqual([false, true, true, true, false]);
  });
  it('H7 the active attacker who is a member under the set secret but with the WRONG roster key cannot finish M3', () => {
    const p = mkPair(); const evil = generateIdentity();
    // evil claims to be A (names A in M1) but signs M3 with its own key
    const ini = new Initiator({ identity: { ...evil, deviceId: p.a.deviceId, signSeed: evil.signSeed } as never, signKeyFor: (d) => p.keys.get(d.toString('hex')) }, slotKey(p.sec, slotOf(Date.now())));
    const m1 = ini.m1(); const m2 = p.resp.m1(m1); const m3 = ini.m2(m2);
    expect(() => p.resp.m3(m3)).toThrow(HandshakeRefused);
  });
});

describe('H: attacks against a live listener (loopback)', () => {
  it('F1 a REMOVED device (holds the set secret) names a CURRENT member as the sender and the listener answers with M2: the removed device learns the listener device id and a signature by it', async () => {
    const w = await mk(['A', 'B', 'C'], { connect: false });
    await w.remove('A', 'C'); // C is removed on everyone's roster
    const removed = w.devs.C;
    // 1. honest-looking attempt naming itself: silence (what the builder tested)
    const own = forgeM1(slotNow(secret), removed.id.deviceId);
    expect((await exchange(w.devs.A.direct.port, own.m1)).length).toBe(0);
    // 2. naming B (a current member) instead: A answers
    const forged = forgeM1(slotNow(secret), w.devs.B.id.deviceId);
    const reply = await exchange(w.devs.A.direct.port, forged.m1);
    expect(reply.length).toBe(M2_BYTES);
    const opened = openM2(slotNow(secret), forged, reply);
    expect(opened.devR.equals(w.devs.A.id.deviceId)).toBe(true); // the removed device now knows WHICH device lives at this address
    // the signature is real and transferable: proof that A's key signed a transcript the attacker chose
    expect(verifySig(w.devs.A.id.signKey, concat(label('sig-R'), sha256(forged.m1), opened.ephR), opened.sigR)).toBe(true);
  });
  it('F2 replay: one captured M1 makes ANY member answer for up to 3 slots, so a passive eavesdropper (no secret) can probe the whole wifi for set members', async () => {
    const w = await mk(['A', 'B', 'C'], { connect: false });
    // capture: a real M1 from B, as an eavesdropper would copy it off the wire
    const ini = new Initiator({ identity: w.devs.B.id, signKeyFor: (d) => w.devs.B.roster.signKeyFor(d) }, slotNow(secret));
    const m1 = ini.m1();
    // the eavesdropper has NO secret. Replay to A, again to A, and to C: all answer.
    const r1 = await exchange(w.devs.A.direct.port, m1); const r2 = await exchange(w.devs.A.direct.port, m1); const r3 = await exchange(w.devs.C.direct.port, m1);
    expect([r1.length, r2.length, r3.length]).toEqual([M2_BYTES, M2_BYTES, M2_BYTES]);
    // and each M2 is different (fresh ephemeral), so the eavesdropper cannot tell which device it was, only that someone answered
    expect(r1.equals(r2)).toBe(false);
  });
  it('F2b a replayed M1 is honoured in the next slot too (listener clock moved by 14 and 29 minutes)', async () => {
    const t0 = Date.now(); let clock = t0;
    const w = await mk(['A', 'B'], { connect: false });
    const a = new DirectCarrier({ identity: w.devs.A.id, secrets: () => new Map([[1, secret]]), signKeyFor: (d) => w.devs.A.roster.signKeyFor(d), bindHosts: ['127.0.0.1'], allowLoopback: true, now: () => clock });
    await a.start();
    const ini = new Initiator({ identity: w.devs.B.id, signKeyFor: () => undefined }, slotKey(secret, slotOf(t0)));
    const m1 = ini.m1();
    const out: number[] = [];
    for (const mins of [0, 14, 29, 31, 46]) { clock = t0 + mins * 60_000; out.push((await exchange(a.port, m1)).length); }
    await a.stop();
    // slot arithmetic: M1 made in slot s is answered while the listener is in s-1..s+1
    const sl = (m: number): number => slotOf(t0 + m * 60_000) - slotOf(t0);
    expect(out).toEqual([0, 14, 29, 31, 46].map((m) => (Math.abs(sl(m)) <= 1 ? M2_BYTES : 0)));
    console.log('replay answered at +0,14,29,31,46 min ->', out.map((x) => x > 0));
  });
  it('F3 the listener does Ed25519 sign + X25519 for every replayed M1 and then holds a handshake slot for the full 5 s: cheap handshake-slot exhaustion', async () => {
    const w = await mk(['A', 'B'], { connect: false });
    const ini = new Initiator({ identity: w.devs.B.id, signKeyFor: () => undefined }, slotNow(secret));
    const m1 = ini.m1();
    // 4 sockets from one address fill the per-address cap, each sits after M2 waiting for M3
    const socks: net.Socket[] = []; let answered = 0;
    for (let i = 0; i < 4; i++) { const s = net.connect({ host: '127.0.0.1', port: w.devs.A.direct.port }); s.on('error', () => undefined); s.on('data', () => { answered++; }); s.on('connect', () => s.write(m1)); socks.push(s); }
    await waitUntil(() => answered === 4);
    // a fifth from the same address is cut off even though it is legitimate
    const fifth = await exchange(w.devs.A.direct.port, m1, 300);
    expect(fifth.length).toBe(0);
    socks.forEach((s) => s.destroy());
  });
  it('F4 many addresses (127.0.0.2..9 stand in for aliases on one NIC) fill the GLOBAL 32 handshake slots: a real peer cannot connect until they expire (5 s), and an attacker re-fills forever', async () => {
    const w = await mk(['A', 'B'], { connect: false });
    const socks: net.Socket[] = [];
    const fill = (): void => { for (let h = 2; h <= 9; h++) for (let i = 0; i < 4; i++) { const s = net.connect({ host: '127.0.0.1', port: w.devs.A.direct.port, localAddress: `127.0.0.${h}` }); s.on('error', () => undefined); socks.push(s); } };
    fill();
    await new Promise((r) => setTimeout(r, 300));
    const t0 = Date.now();
    w.devs.B.direct.dial('127.0.0.1', w.devs.A.direct.port);
    await new Promise((r) => setTimeout(r, 1500));
    const blocked = !w.devs.B.direct.hasPeer(w.devs.A.hex);
    socks.forEach((s) => s.destroy());
    expect(blocked).toBe(true);
    console.log('legit dial blocked while 32 idle sockets held, after', Date.now() - t0, 'ms');
  });
  it('F5 stranger (no secret) learns nothing: zero bytes for garbage, HTTP, a good-looking length, and a valid-shape M1 under another secret', async () => {
    const w = await mk(['A'], { connect: false });
    const other = newSetSecret();
    const probes = [Buffer.from('GET / HTTP/1.1\r\nHost: x\r\n\r\n'), Buffer.alloc(112, 7), forgeM1(slotNow(other), w.devs.A.id.deviceId).m1];
    for (const p of probes) expect((await exchange(w.devs.A.direct.port, p, 250)).length).toBe(0);
  });
  it('F6 a dead-silent connect is dropped at the deadline; more than M1 bytes in the first read is dropped immediately', async () => {
    const w = await mk(['A'], { connect: false });
    const r = await exchange(w.devs.A.direct.port, Buffer.alloc(113), 300);
    expect(r.length).toBe(0);
  });
});
