# Mesh "same wifi" direct path: independent security review

Target: `scratch/64-samewifi` @ `772a18ad9` (`desktop/src/main/mesh/direct/*`, plus the additive `link.ts` changes). Read-only review; nothing in that checkout was touched.
Tests: `docs/active/prototypes/2026-11-14-mesh-phase0/security-review-samewifi/` (31 tests, all run in-process or on 127.0.0.1 with ephemeral ports, HOME redirected to a temp dir; every one passes, and a test labelled F-something PASSING means the weakness is real).
Run: from the checkout's `desktop/`: `node_modules/.bin/vitest run --config <that folder>/vitest.config.ts`.

## Verdict

**Do not ship as-is, but the core is sound and the fixes are small.** I found no break in the cryptographic core (no key-compromise impersonation, no identity misbinding, no reflection, no nonce reuse, content forward secrecy holds). The real problems are in the "gate" in front of it and in two surrounding pieces:

* The gate is keyed by every set secret a device holds, and a removed device keeps the OLDEST secret forever. So a removed device still gets answered, and learns which device lives at an address (F1, High).
* The first message can be replayed for up to 45 minutes by anyone who saw it, so "a stranger gets nothing back" is false for an eavesdropper (F2, Medium).
* The ack for a durable frame the receiver does not follow loses the frame when the relay is skipped (F11, High for data; it is a data-loss path, not a secrecy one).
* The local-meeting host accepts a replayed hello (F16, Medium).

Recommendation on the handshake: **keep the hand-rolled one and apply the fixes below. Do not swap to a Noise pattern.** Reasons at the end.

## 1. The protocol as written (from `proto.ts`)

Notation: `S` = a set secret; `slot` = floor(unix ms / 15 min); `K = HMAC(S, "youcoded-mesh/v1/direct/slot\0" | u64(slot))` (the slot key); `L(x)` = `"youcoded-mesh/v1/direct/x\0"`. AEAD = ChaCha20-Poly1305, 12-byte ZERO nonce, a fresh key per message. Device id = first 16 bytes of SHA-256(label, Ed25519 signKey).

* **M1 initiator -> responder (112 B)**: `ephI(32) | nonce(16) | AEAD(k1, aad=ephI, devI(16))(32) | mac(32)`
  `k1 = HKDF(ikm=K, salt=nonce, info=L(k1))`; `mac = HMAC(K, L(m1) | ephI | nonce | enc)`. The initiator uses the newest secret it holds.
* **Responder on M1**: tries all of {each held S} x {slot-1, slot, slot+1} (`proto.ts:47-50`, `:142`); first match gives K. Opens `devI`; silent close if devI is itself or not a current roster member (`:149-150`). Then `th1 = SHA256(M1)`, `dh = X25519(skR, ephI)`.
* **M2 responder -> initiator (128 B)**: `ephR(32) | AEAD(k2, "", devR(16) | sigR(64))(96)`; `k2 = HKDF(dh, salt=K, info=L(k2)|th1)`; `sigR = Ed25519(L(sig-R) | th1 | ephR)`.
* **M3 initiator -> responder (80 B)**: `AEAD(k3, "", sigI)`; `th2 = SHA256(M1|M2)`; `k3 = HKDF(dh, K, L(k3)|th2)`; `sigI = Ed25519(L(sig-I) | th2)`. The responder looks the initiator's key up again at this moment (a removal that landed mid-handshake counts, `:169`).
* **Transport**: `th3 = SHA256(M1|M2|M3)`; `i2r = HKDF(dh, K, L(i2r)|th3)`, `r2i = HKDF(dh, K, L(r2i)|th3)`. Records are `u32 len | AEAD(key_dir, nonce = 4 zero bytes | u64 counter, "", plain)`; a failed open ends the connection; the counter only advances on success. No rekey, no close-authentication.

## 2. Protocol analysis

