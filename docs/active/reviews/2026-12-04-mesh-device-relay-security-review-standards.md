# Mesh device layer and relay: standards-based security review (read-only)

Date 2026-12-04. Reviewer did not write the code. Code reviewed as it stands in the session checkout; relay files read from committed HEAD (`git show HEAD:worker/src/mesh/...`). No file in either repo was changed. Proof files: `docs/active/prototypes/2026-11-14-mesh-phase0/security-review-standards/` (`mutate.py` runs on source copies under `scratch/`; `scratch/proofs/out-of-window.proof.test.ts`).

## Verdict

**The cryptography is sound and unusually well tested; do not call it "end-to-end encrypted" yet.** Primitives are the right ones, used correctly: Node's built-in Ed25519, X25519 and ChaCha20-Poly1305, CPace (audited curve library, exact version pin), HPKE checked against the RFC vector. Keys are separated per sender, session and generation, nonces are counters under per-session keys, signatures cover the header, domain labels are distinct, comparisons are constant-time, random bytes come from the OS. A relay that only controls the wire cannot read, forge or pair a device. I found no critical flaw.

Four things stop me calling the layer done:
1. **Removing a stolen device does not remove the devices it admitted** (default rule "stay"). High.
2. **Re-creating a relay room after the 90-day idle erase is allowed to the first device's key alone, even if that device was removed** (threat-model MUST R-6, untested). Medium-High.
3. **Genuine frames can be refused for good, silently**, when a device catches up many chats after being away (proved, 1,808 of 15,000 frames). Medium.
4. **Several protections have no test that would fail if removed** (listed in section 3). Pairing's "someone must compare the number" step is only a human check that no screen enforces yet.

Public-relay protections (global ceilings, proof of work, set creation limits: MUSTs Y-7, Y-8, Y-2) are not built; the relay is correctly gated off (`off` in production, allow-list only). That is acceptable for the allow-list test relay, blocking for any public launch. In a real (non-test) run the app does not yet have a relay address at all (`boot-hook.ts` passes `relayUrl` only in test mode).

## 1. Findings, ranked

### HIGH

**F-1. A compromised device's extra devices survive its removal.**
`crypto/roster.ts` `DEFAULT_ADOPTED_RULE = 'stay'` (line ~160); `device-core.ts` `mint()` seals the new secret to every active device.
Attack: a thief with the unlocked laptop pairs a second rogue device through it (the thief is the one tapping "yes"). The owner later removes the laptop. The rogue device was admitted by an effective `add` before the removal, so it stays a member, receives the new generation secret, and reads everything from then on. Tests pin both rules (`round3.test.ts`), so this is a known open product choice, but it makes "remove a lost device" unreliable.
User loses: the protection they think a removal gives, after theft.
Smallest fix: default to `'cascade'`, or make the removal screen list "devices this device added" ticked by default and say so. Standard practice for revoking a compromised credential is to revoke what it issued.

### MEDIUM

**F-2. Idle-erased room can be re-created by a removed first device; survivors are locked out of the relay (MUST R-6).**
`relay-room.ts` `handleAuth` unknown-device branch and `eraseAsync('idle')`. After 90 idle days the room is wiped with no tombstone; the only check to re-create it is that the key hashes to the room name, i.e. the first device's key. If the first device was removed or lost, (a) it can re-create the room and the other devices are refused ("not on roster"); (b) if nobody holds that key, the surviving devices can never use that relay room again. No chain check as the design (5.6, R-6) describes. No test (searched worker tests). The attacker gains no plaintext.
Smallest fix: on re-creation, require a roster statement chain from a current member and refuse a key banned in the chain, as the design says; or keep a tombstone with the banned keys through an idle erase.

**F-3. Chat group names are an unkeyed hash of public values.**
`replicator/ctx.ts` `chatGroup` = SHA-256(label, setId, chatId). The design (L-5) says HMAC with the set secret. The relay knows the set id (it is the room name), so it can test guesses of chat ids offline. Harmless if chat ids are long random values; harmful if an adapter ever uses a title, path or short id. Not wired to real chats yet.
Smallest fix: key it with `purposeKey(secret, ..., 'register')`-style derivation from the current secret, or pin in a test that chat ids are at least 128 random bits.

