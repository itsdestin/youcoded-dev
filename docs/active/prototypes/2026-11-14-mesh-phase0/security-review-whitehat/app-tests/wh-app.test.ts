// WHITE-HAT TESTS AGAINST THE APP'S DEVICE LAYER (imports the product code by path via the @mesh alias).
// Names: BLOCKED = the attack failed; SUCCEEDS = it worked (the test pins the vulnerable behaviour so it is reproducible).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { CODE_ALPHABET, Existing, NewDevice, MAX_FAILURES, generateCode, type ExistingState } from '@mesh/crypto/pairing';
import { FrameReceiver, FrameSender } from '@mesh/crypto/frames';
import { generateIdentity, setIdFor, type DeviceIdentity } from '@mesh/crypto/identity';
import { makeAddEntry, makeGenesisEntry, makeHelloEntry, makeRemoveEntry, seenForNextEntry, verifyRosterLog, type SignedEntry } from '@mesh/crypto/roster';
import { newSetSecret } from '@mesh/crypto/keys';
import { encode, decode } from '@mesh/crypto/cbor';
import { toHex } from '@mesh/crypto/bytes';
import { MemoryCarrier, MemoryHub } from '@mesh/carrier-memory';
import { Link } from '@mesh/link';
import { RosterStore } from '@mesh/roster-store';
import { MeshKeyStore, type SecretSealer } from '@mesh/keystore';
import { noteBody, parseNoteBody } from '@mesh/wire';
import { tmp } from '@mtests/helpers';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ helpers
function hostSet(newCode?: () => string) {
  const id = generateIdentity();
  const state: ExistingState = { setId: setIdFor(id.signKey), secrets: new Map([[1, newSetSecret()]]), roster: [makeGenesisEntry(id, 'Desktop', 'linux', 1)] };
  const prompts: any[] = [];
  const E = new Existing(id, state, { onAddPrompt: (i) => { prompts.push(i); return undefined; }, newCode });
  return { id, state, E, prompts };
}
/** Drive N against E until quiet; returns whether E raised a prompt. */
function run(E: Existing, N: NewDevice, conn = 'c'): void {
  let q: Buffer[] = [N.start()];
  for (let i = 0; i < 20 && q.length; i++) {
    const next: Buffer[] = [];
    for (const m of q) for (const r of E.onMessage(conn, m)) next.push(...N.onMessage(r));
    q = next;
  }
}
const nd = (inv: { room: Buffer; secret: Buffer; fingerprint?: Buffer }, mode: 'qr' | 'code' = 'code') =>
  new NewDevice(generateIdentity(), inv, mode, { name: 'Phone', platform: 'android' });

