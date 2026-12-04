import dns from 'dns';
import net from 'net';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryHub } from '@src/main/mesh/carrier-memory';
import { u32 } from '@src/main/mesh/crypto/bytes';
import { generateIdentity } from '@src/main/mesh/crypto/identity';
import { DirectCarrier } from '@src/main/mesh/direct/peers';
import { PathCarrier } from '@src/main/mesh/direct/path-carrier';
import { UdpDiscovery, isPrivateAddress, makeAnnouncement, readAnnouncement, type PacketSocket } from '@src/main/mesh/direct/discovery';
import { M1_BYTES, M2_BYTES, Initiator, slotKey, slotOf, candidateSlotKeys } from '@src/main/mesh/direct/proto';
import { newSetSecret } from '@src/main/mesh/crypto/keys';
import { noteBody } from '@src/main/mesh/wire';
import { secret, send, waitUntil, world } from '@t/mesh/direct-world';
import { exchange, slotNow } from './attacker';

type World = Awaited<ReturnType<typeof world>>;
const open: World[] = [];
const mk = async (names: string[], o: Parameters<typeof world>[1] = {}): Promise<World> => { const w = await world(names, o); open.push(w); return w; };
afterEach(async () => { while (open.length) await (open.pop() as World).stop(); });

/** Handshake as a raw authenticated client (an attacker who IS a roster member, or a removed one inside its 5 s window). */
async function rawClient(port: number, id: ReturnType<typeof generateIdentity>, signKeyFor: (d: Buffer) => Buffer | undefined, sec = secret) {
  const ini = new Initiator({ identity: id, signKeyFor }, slotNow(sec));
  const s = net.connect({ host: '127.0.0.1', port }); s.on('error', () => undefined);
  let buf = Buffer.alloc(0);
  return new Promise<{ s: net.Socket; send: (b: Buffer) => void; got: Buffer[] }>((resolve, reject) => {
    const got: Buffer[] = [];
    s.on('connect', () => s.write(ini.m1()));
    const onData = (d: Buffer): void => {
      buf = Buffer.concat([buf, d]);
      if (buf.length < M2_BYTES) return;
      s.off('data', onData);
      try {
        const m3 = ini.m2(buf.subarray(0, M2_BYTES)); s.write(m3); const ch = ini.channel(m3);
        s.on('data', (x) => got.push(x));
        resolve({ s, got, send: (plain) => { const rec = ch.seal(plain); s.write(Buffer.concat([u32(rec.length), rec])); } });
      } catch (e) { reject(e); }
    };
    s.on('data', onData); setTimeout(() => reject(new Error('no m2')), 3000);
  });
}