**F-4. Genuine frames can be refused permanently, and nobody is told (proved).**
`crypto/frames.ts` `SeenSet.bound` closes the oldest gaps past 4,096 intervals per (sender, session); frames below the closing point are refused `out-of-window`. `link.ts` lists `out-of-window` in `QUIET`, so it is neither counted nor logged. Counters run across all groups in one session, so a device that follows many chats and catches up group by group sees sparse counters. Proof (`scratch/proofs/out-of-window.proof.test.ts`): 3 groups interleaved, 15,000 frames, delivered group by group: `{"ok":13192,"out-of-window":1808}`. A hostile relay can do the same on purpose by withholding every other frame. Higher layers should re-request (heads and hash chains), so this is a delay and a silent-looking one, not proven data loss. The design promises a lying keeper "never a silent loss".
User loses: delay, possibly an unexplained "behind" state after a long absence.
Smallest fix: count and log `out-of-window` as a rejection with a named reason; raise the interval cap or merge gaps per group; add the catch-up case to the tests.

**F-5. Durable frames are not checked against the group they arrived in (MUST L-1).**
`link.ts`: only `handleLive` (line 256) compares the authenticated `header.group` with the group the frame came through. `deliver()` passes the fetched group to handlers and ignores `header.group`. A relay can serve a frame sealed for group B inside group A. Today this is harmless because the replicator ignores `f.group` and derives the chat from the body, and service routing keys on `kind`; the test only covers the live lane (`link.test.ts` 446). One future handler that trusts `f.group` makes it a real bug.
Smallest fix: in `deliverLinkFrame`/`tryOpen`, reject when `opened.header.group !== group`; add the durable twin of the live test.

**F-6. Adding and removing devices is signed by the same key as everything else, with no unlock (MUST P-10 / design section 8).**
`service.ts` `removeDeviceNow`, `makeHost`: no unlock step; `signWith(this.id, ...)` for frames, adds and removals. Any process running as the user can add or remove devices. The design states this limit honestly, and screens do not exist yet. Needs the stated screen wording, and the admin-key split where the platform can do it.

**F-7. The pairing number check is a human step nothing enforces.**
`pairing.ts`, `service.ts` `hostPairingDecide`: the host will release the secrets on any "yes". The number (`sas`) is computed correctly with commit-then-reveal. The prompt name is chosen by whoever holds the code. For a shoulder-surfer who types the code first, safety rests on the owner comparing six digits. Recommend the screen make the owner type the number shown on the new device (as Bluetooth passkey entry does) instead of a yes/no "match?", which people tap through.

### LOW

- **F-8. Replay table can be flushed by a paired device** (`frames.ts` `maxSessions` 10,000): flooding fresh sessions evicts honest senders' records, so old signed frames could be accepted once more. Only a paired device can do it; handlers are meant to be idempotent.
- **F-9. Old secrets are kept forever and wide frames use the oldest one** (`device-core.ts`, `keystore.ts`): a removed device can read the roster entries sent "wide", including to members that are "behind", so device names added later can leak to a removed device. Matches the design's stated limits (no forward secrecy); keep the wording.
- **F-10. Relay-visible metadata slightly beyond a casual reading**: the `line` flag (chat line versus control), per-session counters (activity volume, app restarts), who is behind on which chat (acks). All appear in the design's list in section 8. Keep that list on the privacy screen.
- **F-11. A relay can burn a pairing code** (three bad tries) and so deny pairing; it cannot complete one. Inherent to online-guess limiting. Tell users "code expired can be an attack".
- **F-12. Roster log is checksummed, not authenticated** (`roster-store.ts`): someone who can write the user's profile folder could cut removal entries off the tail undetected; also the set id in `keys.bin` is not compared with the roster genesis at load. Same-user access already reads the keys; defence in depth only.
- **F-13. Generation commitment is an unlabelled `SHA-256(secret)`** (`generation.ts`) and the label is a 31-bit hash of removed set and minter. Neither is exploitable by a non-member; add a domain label when the format next changes.
- **F-14. Unpaired-party cost at the relay front door**: in allow-list mode each unauthenticated meeting request makes up to 8 room-object calls (`routes.ts`), bounded only by the shared per-address limiter. Fine for the test relay; revisit with Y-7.
- **F-15. Roster entries are not bound to the set id** (`roster.ts` entry id): cross-set replay is stopped only by `seen` ancestry and the one-set-per-device rule. Fine today; bind the set id in the next format version.