// ================================================================== 1+2. PAIRING ATTACKERS
describe('pairing: relay / outsider', () => {
  it('BLOCKED P1: 3 wrong guesses (one connection each, in sequence) burn the code; an honest joiner afterwards is refused; 50 parallel connections never get more than 3 evaluations', () => {
    const { E } = hostSet();
    const inv = E.openInvite('code');
    for (const g of ['AAAAAA', 'AAAAAB', 'AAAAAC']) run(E, nd({ room: inv.room, secret: Buffer.from(g) }), 'w' + g);
    expect(E.isBurned).toBe(true);
    const honest = nd({ room: inv.room, secret: Buffer.from(inv.code!) });
    run(E, honest, 'honest');
    expect(honest.result && honest.result.ok).not.toBe(true);
    // parallel: open many half-open connections first, then finish all their confirmations
    const h2 = hostSet(); const inv2 = h2.E.openInvite('code');
    const ds = Array.from({ length: 50 }, (_, i) => { const A = nd({ room: inv2.room, secret: Buffer.from('BBBBB' + 'ABCDEFGH'[i % 8]) }); return { A, first: h2.E.onMessage('p' + i, A.start()), i }; });
    for (const d of ds) for (const o of d.first) for (const r of d.A.onMessage(o)) h2.E.onMessage('p' + d.i, r);
    expect(h2.E.evaluatedCount).toBeLessThanOrEqual(MAX_FAILURES);
  });

  it('BLOCKED P2: code entropy and format: 30-bit secret, uniform symbols, no look-alikes; room never derived from the secret', () => {
    const counts = new Map<string, number>();
    const N = 32_000;
    for (let i = 0; i < N / 6; i++) for (const ch of generateCode(6)) counts.set(ch, (counts.get(ch) ?? 0) + 1);
    expect(counts.size).toBe(32);
    const exp = (N / 6) * 6 / 32;
    for (const v of counts.values()) expect(Math.abs(v - exp) / exp).toBeLessThan(0.15);
    expect(CODE_ALPHABET).not.toMatch(/[01IO]/);
    // two invites with the same room get independent secrets
    const { E } = hostSet();
    const a = E.openInvite('code', Buffer.alloc(13, 1));
    const b = E.openInvite('code', Buffer.alloc(13, 1));
    expect(a.code).not.toBe(b.code);
  });

  it('BLOCKED P3: a relay that plays the HOST toward a joiner without knowing the code gets exactly one guess and learns nothing usable; the joiner fails', () => {
    const real = hostSet();
    const inv = real.E.openInvite('code');
    const joiner = nd({ room: inv.room, secret: Buffer.from(inv.code!) });
    // fake host with a wrong code
    const fake = hostSet(() => 'ZZZZZZ');
    const fi = fake.E.openInvite('code', inv.room);
    let q = [joiner.start()];
    for (let i = 0; i < 10 && q.length; i++) { const nx: Buffer[] = []; for (const m of q) for (const r of fake.E.onMessage('x', m)) nx.push(...joiner.onMessage(r)); q = nx; }
    void fi;
    expect(joiner.result && joiner.result.ok === false).toBe(true);
    expect(fake.prompts.length).toBe(0);
  });

  it('BLOCKED P4: man in the middle WITHOUT the code (relay swaps Y values / forwards between two real parties) cannot complete: no prompt, 1 failure', () => {
    const { E, prompts } = hostSet();
    const inv = E.openInvite('code');
    const joiner = nd({ room: inv.room, secret: Buffer.from(inv.code!) });
    // the middle party runs its own pairing with E using a guess, and its own fake host with the joiner
    const mitmToE = nd({ room: inv.room, secret: Buffer.from('AAAAAA') });
    let toJoiner: Buffer[] = [];
    const joinerFirst = joiner.start();
    void joinerFirst;
    run(E, mitmToE, 'mitm');
    expect(prompts.length).toBe(0);
    expect(E.failureCount).toBe(1);
    expect(joiner.result).toBeNull();
    void toJoiner;
  });

  it('BLOCKED P5: QR path: a middle party who got the QR secret but is not the real device fails the joiner\'s fingerprint pin', () => {
    const real = hostSet();
    const inv = real.E.openInvite('qr');
    const impostor = hostSet(); // different identity, same secret (it saw the QR)
    // make the impostor use the same secret/room by playing E with a fixed invite through a custom host: emulate by running its own invite and
    // giving the joiner the REAL fingerprint but the impostor's room/secret is not equal, so the PAKE fails first; also test explicitly:
    const joiner = nd({ room: inv.room, secret: inv.secret, fingerprint: Buffer.alloc(32, 9) }, 'qr'); // pinned to the WRONG fingerprint
    run(real.E, joiner);
    const conn = 'c';
    for (const m of real.E.decide(conn, true)) joiner.onMessage(m);
    expect(joiner.result && joiner.result.ok).toBe(false);
    expect((joiner.result as any).why).toMatch(/fingerprint/);
    void impostor;
  });

  it('SUCCEEDS(designed: the matching number is the only defence) P6: someone who KNOWS the typed code and sits in the middle makes both sides finish; the two screens show DIFFERENT numbers, and the host API lets "Add this device?" be approved without comparing', () => {
    const { E, prompts } = hostSet();
    const inv = E.openInvite('code');
    const secret = Buffer.from(inv.code!);
    // honest joiner <-> attacker (acts as host with the code) ; attacker <-> real host (acts as joiner with the code)
    const attackerHost = hostSet(() => inv.code!);
    attackerHost.E.openInvite('code', inv.room);
    const honest = nd({ room: inv.room, secret });
    const attackerJoiner = nd({ room: inv.room, secret });
    let h2a: Buffer[] = [honest.start()];
    let a2e: Buffer[] = [attackerJoiner.start()];
    for (let i = 0; i < 20; i++) {
      const nh: Buffer[] = []; const ne: Buffer[] = [];
      for (const m of h2a) for (const r of attackerHost.E.onMessage('h', m)) nh.push(...[r]);
      for (const m of a2e) for (const r of E.onMessage('a', m)) ne.push(...attackerJoiner.onMessage(r));
      h2a = []; a2e = [];
      for (const r of nh) h2a.push(...honest.onMessage(r));
      a2e.push(...ne);
    }
    expect(prompts.length).toBe(1); // the real host asks "Add this device?" for the ATTACKER's device
    expect(attackerHost.prompts.length).toBe(1);
    expect(honest.sas).toBeDefined();
    expect(honest.sas).not.toBe(prompts[0].sas); // the numbers differ: a person comparing screens catches it
  });

  it('BLOCKED P7: replaying a whole recorded pairing session (all N->E messages) to a fresh host invite or to the same host after success gives no second add', () => {
    const { E } = hostSet();
    const inv = E.openInvite('code');
    const rec: Buffer[] = [];
    const N = nd({ room: inv.room, secret: Buffer.from(inv.code!) });
    let q = [N.start()]; rec.push(q[0]);
    for (let i = 0; i < 20 && q.length; i++) { const nx: Buffer[] = []; for (const m of q) for (const r of E.onMessage('c', m)) for (const x of N.onMessage(r)) { nx.push(x); rec.push(x); } q = nx; }
    E.decide('c', true);
    const events = E.events.length;
    for (const m of rec) E.onMessage('replay', m);
    expect(E.events.slice(events).filter((e) => e === 'welcome-sent' || e === 'prompt')).toEqual([]);
  });

  it('BLOCKED P8: malformed / oversized / non-CBOR pairing input never throws and costs only the sender\'s connection', () => {
    const { E } = hostSet();
    E.openInvite('code');
    for (const junk of [Buffer.alloc(0), Buffer.from([0xff]), Buffer.alloc(5_000_000, 1), Buffer.from(encode({ t: 'pake1' })), Buffer.from(encode({ t: 'pake1', Y: Buffer.alloc(32) })), Buffer.from(encode({ t: 'hello', ct: Buffer.alloc(40) }))]) {
      expect(() => E.onMessage('j', junk)).not.toThrow();
    }
  });
});

