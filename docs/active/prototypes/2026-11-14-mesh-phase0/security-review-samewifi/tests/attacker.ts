// Attacker toolkit: re-implements the handshake's byte rules FROM THE CODE (proto.ts) so a test can play a hostile peer.
import net from 'net';
import { LABEL, concat, hkdfSha256, hmacSha256, random, sha256, utf8 } from '@src/main/mesh/crypto/bytes';
import { aeadOpen, aeadSeal } from '@src/main/mesh/crypto/aead';
import { x25519Dh, x25519PublicFromSecret } from '@src/main/mesh/crypto/curves';
import { slotKey, slotOf } from '@src/main/mesh/direct/proto';

export const label = (s: string): Buffer => utf8(`${LABEL}direct/${s}\0`);
const Z = Buffer.alloc(12);

/** M1 as the code builds it, but naming ANY device id as the sender (a set-secret holder can). */
export function forgeM1(key: Buffer, claimedId: Buffer) {
  const sk = random(32); const eph = x25519PublicFromSecret(sk); const nonce = random(16);
  const enc = aeadSeal(hkdfSha256(key, nonce, label('k1')), Z, eph, claimedId);
  const body = concat(eph, nonce, enc);
  const m1 = concat(body, hmacSha256(key, concat(label('m1'), body)));
  return { m1, sk, eph };
}
/** Open M2 the way the real initiator does; returns the responder's device id and signature. Throws if it does not open. */
export function openM2(key: Buffer, a: { m1: Buffer; sk: Buffer }, m2: Buffer) {
  const dh = x25519Dh(a.sk, m2.subarray(0, 32));
  const plain = aeadOpen(hkdfSha256(dh, key, concat(label('k2'), sha256(a.m1))), Z, Buffer.alloc(0), m2.subarray(32));
  return { devR: plain.subarray(0, 16), sigR: plain.subarray(16), ephR: m2.subarray(0, 32) };
}
export const slotNow = (secret: Buffer, now = Date.now()): Buffer => slotKey(secret, slotOf(now));

/** Send bytes to a listener, collect everything it answers, resolve on close or after `ms`. */
export function exchange(port: number, bytes: Buffer, ms = 400, host = '127.0.0.1'): Promise<Buffer> {
  return new Promise((resolve) => {
    const s = net.connect({ host, port }); const got: Buffer[] = [];
    s.on('error', () => undefined); s.on('data', (d) => got.push(d));
    s.on('connect', () => s.write(bytes));
    const done = (): void => { s.destroy(); resolve(Buffer.concat(got)); };
    s.on('close', done); setTimeout(done, ms);
  });
}
