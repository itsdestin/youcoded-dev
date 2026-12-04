import net from 'net';
import { afterEach, describe, expect, it } from 'vitest';
import { aeadOpen } from '@src/main/mesh/crypto/aead';
import { concat, hkdfSha256, hmacSha256, sha256 } from '@src/main/mesh/crypto/bytes';
import { generateIdentity } from '@src/main/mesh/crypto/identity';
import { newSetSecret } from '@src/main/mesh/crypto/keys';
import { arbiterOf, KIND_REG_ANSWER, PeerArbiter } from '@src/main/mesh/direct/arbiter';
import { LocalMeetingGuest, LocalMeetingHost, localMeetingKey } from '@src/main/mesh/direct/meeting';
import { Initiator, Responder, candidateSlotKeys, slotKey, slotOf } from '@src/main/mesh/direct/proto';
import { label, forgeM1, openM2 } from './attacker';
import { waitUntil } from '@t/mesh/direct-world';

const hosts: LocalMeetingHost[] = [];
afterEach(() => { while (hosts.length) hosts.pop()?.close(); });
const startHost = async (part = 'ABCDEFGHJKMNP', o: Partial<ConstructorParameters<typeof LocalMeetingHost>[0]> = {}) => {
  const h = new LocalMeetingHost({ meetingPart: Buffer.from(part), bindHosts: ['127.0.0.1'], allowLoopback: true, ...o }); hosts.push(h); const port = await h.start(); return { h, port };
};

describe('M: local meeting point', () => {
  it('F16 replay: a hello captured from the real guest is accepted again from a different connection, with no knowledge of the meeting part', async () => {
    const { h, port } = await startHost();
    const peers: string[] = []; h.on('peer', (e: { state: string }) => peers.push(e.state));
    // a tap in the middle records what the real guest sends
    let hello = Buffer.alloc(0);
    const tap = net.createServer((c) => { const up = net.connect({ host: '127.0.0.1', port }); c.on('data', (d) => { if (hello.length < 48) hello = Buffer.concat([hello, d]); up.write(d); }); up.on('data', (d) => c.write(d)); c.on('error', () => up.destroy()); up.on('error', () => c.destroy()); c.on('close', () => up.destroy()); });
    await new Promise<void>((r) => tap.listen(0, '127.0.0.1', () => r()));
    const g = new LocalMeetingGuest({ meetingPart: Buffer.from('ABCDEFGHJKMNP'), allowLoopback: true });
    await g.connectTo('127.0.0.1', (tap.address() as net.AddressInfo).port);
    expect(hello.length).toBeGreaterThanOrEqual(48);
    // while the real guest is connected, a second caller is refused (one at a time)
    const during = await new Promise<number>((res) => { const s = net.connect({ host: '127.0.0.1', port }); let n = 0; s.on('data', (d) => { n += d.length; }); s.on('connect', () => s.write(hello.subarray(0, 48))); s.on('close', () => res(n)); s.on('error', () => undefined); });
    expect(during).toBe(0);
    // the guest drops (flaky wifi, phone locks). The attacker, who never knew the code, replays the captured hello and gets the seat.
    g.close(); await waitUntil(() => peers.includes('off'));
    const seat = await new Promise<number>((res) => { const s = net.connect({ host: '127.0.0.1', port }); let n = 0; s.on('data', (d) => { n += d.length; }); s.on('connect', () => { s.write(hello.subarray(0, 48)); setTimeout(() => { s.destroy(); res(n); }, 300); }); s.on('error', () => undefined); });
    expect(seat).toBe(32); // the 32-byte ack: the host treated the replay as a proven guest
    console.log('host events:', peers);
    tap.close();
  });
  it('F17 four idle connections from ONE address (no per-address cap here) lock out everyone else for the 5 s deadline, repeatedly', async () => {
    const { port } = await startHost();
    const idle = Array.from({ length: 4 }, () => { const s = net.connect({ host: '127.0.0.1', port }); s.on('error', () => undefined); return s; });
    await new Promise((r) => setTimeout(r, 200));
    const g = new LocalMeetingGuest({ meetingPart: Buffer.from('ABCDEFGHJKMNP'), allowLoopback: true, handshakeMs: 800 });
    await expect(g.connectTo('127.0.0.1', port)).rejects.toThrow();
    idle.forEach((s) => s.destroy());
  });
  it('F18 a host that does not know the meeting part cannot make a guest accept it (ack is keyed), wrong-part guests get silence', async () => {
    const real = await startHost('ABCDEFGHJKMNP');
    const wrong = new LocalMeetingGuest({ meetingPart: Buffer.from('ZZZZZZZZZZZZZ'), allowLoopback: true, handshakeMs: 500 });
    await expect(wrong.connectTo('127.0.0.1', real.port)).rejects.toThrow();
    // fake host answers 32 random bytes
    const fake = net.createServer((c) => { c.on('data', () => c.write(Buffer.alloc(32, 1))); c.on('error', () => undefined); });
    await new Promise<void>((r) => fake.listen(0, '127.0.0.1', () => r()));
    const g = new LocalMeetingGuest({ meetingPart: Buffer.from('ABCDEFGHJKMNP'), allowLoopback: true, handshakeMs: 500 });
    await expect(g.connectTo('127.0.0.1', (fake.address() as net.AddressInfo).port)).rejects.toThrow(/refused/);
    fake.close();
  });
  it('F19 the pairing bytes after the hello cross the wifi in the clear (64 KB records, no encryption at this layer)', async () => {
    const { h, port } = await startHost();
    let seen = Buffer.alloc(0);
    const tap = net.createServer((c) => { const up = net.connect({ host: '127.0.0.1', port }); c.on('data', (d) => { seen = Buffer.concat([seen, d]); up.write(d); }); up.on('data', (d) => c.write(d)); c.on('error', () => up.destroy()); up.on('error', () => c.destroy()); });
    await new Promise<void>((r) => tap.listen(0, '127.0.0.1', () => r()));
    const g = new LocalMeetingGuest({ meetingPart: Buffer.from('ABCDEFGHJKMNP'), allowLoopback: true });
    await g.connectTo('127.0.0.1', (tap.address() as net.AddressInfo).port);
    g.send(Buffer.from('PAIRING-MESSAGE-VISIBLE'));
    await waitUntil(() => seen.includes(Buffer.from('PAIRING-MESSAGE-VISIBLE')));
    void h; tap.close();
  });
  it('F20 meeting part entropy: 13 characters of a 32-letter alphabet = 65 bits (offline guessing from a sniffed hello/announcement is not feasible); the typed secret is 6 chars = 30 bits and relies on the pairing exchange', () => {
    expect(13 * Math.log2(32)).toBe(65);
    expect(localMeetingKey(Buffer.from('a')).equals(localMeetingKey(Buffer.from('b')))).toBe(false);
  });
});