| Property | Result | Notes |
|---|---|---|
| Mutual authentication | Holds | Both sides sign a hash covering both ephemerals and (through the ciphertext) both identities; verification keys come from the roster, not from the message. Tests H1, H3, H5, H7. |
| Key-compromise impersonation | Holds | Authentication is by signatures (SIGMA-like), not static DH, so a stolen signing key lets you be that device but not impersonate others to it. |
| Unknown-key-share / misbinding | Holds | A set-secret holder can NAME anyone as sender in M1 but cannot produce sigI (H7). A relaying middle man just relays. Not signed explicitly: set id, role is only by label (sig-R/sig-I differ), slot. Harmless today because K is mixed into every key, but cheap to add (below). |
| Reflection | Holds | Own M1 reflected: "self" and silence (H4). Records reflected: separate direction keys (H1). |
| Replay of M1 | **Fails** | F2. M1 has no freshness from the responder and is accepted for 3 slots (F2b: answered at +0, +14, +29 min, refused at +31, +46 relative to a slot edge as computed). |
| Downgrade | N/A | One fixed suite, no negotiation. Note: no version byte, so a future change cannot be told apart from garbage. |
| Nonce / key separation | Holds | k1, k2, k3, i2r, r2i all have different info strings; each handshake key encrypts exactly one message; transport directions use different keys (F25). K is used as HMAC key, HKDF salt and HKDF ikm, always with distinct labelled inputs; no collision found. |
| Forward secrecy | Content: holds. Initiator id: **does not** | Leak of a set secret or signing key later cannot open M2, M3 or traffic (needs the ephemeral). But M1's devI is sealed only under K, so a later secret leak, or any holder of that secret, reads the initiator id of every recorded M1 (F24). |
| Identity hiding, passive, no secret | Holds | M1/M2 bodies look random. (But see F5 below: announcement source IP and port are not hidden.) |
| Identity hiding, anyone holding a secret | **Fails** | F1: responder id is revealed to any K-holder who names a current member; initiator id is revealed to any K-holder who recorded M1 (F24). |
| Oracle / timing across held secrets | Fine | All candidates are compared without early exit. A stranger can only learn, by timing connect latency, roughly how many generations are held (3 x S HMACs per connection, done before reading); not practical over wifi. |
| Transport | Fine | Counter is a JS number, cannot reach 2^53; key per connection; truncation shows up as a dropped connection and every hold needs an ack, so nothing is silently lost; length checked before allocation (F9); pre-auth buffer bounded (F10); post-auth trickle recopy is real in theory but measured harmless at 1 MB (F8). |

## 3. Findings

### F1 (High). A removed device is still answered, and learns which device sits at an address
* Where: `proto.ts:47-50` and `:142-150` (candidates include every held secret); `peers.ts:228`; the secret list is `device-core.ts:70` `GenBook.secrets()` = every generation ever held, never deleted (`held.delete` does not exist). `service.ts:276-278` says the FIRST secret "every device ever paired holds", removed devices included.
* Attack (test `handshake.test.ts` F1): a removed device builds a perfectly formed M1 under K from the oldest secret but names a CURRENT member as the sender. The listener checks only "is the named id on the roster", so it replies with a real M2. The attacker opens it with its own ephemeral key and gets the responder's device id plus a genuine Ed25519 signature by that device. Naming itself gets silence (the builder's test covers only that case), which is why the existing test passed.
* Why it matters: the design promises (MUST 7, W-6) that a removed device gets nothing. It learns that a device is present at an IP, which device, and can keep doing it forever. It can do it to every device that holds the oldest secret, i.e. all of them. Related: F13, the same oldest secret lets it forge announcements (a removed device can make members dial it).
* Smallest fix: make the initiator PROVE membership before the responder reveals anything: put `sigI0 = Ed25519(L(sig-I0) | ephI | nonce | slot)` inside the M1 AEAD plaintext (+64 B, M1 = 176 B) and verify it against the roster key of devI before M2. A removed device can then only name itself, which already gets silence. Second layer: use only the newest generation (and optionally the one before it, only for devices on the roster that are known to lag) for the direct gate and for announcements; the first generation must not open the direct door.

### F2 (Medium). Replayable first message: an eavesdropper probes the wifi for members; also free work for the listener
* Where: `proto.ts:47-50` (3 slots), no replay memory anywhere; `peers.ts:221-247`.
* Attack (F2, F2b, F3): copy one real M1 off the air (needs no secret). For up to 30-45 minutes replay it at any address: every set member answers with a 128-byte M2 (different each time, so you cannot tell WHICH device, only that one is there). Each replay costs the listener an X25519 and an Ed25519 signature and holds one of its handshake slots for 5 s. The attacker cannot continue (no ephemeral secret).
* Lost: "a stranger gets nothing back" (the stated promise) is untrue for anyone who saw a handshake; a sniffer can map every member address on the wifi.
* Fix: put a timestamp (ms, TAI64N-style, inside the AEAD of M1) and refuse if it is more than about 2 minutes from the listener's clock; keep a small cache of recent M1 macs (bounded, 128 entries) and refuse repeats. This shrinks the oracle from 45 min to 2 min and removes repeats to the same device. Probing a different member with a fresh capture still works inside that window; that is inherent to any one-round-trip design and acceptable.