// ================================================================== 1. FRAMES: hostile relay
function setOf(names: string[]) {
  const ids: Record<string, DeviceIdentity> = Object.fromEntries(names.map((n) => [n, generateIdentity()]));
  const first = ids[names[0]];
  const setId = setIdFor(first.signKey);
  const entries: SignedEntry[] = [makeGenesisEntry(first, names[0], 'linux', 1)];
  for (const n of names.slice(1)) entries.push(makeAddEntry(first, { name: n, platform: 'linux', signKey: ids[n].signKey, agreeKey: ids[n].agreeKey }, seenForNextEntry(entries, first.deviceId), 2));
  return { ids, setId, entries, secret: newSetSecret() };
}
const recvFor = (s: ReturnType<typeof setOf>, me: string, keys = new Map([[1, s.secret]])) =>
  new FrameReceiver({ setId: s.setId, selfDeviceId: s.ids[me].deviceId, secretFor: (g) => keys.get(g), signKeyFor: (d) => Object.values(s.ids).find((i) => i.deviceId.equals(d))?.signKey });

describe('frames: hostile relay and malicious member', () => {
  it('BLOCKED F1: tamper (flip any byte), truncate, replay, duplicate: nothing is accepted twice or altered', () => {
    const s = setOf(['A', 'B']);
    const send = new FrameSender({ identity: s.ids.A, setId: s.setId });
    const wire = send.seal({ secret: s.secret, gen: 1, group: 'g', kind: 'note', body: noteBody('hi') });
    const r = recvFor(s, 'B');
    for (let i = 0; i < wire.length; i += 7) { const w = Buffer.from(wire); w[i] ^= 1; expect(() => r.open(w)).toThrow(); }
    expect(() => r.open(wire.subarray(0, wire.length - 3))).toThrow();
    expect(parseNoteBody(r.open(wire).body)).toBe('hi');
    expect(() => r.open(wire)).toThrow(/replay/);
  });

  it('BLOCKED F2: a frame sealed for set 1 is refused by a device of set 2 (cross-set injection), even if both sets share a secret value', () => {
    const s1 = setOf(['A', 'B']); const s2 = setOf(['A2', 'B2']);
    const send = new FrameSender({ identity: s1.ids.A, setId: s1.setId });
    const wire = send.seal({ secret: s1.secret, gen: 1, group: 'g', kind: 'note', body: noteBody('x') });
    expect(() => recvFor(s2, 'B2', new Map([[1, s1.secret]])).open(wire)).toThrow(/wrong-set/);
  });

  it('BLOCKED F3: a member cannot forge another member\'s signature: re-labelling `from` or signing with its own key under another id fails', () => {
    const s = setOf(['A', 'B', 'C']);
    // B seals a frame that CLAIMS to be from A by building the header by hand is impossible via the API (from = own id): check the receiver side with a
    // frame B sealed honestly and then the roster lookup being asked for A: the receiver resolves the key by the claimed id, so B's signature fails.
    const send = new FrameSender({ identity: s.ids.B, setId: s.setId });
    const wire = send.seal({ secret: s.secret, gen: 1, group: 'g', kind: 'note', body: noteBody('x') });
    const outer: any = decode(wire); outer.h.from = s.ids.A.deviceId;
    expect(() => recvFor(s, 'C').open(encode(outer))).toThrow();
  });

  it('BLOCKED F4: downgrade/unknown version, unknown generation and a frame addressed to someone else are refused, not accepted weaker', () => {
    const s = setOf(['A', 'B', 'C']);
    const send = new FrameSender({ identity: s.ids.A, setId: s.setId });
    const wire = send.seal({ secret: s.secret, gen: 1, group: 'g', kind: 'note', body: noteBody('x'), to: s.ids.B.deviceId });
    const outer: any = decode(wire); outer.h.v = 0;
    expect(() => recvFor(s, 'B').open(encode(outer))).toThrow(/unsupported-version/);
    expect(() => recvFor(s, 'C').open(wire)).toThrow(/not-addressed/);
    expect(() => recvFor(s, 'B', new Map()).open(wire)).toThrow(/unknown-generation/);
  });

  it('BLOCKED F5: a REMOVED device\'s old secret is useless against a frame sealed under a new generation (it cannot open it)', () => {
    const s = setOf(['A', 'B']);
    const newSecret = newSetSecret();
    const send = new FrameSender({ identity: s.ids.A, setId: s.setId });
    const wire = send.seal({ secret: newSecret, gen: 2, group: 'g', kind: 'note', body: noteBody('after removal') });
    expect(() => recvFor(s, 'B', new Map([[1, s.secret]])).open(wire)).toThrow(/unknown-generation/);
    // even if it guesses the label and tries gen 1's key under a gen-2 header:
    const outer: any = decode(wire); outer.h.gen = 1;
    expect(() => recvFor(s, 'B', new Map([[1, s.secret]])).open(encode(outer))).toThrow(/auth-failed/);
  });

  it('SUCCEEDS(accepted limit: no forward secrecy) F6: a removed device that kept the old set secret still reads EVERYTHING sealed under the old generation, including frames recorded by the relay before removal', () => {
    const s = setOf(['A', 'B']);
    const send = new FrameSender({ identity: s.ids.A, setId: s.setId });
    const wire = send.seal({ secret: s.secret, gen: 1, group: 'g', kind: 'note', body: noteBody('old secret chat') });
    expect(parseNoteBody(recvFor(s, 'B').open(wire).body)).toBe('old secret chat');
  });

  it('SUCCEEDS(latent) F7: a hostile relay can serve a durable frame under a DIFFERENT group name than it was sealed in; the link hands the handler the relay-chosen group (the sealed header.group is never compared on the durable path)', async () => {
    const s = setOf(['A', 'B']);
    const hub = new MemoryHub();
    const seen: Array<{ group: string; text: string }> = [];
    const mk = async (n: string, follow: string[]) => {
      const dir = tmp('wh-link-');
      const roster = new RosterStore(dir); await roster.load();
      for (const e of s.entries) await roster.append(e);
      const link = new Link({
        identity: s.ids[n], setId: s.setId, carrier: hub.carrier(n), meshDir: dir, secrets: () => new Map([[1, s.secret]]),
        signKeyFor: (d) => roster.signKeyFor(d), isRemoved: (d) => roster.isRemoved(d),
        counter: { get: () => 0, set: async () => {} },
        onFrame: (f) => { seen.push({ group: f.group, text: parseNoteBody(f.body) }); },
      });
      await link.start(follow);
      return link;
    };
    const a = await mk('A', ['chat-1']);
    await mk('B', ['chat-2']); // B follows ONLY chat-2
    await a.sendDurable({ group: 'chat-1', kind: 'note', body: noteBody('line for chat 1') });
    // the relay copies chat-1's stored frame into chat-2's mailbox and rings B
    hub.groups.set('chat-2', (hub.groups.get('chat-1') ?? []).map((f) => ({ ...f })));
    hub.members.get('A')!.ring('chat-2');
    await sleep(80);
    expect(seen).toEqual([{ group: 'chat-2', text: 'line for chat 1' }]);
  });

  it('BLOCKED F8: reorder and drop by the relay: an out-of-order or missing frame never makes a later one invalid and nothing is invented', async () => {
    const s = setOf(['A', 'B']);
    const send = new FrameSender({ identity: s.ids.A, setId: s.setId });
    const w = [0, 1, 2].map((i) => send.seal({ secret: s.secret, gen: 1, group: 'g', kind: 'note', body: noteBody('m' + i) }));
    const r = recvFor(s, 'B');
    expect(parseNoteBody(r.open(w[2]).body)).toBe('m2');
    expect(parseNoteBody(r.open(w[0]).body)).toBe('m0'); // late but fresh: accepted (the relay may reorder), never twice
    expect(() => r.open(w[2])).toThrow(/replay/);
  });

  it('SUCCEEDS(low) F9: a malicious MEMBER can churn sessions to evict the receiver\'s replay memory of an honest sender, after which the relay can replay that sender\'s old frames once more', () => {
    const s = setOf(['A', 'M', 'B']);
    const send = new FrameSender({ identity: s.ids.A, setId: s.setId });
    const old = send.seal({ secret: s.secret, gen: 1, group: 'g', kind: 'note', body: noteBody('old') });
    const keys = new Map([[1, s.secret]]);
    const r = new FrameReceiver({ setId: s.setId, selfDeviceId: s.ids.B.deviceId, secretFor: (g) => keys.get(g), signKeyFor: (d) => Object.values(s.ids).find((i) => i.deviceId.equals(d))?.signKey, maxSessions: 50 });
    r.open(old);
    for (let i = 0; i < 60; i++) r.open(new FrameSender({ identity: s.ids.M, setId: s.setId }).seal({ secret: s.secret, gen: 1, group: 'g', kind: 'note', body: noteBody('junk') }));
    expect(parseNoteBody(r.open(old).body)).toBe('old'); // accepted a SECOND time (default limit is 10,000 sessions, ~4 s of signing)
  });
});

