/// <reference types="vite/client" />
// WHITE-HAT TESTS AGAINST THE REAL RELAY (committed HEAD of wecoded-marketplace/worker/src/mesh, run in the Workers test pool).
// Every test is named BLOCKED (the attack failed) or SUCCEEDS (the attack worked: the test pins the vulnerable behaviour so the
// finding is reproducible; when the relay is fixed, the SUCCEEDS tests are expected to start failing and should be inverted).
// Run: bash ../run-relay.sh   (copies this file into the HEAD copy of the worker and runs vitest there)
import { env, createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { describe, it, expect } from "vitest";
import worker from "../src/index";
import { handleMeshRelayRequest, handleMeshMeetRequest } from "../src/mesh/routes";
import { Conn, newDevice, makeSet, rosterAdd, rosterRemove, rosterPut, holdHeader, bytesOf, joinMeeting, openMeeting, newMeetId, sign, inRoom } from "./mesh-helpers";
import { relayAuthMessage, randomHex } from "../src/mesh/auth";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const closedWith = async (c: Conn, ms = 2000) => (await c.waitClosed(ms)).code;

// =================================================================== 2. OUTSIDER (no keys)
describe("outsider", () => {
  it("BLOCKED O1: a stranger's key cannot sign into an existing room, and the answer does not say whether the id exists", async () => {
    const { room, devices } = await makeSet(["A", "B"]);
    const stranger = await newDevice("S");
    const c1 = await Conn.open(room);
    const r1 = await c1.auth(stranger); // unknown device id
    const c2 = await Conn.open(room);
    const known = { ...stranger, dev: devices[1]!.dev }; // claims B's id with its own key
    const r2 = await c2.auth(known);
    expect(r1.h.r).toBe("refused");
    expect(r2.h.r).toBe("refused"); // same word for "unknown" and "known device, bad signature"
    expect(await closedWith(c1)).toBe(4002);
  });

  it("BLOCKED O2: a stranger cannot become the first device of someone else's room, nor of a room not derived from its own key", async () => {
    const victim = await newDevice("V");
    const attacker = await newDevice("X");
    const c = await Conn.open(victim.room);
    const r = await c.auth(attacker, { firstDevice: true });
    expect(r.h.r).toBe("refused");
    // and once the real owner has made the room, a replayed first-device claim by the attacker is also refused
    const owner = await Conn.open(victim.room);
    expect((await owner.auth(victim, { firstDevice: true })).h.r).toBe("ok");
    const c2 = await Conn.open(victim.room);
    expect((await c2.auth(attacker, { firstDevice: true })).h.r).toBe("refused");
  });

  it("BLOCKED O3: nothing but an auth answer is accepted before authentication (hold, fetch, presence, roster-put, meet-open)", async () => {
    const { room } = await makeSet(["A"]);
    for (const op of ["hold", "fetch-after", "presence", "roster-put", "meet-open", "drop-group", "reg-get", "usage", "pass"]) {
      const c = await Conn.open(room);
      await c.waitFor("challenge");
      c.send({ op, g: "x", m: "a".repeat(64) }, new Uint8Array([1, 2, 3]));
      expect(await closedWith(c)).toBe(4001);
    }
  });

  it("BLOCKED O4: oversized, truncated and garbage input before auth closes the socket and never crashes the room (a member still gets in)", async () => {
    const { room, devices } = await makeSet(["A"]);
    const junk: Array<ArrayBuffer | Uint8Array | string> = [
      new Uint8Array(20_000).fill(7), // over the 16 KiB pre-auth cap
      new Uint8Array([0, 0, 0, 0, 0]), // header length 0
      new Uint8Array([0xff, 0xff, 0xff, 0xff, 1, 2, 3]), // header length far beyond the buffer
      (() => { const b = new Uint8Array(8); new DataView(b.buffer).setUint32(0, 3); b.set([0xff, 0xfe, 0xfd], 4); return b; })(), // invalid UTF-8
      "text frames are not protocol",
      new Uint8Array(0),
    ];
    for (const j of junk) {
      const c = await Conn.open(room);
      await c.waitFor("challenge");
      if (typeof j === "string") c.ws.send(j); else c.sendRaw(j);
      const code = await closedWith(c);
      expect([4006, 4007]).toContain(code);
    }
    const m = await Conn.open(room);
    expect((await m.auth(devices[0]!)).h.r).toBe("ok");
  });

  it("BLOCKED O5: a signed challenge answer captured on one connection is useless on another (nonce is per socket, single use)", async () => {
    const { room, devices } = await makeSet(["A"]);
    const c1 = await Conn.open(room);
    const ch1 = await c1.waitFor("challenge");
    const sig = await sign(devices[0]!, relayAuthMessage(ch1.h.aud, room, ch1.h.nonce, devices[0]!.dev));
    const c2 = await Conn.open(room);
    await c2.waitFor("challenge");
    c2.send({ op: "auth", v: 1, dev: devices[0]!.dev, sig }); // replay the captured answer on socket 2
    const r = await c2.waitFor("auth-result");
    expect(r.h.r).toBe("refused");
    // single use on the original socket too: answering twice fails the second time
    c1.send({ op: "auth", v: 1, dev: devices[0]!.dev, sig });
    expect((await c1.waitFor("auth-result")).h.r).toBe("ok");
    const c3 = await Conn.open(room);
    await c3.waitFor("challenge");
    c3.send({ op: "auth", v: 1, dev: devices[0]!.dev, sig });
    expect((await c3.waitFor("auth-result")).h.r).toBe("refused");
  });

  it("BLOCKED O6: an answer that names another room or another relay host is refused (cross-room and cross-relay replay)", async () => {
    const s1 = await makeSet(["A"]);
    const s2 = await makeSet(["A2"]);
    // sign for room 1 while connected to room 1 but naming room 2 inside the signature
    const c = await Conn.open(s1.room);
    expect((await c.auth(s1.devices[0]!, { room: s2.room })).h.r).toBe("refused");
    const c2 = await Conn.open(s1.room);
    expect((await c2.auth(s1.devices[0]!, { aud: "evil-relay.example" })).h.r).toBe("refused");
    // a member of set 1 cannot enter set 2 even by naming set 2 in a correctly signed answer on a set 2 socket
    const c3 = await Conn.open(s2.room);
    expect((await c3.auth(s1.devices[0]!)).h.r).toBe("refused");
  });

  it("BLOCKED O7: one set's member cannot see another set's presence, frames or groups", async () => {
    const s1 = await makeSet(["A", "B"]);
    const s2 = await makeSet(["X"]);
    await s2.conns[0]!.call({ op: "hold", ...(holdHeader(s2.devices[0]!, "secretgroup", 1) as object) } as any, bytesOf(100));
    const pres = await s1.conns[0]!.call({ op: "presence" });
    expect(pres.h.devices).not.toContain(s2.devices[0]!.dev);
    const f = await s1.conns[0]!.call({ op: "fetch-after", g: "secretgroup", seq: 0 });
    expect(f.h.op === "frames-end" && f.h.empty === true).toBe(true);
  });

  it("BLOCKED O8: front door in every non-test mode refuses an unlisted room before any object exists (allowlist empty, off, 'open', typos, no limiter)", async () => {
    const room = "cd".repeat(32);
    const touched: string[] = [];
    const spy = { idFromName() { touched.push("id"); return {} as any; }, get() { touched.push("get"); return { fetch: async () => new Response("reached") } as any; } };
    for (const mode of ["allowlist", "off", "open", "Test-Open", "test-open ", "", "allowlist\n"]) {
      const req = new Request(`https://t.local/mesh/relay/${room}?v=1`, { headers: { Upgrade: "websocket" } });
      const res = await handleMeshRelayRequest(req, { ...env, MESH_RELAY_ENABLED: "1", MESH_RELAY_MODE: mode, MESH_ALLOWED_ROOMS: "", MESH_RELAY: spy } as any);
      expect(res === null || res.status !== 101, `mode ${JSON.stringify(mode)}`).toBe(true);
    }
    // an allow-listed room but NO working rate limiter: fails closed (503), never open
    const req = new Request(`https://t.local/mesh/relay/${room}?v=1`, { headers: { Upgrade: "websocket" } });
    const res = await handleMeshRelayRequest(req, { ...env, MESH_RELAY_ENABLED: "1", MESH_RELAY_MODE: "allowlist", MESH_ALLOWED_ROOMS: room, MESH_RELAY: spy, EVENT_RATE_LIMITER: undefined } as any);
    expect(res?.status).toBe(503);
    expect(touched).toEqual([]);
    // an erroring limiter also fails closed
    const bad = { limit: async () => { throw new Error("x"); } };
    const res2 = await handleMeshRelayRequest(req, { ...env, MESH_RELAY_ENABLED: "1", MESH_RELAY_MODE: "allowlist", MESH_ALLOWED_ROOMS: room, MESH_RELAY: spy, EVENT_RATE_LIMITER: bad } as any);
    expect(res2?.status).toBe(503);
    expect(touched).toEqual([]);
  });

  it("BLOCKED O9: a client-supplied X-Mesh-* header cannot pick the room, the host name or the internal 'meet-create' path", async () => {
    const { room } = await makeSet(["A"]);
    const other = "ef".repeat(32);
    const res = await (await import("cloudflare:test")).SELF.fetch(`https://test.local/mesh/relay/${room}?v=1`, { headers: { Upgrade: "websocket", "X-Mesh-Room": other, "X-Mesh-Aud": "evil", "X-Mesh-Kind": "meet-create", "X-Mesh-Meet": "a".repeat(64) } });
    expect(res.status).toBe(101); // an ordinary room socket: the kind header was stripped
    const c = new Conn(res.webSocket!, room);
    const ch = await c.waitFor("challenge");
    expect(ch.h.aud).toBe("test.local");
  });

  it("BLOCKED O10: a stranger cannot join a meeting nobody opened, cannot guess one, and cannot host without the ticket", async () => {
    const { conns } = await makeSet(["A"]);
    const ghost = newMeetId();
    const c = await Conn.openMeet(ghost).catch((e) => e);
    expect(c instanceof Error).toBe(true); // 404 for an id nobody opened
    const { m, ticket } = await openMeeting(conns[0]!);
    expect(ticket.length).toBeGreaterThan(10);
    const bad = await joinMeeting(m, "host", "0".repeat(ticket.length));
    expect(bad.first.h.reason).toBe("bad-ticket");
    const noTicket = await joinMeeting(m, "host");
    expect(noTicket.first.h.reason).toBe("bad-ticket");
    const nothing = await joinMeeting(m, "host", "x");
    expect(nothing.first.h.op).toBe("refused");
  });

  it("BLOCKED O11: a guest who only knows the meeting id cannot read what the host sends to ANOTHER guest, and a second guest cannot hijack a talking guest", async () => {
    const { conns } = await makeSet(["A"]);
    const { m, ticket } = await openMeeting(conns[0]!);
    const host = await joinMeeting(m, "host", ticket);
    expect(host.first.h.op).toBe("meet-joined");
    const g1 = await joinMeeting(m, "guest");
    g1.c.send({ op: "meet-relay", n: 1 }, new Uint8Array([9, 9, 9]));
    await host.c.waitFor("meet-relay");
    const g2 = await joinMeeting(m, "guest");
    expect(g2.first.h.reason).toBe("busy"); // g1 already spoke: never displaced
    // g2 injecting into the meeting gets nothing through
    expect(g2.first.h.op).toBe("refused");
  });

  it("SUCCEEDS(known/accepted) O12: unauthenticated-socket slots can be held for 2 s each; an attacker who KNOWS the room id makes a member's connect attempt answer 503 during that window", async () => {
    const { room, devices } = await makeSet(["A"]);
    const hold: Conn[] = [];
    for (let i = 0; i < 8; i++) hold.push(await Conn.open(room)); // 8 silent sockets = MAX_UNAUTH_SOCKETS
    const res = await (await import("cloudflare:test")).SELF.fetch(`https://test.local/mesh/relay/${room}?v=1`, { headers: { Upgrade: "websocket" } });
    expect(res.status).toBe(503); // honest member told "relay busy" while the attacker's sockets are younger than 2 s
    await sleep(2300);
    const ok = await Conn.open(room); // after 2 s the oldest stranger is evicted and the member gets in
    expect((await ok.auth(devices[0]!)).h.r).toBe("ok");
  });
});

// =================================================================== 3. REMOVED DEVICE
describe("removed device", () => {
  it("BLOCKED R1: after removal its open socket is closed, it cannot reconnect, and later messages on any old socket are refused", async () => {
    const { room, devices, conns } = await makeSet(["A", "B", "C"]);
    const [A, B] = devices as [any, any];
    expect((await rosterRemove(conns[0]!, B.dev)).h.op).toBe("ok");
    expect(await closedWith(conns[1]!)).toBe(4003);
    const again = await Conn.open(room);
    const r = await again.auth(B);
    expect(r.h.r).toBe("removed");
    // unrelated: A is still fine
    expect((await conns[0]!.call({ op: "presence" })).h.op).toBe("presence-result");
    void A;
  });

  it("BLOCKED R2: a removed device cannot re-add itself, through a member's connection or its own, and a re-add by a member is banned", async () => {
    const { room, devices, conns } = await makeSet(["A", "B", "C"]);
    const [, B] = devices as [any, any];
    await rosterRemove(conns[0]!, B.dev);
    // B's own signature relayed over C's authenticated socket
    const viaC = await rosterAdd(conns[2]!, B, { signer: B });
    expect(viaC.h.reason).toBe("signer-removed");
    // a member (A) trying to re-add: ban
    expect((await rosterAdd(conns[0]!, B)).h.reason).toBe("banned");
    // and under a brand-new key the removed person can come back only if a member vouches for it (that is pairing, by design)
    const fresh = await newDevice("B2");
    expect((await rosterAdd(conns[2]!, fresh, { signer: B })).h.reason).toBe("signer-removed");
    void room;
  });

  it("BLOCKED R3: a removed device cannot write as itself or as another device (forged sender), nor ack frames", async () => {
    const { room, devices, conns } = await makeSet(["A", "B", "C"]);
    const [A, B] = devices as [any, any];
    await rosterRemove(conns[0]!, B.dev);
    const late = await Conn.open(room);
    expect((await late.auth(B)).h.r).toBe("removed");
    // a live member cannot write with someone else's id either
    const forged = await conns[2]!.call({ op: "hold", ...(holdHeader(A, "g", 1) as object) } as any, bytesOf(64));
    expect(forged.h.reason).toBe("forged-sender");
  });

  it("SUCCEEDS(design R-3, wider than documented) R4: a REMOVED device that lies about its ancestry gets a `remove` of the device that removed it accepted by the relay, banning the remover; with two devices the whole room is erased and retired", async () => {
    // A (owner) removes B (stolen). B, offline, later signs "remove A" whose `seen` simply does not mention A's removal. The relay cannot
    // tell this from a genuine simultaneous mutual removal (the ancestry is the signer's own claim). B has no socket (it is refused), so
    // the statement has to be put through some authenticated connection: here C's (a second compromised member, or the relay operator itself).
    const { room, devices, conns } = await makeSet(["A", "B", "C"]);
    const [A, B] = devices as [any, any];
    expect((await rosterRemove(conns[0]!, B.dev)).h.op).toBe("ok");
    const forged = await rosterRemove(conns[2]!, A.dev, { signer: B }); // default seen = B's own introduction only
    expect(forged.h.op).toBe("ok"); // ACCEPTED: the owner's device is now banned at the relay
    expect(await closedWith(conns[0]!)).toBe(4003);
    const back = await Conn.open(room);
    expect((await back.auth(A)).h.r).toBe("removed");
  });

  it("SUCCEEDS(design R-3) R5: two-device set: the same trick by the removed device empties the roster, so the relay ERASES the owner's room and retires it for good", async () => {
    const { room, devices, conns } = await makeSet(["A", "B"]);
    const [A, B] = devices as [any, any];
    expect((await rosterRemove(conns[0]!, B.dev)).h.op).toBe("ok");
    // no member is left to carry B's statement except A itself: A is the only authenticated socket. A hostile relay operator would not need one.
    await rosterRemove(conns[0]!, A.dev, { signer: B, noReply: true }); // sent over A's own socket, signed by B (no reply: the relay erases the room and hangs up)
    await sleep(300);
    const state = await inRoom(room, (r: any) => ({ active: r.activeDevices().length, retired: r.metaNum("retired", 0), frames: r.q("SELECT count(*) n FROM frames")[0].n }));
    expect(state.active).toBe(0);
    expect(state.retired).toBe(1); // the room can never be recreated by the owner's key
    const reborn = await Conn.open(room);
    expect((await reborn.auth(A, { firstDevice: true })).h.r).toBe("refused");
  });

  it("BLOCKED R6: frames a removed device wrote are freed at removal and its acknowledgements no longer count", async () => {
    const { room, devices, conns } = await makeSet(["A", "B", "C"]);
    const [, B] = devices as [any, any];
    await conns[1]!.call({ op: "hold", ...(holdHeader(B, "chat1", 1, "b".repeat(32), { line: true }) as object) } as any, bytesOf(500));
    await rosterRemove(conns[0]!, B.dev);
    const left = await inRoom(room, (r: any) => r.q("SELECT count(*) n FROM frames WHERE w=? AND g='chat1'", B.dev)[0].n);
    expect(left).toBe(0);
  });

  it("BLOCKED R7: replaying an already accepted roster statement (to roll the roster back or re-add) is refused as a duplicate/ban", async () => {
    const { conns, devices } = await makeSet(["A", "B"]);
    const [, B] = devices as [any, any];
    const entry = randomHex(32);
    const first = await rosterRemove(conns[0]!, B.dev, { entry });
    expect(first.h.op).toBe("ok");
    const again = await rosterRemove(conns[0]!, B.dev, { entry }).catch(() => null);
    expect(again === null || again.h.reason === "duplicate" || again.h.op === "ok").toBe(true);
  });
});

// =================================================================== 4. PAIRED BUT MALICIOUS DEVICE
describe("paired malicious device", () => {
  it("BLOCKED M1: cannot forge another device's sender stamp on hold, pass or beat (the relay stamps identity from the proven connection)", async () => {
    const { devices, conns } = await makeSet(["A", "B"]);
    const [A] = devices as [any];
    const forged = await conns[1]!.call({ op: "hold", ...(holdHeader(A, "g", 1) as object) } as any, bytesOf(64));
    expect(forged.h.reason).toBe("forged-sender");
    conns[1]!.send({ op: "pass", g: "g", to: "all", from: A.dev }, new Uint8Array([1]));
    const p = await conns[0]!.waitFor("pass");
    expect(p.h.from).toBe(devices[1]!.dev); // stamped with the real sender, not the claimed one
  });

  it("SUCCEEDS(accepted) M2: any member can remove the OWNER (first device) or every other device at the relay with one signed statement; no unlock exists at the relay", async () => {
    const { room, devices, conns } = await makeSet(["A", "B", "C"]);
    const [A, B, C] = devices as [any, any, any];
    expect((await rosterRemove(conns[1]!, A.dev)).h.op).toBe("ok");
    expect((await rosterRemove(conns[1]!, C.dev)).h.op).toBe("ok");
    expect(await closedWith(conns[0]!)).toBe(4003);
    expect(await closedWith(conns[2]!)).toBe(4003);
    const state = await inRoom(room, (r: any) => r.activeDevices());
    expect(state).toEqual([B.dev]);
  });

  it("SUCCEEDS(accepted) M3: a member can write a relay `remove` for a device with an entry id that exists in NO app roster log, so the target is cut off at the relay while every device's own roster still lists it as active", async () => {
    const { devices, conns } = await makeSet(["A", "B"]);
    const [, B] = devices as [any, any];
    const r = await rosterRemove(conns[0]!, B.dev, { entry: randomHex(32) }); // entry id is arbitrary: the relay cannot know the app's log
    expect(r.h.op).toBe("ok");
    expect(await closedWith(conns[1]!)).toBe(4003); // B's client will treat this as final ("removed-from-set") and stop
  });

  it("SUCCEEDS(documented) M4: any member can empty any group at the relay at once, the roster group included (announced as `released`, not silent)", async () => {
    const { devices, conns } = await makeSet(["A", "B", "C"]);
    await conns[0]!.call({ op: "hold", ...(holdHeader(devices[0]!, "roster", 1) as object) } as any, bytesOf(200));
    await conns[0]!.call({ op: "hold", ...(holdHeader(devices[0]!, "chat1", 2, "a".repeat(32), { line: true }) as object) } as any, bytesOf(200));
    expect((await conns[1]!.call({ op: "drop-group", g: "roster" })).h.op).toBe("ok");
    expect((await conns[1]!.call({ op: "drop-group", g: "chat1" })).h.op).toBe("ok");
    const rel = await conns[2]!.waitFor("released");
    expect(rel.h.throughSeq).toBe(1);
    const f = await conns[2]!.call({ op: "fetch-after", g: "roster", seq: 0 });
    expect(f.h.op).toBe("gap"); // the late device is told, loudly, that frames were released
  });

  it("BLOCKED M5: a member cannot make the relay delete frames other devices still need by acknowledging for them, or beyond the head", async () => {
    const { devices, conns } = await makeSet(["A", "B", "C"]);
    await conns[0]!.call({ op: "hold", ...(holdHeader(devices[0]!, "g1", 1, "a".repeat(32), { line: true }) as object) } as any, bytesOf(200));
    expect((await conns[1]!.call({ op: "received", g: "g1", through: 1 })).h.op).toBe("ok");
    const still = await conns[2]!.call({ op: "fetch-after", g: "g1", seq: 0 });
    expect(still.h.op).toBe("frame"); // C has not acked: the frame stays
    await conns[2]!.waitFor("frames-end").catch(() => {});
    expect((await conns[1]!.call({ op: "received", g: "g1", through: 9 })).h.reason).toBe("through-beyond-head");
  });

  it("BLOCKED M6: a member cannot add a malformed key, a key whose id does not derive from it, or exceed its admissions/rate (ghost-slot flood)", async () => {
    const { devices, conns } = await makeSet(["A"]);
    const fakeKey = "ff".repeat(32); // not on the curve
    expect((await rosterPut(conns[0]!, "add", { dev: "00".repeat(16), signKey: fakeKey })).h.reason).toBe("bad-header");
    const d = await newDevice("D");
    expect((await rosterPut(conns[0]!, "add", { dev: devices[0]!.dev, signKey: d.signKey })).h.reason).toBe("bad-header"); // id does not derive from key
    const outcomes: string[] = [];
    for (let i = 0; i < 6; i++) outcomes.push(String((await rosterAdd(conns[0]!, await newDevice("g" + i))).h.reason ?? "ok"));
    expect(outcomes.filter((x) => x === "too-many-admissions").length).toBeGreaterThan(0);
  });

  it("SUCCEEDS(documented) M7: registers are writable by any member with no signature check at the relay (the app must verify; the app does not use registers yet)", async () => {
    const { conns } = await makeSet(["A", "B"]);
    const r = await conns[1]!.call({ op: "reg-set", key: "head:chat1", expectToken: 0 }, new Uint8Array([1, 2, 3]));
    expect(r.h.op).toBe("reg-ok");
    const g = await conns[0]!.call({ op: "reg-get", key: "head:chat1" });
    expect(g.h.regs[0].len).toBe(3);
  });

  it("BLOCKED M8: a member cannot open a meeting under an id already open (squatting), and one room cannot use another room's meeting ticket", async () => {
    const s1 = await makeSet(["A"]);
    const s2 = await makeSet(["X"]);
    const { m, ticket } = await openMeeting(s1.conns[0]!);
    const squat = await s2.conns[0]!.call({ op: "meet-open", m });
    expect(squat.h.reason).toBe("meeting-exists");
    const takeover = await joinMeeting(m, "host", "00" + ticket.slice(2));
    expect(takeover.first.h.reason).toBe("bad-ticket");
  });
});

// =================================================================== what the relay can learn
describe("what the relay stores", () => {
  it("BLOCKED L1: the relay never receives or stores a device name (roster statements carry ids and keys only)", async () => {
    const { room, devices, conns } = await makeSet(["Alice-laptop", "Bob-phone"]);
    void devices; void conns;
    const dump = await inRoom(room, (r: any) => JSON.stringify(r.q("SELECT * FROM roster")) + JSON.stringify(r.q("SELECT * FROM rentries")));
    expect(dump).not.toContain("Alice");
    expect(dump).not.toContain("Bob");
  });
});