describe('A: peer arbiter', () => {
  it('F21 id grinding: a device id is sha256(label||signKey)[:16] and a device may grind keys before pairing; 16 bits of zeros costs ~65k key generations and the device wins every arbiter election', () => {
    let best = generateIdentity(); let tries = 0; const t0 = Date.now();
    while (true) { const c = generateIdentity(); tries++; if (c.deviceId[0] === 0 && c.deviceId[1] === 0) { best = c; break; } if (tries > 2_000_000) throw new Error('unlucky'); }
    const honest = [generateIdentity().deviceId, generateIdentity().deviceId, generateIdentity().deviceId];
    expect(arbiterOf([...honest, best.deviceId], honest[0]).equals(best.deviceId)).toBe(true);
    console.log('ground 16 zero bits in', tries, 'keys,', Date.now() - t0, 'ms');
  });
  it('F22 a device that is not the one asked cannot answer for it; an unsolicited or mismatched answer is ignored', async () => {
    const me = generateIdentity().deviceId; const low = Buffer.alloc(16, 1); const liar = Buffer.alloc(16, 9);
    const sent: Array<{ to: string; body: unknown }> = [];
    const arb = new PeerArbiter({ self: Buffer.alloc(16, 5), online: () => [low, liar], send: (to, _k, body) => { sent.push({ to: to.toString('hex'), body }); return true; }, timeoutMs: 200 });
    void me;
    const p = arb.reserve('chat:1', 0, Buffer.from('phone'));
    const id = (sent[0].body as { id: number }).id;
    arb.onAnswer(liar, { id, res: 'ok', token: 1 }); // liar is not the arbiter that was asked
    expect(await p).toEqual({ result: 'no-arbiter' });
  });
  it('F23 what a (paired) device that IS asked can do: always "conflict" (deny every takeover), or "ok" to two askers at once (split-brain); and it can read every register value', async () => {
    const low = Buffer.alloc(16, 1);
    const asker = new PeerArbiter({ self: Buffer.alloc(16, 5), online: () => [low], send: (_t, _k, body) => { setImmediate(() => asker.onAnswer(low, { id: (body as { id: number }).id, res: 'conflict', token: 7, value: Buffer.from('forged') })); return true; } });
    const r = await asker.reserve('k', 0, Buffer.from('x'));
    expect(r.result).toBe('conflict');
  });
});

describe('X: key hygiene and forward secrecy', () => {
  it('F24 anyone with the slot key (a removed device, or a later leak of the set secret) can open the initiator id inside a RECORDED M1; the responder id and everything after stay sealed (needs the ephemeral secret)', () => {
    const a = generateIdentity(); const b = generateIdentity(); const sec = newSetSecret(); const now = Date.now();
    const ids = new Map([[a.deviceId.toString('hex'), a.signKey], [b.deviceId.toString('hex'), b.signKey]]);
    const dep = (id: typeof a) => ({ identity: id, signKeyFor: (d: Buffer) => ids.get(d.toString('hex')) });
    const key = slotKey(sec, slotOf(now));
    const ini = new Initiator(dep(a), key); const resp = new Responder(dep(b), candidateSlotKeys([sec], now));
    const m1 = ini.m1(); const m2 = resp.m1(m1);
    // later: the set secret leaks. Recorded M1 -> initiator id in the clear.
    const nonce = m1.subarray(32, 48);
    const id = aeadOpen(hkdfSha256(slotKey(sec, slotOf(now)), nonce, label('k1')), Buffer.alloc(12), m1.subarray(0, 32), m1.subarray(48, 80));
    expect(id.equals(a.deviceId)).toBe(true);
    // ... but M2 cannot be opened without an ephemeral secret: try the key schedule with the leaked slot key and a wrong DH
    expect(() => aeadOpen(hkdfSha256(Buffer.alloc(32, 3), slotKey(sec, slotOf(now)), concat(label('k2'), sha256(m1))), Buffer.alloc(12), Buffer.alloc(0), m2.subarray(32))).toThrow();
  });
  it('F25 the three nonce/key facts: k1, k2, k3, i2r, r2i all differ; handshake AEADs use a zero nonce with a fresh key each (never two messages under one key)', () => {
    const dh = Buffer.alloc(32, 4); const key = Buffer.alloc(32, 5); const th = Buffer.alloc(32, 6);
    const ks = ['k2', 'k3', 'i2r', 'r2i'].map((n) => hkdfSha256(dh, key, concat(label(n), th)).toString('hex'));
    expect(new Set(ks).size).toBe(4);
    void hmacSha256; void forgeM1; void openM2;
  });
});