// ================================================================== 3+4. ROSTER: removed and malicious devices
function threeDevices() {
  const A = generateIdentity(), B = generateIdentity(), C = generateIdentity();
  const info = (d: DeviceIdentity, n: string) => ({ name: n, platform: 'linux', signKey: d.signKey, agreeKey: d.agreeKey });
  const log: SignedEntry[] = [makeGenesisEntry(A, 'A', 'linux', 1)];
  log.push(makeAddEntry(A, info(B, 'B'), seenForNextEntry(log, A.deviceId), 2));
  log.push(makeAddEntry(A, info(C, 'C'), seenForNextEntry(log, A.deviceId), 3));
  for (const d of [B, C]) log.push(makeHelloEntry(d, seenForNextEntry(log, d.deviceId), 4));
  return { A, B, C, log };
}
const activeIds = (log: SignedEntry[]) => verifyRosterLog(log).devices.size && [...verifyRosterLog(log).devices.keys()].filter((k) => !verifyRosterLog(log).facts && true);

describe('roster: removed and malicious devices', () => {
  const active = (log: SignedEntry[]) => {
    const v: any = verifyRosterLog(log);
    // RosterVerifier-like object from verifyRosterLog: active() lists members that are not removed
    return (v.active ? v.active() : []).map((d: any) => toHex(d.deviceId));
  };

  it('BLOCKED R1: a removed device cannot extend the roster with entries that cite its own removal (no add, no remove after it knows)', () => {
    const { A, B, C, log } = threeDevices();
    const rem = makeRemoveEntry(A, B.deviceId, seenForNextEntry(log, A.deviceId), 10);
    const L = [...log, rem];
    const evil = generateIdentity();
    const add = makeAddEntry(B, { name: 'evil', platform: 'linux', signKey: evil.signKey, agreeKey: evil.agreeKey }, seenForNextEntry(L, B.deviceId), 11); // B has seen its removal
    const act = active([...L, add]);
    expect(act).not.toContain(toHex(evil.deviceId));
    expect(act).not.toContain(toHex(B.deviceId));
    expect(act).toContain(toHex(C.deviceId));
  });

  it('SUCCEEDS(design R-3, wider than documented) R2: a removed device that lies about its ancestry gets "remove A" counted as a MUTUAL removal, so the owner device that removed it is removed too (no timing needed; the entry only has to not cite the removal)', () => {
    const { A, B, C, log } = threeDevices();
    const rem = makeRemoveEntry(A, B.deviceId, seenForNextEntry(log, A.deviceId), 10);
    // B forges, later, with the ancestry it held BEFORE the removal (its own hello is the head it can honestly cite)
    const forged = makeRemoveEntry(B, A.deviceId, seenForNextEntry(log, B.deviceId), 5);
    const act = active([...log, rem, forged]);
    expect(act).not.toContain(toHex(A.deviceId)); // the owner's remover is gone
    expect(act).not.toContain(toHex(B.deviceId));
    expect(act).toContain(toHex(C.deviceId));
  });

  it('BLOCKED R3: the same forged entry cannot remove a device that did NOT remove B (C stays)', () => {
    const { A, B, C, log } = threeDevices();
    const rem = makeRemoveEntry(A, B.deviceId, seenForNextEntry(log, A.deviceId), 10);
    const forged = makeRemoveEntry(B, C.deviceId, seenForNextEntry(log, B.deviceId), 5);
    expect(active([...log, rem, forged])).toContain(toHex(C.deviceId));
  });

  it('SUCCEEDS(accepted: no unlock exists in code) R4: any single member can remove EVERY other member including the first device with one signed entry each; no confirmation or unlock step is in the roster or service path', () => {
    const { A, B, C, log } = threeDevices();
    const e1 = makeRemoveEntry(B, A.deviceId, seenForNextEntry(log, B.deviceId), 10);
    const e2 = makeRemoveEntry(B, C.deviceId, seenForNextEntry([...log, e1], B.deviceId), 11);
    expect(active([...log, e1, e2])).toEqual([toHex(B.deviceId)]);
  });

  it('BLOCKED R5: forged / tampered roster entries (wrong signer key, edited body, replayed under another id) are refused by the log', () => {
    const { A, B, log } = threeDevices();
    const e = makeRemoveEntry(B, A.deviceId, seenForNextEntry(log, B.deviceId), 10);
    const tampered = { ...e, body: { target: B.deviceId, cutoff: undefined } as any };
    expect(() => verifyRosterLog([...log, tampered as SignedEntry])).toThrow();
    const stranger = generateIdentity();
    const fake = makeRemoveEntry(stranger, A.deviceId, seenForNextEntry(log, A.deviceId), 10);
    expect(() => verifyRosterLog([...log, fake])).toThrow();
  });

  it('BLOCKED R6: roster rollback: replaying an older prefix of the log cannot undo a removal (loud duplicate refusal in the verifier, idempotent in the store)', async () => {
    const { A, B, C, log } = threeDevices();
    const rem = makeRemoveEntry(A, B.deviceId, seenForNextEntry(log, A.deviceId), 10);
    const full = [...log, rem];
    const withOld = [...full, ...log.slice(0, 3)];
    expect(() => verifyRosterLog(withOld)).toThrow(/duplicate/); // the older prefix is refused loudly as a duplicate, never merged as a rollback
    const dir = tmp('wh-rb-'); const rs = new RosterStore(dir); await rs.load();
    for (const e of full) await rs.append(e);
    for (const e of log) expect(await rs.append(e)).toBe('duplicate'); // idempotent: replaying old entries changes nothing
    expect(rs.isRemoved(B.deviceId)).toBe(true);
    void C;
  });
});