### F11 (High, data loss). Ack for a frame the receiver does not follow, with the relay skipped
* Where: `link.ts:269` (`if (!this.#cursors.has(group)) return true;`) with `path-carrier.ts:44-49` (relay skipped when every member is directly connected).
* Attack / test (`listener-path.test.ts` F11 plus its control): two devices, relay present, direct connected. A sends a durable frame for group `h`, which B does not follow yet. B answers "taken" without keeping it; A's carrier decides the relay is not needed. The relay stores 0 frames. B then follows `h` and syncs: it receives nothing. Control (direct path off): the same frame reaches B through the relay.
* Lost: any durable frame sent to a group the other device begins following later (a new chat, a new project) is silently dropped and the sender believes it is stored. The comment says the replicator's announce-and-ask repairs this "for chats"; I did NOT verify that for every group kind (control log, files index, project groups), so treat it as a loss until each group kind is shown to repair.
* Fix: `receiveOffered` must return `false` for a group it does not follow (the sender keeps the frame and the path carrier then also gives it to the relay, `path-carrier.ts:55`). Even better: make `missing` in `path-carrier.ts:44` treat a peer as "not reached" when its ack was `retry`. Cost: one extra relay store per such frame.

### F16 (Medium). Local meeting point accepts a replayed hello
* Where: `meeting.ts:25`, `:101-112` (hello = HMAC(key, nonce) with a nonce chosen by the guest and never remembered by the host).
* Attack (F16): a bystander on the wifi who saw the real guest's 48-byte hello replays it after the real guest drops; the host accepts it as a proven guest (it returns the 32-byte ack), and while the seat is held the real guest is hung up on (one guest at a time). The attacker never learned the meeting part. Pairing messages then reach the pairing exchange from the attacker; the pairing's own key agreement and the typed secret (30 bits, 3 tries) still stop it completing, but it can occupy the seat, burn the 3-try budget, and make pairing fail repeatedly.
* Fix: host sends a fresh 16-byte challenge first and the guest answers `HMAC(key, challenge | guestNonce)`; or the host keeps used nonces for the meeting lifetime (5 min, trivial).
* Also: F17 (Low-Medium) the host allows 4 unproven connections from ONE address (no per-address cap) so one idle address locks out everyone for 5 s, again and again; add the same per-address cap of 1-2. F19 (Info): after the hello the pairing messages cross the wifi in the clear; fine only because the pairing exchange is a PAKE; keep that dependency explicit. F18/F20 hold: a host without the meeting part cannot get a guest to accept it; 13 chars x 5 bits = 65 bits so offline guessing from a sniffed hello or announcement is not feasible.

### F4 (Medium, availability). 32 half-open connections lock out all inbound direct handshakes
* Where: `peers.ts:41` (`perAddress: 4, global: 32`), `:221`.
* Attack (F3, F4): on one wifi an attacker takes 8 private addresses (free on a shared subnet; the tests use 127.0.0.2..9) and opens 4 idle connections from each. The 33rd caller, a real device, is cut off; the slots free at 5 s and the attacker refills. The cap per address works (5th from one address refused, F3). Only inbound is hit; outbound dials still work, so two devices that both dial remain unaffected only if one of them has free slots.
* Lost: the direct path will not form while the attack runs; everything falls back to the relay (or stops if the relay is off).
* Fix: count only handshakes that passed the keyed first check (the idle ones are cheap to drop sooner): give a connection 1 s to deliver M1 and 5 s total, and keep the global limit for connections that sent a valid M1. Optional: small per-/24 cap.

### F12 (Medium). Announcements are replayable from another address, so devices can be made to dial an attacker and hand over a valid M1
* Where: `discovery.ts:28-35` (mac covers nonce and port, not the sender), `:133` (dials `from`).
* Attack (F12): a bystander records one real announcement (it needs no secret) and re-sends it from its own address (or a spoofed private one). Members within the slot window dial the attacker's address at the announced port. The attacker receives the dialler's valid M1 and can replay it (F2) at the real members. It cannot MITM the session (no ephemeral secret, and a transparent relay gains nothing). It can make devices open a TCP connection to any private address at the announced port (small scan/reflection value; dial retry backoff and the 8-dial cap limit it).
* Fix: sign the announcement with the sender's own address in the mac (the receiver knows the packet's source address and can include it); an off-path replay then fails. A spoofer on the same wifi can still copy source addresses of real devices, which only helps it forward real traffic. Add a short announcement expiry (nonce/time) and an 8-entry replay cache.

### F13 (Medium). Removed devices can forge announcements (same oldest-secret cause as F1)
* Where: `discovery.ts:41` + `candidateSlotKeys` over all secrets; `peers.ts:158` announces with the newest but accepts any.
* Test F13: an announcement made with an old secret is accepted. Effect: a removed device on the wifi can make all members dial it; it then gets M1 (see F2). Fix: same as F1 (accept announcements only under the newest generation, or the newest two).