describe('L: after the handshake', () => {
  it('F7 removed device keeps an accepted connection up to 5 s (revalidate is a 5 s timer, nothing calls it on a roster change): the carrier still reads and acknowledges its records; the LINK refuses the frame', async () => {
    const w = await mk(['A', 'B', 'C'], { connect: true });
    await w.remove('A', 'C');
    const t0 = Date.now();
    // C is still connected at carrier level right after the roster change
    expect(w.devs.A.direct.hasPeer(w.devs.C.hex)).toBe(true);
    // C (a real device with a real Link) sends a durable frame in that window
    let accepted = 0;
    const orig = w.devs.A.link.receiveOffered.bind(w.devs.A.link);
    w.devs.A.link.receiveOffered = (async (...a: Parameters<typeof orig>) => { accepted++; return orig(...a); }) as never;
    void send(w.devs.C, 'from removed C').catch(() => undefined);
    await waitUntil(() => accepted > 0, 3000);
    expect(accepted).toBe(1);
    await new Promise((r) => setTimeout(r, 200));
    expect(w.devs.A.got).not.toContain('from removed C');       // the link rejects it: no injection
    await waitUntil(() => !w.devs.A.direct.hasPeer(w.devs.C.hex), 7000);
    console.log('removed device dropped after', Date.now() - t0, 'ms');
  });
  it('F8 O(n^2) buffering: an authenticated peer trickling one big record in 256 B pieces makes the receiver recopy the whole buffer each piece', async () => {
    const w = await mk(['A', 'B'], { connect: false });
    const c = await rawClient(w.devs.A.direct.port, w.devs.B.id, (d) => w.devs.B.roster.signKeyFor(d));
    // a valid-looking big record: seal 2 MB of zeros so length is legal; the receiver rejects it at open() at the END, after buffering it all
    const { Initiator: _I } = await import('@src/main/mesh/direct/proto'); void _I;
    const big = Buffer.alloc(2 * 1024 * 1024, 1);
    // we do not need a valid ciphertext: only the length prefix + bytes (it fails auth at the end, which is the point)
    const wire = Buffer.concat([u32(big.length), big]);
    let maxLag = 0; let last = Date.now();
    const timer = setInterval(() => { const n = Date.now(); maxLag = Math.max(maxLag, n - last - 10); last = n; }, 10);
    const t0 = Date.now();
    c.s.setNoDelay(true);
    for (let off = 0; off < 1024 * 1024; off += 256) { c.s.write(wire.subarray(off, off + 256)); await new Promise((r) => setTimeout(r, 0)); }
    c.s.destroy(); await new Promise((r) => setTimeout(r, 200));
    clearInterval(timer);
    console.log('1MB of one record in 256B pieces: receiver busy, event-loop lag max', maxLag, 'ms, total', Date.now() - t0, 'ms');
    c.s.destroy();
  });
  it('F9 hostile lengths after auth: 0, 15, 0xFFFFFFFF, 8 MB + 64 KB + 1 each drop only that connection and allocate nothing', async () => {
    const w = await mk(['A', 'B'], { connect: false });
    for (const len of [0, 15, 0xffffffff, 8 * 1024 * 1024 + 64 * 1024 + 1]) {
      const c = await rawClient(w.devs.A.direct.port, w.devs.B.id, (d) => w.devs.B.roster.signKeyFor(d));
      await waitUntil(() => w.devs.A.direct.hasPeer(w.devs.B.hex));
      const rss0 = process.memoryUsage().rss;
      c.s.write(u32(len));
      await waitUntil(() => !w.devs.A.direct.hasPeer(w.devs.B.hex), 3000);
      expect(process.memoryUsage().rss - rss0).toBeLessThan(50 * 1024 * 1024);
      c.s.destroy();
    }
  });
  it('F10 pre-auth buffer cap: after M2 is sent the listener reads at most one 64 KB chunk beyond M3 before failing; 5 MB of junk is not buffered', async () => {
    const w = await mk(['A', 'B'], { connect: false });
    const ini = new Initiator({ identity: w.devs.B.id, signKeyFor: () => undefined }, slotNow(secret));
    const s = net.connect({ host: '127.0.0.1', port: w.devs.A.direct.port }); s.on('error', () => undefined);
    let m2 = 0; s.on('data', (d) => { m2 += d.length; });
    s.on('connect', () => s.write(ini.m1()));
    await waitUntil(() => m2 === M2_BYTES);
    const rss0 = process.memoryUsage().rss;
    s.write(Buffer.alloc(79)); // one byte short of M3: waits
    await new Promise((r) => setTimeout(r, 50));
    s.write(Buffer.alloc(5 * 1024 * 1024));
    await new Promise((r) => setTimeout(r, 300));
    expect(process.memoryUsage().rss - rss0).toBeLessThan(40 * 1024 * 1024);
    s.destroy();
  });
});

describe('P: path switching and the receiver ack', () => {
  it('F11 receiveOffered says "taken" for a group the receiver does not follow; with every member reachable directly the relay is never given the frame, so a device that follows later never gets it from the relay', async () => {
    const hub = new MemoryHub();
    const w = await mk(['A', 'B'], { hub, connect: true });
    expect(w.devs.B.link.isFollowing('h')).toBe(false);
    const r = await w.devs.A.link.sendDurable({ group: 'h', kind: 'note', body: noteBody('for a chat B does not follow yet') });
    expect(r.counter).toBeGreaterThanOrEqual(0);
    const stored = hub.groups.get('h')?.length ?? 0;
    // B starts following afterwards and asks the relay
    w.devs.B.link.follow('h'); await w.devs.B.link.sync('h');
    await new Promise((r2) => setTimeout(r2, 300));
    console.log('relay stored', stored, 'frames for group h; B received', w.devs.B.got.length);
    expect(stored).toBe(0);
    expect(w.devs.B.got).toEqual([]); // LOST on this path (the sender believes it stored it)
  });
  it('F11 control: the same send with the direct path cut is delivered through the relay after B follows', async () => {
    const hub = new MemoryHub();
    const w = await mk(['A', 'B'], { hub, connect: false });
    await w.devs.A.link.sendDurable({ group: 'h', kind: 'note', body: noteBody('via relay') });
    w.devs.B.link.follow('h'); await w.devs.B.link.sync('h');
    await waitUntil(() => w.devs.B.got.length === 1, 3000);
    expect(w.devs.B.got).toEqual(['via relay']);
  });
});