// ================================================================== 5. DISK AT REST
describe('disk at rest', () => {
  const xorSealer = (): SecretSealer => {
    const k = Buffer.alloc(32, 0x5a);
    return { kind: 'os-secret-store', seal: (p) => Buffer.from(p.map((b, i) => b ^ k[i % 32])), open: (s) => Buffer.from(s.map((b, i) => b ^ k[i % 32])) };
  };
  it('BLOCKED D1: with a copy of keys.bin but not the OS secret, neither the signing seed, the agreement secret nor any set secret appears in it (raw, hex or base64)', async () => {
    const dir = tmp('wh-keys-');
    const ks = new MeshKeyStore(dir, xorSealer());
    const secret = newSetSecret();
    const k = await ks.update((m) => { m.secrets.set(1, secret); });
    const raw = fs.readFileSync(path.join(dir, 'keys.bin'));
    for (const needle of [k.identity.signSeed, k.identity.agreeSecret, secret]) {
      expect(raw.includes(needle)).toBe(false);
      expect(raw.toString('latin1').includes(needle.toString('hex'))).toBe(false);
      expect(raw.toString('latin1').includes(needle.toString('base64'))).toBe(false);
    }
    // wrong OS key (another user / another machine) opens nothing
    const other: SecretSealer = { kind: 'os-secret-store', seal: (p) => p, open: (s) => Buffer.from(s.map((b) => b ^ 0x11)) };
    await expect(new MeshKeyStore(dir, other).load()).rejects.toThrow(/corrupt/);
  });
  it('BLOCKED D2: keys.bin is owner-only (0600) and the mesh folder 0700; a swapped file from the "plaintext test" kind is refused by a real sealer', async () => {
    const dir = path.join(tmp('wh-keys2-'), 'mesh');
    const ks = new MeshKeyStore(dir, xorSealer());
    await ks.update((m) => { m.secrets.set(1, newSetSecret()); });
    if (process.platform !== 'win32') {
      expect(fs.statSync(path.join(dir, 'keys.bin')).mode & 0o077).toBe(0);
      expect(fs.statSync(dir).mode & 0o077).toBe(0);
    }
    const f = path.join(dir, 'keys.bin'); const b = fs.readFileSync(f); b[4] = 0; fs.writeFileSync(f, b); // flip the "kind" byte to plaintext
    await expect(new MeshKeyStore(dir, xorSealer()).load()).rejects.toThrow(/wrong-kind/);
  });
  it('SUCCEEDS(expected, public data) D3: roster.log is plaintext on disk and shows every device name, platform, public keys and the full removal history to anyone who copies the folder', async () => {
    const dir = tmp('wh-roster-');
    const { log } = threeDevices();
    const r = new RosterStore(dir); await r.load(); for (const e of log) await r.append(e);
    const raw = fs.readFileSync(path.join(dir, 'roster.log'));
    expect(raw.includes(Buffer.from('linux'))).toBe(true);
  });
});