### F5 (Low). Announcements are linkable and fingerprint the app
* Where: `discovery.ts:20-35`. W-1 promises "a stranger cannot link two sightings an hour apart". The packet body is unlinkable, but the announced port is stable for the life of the process and the source address is visible; the fixed multicast group `239.255.77.67:47653` and magic `YCD1` mark every YouCoded mesh device on the wifi. Lost: someone watching the wifi can tell which hosts run the mesh and follow a device by (address, port). Fix: pick a fresh random port per 15-minute slot or accept and document; also bind discovery to private interfaces only (the socket is bound to all interfaces, `discovery.ts:113`; a source-address check is its only guard, so a company VPN with 10.x addresses can deliver announcements).

### F14 (Low). Per-packet CPU cost of junk on the discovery port
* Where: `discovery.ts:133`. Every 30-byte packet from a private address costs 3 x secrets slot-key derivations and 3 x secrets MACs BEFORE the magic is checked. Measured: 10 us/packet with 1 secret (95k packets/s saturate a core), 47 us with 4, 191 us with 16 (5k packets/s). The main process shares that thread. Fix: check the magic first and compute slot keys once per slot (cache), not per packet.

### F7 (Low). A removed device keeps its connection up to 5 s
* Where: `peers.ts:163` (a 5 s timer) and `:201`; nothing calls `revalidate()` on a roster change yet (`index.ts` only says it should).
* Test F7: removal on A, then C sends a durable frame: the carrier reads it and calls the link's `receiveOffered` (and acks), 4987 ms passed before the drop. The LINK rejects the frame (not delivered), so nothing is injected; the removed device only holds a socket open and can feed junk. Fix: when wired into `service.ts`, call `revalidate()` from the roster-change hook (cheap); the 5 s timer stays as a backstop.

### F15 (Low). Address filter
* Where: `discovery.ts:50-56`. The table test (35 inputs: IPv6 unique-local/link-local, IPv4-mapped in dotted and hex form, 0.0.0.0, broadcast, multicast, DNS names, trailing newline) matches intent. One real bypass: `"010.0.0.1"` is judged `10.x` (private) by the filter but `getaddrinfo` reads octal and resolves it to `8.0.0.1` (confirmed). Only reachable through `ManualPeers`/a peer file you supply yourself (kernel-supplied UDP source addresses are normalised), so Low. Fix: reject any octet with a leading zero, and connect by the parsed numbers.