describe('D: discovery', () => {
  const fakeBus = () => {
    const subs: Array<{ cb: (p: Buffer, f: string) => void }> = [];
    const sock = (): PacketSocket => { const me = { cb: (_p: Buffer, _f: string) => undefined }; subs.push(me); return { send: () => undefined, onPacket: (c) => { me.cb = c; }, close: () => undefined }; };
    return { sock, inject: (p: Buffer, from: string) => subs.forEach((s) => s.cb(p, from)) };
  };
  it('F12 a captured announcement replayed from ANOTHER address makes members dial that address (the mac does not cover the sender), and the dialler hands over a valid, replayable M1', async () => {
    const w = await mk(['A', 'B'], { connect: false });
    const bus = fakeBus();
    // attacker listens on 127.0.0.9 at the SAME port number the real device announced (it only needs that port free on its own address)
    const port = w.devs.B.direct.port;
    const got: Buffer[] = [];
    const evil = net.createServer((c) => { c.on('data', (d) => got.push(d)); c.on('error', () => undefined); });
    await new Promise<void>((r) => evil.listen(port, '127.0.0.9', () => r()));
    const a = new DirectCarrier({ identity: w.devs.A.id, secrets: () => new Map([[1, secret]]), signKeyFor: (d) => w.devs.A.roster.signKeyFor(d), bindHosts: ['127.0.0.1'], allowLoopback: true,
      discovery: new UdpDiscovery({ socket: bus.sock, interfaces: () => [], everyMs: 3_600_000, allowLoopback: true }) });
    await a.start();
    // eavesdropper copies one real announcement of B (it never needs the secret) and re-sends it from 127.0.0.9
    const captured = makeAnnouncement(slotNow(secret), port);
    bus.inject(captured, '127.0.0.9');
    await waitUntil(() => got.length > 0, 3000);
    const m1 = Buffer.concat(got);
    expect(m1.length).toBe(M1_BYTES);
    // the stolen M1 is a valid first message of A: replay it at B and B answers
    expect((await exchange(w.devs.B.direct.port, m1)).length).toBe(M2_BYTES);
    await a.stop(); evil.close();
  });
  it('F13 an announcement made with an OLD secret (a removed device holds it) is accepted by readAnnouncement: the receiver tries every secret it holds', () => {
    const oldS = newSetSecret(); const newS = newSetSecret(); const now = Date.now();
    const pkt = makeAnnouncement(slotKey(oldS, slotOf(now)), 40000);
    expect(readAnnouncement(pkt, candidateSlotKeys([oldS, newS], now))).toEqual({ port: 40000 });
  });
  it('F14 cost of one junk 30-byte UDP packet (every packet pays 3 x secrets slot-key derivations + 3 x secrets MACs BEFORE the magic is looked at)', () => {
    const pkt = Buffer.alloc(30, 9); const now = Date.now();
    for (const S of [1, 4, 16]) {
      const secs = Array.from({ length: S }, () => newSetSecret());
      const N = 20000; const t0 = process.hrtime.bigint();
      for (let i = 0; i < N; i++) readAnnouncement(pkt, candidateSlotKeys(secs, now));
      const us = Number(process.hrtime.bigint() - t0) / 1000 / N;
      console.log(`secrets=${S}: ${us.toFixed(1)} us/packet -> ~${Math.round(1e6 / us)} packets/s saturate one core`);
    }
    expect(true).toBe(true);
  });
  it('F15 address filter table', async () => {
    const rows: Array<[string, boolean]> = [['10.0.0.1', true], ['172.16.0.1', true], ['172.31.255.1', true], ['172.32.0.1', false], ['192.168.1.1', true], ['169.254.1.1', true], ['100.64.0.1', false], ['8.8.8.8', false], ['0.0.0.0', false], ['255.255.255.255', false], ['224.0.0.251', false], ['127.0.0.1', false],
      ['::1', false], ['::', false], ['fe80::1', true], ['fe80::1%eth0', true], ['fd00::1', true], ['fc00::1', true], ['ff02::fb', false], ['2001:db8::1', false], ['::ffff:10.0.0.1', true], ['::ffff:8.8.8.8', false], ['::ffff:0a00:0001', false], ['::ffff:127.0.0.1', false], ['example.com', false], ['10.0.0.1.evil.com', false], ['10.0.0.256', false], ['010.0.0.1', true], ['192.168.001.001', true], ['10.1', false], ['0x0a.0.0.1', false], ['10.0.0.1\n', false], ['fe80::', true], ['febf::1', true], ['fec0::1', false]];
    const bad = rows.filter(([ip, want]) => isPrivateAddress(ip) !== want).map(([ip, want]) => `${ip} expected ${want}`);
    console.log('filter disagreements with intent:', bad);
    // the one that matters: "010.0.0.1" passes the filter; what does the resolver turn it into?
    const r = await new Promise<string>((res) => dns.lookup('010.0.0.1', { family: 4 }, (e, a) => res(e ? 'error:' + e.code : a)));
    console.log('dns.lookup("010.0.0.1") ->', r, '(octal: 010 = 8)');
    expect(bad).toEqual([]);
  });
});
