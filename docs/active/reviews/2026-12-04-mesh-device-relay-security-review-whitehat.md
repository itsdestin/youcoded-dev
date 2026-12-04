# Mesh device layer and relay: white-hat review (2026-12-04)

Tester: independent, did not write the code. In-process only: no network, no real accounts, nothing deployed, nothing edited in the repos.
Relay tested at committed HEAD of `wecoded-marketplace/worker/src/mesh/` (copied to `.../security-review-whitehat/scratch/worker-head/`) and run as the real Durable Object in the Workers test pool. App tested by importing `desktop/src/main/mesh/` by path under the app's vitest with its temp-HOME redirect kept.

Tests: `docs/active/prototypes/2026-11-14-mesh-phase0/security-review-whitehat/`
- `relay-tests/wh-relay.test.ts`, run with `run-relay.sh`: 28 tests, 28 pass.
- `app-tests/wh-app.test.ts`, run with `run-app.sh` (config `vitest.config.ts` reuses the app's own project env, including the HOME redirect): 26 tests, 26 pass.
Tests named SUCCEEDS pin the vulnerable behaviour so it can be reproduced; they will start failing when the hole is fixed and should then be inverted.

## Verdict

The basics hold. A stranger with no keys, or a relay that only forwards bytes, could not get in, join, read, forge, replay, or crash anything I tried. Pairing resists guessing and man-in-the-middle without the code. Frames resist forgery, replay, cross-set injection and downgrade. Keys at rest are not readable without the OS secret.

Not ready to claim "a removed device can do nothing": one real hole (S1) lets a removed device throw out the device that removed it. One latent hole (S2) lets a hostile relay move a stored frame between chats. Several documented design gaps (no unlock, no forward secrecy) are confirmed as real.

## Successful attacks, ranked

### S1. HIGH: a removed device can remove the device that removed it, by lying about what it had seen
- Tests: `app-tests` "SUCCEEDS(design R-3, wider than documented) R2"; `relay-tests` R4 and R5.
- What: the rule for two devices removing each other at once ("both removals stand") trusts each entry's own claimed ancestry. A removed device (say a stolen laptop B) signs "remove A" citing only what it knew before the removal. Nothing can tell that from a simultaneous removal, and no clock is used, so it works at any time later. Result in the roster: A and B both removed, C stays. At the relay: B's statement is accepted (the relay's "removed signer may still remove its remover" clause cannot be verified either). With only two devices the relay roster empties and the room is erased and permanently retired (R5).
- Catch (why it is not worse today): B is refused at the relay, so it needs a way to deliver. Today that is a hostile relay operator, or any other still-trusted member's connection (the relay does not check that the statement's signer is the connection's own device, which also lets any connection carry anyone's statement).
- User impact: owner removes a stolen device; the thief gets the owner's remover kicked out; in a two-device set the relay copy and room are gone for good.
- Smallest fix: stop treating self-declared ancestry as proof. Relay and app: a `remove` from an already-removed signer is never accepted (drop the mutual clause), and let the app decide mutual cases only among devices that were both active when the first removal was made, using receive records, not claims. Also require statement signer == authenticated connection device at the relay. The open product choice R-3 should be decided with this in view.

### S2. MEDIUM (latent today, serious once chats ride this layer): durable frames can be moved between groups by the relay
- Test: `app-tests` F7. A frame sealed in `chat-1` is served in `chat-2`'s mailbox; the device delivers it with group `chat-2`. The sealed header carries the real group, and the live lane checks it (`live-group-mismatch`), but the durable path in `link.ts` never compares `header.group` to the group fetched.
- Impact: design 5.1 says the group in the signed header stops a relay moving frames between groups (L-1). It does not, at the link. Today only the roster and test notes use it, and their handlers ignore the wrong group; chat lines (replicator) would be exposed unless their bodies bind the chat.
- Fix: in `Link.deliver`/`handle`, reject when `opened.header.group !== group` (one line, mirrors the live path).

### S3. MEDIUM (documented, confirmed): no unlock exists anywhere in code
- Tests: relay M2, app R4. Any single member can remove every other member, the first device included, with one signed entry each; or add a device with no prompt. `service.ts` says unlock prompts are not built. Design 5.1/2.4 require them. A malicious or compromised device (or a program running as the user, which can use the keys) can lock the owner out.
- Fix: build the unlock gate; until then do not describe adds/removes as protected.

### S4. MEDIUM: a member can cut another device off at the relay with no roster entry anywhere
- Test: relay M3. A `remove` statement carries an arbitrary entry id; the relay cannot know the app log. The victim's client gets close 4003 and treats it as final (`service.ts` sets `#removed` and stops the link) while every roster still lists it as active. Same trick adds an unapproved key to the relay's list (it cannot read anything without the set secret).
- Also: a hostile relay can send 4003 to any device with no statement at all and silence it until restart.
- Fix: a relay "removed" close should make the device verify against its signed roster before going quiet, and relay-level add/remove should require the app's real entry to be provable (or only mirror what devices verified).

### S5. LOW-MEDIUM: any member can empty any relay group at once, roster group included
- Test: relay M4. `drop-group` ignores the design rule ("only for a deleted chat"). It is announced (`released`, late devices get `gap`), so not silent, but a member can delete the relay's copy of a removal bundle or roster frame before an offline device fetches it; recovery then depends on peers being online.
- Fix: refuse `drop-group` on control groups; require the signed deleted proof for chat groups as designed.

### S6. LOW: replay memory can be flushed by a member, allowing one replay of old frames
- Test: app F9 (10,000-session limit; the test lowers it to 50 to run fast). A member opens many sessions, evicting an honest sender's record; the relay can then replay that sender's old frames once more. Handlers must be idempotent; roster entries are.
- Fix: cap new sessions per sender per time, or keep per-sender record of highest-ever session count.

### Accepted limits confirmed (not new)
- F6: a removed device keeps reading everything sealed under old generations (no forward secrecy), as stated.
- P6: someone who knows the typed code and sits in the middle completes pairing on both sides; the two screens show different numbers. The matching number is the only defence and the host API lets "Add this device?" be approved without comparing.
- D3: `roster.log` is plain on disk (names, platforms, public keys, removal history).
- Relay O12: someone who knows a room id can make a member's connect answer "busy" for up to 2 seconds repeatedly.
- Relay M7: registers have no signature check at the relay (the app does not use them yet).

## All attempts

Outcome key: loud = refused with an error or close code; silent = ignored without a signal; SUCCEEDS = attack worked.

| # | Attacker | Attempt | Test | Outcome |
|---|---|---|---|---|
| O1 | outsider | sign into existing room with stranger key; claim a known device id | relay O1 | loud (4002, same word either way) |
| O2 | outsider | claim someone else's room as first device | relay O2 | loud |
| O3 | outsider | any op before auth (9 ops) | relay O3 | loud (4001) |
| O4 | outsider | oversized, truncated, bad UTF-8, text, empty input pre-auth; then member connects | relay O4 | loud (4006/4007), relay unaffected |
| O5 | outsider/relay | replay captured auth answer on another or same socket | relay O5 | loud |
| O6 | outsider/relay | answer naming another room or relay host; cross-set member | relay O6 | loud |
| O7 | outsider | read other set's presence/frames | relay O7 | silent (empty) |
| O8 | outsider | unlisted room in allowlist/off/open/typo modes, no or broken limiter | relay O8 | blocked (404/503, no object created) |
| O9 | outsider | forge X-Mesh-* headers incl. internal meet-create | relay O9 | silent (headers stripped) |
| O10 | outsider | join unopened meeting; host with wrong/no ticket | relay O10 | loud |
| O11 | outsider | second guest hijacks talking guest | relay O11 | loud (busy) |
| O12 | outsider | hold 8 unauthenticated slots | relay O12 | SUCCEEDS for 2 s (accepted) |
| R1 | removed | reconnect, use old socket | relay R1 | loud (4003, "removed") |
| R2 | removed | re-add itself directly or via a member socket; member re-add | relay R2 | loud (signer-removed, banned) |
| R3 | removed | write as self/other | relay R3 | loud |
| R4 | removed | remove its remover with hidden ancestry | relay R4 | SUCCEEDS (S1) |
| R5 | removed | same, two-device set | relay R5 | SUCCEEDS: room erased, retired (S1) |
| R6 | removed | frames it wrote / its acks | relay R6 | blocked (freed at removal) |
| R7 | removed | replay accepted statement | relay R7 | blocked (duplicate) |
| M1 | member | forge sender on hold/pass | relay M1 | loud |
| M2 | member | remove owner and all others | relay M2 | SUCCEEDS (S3) |
| M3 | member | remove with invented entry id | relay M3 | SUCCEEDS (S4) |
| M4 | member | empty roster and chat groups | relay M4 | SUCCEEDS, announced (S5) |
| M5 | member | ack for others / beyond head | relay M5 | loud |
| M6 | member | bad key, id mismatch, admission flood | relay M6 | loud |
| M7 | member | overwrite register | relay M7 | SUCCEEDS (accepted) |
| M8 | member | squat meeting id; other room's ticket | relay M8 | loud |
| L1 | relay | does it ever get device names | relay L1 | blocked |
| P1 | outsider/relay | 3 wrong codes burn it; 50 parallel connections | app P1 | blocked (max 3 evaluations) |
| P2 | outsider | code entropy, format, room independent of secret | app P2 | blocked |
| P3 | relay | fake host without code toward joiner | app P3 | loud (joiner fails) |
| P4 | relay | MITM without code | app P4 | loud (no prompt, 1 failure) |
| P5 | relay | QR secret holder with wrong device identity | app P5 | loud (fingerprint mismatch) |
| P6 | code-holder MITM | middle party knowing the code | app P6 | SUCCEEDS; numbers differ |
| P7 | relay | replay full recorded pairing | app P7 | silent (no second add) |
| P8 | outsider | malformed/oversized pairing input | app P8 | silent, no throw |
| F1 | relay | flip any byte, truncate, replay | app F1 | loud |
| F2 | relay | cross-set injection | app F2 | loud (wrong-set) |
| F3 | member | forge another member's sender | app F3 | loud |
| F4 | relay | version downgrade, unknown generation, wrong recipient | app F4 | loud |
| F5 | removed | old secret vs new generation, relabelled gen | app F5 | loud |
| F6 | removed | read old-generation frames | app F6 | SUCCEEDS (accepted) |
| F7 | relay | serve frame under another group | app F7 | SUCCEEDS (S2) |
| F8 | relay | reorder, drop | app F8 | blocked |
| F9 | member | flush replay memory | app F9 | SUCCEEDS (S6) |
| RS1 | removed | extend roster after knowing own removal | app R1 | blocked (void) |
| RS2 | removed | forged "remove A" with stale ancestry | app R2 | SUCCEEDS (S1) |
| RS3 | removed | same against a device that did not remove it | app R3 | blocked |
| RS4 | member | remove everyone, no unlock | app R4 | SUCCEEDS (S3) |
| RS5 | member | tampered or stranger-signed entries | app R5 | loud |
| RS6 | member/relay | roster rollback by replaying old entries | app R6 | loud (duplicate) / idempotent |
| D1 | disk copy | find seed, agree secret, set secret in keys.bin; wrong OS key | app D1 | blocked |
| D2 | disk copy | permissions; swap in "plaintext" kind byte | app D2 | blocked (0600/0700, wrong-kind) |
| D3 | disk copy | read roster.log | app D3 | SUCCEEDS (public data, expected) |

## Not tried

- Full end-to-end through `MeshService` with the real relay (the rig test, `MESH_RIG=1`): delivery of S1/S4 through a live device, and a full-folder scan of every file a running device writes for key bytes (I scanned keys.bin and checked roster.log only).
- Real per-address rate limiting and the production allowlist (the test pool has no limiter binding; I tested the refusal logic only).
- Chat replicator and store (chat lines, `rep.*` kinds), registers use, same-wifi direct (not built), cloud backup.
- Timing/side channels in CPace and padding/length leaks (L-4), Android Keystore and the platform secret stores (Linux only here).
- Quota exhaustion at full size (900 MiB) and Cloudflare billing/alarms; flooding by a paired device was out of scope.
- The builder's uncommitted relay edits (HEAD only, as asked).