### F21-F23 (Low, trusted-device scope). Arbiter
* `arbiter.ts`: a device id is not chosen by the owner. F21: 16 zero bits took 35,596 key generations (3.4 s), and the device would win every "lowest id online" election. Winning lets it answer "conflict" to everyone (deny every takeover), "ok" to two askers at once (split-brain; the control log's `decide` settles it later), and read every register value. F22: a device that was not asked cannot answer for the one that was (ignored). F23 shows the deny-by-lying case. It needs a device the owner paired, so it sits in the "paired device misbehaves" class; I list it because the id is grindable before pairing. Fix (cheap): rank by `SHA256(setId | deviceId)` instead of the raw id, so grinding needs the set id and the winner changes per set; real fix is "arbiter is chosen from the roster join order".

### F24 (Low-Medium). Initiator id is not forward secret
* See table. Fix is part of F1: move devI under a key that also includes a DH (see the fix list: use an ephemeral-ephemeral DH for the id, which needs a 2-message pre-round; simplest is to accept this and document that device ids are only hidden from parties without any secret).

### Checked and found fine
M1/M2/M3 truncation and bit-flips (H2, H3); hostile record lengths 0, 15, 0xFFFFFFFF and over cap, all drop only that connection (F9); 5 MB junk after M2 is not buffered (F10); HTTP, garbage and a valid-shape M1 under another secret get zero bytes (F5 test in handshake file); idle connect dropped at the deadline; per-address cap holds from one address; M1 of 113 bytes refused; the listener never reads an `Origin` or speaks HTTP; arbiter answers only count from the device asked.

## 4. Keep or replace?

**Keep it, with the fixes (F1 first, then F2 timestamp + cache).** Reasons:
1. The weaknesses are about WHO passes the gate and about freshness, not about the key exchange. A Noise XX or IK would have the same two problems unless the same two additions were made (prove membership before the reply; timestamp).
2. The existing signature-based authentication is stronger against key-compromise impersonation than Noise XX/IK (which authenticate with static DH). Switching trades a property you have for the convenience of a name.
3. The roster already carries each device's X25519 `agreeKey`, so if the owner still wants a standard pattern later the primitives exist: the pattern would be `Noise_XXpsk0_25519_ChaChaPoly_SHA256` with `psk = K of the newest generation only`, prologue `= L(set) | setId | slot`, statics = roster agree keys checked after messages 2 and 3, and an empty first payload so the psk tag is checked before any DH. It would fix F2 only with the same timestamp and F1 only by dropping the oldest secret; it is a rewrite for little gain. Not recommended now.
4. Process fix for a hand-rolled design: add a written transcript spec with test vectors, and model it once in a protocol prover (Tamarin or ProVerif) before release.

Changes to make, in order: (a) M1 carries a signature by the initiator and a timestamp, verified before M2 (F1, F2); (b) direct gate and announcements accept only the newest generation, not the oldest (F1, F13); (c) `receiveOffered` returns false for an unfollowed group (F11); (d) challenge-first meeting hello and a per-address cap there (F16, F17); (e) tighter half-open accounting (F4); (f) announcement mac covers the sender address + cache (F12); (g) call `revalidate()` from roster changes (F7); (h) octal check, magic-first, cached slot keys (F15, F14).

## 5. Attempts and outcomes

| # | Attempt | Test | Outcome |
|---|---|---|---|
| 1 | Honest run, sizes, direction keys, replay, reorder, reflection of records | H1 | Holds |
| 2 | Flip every bit of a record; truncate at every length | H2 | Holds |
| 3 | Flip every bit of M1 and M2 | H3 | Holds |
| 4 | Reflect a device's own M1 | H4 | Silent refusal, holds |
| 5 | Splice M3 from another session | H5 | Refused, holds |
| 6 | Slot window | H6 | Accepted at slot-1..slot+1, refused at +-2 (confirms 45 min effective) |
| 7 | Member names another id, signs with its own key | H7 | Refused at M3, holds |
| 8 | Removed device names a current member | F1 | **Answered; id + signature leaked** |
| 9 | Replay one M1 (same device, other device, across 14 and 29 min) | F2, F2b | **Answered** |
| 10 | 4 idle sockets from one address; 32 from 8 addresses | F3, F4 | Per-address cap holds; **global cap is a lock-out** |
| 11 | Stranger probes: HTTP, junk, wrong-secret M1, 113 bytes | F5, F6 | Zero bytes, holds |
| 12 | Hostile lengths after auth; 5 MB pre-auth junk; trickled big record | F8-F10 | Holds (trickle recopy not measurable at 1 MB) |
| 13 | Removed device inside the 5 s window | F7 | Carrier accepts (4987 ms); link refuses, no injection |
| 14 | Unfollowed group + relay skipped | F11 | **Frame lost** (control with direct off is delivered) |
| 15 | Replay an announcement from another address | F12 | **Devices dial attacker, hand over valid M1** |
| 16 | Old-secret announcement | F13 | **Accepted** |
| 17 | Junk UDP packet cost | F14 | 10 / 47 / 191 us per packet at 1 / 4 / 16 secrets |
| 18 | 35 address strings (IPv6, mapped, 0.0.0.0, multicast, DNS, newline) | F15 | Matches intent; **octal `010.0.0.1` resolves to 8.0.0.1** |
| 19 | Meeting: replay hello; second guest; wrong host; wrong part; cleartext; entropy | F16-F20 | **Replay seats attacker**; rest holds / documented |
| 20 | Meeting: 4 idle from one address | F17 | **Locks out the real guest** |
| 21 | Arbiter: forged answer; grinding; lying asked device | F21-F23 | Forged answer ignored; **grindable id wins elections**; lying possible by design |
| 22 | Later leak of set secret | F24, F25 | **Initiator id readable**; content stays sealed; keys all separated |

## 6. Not covered

* The real multicast socket (`multicastSocket`): not run, because it binds UDP 47653 on all interfaces and I stayed on loopback. Android multicast lock behaviour. Bind-to-all-interfaces risk is code-read only.
* `service.ts` wiring (not in the scratch branch): whether `revalidate()`, `refreshInterfaces()` and the secret list are fed as `index.ts` describes; the arbiter's `online()` and the sealed `reg-ask` frames (the live lane, replay table, who may send them).
* Whether the replicator really repairs every group kind after F11; the real-device clock skew behind the slot arithmetic; TCP-level resets by an on-path attacker (assumed possible, assumed DoS only).
* No fuzzing run on the pre-auth path (W-3 asks for it); no formal protocol model; no side-channel measurements beyond reading the code for early exits.
* Throughput or fairness by a paired device (out of scope as instructed).
