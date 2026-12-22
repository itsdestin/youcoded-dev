---
status: active
---
# Mesh simplicity review: devices

Code: `3104807a6`, paths under `desktop/src/main/mesh/`. Read only; nothing was run.

## Verdict
The core design is sound: a signed device list whose answer depends only on which entries you hold, a new secret for each set of removed devices, standard primitives and a relay that is not trusted. The extra size is mostly things nobody can reach (same-wifi, a whole "companion devices follow you" engine with no screen, test-only and legacy paths), plus removal and connection state spread over many flags. That unreachable engine also causes a serious bug: combining two sets strands the joining device's other devices.

## Ways two devices connect, and whether the first release reaches them
| Way | Reachable |
|---|---|
| Relay store-and-forward; relay live pass | Yes, once `MESH_RELAY_URL` is set (`shared/mesh-protocol.ts:114` is undefined) |
| Keeper path: super-host receipts over the relay live lane | Yes |
| Pairing meeting point on the relay (typed code or QR of that code) | Yes; there is no pairing without the relay |
| Join "gateway": a second service still talking in the old set | Runs, but nothing can answer it |
| Same-wifi direct | No: test mode plus `YOUCODED_MESH_DIRECT=1` |
| Local meeting (`direct/meeting.ts`), `direct/arbiter.ts` | No: only tests import them |
| Unix socket for headless pairing | Yes (super-host) |

## Map
| Fact | Owners today | Should own it |
|---|---|---|
| Am I still a member? | roster, `#removed`, `#removedBelieved`, `#removedBy`, `#relayRefusesMe`, `#groupRefuses`, `#removalRefused`, `removal.json` | one derived value: member / removed (by whom, what proof) / turned away (why) |
| Who is the super-host? | `super-host` statement and old `keeper` marker (`service.ts:886-920`) | the statement |
| Is the relay open? | `wantsRelay`, idle timer, `#relayOpening/#relayAsking/#pairingStarting`, service restart (`service.ts:690-750`) | the carrier, attached and detached in place |
| Which set am I in? | keys, roster, `next/`, `moves.json`, `gateway.json` | keys plus roster, one switch plan |

## Proposals, best first

**1. Combining sets: drop "companions follow", or finish it. Rebuild. OWNER.**
`service.ts:553` passes `consent: 'ask'`; `join-flow.ts:311-316` then only stores a pending question. `pendingMove`/`decideMove` (`service.ts` ~3127) have no caller outside tests, and no screen reads `leftBehind` (added in `3f642f91a`, after the security review rightly forbade auto-following).
*Simpler:* the join screen says "your other devices will need to be paired again"; they show a notice and pair with a code like any new device. That removes moved/accept/decline/welcome, the gateway service (up to 400 days) and their state files.
*Lines:* very roughly 600-800 source and about 1,000 test, judged from `join-flow.ts` (484), `join-sets.ts` (521) and `join-sets*` tests (1,260); not counted line by line.
*Risk:* DECISIONS says pairing joins the two sets. Chats already on other devices must still merge when they re-pair (keep `merge` entry and legacy set ids). Re-pairing also needs the fix for the `device-known` bug below.
*Alternative:* build the missing screen (a few hundred lines added, engine kept).
*Re-test:* `join-sets*.test.ts`, especially kill, attacks and removed-device cases.

**2. Delete unreachable connection code. Delete.**
`direct/arbiter.ts` (132) and `direct/meeting.ts` (208): only tests import them. No owner question.
Rest of same-wifi (about 1,000 source lines and 1,400 test lines including these, plus setting, ask window and a second hand-written handshake, `direct/proto.ts`): **OWNER**. DECISIONS promises three paths; the release has two. Park it on a branch until it ships, keeping the keeper half of `path-carrier.ts` and whatever the keeper path imports.
*Re-test:* `keeper-path*`, `path-carrier-keeper`, `superhost-away`.