### Checked and found sound (no finding)
Key and nonce handling (counter nonces under per-sender-per-session keys; session fresh each start; reuse guarded in-process). Header, sender, recipient, generation and counter in AEAD data and signature. Strict canonical CBOR (rejects every second spelling, depth, size). HPKE bound to sender and recipient ids. New generation is fresh random, never derived. Relay sign-in: single-use 30 s nonce, host and room signed, signature checked before revealing "removed", per-message removal re-check. Relay never logs bodies (one `console.log`, event name and 8-char room). Test-mode switches ignore packaged and official builds. Key file refuses plaintext fallback. Pairing: CPace, three-try budget counted before evaluating, single use, key proof, matching number with commit-then-reveal, welcome only after "yes" and after the relay and the durable log accept. Meeting limits (size, count, guests, tickets in constant time).

## 2. Mutation spot-checks (source copies in `scratch/crypto`, `mutate.py`)

| Mutant (protection removed) | Result |
|---|---|
| skip replay check; no signature check; header dropped from AEAD and signature | killed |
| frame key not bound to sender and session; new generation derived/predictable | killed |
| device ignores relay host in challenge; nonce not single-use; room not signed | killed |
| matching-number reveal not checked; failure budget unlimited; code not spent; QR pin skipped | killed |
| HPKE sender/recipient data dropped; weak agree key accepted | killed |
| **replay table written before verification (M2)** | **survived: test "junk does not poison the table" would not catch it** |
| **welcome allowed without stage check in `decide` (M13)** | **survived (only reachable through UI code, but untested)** |
| **new device's proof-of-possession not checked (M18)** | **survived** |
| generation statement signature unchecked (M16) | survived in the crypto folder; killed by `tests/mesh/generation.test.ts` line 36 (reasoned, not run) |

## 3. Section 8 MUSTs

| # | MUST | Test that would fail if removed |
|---|---|---|
| 1 | No private key/secret in a synced folder, backup, log or to a server | Partly: `keystore.test`, `no-secret-logging.test`; nothing proves the folder is outside backups; no Worker "no key code" check (Y-1) |
| 2 | Accepted only if on signed roster | Tested (`frames.test` unknown signer, roster tests) |
| 3 | Room from the authenticated key | Tested (`relay-auth.test`, M9 killed) |
| 4 | Every frame sealed and signed, header covered, no counter reuse, replays ignored | Tested (M1, M3, M4, M5 killed); M2 survived; durable group check missing (F-5) |
| 5 | Relay alone cannot pair | Tested (`pairing.test` hostile pipe; M10-M12, M14 killed) |
| 6 | Removed device reads nothing from first frame under new generation | Tested at crypto and service level (M6 killed; `round3`, `service-review`); not weakened by F-1 only if the ghost rule is changed |
| 7 | Same-wifi nothing before roster check | Not built |
| 8 | No frame body in any log | Tested (`no-secret-logging.test`, static scan plus behaviour) |
| 9 | Lying keeper: delay or "two versions", never silent loss | Replicator tests; but F-4 shows a silent refusal path |
| 10 | No clearing only copy on a keeper's word | Replicator layer, out of this scope |
| 11 | Peer door, project files, canary scrub | Later phases; not in this scope |
Threat-model acceptance rows with no test found: R-6 (F-2), L-1 durable lane (F-5), Y-1 static check, Y-7, Y-8 (relay gated off), Y-10 (acks use connection sign-in, not per-message signature; acceptable since the relay is already trusted to drop).

## 4. Not covered
`roster.ts` convergence logic (read headers only, ten earlier reviews cover it); chat store and replicator beyond group handling; Android host code and the Kotlin keystore shim; real TLS and Cloudflare behaviour; the relay's cost and quota rules; hardware or timing side channels (JavaScript big-number math in the CPace generator is variable-time, mitigated by deriving it once, as the code explains); UI screens (none built); same-wifi direct; supply-chain risk of dependencies beyond the pin on `@noble/curves` 2.4.0. I did not run the Worker test suite. I ran the 250 crypto tests (all pass) and mutants only; app tests in `tests/mesh/` were not run.