**3. Delete compatibility and unused surface. Delete.**
- Old `keeper` marker plus "both must agree" (`service.ts:886-920`, `roster.ts:179`, the `keepers()` list). No Mesh was ever released. Keep one property: only the holder's own statement may take the role, or require its confirmation another way.
- `pairing.ts` `'qr'` mode and fingerprint pin: the product only opens `'code'` (`pair-flow.ts:77`); the QR carries the typed code. (A real QR mode is stronger; wiring it instead is also defensible.)
- `openPairing`/`joinStart`/`joinMessage` direct surface, `setRelayHolding` + `relay-fallback.json` (no control anywhere), `renameSelf` (only tests; `renameThisDevice` is the real one), `AdoptedRule`/`MutualRule` variants production never picks.
*Lines:* about 200-350. *Risk:* low; tests move to the relay path. *Re-test:* `pair-flow`, `relay-pairing`, `round3`, convergence fuzz.

**4. One membership value. Simplify.**
The flags above are set at `service.ts:404-438, 776-793, 3144, 3325-3411`, and the removal notice is computed from two sources. Derive one value and persist only the checked proof. Fold the repeated "queue, append, drain, publish" block (admit companion, remove, rename) into one helper.
*Lines:* 100-200. *Risk:* medium; this is security behaviour. *Re-test:* `removed-device*`, `removal-chain`, `removal-refusal-fixture`: a removed device stays out, and a lying relay cannot remove a listed one.

**5. Open the relay without restarting the service. Simplify.**
Keeping one-device users free is done by restarting the live service when pairing starts, which forced single-flight guards, an offline stand-in carrier and idle-close rechecks (`service.ts:690-750`, including a "1 in 10 failure" patch). Attach and detach the carrier instead.
*Lines:* about 50-80; the value is fewer races. *Risk:* medium. *Re-test:* `off-switch`, relay pairing, idle-close cases.

**6. Super-host: keep, trim the edges. Simplify.**
Its own copy and updater are justified: an installed system package cannot be replaced at night without a password, and nothing else in the app can roll back. Start-at-login and keep-awake differ for window and windowless for real reasons. Delete `install-unit`/`uninstall-unit` and the unit variant without an AppImage (`setup` does it all). Note the windowed super-host updates unattended with no rollback; if rollback matters, that is a gap, not extra code. A separate branch (`superhostfix`, `8abda2c3b`) adds about 350 net lines here, including a start watchdog; not reviewed.

## Custom cryptography
The primitives are standard (Node's Ed25519, X25519, AES-256-GCM, SHA-2, HKDF; `@noble/curves` for CPace's curve mapping). The protocols are hand-written: CPace (draft, with vectors; uses an underscore "experimental" noble function and non-constant-time maths, limited by deriving once), HPKE base mode (71 lines, partial vectors; `@hpke/core` is the replacement candidate), CBOR, frames and replay, matching number, pairing states, signed roster. I would not swap these now purely for size. Before release: delete the unshipped second handshakes, and get an outside review of CPace, pairing and frames. Security beats size: keep the commit-then-reveal number, signed super-host receipts, group binding and the checked removal chain.

## Leave alone
`roster.ts` convergence rules and `device-core.ts` secret generations (heavy, but they replaced case-by-case patching and are fuzz-tested); `roster-store.ts`, `removal-chain.ts`, `keystore.ts` and the super-host sealer, `key-loss.ts`, `awake.ts`, `battery.ts`, `holding-policy.ts`, `frames.ts`.

## Bugs
1. **Serious, confirmed by reading:** phone + laptop paired; laptop joins the desktop's set. The phone is never asked or told. It stays alone in the old set, the laptop shows offline there forever and chats stop syncing. The code departs from `design.md` (~998-1005), which says the absent device is asked.
2. **Confirmed by reading:** that phone then tries to pair with the desktop and is refused "One of those devices is already in your set" (`pairing.ts:549-551`), because it still lists the laptop. It works only after removing the laptop on the phone, which nothing suggests.
3. Minor: stale header in `crypto/index.ts` says the module is switched off and unused.

## Not checked
`link.ts`, `relay-client.ts`, `relay-sync.ts`, `meeting-client.ts`, `wire.ts`, `device-seen.ts` were not reviewed in detail. Relay server code not read. Android side not read. No tests or two-device run. `git log -L` history only spot-checked.
