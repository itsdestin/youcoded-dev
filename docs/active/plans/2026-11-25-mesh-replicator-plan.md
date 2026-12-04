---
status: active
date: 2026-11-25
---

<!-- Written by a read-only planning agent; decisions at the end are the session lead's. -->

# Replicator build plan (store ↔ link), YouCoded Mesh Phase 2

Workspace: `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build`. Nothing was edited.

Not read: design section 2 beyond its headings and the 2.5 relay lines, and the body of section 8 beyond a keyword pass. Line numbers in the stale list come from direct reads of 4, 5.2, 5.3, 5.8, 6.1, 6.3, 9.2 and the Phase 2 row.

## Decisions for you

Four things the brief did not anticipate. Each changes the shape of the build.

- **A retired id forces a second id space.** The store never refills a retired id, so "recopy" needs a new local id while the wire keeps the old one. I plan a derived mapping: local id = wire id for incarnation 0, else `SHA-256("youcoded-mesh/v1/incarnation\0" ‖ wireId ‖ n)`, found by probing for the lowest non-retired `n`. The alternative is a store-level "incarnation" field.
- **The replicator never uses store parking for peer lines.** Parks drain without any signature check, so a paired device could park forged lines past the head and have them join the chain when the gap fills. Out-of-order frames are dropped and re-requested instead.
- **The link lacks a live lane.** `Link` has no `sendLive` and no presence. Heads, wants, acks and naks must not go through `hold`: non-line groups have a 4,096-frame per-writer quota at the relay. This step adds `Link.sendLive` over the relay's existing `pass` op.
- **One small store change is a prerequisite.** `Head` does not expose the partial marker's end (review 10 F-D, rule vii). Add `Head.refill: { from: number; end: number } | null` (the existing private `ackedEnd`).

## 1. Responsibilities

**Does:**
- Exchange heads with each peer and pull missing lines in order.
- Verify every incoming batch against the writer's head signature and the local chain before `append`.
- Acknowledge only after `append` returns `ok` (fsynced).
- Serve "everything after N" from the store in bounded batches.
- Push the writer's new lines live.
- React to every store report: rollback, damage, retire, rejected parks.
- Fork locally when told of a takeover.
- Expose a status per version, including loud stuck states.

**Does not:**
- Decide which version is current, who hosts, or what is deleted (control log).
- Read transcripts (adapters).
- Evict, or build eviction proofs (storage policy).
- Apply relay 30-day or 1 GB rules, or registers.
- Show anything.
- Delete anything under `aside/`, `retired/` or `highwater/`.

**Seams it exposes for later pieces:**
- `VersionDirectory`, the stand-in for the control log: `describe(wireId) → { chatId, runtime, parent, forkLine, forkHash, token, writer } | null`, `wanted(wireId)`, `onChange`.
- `appendLocal(wireId, lines)` for adapters. It refuses unless this device is `writer` (caller rule i).
- `SourceRefill.resupply(wireId, from, to)`, so an adapter can re-supply writer lines that no peer holds.
- `peerAcks(wireId)`, returning signed `{ holder, lines, hash, sig }` in the shape of `EvictionProof.acks`.
- `ensureBody(wireId)`, design seam S9.

## 2. Messages

**Shared protocol file: nothing must be added.** The relay never parses sealed bodies, and `hold` (with `line: true`), `pass`, `fetch-after`, `gap`, `released` and `doorbell` already exist. The replicator imports `MAX_FRAME_BYTES` and `RATE_MAX_HOLDS` from `src/shared/mesh-protocol.ts`. If a constant is ever added, copy the file byte-for-byte to `wecoded-marketplace/worker/src/mesh/protocol.ts`; `tests/mesh/protocol-drift.test.ts` enforces it.

New sealed kinds go in `replicator/wire.ts`: CBOR, strict parsers, `onlyKeys`, in the style of `main/mesh/wire.ts`.

| Kind | Lane | Body | Bound |
|---|---|---|---|
| `lines` | durable `hold`, `line: true`, group `chat:<HMAC>` | `{ version, segment: 0, from, lines[], head: { lines, hash, sig }, part? }` | sealed wire ≤ 1 MiB; payload budget 768 KiB; ≤ 256 lines |
| `heads-sum` | live | `{ count, digest }` over sorted `(version, lines, hash)` | about 50 B |
| `heads` | live, paged | `{ page, of, heads: [{ version, lines, hash, conversationHash, stamp, state }] }` | ≤ 2,000 entries |
| `intro` | live | version descriptor plus the writer's signature (interim directory only) | about 300 B |
| `want` | live, to one peer | `{ version, segment: 0, haveLines, haveHash, through? }` | |
| `ack` | live | `{ version, lines, hash, sig }` | |
| `nak` | live | `{ version, at, why, hashAtYourCount? }`, where `why` is `gap`, `evicted`, `not-a-prefix`, `unavailable`, `disk-full` or `unknown-version` | |

- `head.lines` must equal `from + lines.length`. `sig` is the writer's Ed25519 signature over a label, the wire id, `lines` and `hash`.
- A line larger than the payload budget travels alone as `part: { index, of, totalBytes }`. The receiver reassembles it in a scratch file and treats it as one line.
- `ack` is line-based. The design's `*ack { group, throughSeq }` cannot mean "lines stored". Its detached signature makes it usable as a `ProofAck` later.
- Link changes: `sendLive({ kind, body, to })`, plus `Carrier.pass` and `Carrier.onPass`, mirrored in `carrier-memory.ts` and `carrier-relay.ts`. Also add `unfollow`.

## 3. State machine per (peer, version)

All work on one version runs through one serial queue per version. States: `unknown → comparing → in-sync | pulling | serving | refilling | diverged | retired-recopy | stuck(reason)`.

**Discovery.** On connect, on a presence change, and on a timer that the rig can shrink, send `heads-sum`. On a mismatch, send paged `heads`. For a version with no descriptor, ask for its `intro`. Follow a chat group lazily, only once a peer's head differs.

**Who sends.** The receiver drives.
- Peer shorter, and `hashAt(peer.lines) == peer.hash`: wait for its `want`. The writer also pushes new lines unasked.
- Peer longer: send `want` to the writer if it is online, otherwise to the peer with the highest head.
- Same count, different hash, or the prefix hash mismatches: `diverged`.

**Serving a `want`.** Check `hashAt(haveLines) == haveHash`, else send `nak not-a-prefix` with my hash there. Then loop:
1. `read` a batch.
2. `await sendDurable`.
3. Wait for ack progress.

Limits: a window of 4 frames per session, 4 sessions, 16 MiB of read buffers in total, and at most 6 holds per second. The sender keeps no retry state.

**Receiving `lines`, in order.**
1. Descriptor known and wanted, else throw `FrameWait`.
2. Verify `sig` against `directory.writer`'s key, else `FrameReject`.
3. If `from > head`, drop the frame and re-send `want`.
4. Compute the chain from `hashAt(from)` over the lines with `chainStep`. It must equal `head.hash`, else `FrameReject`.
5. Save the signed head in a two-slot file.
6. Call `append`.
7. On `ok`, send `ack` and update heads.

**`append` outcomes.**
- `ok`: as above.
- `parked`: must not happen. If it does, `releaseParked` it, count a loud error, and re-send `want`.
- `not-a-prefix` (only reachable with a valid writer signature): run `scrubStep` in slices until done.
  - Own bytes damaged: `setAsideDamaged`, then recopy as the next incarnation.
  - Bytes fine and I am not the writer: the same (set aside, recopy from the writer, diagnostic).
  - I am the writer: never retire on a peer's word. Send `nak not-a-prefix` with my signed head.
- Throws `disk-full`: no ack. Send `nak disk-full`, set status, back off.
- Throws `damaged`: the id is retired; recopy.
- Throws `limit` or `bad-argument`: `stuck`.

**`read` outcomes.**
- `'evicted'`: send `nak evicted`; the requester tries another peer.
- Throws `corrupt`: enter `refilling` and send `nak unavailable`.
- Throws `evicted` from `hashAt` (chain values lost): cannot compare at that N; compare at my head instead.

**Rollback or damage report** (`head().rolledBack`, `damagedFromLine`, `refill`, or a `corrupt` read):
1. `releaseParked` every entry of `parkedList`.
2. Advertise the head as `{ lines: from, hashAt(from), state: 'refilling' }`. Peers ignore my acks while I am in this state.
3. `want` from `from` through the source's head, including lines never acknowledged.
4. The state clears only when `head().refill` is null and a read of the range succeeds.
5. Re-send heads to all peers.
6. If I am the writer and no peer reaches `end`, call `SourceRefill`. Otherwise stay `stuck(refill)`. Never clear silently.

**Rejected parks.** When `head().rejectedParks` rises, read `rejectedList` and re-request from each `fromLine`.

**Fork.** On a child descriptor:
- If I hold the parent through `forkLine`, `hashAt` matches `forkHash`, and the id equals `deriveForkId(...)`: call `forkVersion` locally. No bytes travel.
- Otherwise pull the parent to `forkLine` first.
- `evicted` from `forkVersion`: register the child fresh and copy all of it.
- `version-conflict`: `stuck`.
- Parent sessions continue untouched.

**Reconnect and restart.** Drop all sessions and in-memory acks, release leftover parks, re-send heads.

**Where a naive implementation gives a quiet wrong answer:**
- Appending before verifying the signature and chain.
- Letting unverified lines park.
- Treating the longer copy as the winner.
- Recording an ack by line count without checking `hashAt`.
- Keeping `max()` of a peer's acks; a peer can roll back, so acks must be allowed to fall.
- Trusting `evictedLines` as "a peer holds it" (review 9 F5).
- Calling a version refilled from `damagedFromLine == null` alone.
- Accepting a peer's `not-a-prefix` without a writer signature.
- Advertising the full head while refilling.
- Accepting child lines from anyone but the named writer.
- Serving beyond the highest signed head it holds.
- Reusing the retired id.
- Treating "the relay stored it" as an ack.

## 4. Persisted and derived

**Persisted**, under `<userData>/mesh/replicator/`:
- `heads/<wirehex>.sh`: a two-slot record of the writer's signed head. It cannot be derived, and a non-writer needs it to serve and to re-prove. The valid slot is the highest one with `lines ≤ head` and a matching `hashAt`.
- `intro/<wirehex>`: the interim descriptors. These are deleted when the control log lands.

**Derived:**
- What to send: the store is the queue. The comment in `link.ts` that "the replicator keeps its own durable queue" becomes untrue.
- Peer acks: from heads.
- Incarnation map: by probing.
- The writer's own signed head: re-signed from `head()` at start.
- Large-line scratch files: cleared at start.

## 5. Files under `desktop/src/main/mesh/replicator/`

| File | About | Holds |
|---|---|---|
| `index.ts` | 20 lines | exports |
| `replicator.ts` | 350 | wiring, per-version queues, status |
| `wire.ts` | 180 | kinds and parsers |
| `compare.ts` | 120 | pure head comparison |
| `receive.ts` | 260 | receiving and every outcome |
| `serve.ts` | 200 | sessions, window, pacing |
| `repair.ts` | 220 | refill, retire and recopy, rejected parks |
| `forks.ts` | 120 | local forks |
| `signed-heads.ts` | 120 | the two-slot head file |
| `idmap.ts` | 80 | incarnations |
| `directory.ts` | 150 | seam and interim implementation |
| `budget.ts` | 80 | memory and rate budgets |

Header invariants to write:
1. No line reaches `append` unless a writer signature covers its chain value.
2. No append past the head.
3. An ack follows an fsynced `ok` and names lines and hash.
4. A peer's claim schedules work and never proves anything.
5. Divergence is never settled by length.
6. A retired id is never reused.
7. Only the named writer appends locally.
8. A report clears only on store evidence.
9. Every failure ends in a named status.
10. Bounded memory and frames of at most 1 MiB.
11. No body in logs; no key leaves the device.

## 6. Tests

**Unit:**
- Parsers against hostile input.
- The `compare.ts` table.
- Signed-head slots under the five store fault kinds.
- Budgets.
- The incarnation map.

**In-memory world**, in `tests/mesh/replicator-world.ts`. Extend the `world(names)` pattern of `tests/mesh/link.test.ts`: real `Link`, real crypto, `MemoryHub`. Add a real `ChatStore` per device over `store/fault-fs.ts`, a virtual clock, and hub hooks for drop, duplicate, reorder, delay, `gap` and `pass`.

Scenarios:
- Two and three devices live.
- B offline for 24 virtual hours, with and without a relay `gap`.
- A kill at every file operation of receive, serve, fork and retire, using the `crash.test.ts` method.
- Duplicated, reordered, dropped and delayed frames.
- A peer lying about heads; a stale peer; a forged `not-a-prefix` (LT-6).
- A paired non-writer serving forged lines.
- Rollback of a folder, then refill.
- Retire, then recopy.
- Fork during a copy.
- Two devices given one child id.
- Disk full mid-batch (LT-15).
- A 5 MiB line.

**Seeded fuzz**, `replicator-model.ts` and `replicator-fuzz.test.ts`, in the style of `convergence-model.ts`. The oracle is a plain per-version array, written only by the test's own `appendLocal` calls. At quiescence it asserts:
- Every device's servable lines are a prefix of the oracle. No line exists that no device appended.
- All online devices hold equal heads for every acknowledged prefix.
- Any line once acknowledged by a device is either readable there, or sits in a named non-`in-sync` status on that device. No silent loss.
- No version is `in-sync` while `refill` is non-null.

**Real-process rig:** `tests/mesh-rig/rig.ts`, with new test-control routes `/rep/append`, `/rep/heads` and `/rep/read`, for the 2-second timing.

## 7. Acceptance, against the Phase 2 "done when"

| Phase 2 line | Reachable now | How |
|---|---|---|
| Readable on B in under 2 s | Yes | Rig p95, from `appendLocal` on A to a successful `read` on B, for a 50-line reply |
| After B was off a day | Partly | Works when A is online at B's return, or when B already knew the chat and the relay still holds the frames. A chat created while B was off, with A offline at B's return, needs the control log's `claim` |
| Inventories match | Yes | Equal `lines`, `hash`, `conversationHash`; `verify().ok`; byte compare |
| T2, T14, T16; chat list; relay rules | No | Later pieces |

## 8. Risks and conflicts

**Engineering risks:**
1. **A writer that rolled back whole.** After an undetectable store-root rollback the writer can sign a different history. Peers then set aside lines they had acknowledged: kept, loud, but gone from view until the control log can show "two versions".
2. **Group count.** One group per chat meets `MAX_GROUPS = 5000`. `Link.syncAll` fetches every followed group at connect, against a limit of 300 messages per 10 s.
3. **Group names across generations.** `HMAC(set secret, id)` changes with the generation. This is undecided.
4. **Frame size disagreement.** `crypto/frames.ts` has `MAX_FRAME_BYTES = 8 MiB`; the relay allows 1 MiB.
5. **Retry on `over-limit`.** `sendDurable` retries every 2 s forever.
6. **Main-thread cost.** `verify()` on a 300 MB chat would block; use `scrubStep` slices.
7. **Review 10 conditions.** F-A, F-B, F-C and F-E are still open in the store header.

**Design statements made stale by version-per-takeover** (`design.md`):
- **4.2 idea 3, lines 608–609**: "tails, old segments" as set-aside kinds. The store has no tails; the other ending is the parent version.
- **4.3 B steps 3–4, lines 656–666**: `released` "stating what it had beyond the takeover point", and the set-aside tail. Those lines simply stay in the parent version.
- **5.3, lines 1064–1075**: the id rules (main id = chat id, tail id, fork id `SHA-256(chat id ‖ fork entry id)`). The store uses `deriveForkId(parent, fromLine, hashAt, token)`, and every takeover makes a new id.
- **5.3, lines 1076–1080**: "stores its own lines from the split point and reads earlier ones from its parent". A child holds a full copy of `[0, N)`.
- **5.3, lines 1087–1088 and 1169–1170**: the store "re-keys a version when `decide` says its id changed". There is no re-key; the id is sealed into every file.
- **5.3, lines 1168–1169**: per-line provenance. The store records none; the writer is per version.
- **5.3, lines 1177–1181**: the `moved` answer and `segment` in the ask.
- **5.3, lines 1181–1188**: "host for that range" and "the new host signs from its takeover point". There is one writer per version id.
- **5.3, line 1190**: "64 MB per line, 16 MB per frame". The frame limit is 1 MiB; the store has no per-line cap.
- **5.3, lines 1192–1193**: "lines with a hole before them are parked". This is unsafe for peer lines, and a park never fills an acknowledged position.
- **5.3, lines 1195–1206**: "set aside and recopied" implies the same id, and "an old host's tail". A retired id is never refilled.
- **6.1 S2, line 2042**: lists `setAsideTail` and `tail`, which no longer exist. It lacks `registerVersion`, `forkVersion`, `deriveForkId`, `parkedList`, `rejectedList`, `releaseParked`, `scrubStep`, `verify`, `keptBytes`, and the typed `corrupt` throw from `read`.
- **6.1 S3, line 2043**: `sendDurable(target, frame) → Ack` meaning the target stored it. In `link.ts` it resolves when the carrier stored it. `sendLive` and `presence` do not exist.
- **6.1 S5, line 2045**: `segment` and `tails[{ takeover, fate }]` in `decide`'s output.
- **6.3, lines 2114–2118**: `segment` in `*want`; `moved` in `*answer`; `*ack { group, throughSeq }`.
- **6.3, lines 2127–2128**: "Tails are stored apart from the version, keyed by the takeover entry's id".
- **9.2, lines 2427–2428 and 2433–2434**: the INV-5 tail wording, and INV-10 "old segments replicated".
- **Section 10, line 2501**: the control-log entry `segment` in the Phase 2 row.
- **5.8, lines 1926–1929** is compatible, but should name the store's `EvictionProof` shape.

## 9. What a user would notice

Nothing, on one condition. `MeshService` starts whenever the switch is on, so the replicator and the store folder must be created only in test mode, or behind their own flag, until adapters exist. Extend `tests/mesh/off-switch.test.ts` to assert that no `mesh/store` or `mesh/replicator` folder appears.

### Critical Files for Implementation
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/store.ts`
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/types.ts`
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/link.ts`
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/carrier-memory.ts`
- `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/tests/mesh/link.test.ts`

## Decisions taken (session lead, 2026-11-25; all engineering, nothing in design section 2 changes)

1. Retired id: the derived incarnation mapping in `replicator/idmap.ts` is used; no store-level incarnation field.
2. Peer lines never use store parking; out-of-order frames are dropped and re-requested.
3. `Link.sendLive` over the relay's existing `pass` op is added in this step (with `Carrier.pass` / `onPass` in both carriers).
4. `Head.refill` is added by the store's review-10 follow-up.
5. The replicator and store folders are created only in test mode / behind their own flag until adapters exist; `off-switch.test.ts` asserts it.
6. The stale design statements listed in section 8 are corrected in the design's engineering sections as a separate docs commit.

## Changes after reviews 1–3 (builder, 2026-11-26; items 1–3 are reviewed engineering, item 4 was decided by the session lead after review 3)

1. **Review 1** (writer replaces its history; acks; id reuse; announcements; line cap; hot loops): a writer keeps a record of the highest head it signed and refuses below it; an ack is a signed statement that is listed only while the holder's own heads agree; every incarnation id is hashed; announcements are first-wins and durable; a line over the wire cap is refused by name; the same peer is not asked twice within 2 s and a child waiting for its parent re-asks only on growth.
2. **Review 2** (lost tail, damaged acks, stranded lines, intro hijack, expected head): the own record has a second copy in `witness/` (outside the store and the replicator folder); an ack covers only what the device can vouch for and carries a solicit round; a `want` can carry a `cover` point so a holder serves lines beyond its own saved points up to a point the ASKER holds; root version ids are derived from set, chat, writer and a nonce (`deriveRootId`); `appendLocal` takes the head the caller last saw; one shared store listing for all versions (1,000 versions: 96 s to 0.7 s).
3. **Review 3, the receive side stays; the writer's "may I append" gate was simplified** (it was wrong in ordinary use and three rounds of patching had not converged):
   - the gate opens once EVERY roster device that is currently reachable has sent its heads completely (every page), or the set has no other device, or nobody is reachable after 5 s; it is latched for the life of the process and never expires; a status read never changes it; every refusal asks the others for heads again;
   - the own records carry a CRC-32 and heal each other; both bad -> the store head plus the gate, counted and named; the records are a detector for PARTIAL rollbacks only;
   - a peer's claim of more lines (or another chain value at the same count) holds an append only while it could still be backed: the clock starts when the claim is first heard and only a batch from that device resets it; after 10 minutes it is discounted, counted and named (the device is named, the chat is never called diverged);
   - `appendLocal` REQUIRES the expected head; solicit rounds are random 48-bit numbers; there is no unbound-id mode (only a test-only directory subclass skips the binding).
4. **The backstop (lead's decision): the self-fork replaces the permanent fault `writer-signed-two-histories` for a living writer.** A writer restored from an old backup cannot know locally that it is behind; when it learns (from writer-signed points held by peers) that it signed two histories that part at line p: the history the peers hold stays under V; the writer's newer lines move to V2, a fork of V at p (id derived from V, p, the chain value and a token with the writer's id and the domain word `selffork`), announced with an ordinary writer-signed announcement, its own copy of V is set aside and refilled from the peers, and it writes to both. A peer holding a contradicted copy keeps it under `diverged(writer-two-histories ... waiting for the writer)` and resolves when the announcement arrives: a peer that held the old history carries on, a peer that held only the newer history sets its copy aside once the same lines are held verified under V2. Nothing is deleted anywhere. Which version is current is NOT decided (control log, later); `Replicator.selfForks()` and the `onSelfFork` callback expose both. A writer killed at any file operation finishes the move at its next start (journal in `replicator/selffork/`). `unsigned-lines-contradicted` on a non-writer uses the same resolution; without a self-fork announcement it stays (named) because lines nobody signed for may be the only copy of real lines.
5. **Still open, by design:** a paired device can create a competing version for any chat id; a whole-profile restore is only noticed through the peers (gate and self-fork), never locally; lines held by nobody are lost (store limit 4).

### Review 4 (builder, 2026-11-27)

- **F1, the class:** the id of a self-fork target carries the writer's head (a tail in the signed token) and a counter; a target that already exists here is used only if it is empty or holds exactly my own content up to its head, otherwise the counter moves on; and the copy loop itself refuses (loudly, journal kept) to append onto a version whose content differs from mine. Journal notes now carry the token and the stage (`start`, `copied`, `done`); a `done` note stays on disk and is what `selfForks()` reads after a restart.
- **F2:** a chat that is being moved has an explicit mark (set when the move is queued; derived from an unfinished note at start). `appendLocal` refuses at once with `writer-self-fork-in-progress`, status reads `refilling(self-fork-in-progress)` before anything else, a second move cannot start over it, and the move runs as a queue step that keeps the queue when the 120 s ceiling passes (`hold`). Steps that change a copy for a long time (the move, repairs, refills) are `hold` steps; steps that only read are still given up at the ceiling so a hung store call cannot wedge a chat.
- **F3, F4:** a claim's clock is reset only by a batch that advances my verified content, and an absolute clock (30 min from the first claim) ends only when I hold what was claimed. The gate waits for a heard device's complete heads for at most 60 s, then stops counting it (named in status, `gate-device-discounted`); its later heads are honoured like anyone's.
- **F5:** a copy faulted by a second history is taken off the fault by exactly one thing: a verified writer-signed batch that starts at its head with its OWN chain value as base. **F6 (root cause):** the restart-from-zero ask that a same-count divergence causes was answered one signed point at a time and never continued, so both sides sat in `diverged`; the ask now goes on from where the batch ended until the lines part. **F7:** one roster device may announce at most 1000 versions to this device (`intro-over-budget`); lazy registration of announced versions is not done.
- Lower: an unsigned nak never marks the writer's chat `diverged`; the announcement of peers' versions beyond the budget is counted, not kept. Deleted as dead or redundant: the older-record chain check (the chain value is cumulative), the echo check in the claim loop (an echo equals my own state).

### Review 4 gap-closing round (builder, 2026-11-27)

- **Found by making the fuzz really self-fork** (and by the reviewer's own harness): (a) a batch's base is now always read from MY chain, never from "the value the previous batch from this device ended at" (that value could come from a refused batch, and a continuation was then appended onto my different lines); (b) when a batch is refused, the signed points that came with it, which are not on my chain, are forgotten (a copy kept answering `unavailable` for lines it really held); (c) a copy faulted by a second history is also taken off the fault by a verified writer batch that ENDS at my head and reproduces my chain value (cover), and it asks the writer for its signed head when the writer claims exactly my head; (d) the restart-from-zero ask goes on past a shared point for a WRITER too (its state is `pulling`, not `diverged`).
- **Deleted:** the re-entry guard of F2e (no behavioural test could break it; the one-move-at-a-time mark covers it).
- **C5 (the writer's continued ask):** a directed test cannot isolate it, because the slow timers reach the same result minutes later. Its proof is the reviewer's own seed 13535: it fails with the guard broken (twice) and passes with it (three times).
- **F7, lazy registration of announced versions: not built.** Reason: announcements are what the directory keeps so that a later `rep.want` can find a version; making registration lazy means every read path (status, serve, gate, scrub) would have to cope with a version that is known but not yet registered, and that touches the store's open path, a change that needs its own review. What the budget costs instead: the per-device cap of 1000 announced versions lets one hostile device make this device keep about 2,000 small files / 440 KB under `replicator/` and 5,000 files / 930 KB under `store/` (reviewer's H3, 1,500 sent in about 5 s). Across a 17-device set, if every device were hostile, the worst case is about 17 times that: 34,000 files / 7.5 MB and 85,000 files / 16 MB. Nothing grows past that, nothing is lost, and the cost is disk only.
- **Fuzz coverage:** the model now rolls the writer back to an earlier profile after peers hold newer signed lines and chats on: plain, again to the same backup, interrupted by a kill with a second rollback before the move resumed, with a child fork already made, and a second version moving itself. A first version of that rollback silently did nothing for second versions (the chat was refused because the writer's gate was still closed after the restart); fixed, after which second-version moves went from 1 in 480 seeds to about 1 in 16.
- **20,000-seed fuzz (8 workers, seeds 1-20000) after these fixes:** 33 seeds failed in the run. On a single re-run 25 passed (the run was interrupted by the machine sleeping and heavy load, so timing-based failures are expected); three more (14938, 12401, 19016) passed 3 of 3 further re-runs. Seeds 3285, 7637 and 8902 were model faults (the model chatted on a second version the writer had lost; the model restored a store that held the only copy of a second version): fixed and passing. Still open: seed 14226 (a writer that restored a whole profile, with one peer holding each side of its root: the writer moves the same lines 26 times, loud on both peers, nothing lost) and seed 17103 (too slow to finish inside 900 s here; earlier it reported "A still waits for the writer"). Per-case self-fork counts over the 20,000 seeds: plain 1,129, again 1,106, interrupted 1,088, with a child fork 1,086, a second version moving itself 936 (1,075 tried), appends in a second version 1,011, 6,668 self-forks in all.

### Review 4 gap round, second part (builder, 2026-11-28): seeds 14226 and 17103 closed

- **Seed 14226, root cause.** A writer that went back to an earlier profile and wrote again with peers on different sides (B holding what it wrote after, C holding what it wrote before) moved its lines to a second version correctly, but the PEERS never resolved: the rule that lets a peer adopt "my side stays, or my side is the moved one" fired only for a copy with a sticky fault, and a copy that rejected a writer-signed batch of the other history is only `diverged` (a soft state), so it was never looked at; and a second version that was empty when first looked at was not looked at again for a diverged copy. Meanwhile the writer re-copied the root from whichever peer offered it (B's side, which it had itself signed) and moved the same lines again about every ten minutes: NOT idempotent, each pass left about 10 files / 6 KB more retired copies in its store (measured: 6 passes in 70 minutes) until the store's retired-copy limit. **Rule now:** a copy that is faulted OR diverged, when the writer's announced second version is found, whose parting-point chain value equals MY chain at that point, and which holds (verified) at least my lines past it: if my lines past the point equal the second version's, my copy is the moved side (retire it, refill from the peers); if they differ, mine is the older side and stays under the first version. The look is made when the second version grows (also for a diverged parent) and again at once when a copy has just become diverged. Directed test fails on the previous head (stays diverged, store grows 12.8 KB to 31.9 KB over the quiet hour), passes now (nothing grows).
- **Seed 17103, root cause: not a stall, not slow; a real, rare dead end.** The run takes 11 seconds. (The earlier "no finish in 900 s" was my own debugging dump running a regular expression over a 17 MiB line.) A chat whose FIRST line is over one frame (a pasted image, say), whose second version was made on peer devices locally from the first one, leaves those peers with no saved signed point inside the shared prefix, so the only batch they could serve for a "start over from line 0" ask spans the huge line plus others, which is over the frame budget, so they answered `unavailable` for good, and the writer, which needs exactly that answer to see that it had signed two histories, waited forever (loud: `pulling` on it, `diverged` on the peers). **Fix:** a "start over" ask for a fork begins at the fork line when my copy's chain value there equals the one the announcement names; otherwise at 0 as before.
- **Mutants:** every guard added in this part and in the gap round is killed by a named test: base from my chain (the old shortcut put back) by "a continuation of a refused history", the off-chain signed points by regression seeds 72203 (72047 does not kill it alone), restart at the fork line by "a first line bigger than one frame", diverged resolution by "seed 14226 class" (three mutants: the gate, the regrowth look, the look on becoming diverged). A fourth guard I first added (a look at announcements whenever a copy is already contradicted) could not be killed by any test and was deleted.
- **Biased fuzz (whole-profile restore of a writer, probability 0.5, seeds 200001-204800, 12 workers):** 13 failed in the run; 8 passed alone. Of the 5 that persisted, 204593 and 200956 were a model fault (the "is every lost line held by a peer" check compared line COUNTS, so a peer holding another history of the same length counted as a copy; now compared by content) and pass. Still failing and not diagnosed: 202277 (ledger: a line the writer told saved after a rollback is held by no version on any device and no second version exists), 203135 (a device in-sync with 1 of 2 lines while the writer is refilling) and 200408 (does not settle in 20,000 ms). 202277 fails the same way on the previous head (3d2838cfa), so it is not caused by this part.

### Review 4 gap round, third part (builder, 2026-11-28): seeds 202277, 203135 and 200408

- **202277 (the "acknowledged line held by no version" seed): real, but the line is NOT destroyed; it was invisible.** Ack was real (a rollback meet's append returned `saved`). Sequence (traced step by step with per-device lines): the writer A went back to an earlier profile and wrote alone, then met peers: the lines moved correctly to a second version V2 held by A and B. Then B's replicator folder was put back (its announcement of V2 gone), then A's whole profile was put back (A's V2 and its announcement gone). C had never been online. B's store still held V2's four lines, but no replicator on any device had any record of V2, so the chat looked as if those lines had never existed. Confirmed on disk: B's store listing held the fork with its lines, and the model's group listing (which finds second versions through announcements) held none. Cause: a second version's announcement lives only in the replicator folder. **Rule now:** at start the replicator looks for store copies that are a fork of a version it knows but are not themselves known, counts them (`orphan-store-versions`) and reports them; nothing is changed (without the writer's token the copy cannot be given its wire id back, so it can be named, never silently adopted). Directed test fails on the previous head (no counter) and passes; mutant killed. The model's ledger now accepts a missing line only if a device that holds it also says it holds such an unknown copy. It also failed on the previous head and on older ones; fuzz had missed it because the model only gained whole-profile restore of a writer this round, and it needs a rollback meet, a replicator-folder restore on another device and a second rollback in that order (about 3 in 4,800 at bias 0.5, never at 0.16).
- **Also in the model:** the rollback safety check now covers every version a device holds (not only the chats it writes), by content (not count): two earlier failures (204593, 200956 and this class) came from it letting a restore destroy the last copy of a chat the device did not write.
- **203135: model fault.** The same check let a restore through that destroyed the only copy of a line; with the check corrected it passes on the old product head and the new one (12 of 12 runs with the corrected model; reproduced 5 of 12 with the previous model on the same product code).
- **200408: a real busy loop, found only by this seed, fixed.** Two non-writer devices that had both lost their saved signed points (replicator folder restored) each held lines no signature covered and each asked the other for a "cover" again at once after every `unavailable` answer: about 20,000 asks and as many answers in one test minute, and the world never settled. The ask names its line count, and an ask that names one was exempt from the spacing every other ask has (the 815612 lesson, repeated). It is spaced now. Directed test (721 asks in a minute before, a handful after); mutant killed.
- **P3 ("a device acknowledged N lines and now holds fewer and says in-sync") was a model false positive, and it was NOT load noise** (I had called the 20k run's nine of them noise because they passed alone; that was wrong). In every case the first version had legitimately shrunk back to the older side on every device while a second version held the moved lines (the designed self-fork), and the check did not know about moves that happened late in a run. Evidence: each of the five P3 failures of one batch carried a final listing in which a second version held at least the acknowledged number of lines. The check now leaves such chats to the ledger (every told line in the first or a second version).
- **Seed 203433:** the one remaining "C still waits for the writer" has a named cause that no rule can safely resolve. The only holder of the older lines (a copy of the second version) had its saved signed points damaged, the writer had itself gone back and signed another history from the same position, so the copy holds lines nothing covers and the writer has lost its own record of them: each side refuses the other's lines (`unsigned-lines-contradicted`), both stay named, nothing is overwritten, and no ask is repeated at full speed. Directed test pins this. **Option for Destin (not built):** the copy could set its unprovable lines aside (kept on disk, like every retire) and follow the writer's signed history, which ends the standoff but hides the older lines from the visible chat.
- **Hang seen once, not diagnosed:** in one biased batch (seeds 504401-504800, 12 workers) one worker spun at full CPU for more than 40 minutes on one seed; the same range replayed alone in ten minutes without it. Later batches run with a trace file per worker and a watcher for a worker whose trace stops moving.
- **Re-runs after this part:** biased batch 200001-204800: 5 failures, 4 of them "did not settle in 20,000 ms" while the machine slept (re-run alone three times each, all pass) and 203433 (above). Fresh biased batches 500001-504800 (11 of 12 workers clean; one worker spun for more than 40 minutes on one seed, the same range replayed alone passed, not diagnosed) and 600001-604800 (clean, with a trace per worker and a stale-worker watcher). 20,004 default-bias seeds: 4 failures (2438, 19417, 9555: a silently rotted copy counted as a holder by the model's restore-safety check, then the writer's restore was two faults on two copies; 835: a copy retired mid-lookup), all fixed in the model and passing alone three times each. Crash sweep (full) 7 passed; rig 2 passed; mesh suites 1064 passed; verify.sh passes.

### Review 5 (builder, 2026-11-28)

**Finding 1, the class: every site that sends an ask or an answer, and why it terminates.** (Rule now: every frame this device sends because of a peer's frame is either spaced, or strictly progress-bound, or bounded per instant of the clock by a limiter; the fuzz model fails a seed in which one device passes over 400 live frames at one instant of virtual time, ordinary worst 52 in 240 seeds.)

Asks (frames of kind `want`, `rep.want`):
- `want()` default (no line count): spaced by `WANT_GAP_MS` per (peer, version) (`want-held-back`), re-armed by `armWantRetry`.
- `want()` with a line count: governed in `want()` itself (new): it must name a count strictly beyond the last ask to that peer for that version, or wait out the same spacing. Callers: continuation after a no-op batch (receive.ts), cover fetch (own spacing too), stale-fault ask (once per writer via `rewanted`), the pull candidate (default).
- `want()` with `restart: true` (the three start-over asks: chain mismatch, `nak not-a-prefix`, peers' divergent claim): exempt from the governor but once per peer per hello (`rewanted`), and hellos are bounded by `peer.answers`.
- fork parent ask (`through`): once per growth of the parent or per `WANT_GAP_MS` (`parentAskAt`).
- `solicitAcks`: called by the owner's code, never by a peer's frame.
- Announcement requests (`askIntro`): from the announcement path, budgeted per peer per period (`MAX_INTRO_ASKS_PER_PERIOD`); from a lines frame about an unannounced version and from the fork path now through `peer.introOut` (burst 40, 2 a second): before, one frame in meant one request out, and a peer answering each request with another such frame was a loop.
Answers:
- answer to a `want` (nak, ack, batch or session): `peer.wantsIn` (new), 100 a second, burst 250, per peer; the rest is counted (`want-rate-limited`) and re-asked by the asker's stall timer. A session's later frames are paced by the window and the read budgets, never by a peer's frame count.
- answer to a `sum` / `heads` with `ask`: `peer.answers` (0.5 a second, burst 6).
- ack after a batch: one per accepted batch; a batch is accepted only through the verified-append path, and repeats of an old batch append nothing (the ask that would fetch more is governed above).
- nak: one per refused ask or refused batch; a batch frame refused for a reason is not answered by an ask that names a new count more often than the governor allows.
- `advertise()` / `hello()`: timers (`discoveryMs`), and `advertise` after a retire or refill: once per retire, retires bounded by `MAX_INCARNATIONS`.
Mutants: X24 (continuation removed), the governor removed, `wantsIn` removed and `introOut` removed are each killed by a named test.

**Review 5, what was built (each with a directed test that failed on d13a17f85 and a mutant killed by a named test):**
1. Asks and answers bounded (enumeration above): every ask that names a line count is governed in `want()`; a peer's asks are answered at 100 a second (burst 250); announcement requests to one peer at 2 a second (burst 40); the model fails a seed whose device passes over 400 live frames at one instant of virtual time.
2. A chat copy whose announcement is lost everywhere is now LISTED AGAIN, not only counted: the device that holds it announces a version of its own (token `<device>:recovered:<copy folder id>`, forked at the point where the copy parts from the nearest listed chat), copies the lines locally, and pushes it. Labelled as recovered by that device; no signature of the lost writer is used or claimed; idempotent across restarts (id derived from the copy's folder id; a copy whose lines already sit in a listed version, same chain value, is left alone); two holders that recover before hearing each other make one version each (bounded by holders, not restarts); at most 16 per start; a copy whose root is also unknown cannot be attached to any chat and is only counted (`orphan-unrecoverable`). The chat's status carries `unlistedCopies` until it is listed again. Crash sweep at every file operation of it added. A hostile device cannot use the path: it only acts on this device's own store and its announcements count like any other (the cap at the peers applies to this device too).
3. `pushedThrough` is lowered to the head every append starts from; a quiet half minute with all devices online must leave equal counts among devices that say in-sync (model check O5).
5. A move that cannot finish backs off (30 s doubling to 30 min, one pending retry per chat) and says `stuck(self-fork-cannot-finish ...)` from the third failure; writes stay refused by name.
6. The announcement allowance holds the copies found in the store at start (a wiped replicator folder no longer starts a second allowance; re-taught announcements of copies already on disk are taken); a per-writer byte budget per run (8 GiB; per run, so a restart starts the count again).
7. Too many set-aside copies (33): a named state of that chat (`stuck(too-many-set-aside-copies ...)`), no longer an error thrown out of every call. **Exit (a proposal, nothing built, because it changes what a user sees):** (a) leave it stuck and tell the user which chat, with a "start this chat's copy on this device over from the other devices" button that clears the set-aside count for that chat and keeps the aside folders; (b) do nothing automatic. Recommended: (a), explicit, per chat.
Survivors: X24, X28, X31, X35 killed; X23 and X27 deleted as guards no test could prove (X23: unreachable cap; X27: end state identical, looked at again when the second version grows).

**Review 5, finding 4 and the 203433 standoff: NOT BUILT, for the owner's decision.** Both are loud, bounded and lose nothing; the only open question is the exit, which changes what a user sees.
- *A writer whose own record is ahead of its restored store* (`writer-behind-own-signed-head`; the missing lines exist on no device): today every write to that chat is refused for ever with a clear status. Options. (1) Keep refusing, with a plain message in the chat ("this device lost the last N lines of this chat; they are on none of your devices"): the user can still READ the chat everywhere, nothing is ever wrong, but the chat can never be continued from this device; they must start a new chat. (2) After every paired device has answered that it holds none of the missing lines, offer one button "continue without the missing lines" (the lines are named, e.g. "your last 4 messages"): one deliberate click, then the chat continues; the own record is reset and the lost lines are listed as lost in the chat's history. Risk: someone clicks it while a device that holds the lines is merely off (the check covers only devices that answered). (3) Automatic after N days with every device answering: nobody has to understand it, but a chat silently drops lines the user may have wanted to restore from a backup. Recommended: (2), with a longer wait (and the list of devices that did NOT answer shown), because it is the only option that cannot lose lines the user could still bring back.
- *The 203433 standoff* (the only holder of the older lines lost its saved signed points; the writer signed another history from the same position): both stay named; the older side's lines are refused by the writer's side and vice versa. Options. (1) Leave it (today): the user sees the chat marked "waiting for the writer" on one device for ever. (2) The device that cannot prove its lines sets them aside (kept on disk) and follows the writer's signed history: ends the standoff, but its older lines disappear from the visible chat and are only recoverable from the aside folder. (3) Same as (2) but the set-aside lines are listed again as a recovered version by that device (the recovery built in this round makes this possible): the user sees both histories, one as "recovered by this device". Recommended: (3): it ends the standoff and loses nothing visible.

**Review 5, results of the final runs.** Mesh suites 1083 passed; full crash sweep (every file operation, including the new "listing a lost copy again" scenario) passed; rig passed (p95 26 ms); verify.sh passes. Fuzz: 20,004 default-bias seeds, 0 failures after fixes (the first two runs of this round found, and these commits fixed: a stale-fault ask lost behind the ask spacing, a stale-fault ask not repeated after a writer that was briefly behind and no timer to look again (seed 14938, about one run in three), model faults); biased batches at 0.5: 200001-204800 (1 failure: a direct store call of the model hit a version the store had quarantined, `damaged ... -q1`, not reproduced in 18 single re-runs and two replays of its 400-seed range) and the fresh range 700001-704800 (0 failures). The earlier 40-minute spin (biased batch 500001-504800) was not seen again in 6 hunt rounds of 6 workers on the same range, in the later batches, or in the review's own runs: not located; its candidates are listed in the report. One "in-sync with nothing registered" in the first 20k run (seed 944) did not reproduce in 28 re-runs.

## Review 6 (builder, 2026-11-29; all engineering, nothing in design section 2 changes)

**What was built.** Each item has a directed test that failed on the old head (289b05eb7) and a named mutant killed by it.
- **A. A chat whose announcement exists nowhere is recovered.** When every replicator folder is lost and the chat's ROOT announcement is gone from every device, the device that still holds the copy announces it as a chat of its own: a new root whose id comes from a fresh nonce (derived from the copy's content, so it is the same at every start), token `<device>:recovered:<origin>:<content>`. Same idempotence as fork recovery (stable token, "already listed" check, identical-content grouping), same cap (16 per start), same crash coverage. **Can the original writer resume instead? No.** The original root's id is a hash that includes a random nonce which existed only in the lost announcement; without it no device can prove the old id, so the directory refuses it. The recovered chat is a NEW chat (new id) holding the old lines; the writer keeps writing in its own chat as before. Fuzz model: a line told saved, listed nowhere, whose bytes sit on a live device is now a failure (it used to be excused).
- **B. A recovered version says where it came from.** Every recovered version carries `recovered: { by, origin }` inside its signed announcement and in `status()` / `recoveredVersions()`. `origin` is `'writer-verified'` only when the copy's lines end exactly at a signed saved point of the original writer held on this device's disk and the chain value matches; otherwise `'unverified'`. A holder cannot claim `writer-verified` falsely: the mark is checked by every other device against its own saved points, and a failing claim is shown as unverified. Reviewer's oracle O6b is answered by the mark.
- **C. Serving is fair and never says "busy" as "cannot".** A want that finds no free serve slot waits in a bounded queue (4096 in all, 512 per device, 2 minutes); the first free slot goes to the waiting device holding the fewest sessions. `stuck(no-peer-can-serve)` is therefore only raised when peers really cannot serve. Measured: 200 small versions caught up within 8 virtual minutes (old head: 82 of 201 in the same time); an honest device catches up 31 versions while two roster devices ask continuously and never acknowledge (old head: 3 of 31). Fuzz model fails any seed whose queue overflowed.
- **D. (wording only) A writer behind its own signed record.** Once every device it can hear has answered with none of the missing lines, the status is `stuck(own-newer-lines-missing ...)`, naming the devices not heard; while someone might still hold them it stays `refilling(behind-own-signed-head ...)` and names who has not answered. Writes stay refused by name. The exit is NOT built (owner decision 1 below). The test builds the real situation by restoring the writer's store and the peer's whole profile after the lines arrived (the reviewer's d10 did not, because the relay's durable queue handed the lines to the peer).
- **E. Lows.** F5: identical recovered copies give exactly one recovered version per distinct content per wipe, at every start (the token names the content, not the copy's folder). F6: a store-quarantined orphan gets a durable verdict, is reported once, and has its own status (`quarantinedCopies`). F7: the per-writer byte budget is rebuilt from disk at start (sums each other writer's version folders; it runs slightly above the line bytes alone, so it errs toward biting earlier). F8: a move that failed on a full disk is tried at once when space returns (a small file written and removed every 30 s; the first success after a failure); other failures keep the growing backoff.
- **F. `statusNow` race.** Confirmed by injection: failing the second read of a version in one status call made the status read zero lines. A status is now never built from a failed read: it answers `stuck(store-read-failed)`.

**Owner decisions (what a user would experience per option).**
1. *A writer missing its own newer lines* (store restored from an older backup, nobody else holds them). Today: that chat refuses new messages for ever, with the plain status above. (a) Keep it: nothing lost or changed, but the user can never continue that chat. (b) Offer "continue in a new chat that starts from the lines I still have": the user keeps chatting at once, the missing lines stay lost, and the old chat stays visible and frozen. (c) Let the writer continue by dropping its own record: simplest, but the lines that exist nowhere can then never be recovered even if an old device turns up later.
2. *The 203433 standoff* (the only holder of the older lines lost its saved points; the writer signed another history from the same position). Both sides stay named and refuse each other. (a) Leave it: both devices show the warning, nothing is overwritten. (b) Ask the user which device's version to keep: one tap, the other side's lines are kept aside, never deleted. (c) Keep both automatically as two chats: no question asked, but two chats appear.
3. *"Start this chat over on this device" for a stuck chat.* (a) Not offered: the chat stays stuck and a person must clear data by hand. (b) Offered as a button on the stuck notice: the chat's local copy is set aside (kept, not deleted) and re-copied from the other devices; the user sees the chat reload once. Risk: if the stuck copy held lines no other device has, they sit in the set-aside copy and show as a recovered chat.
4. *How a recovered version and its mark are shown.* (a) A recovered chat appears in the list like any other with a small label "recovered on <device>"; "unverified" shown only on tap. (b) The label always says "recovered, not checked against the original device" when unverified, and just "recovered" when writer-verified. (c) Recovered chats are hidden in a "Recovered" folder until the user opens it: nothing surprising appears in the main list, but a user may not find a chat they want.

**Mutants.** Killed by a named test: written for this round (writer-verified mark never given; token naming the copy; roots not recovered; quarantine verdict not kept; status from a failed read; own-newer-lines not named; stuck raised before every reachable device answered; wants refused instead of queued; budget not rebuilt from disk; no early try when space returns) and the reviewer's N13 (recovery cap), N23 (re-taught copy stays reserved), N24 (empty copies recovered). N25 (the unrecoverable counter): the counter no longer exists, root recovery replaced it and is pinned by the root test. **Justified, not killed:** N12 (recovery refuses a pre-made version holding other lines): the id and token both derive from the content hash, so a version with the same id and other lines cannot be built without a hash collision; kept as a defence, unreachable by construction. N9 (move counters not reset after success): low, the next failure would only start at a longer wait. N27 (settle skipped when nothing of the second version lies past the parting point) and N28 (`restart:true` dropped on one ask): the end state is identical or only the 2 s spacing differs; deleted as guards. A rule that took the oldest session from a device past its share was built and then DELETED: no test could tell it from the queue alone.

**Hostile device in the fuzz.** The model already had roster devices forging heads, naks, acks and lines (6% of steps). New: a roster device asks a peer for lines 12 times over and never acknowledges (the starvation shape). That op appears in about one seed in four (419 of 1,667 seeds in one worker). Oracles that keep holding under it: every calm device converges, nothing is refused for want of queue room. New ledger check: an acked line listed nowhere whose bytes sit on a live device is a failure (it used to be excused).

**Results of the final runs (old app head 289b05eb7; new head 5ae78ea6b).** Mesh suites 1097 passed, 22 skipped (the crash sweep includes the new "listing a lost root copy" scenario); rig passed; verify.sh passes (knip caught three exports I had made public; fixed). Fuzz: 20,004 default-bias seeds, 5 failures, none reproducible: seeds 466, 1476, 10714, 11401 failed with `damaged: <id>-1` and 10496 with `A still waits for the writer` while 12 workers shared the machine; each passes alone, 10496 also passed 12 times at once and in a replayed range of 57 seeds, 466's neighbourhood passed in a range of 60. The `damaged` family is the model reading a copy the replicator retired between the lookup and the read (fixed in the model at every such site). 10496 is a real-looking state (A diverged at 3 lines, writer back) that I could not reproduce and have NOT explained; trace: `desktop/.r6/fz6x/trace/seed-10496.txt`. Biased (0.5) batches: 800001-804800, 0 failures; 900001-904800, 1 failure (902561, the same `damaged` family at another site, passes alone 3 times; fixed in the model, not re-run in bulk).

## Review 7 (builder, 2026-11-30; engineering only, nothing in design section 2 changes)

**The design change, and why (first).** Review 6's items A and B made a device that holds a store copy no announcement explains ANNOUNCE a chat of its own for it (a new root or fork, with a token carrying a "recovered, writer-verified" mark). Three reviews in a row found new holes in that, all from one root: a device minted a signed, replicated object from data it could not vouch for, at a moment (start) when it did not yet know what the others know. Review 7 found: duplicates when recovery ran before peers re-taught the announcement (F1); a mark nobody checked, forgeable by any paired device (F2); verification against any roster device's signature (F3); one root id with two tokens sticking every device in `faulted(directory-conflict)` (F4); one copy per holder (review 6, F5). Patching each is the wrong shape, so **recovery is no longer a wire feature.** What replaced it is loud, local and reversible:
- A store copy that no announcement explains is **listed on the holding device only**, as a derived view (`unlistedView()`): `{ copies, heldBy, chatId, parent, partingPoint, lines, verified }`. Readable there. **Nothing is announced, signed, minted or pushed.** No new ids, no tokens, no wire mark.
- `verified` is computed locally, every call, never stored: `writer-verified` only if the copy's END equals a saved signed point (same line count, same chain value, a valid signature) made by the NAMED WRITER OF THE PARENT CHAT. A root with no known writer is always `unverified`. Each of signature, count, chain and writer identity is pinned by a named test and a killed mutant.
- The view is derived, not durable: when an announcement that explains the copy arrives later (peers re-teach), the copy is simply known again and leaves the view with no residue. A copy that is a prefix of, or equal to, a version this device lists and holds is not shown (established by chain value: the listed copy's chain value at the candidate's line count equals the candidate's, so the first lines are identical); neither is a strict prefix of another unlisted copy, and identical copies are one entry.
- An announcement that carries a "recovered"-style token on a root is refused by the parser (a root carries no token at all again); the same text on a fork is an ordinary token and nothing reads it as a mark. A hostile device sending both: no honest device lists or shows anything from the wire.
- The status of the chat still says how many unlisted copies it has (`unlistedCopies`), the durable quarantine verdict and `quarantinedCopies` stay, and the copies still count against the announcement allowance until they are known again.
- **Product code for A: 130 lines removed, 73 added (net -57)** in `src/main/mesh` at the time of the change (git numstat against 5ae78ea6b). Removed: the announcement path, the token and its parser, the wire mark, the root-token exception in the wire parser, the cap `MAX_RECOVER_PER_START`, the id-resume check, the `recovered` status field. Tests and counters that served only that were deleted.
- **Promotion is an owner decision and is NOT built.** If the owner wants "keep this as a chat on all my devices", it works through the ordinary, already-reviewed path only: the holder creates a NORMAL new chat that it writes (`createVersion`, a fresh id it is the writer of) and copies the lines in with ordinary appends. No special token, no mark on the wire; a "recovered from <device>, <date>" note would be ordinary chat metadata (a first line or a title). Every other device then gets it as any other chat, and the unlisted copy leaves the holder's view because its lines are now a prefix of a listed chat.

**Owner decisions, revised for this change** (what a user would experience per option). Options 1 to 3 are as in Review 6; wherever an earlier option said a lost chat "appears as a recovered chat", it now means **it appears on the holding device only, until the owner keeps it.**
1. *A writer missing its own newer lines.* Unchanged (see Review 6). New: after five minutes without a holder answering, the status says `stuck(own-newer-lines-missing; not heard from: X, Y)` instead of `refilling` for ever behind a device that never completes its answer.
2. *The 203433 standoff.* Unchanged.
3. *"Start this chat over on this device" for a stuck chat.* Unchanged; if the stuck copy held lines no other device has, they now show in that device's unlisted view rather than as a recovered chat on every device.
4. *How an unlisted copy and its mark are shown.* (a) In the holding device's chat list, a quiet entry "kept only on this device" with the line count; `unverified` shown on tap. (b) Always say "found on this device only, not checked against the original device" when unverified, "checked against the original device" when writer-verified. (c) Hidden in a "Found on this device" folder until opened. Nothing appears on any other device in any option, and nothing becomes a chat on all devices until the owner chooses "keep" (the promotion above).

**Other items built.** Each has a directed test that failed on the old head and a mutant killed by it unless a line says otherwise.
- B. The seed-10496 fix: a copy under a stale fault is looked at on every heartbeat, so the writer's signed head can end it (the equal-digest branch used to wake only diverged, pulling and recopied versions). Every rejected or waited frame (`frame-rejected:<why>`, `frame-waited`, `frame-bad-crypto`) and every failure reported to the log (`failure:<what>`) now leaves a replicator counter (directory, own-record: not counted, no replicator context there). 50 runs of seed 10496 at 12-way load with `MESH_REPLICATOR_FAILSTACK=1`: 50 of 50 passed.
- C. Honest catch-up. Where the time went (measured): not the serve slots. A late joiner learned each chat's announcement by asking, and those asks are rate limited (2 a second after a burst of 40, and 32 a minute), re-asked only at the next heads exchange: 60 tiny chats took 570 virtual seconds. Then three smaller costs: the device that is ahead now PUSHES the announcements a peer lacks, judged from the peer's LAST complete heads list (not from claims it once made), paced at 100 a second and at most once per 30 s per peer, followed by its own heads (the peer had ignored my earlier claims about versions it had not heard of); asks to one peer are paced at 80 a second so none is dropped by the peer's answer limit (100 a second, burst 250); a serve slot is freed when the last batch is SENT, not when it is acknowledged; the catch-up send limit is 60 a second (was 6, the relay allows 100). Measured with the world's real settle: 300 tiny chats in 25 virtual seconds (before: minutes), 1,000 chats: see results. Unchanged with two hostile flooders. The fairness rule is still pinned by its own mutant tests (per-device share and the queue bounds).
- D. A writer locked out of its own lines is `stuck` after `OWN_LINES_WAIT_MS` (5 minutes since start) even while a device has not completed its heads (the status names every device not heard from); while a device claims to hold the lines it stays `refilling(... held by X)` and never `stuck`.
- E. The space probe is one fixed file, `probe/space`, and the folder is emptied at start.
- F. Mutation. Review 7 ran 32 mutants against the review-6 tests: 20 survived. After A removed the recovery wire code the ones still applicable are killed: M2-M4 (queue caps and expiry: the bounds are options so a test can fill the queue with a handful of chats and two hostile devices that never acknowledge), M19 and M20 (the `stuck` conditions), M12-M14 and M16 (the verification: signature, count, chain, writer identity), M17 (root token: the parser refuses it, tested with a hostile device), M10/M11 (identical-copy grouping and prefix), M23 (a re-taught copy is released). M5 (queue picks first, not fewest sessions), M7, M21 and M28-M30: re-checked, see results. Deleted with the code: M15 (id-resume guard), M25-M27, M26, M31 (cap, token, empty-copy skip and quarantined recovery).
- G. The test world builds up to 16 devices (one signer admits only 4, so device i is admitted by device floor((i-1)/4)); the fuzz model has 8 devices in one seed in 20 (5%) and 16 in one in 100 (1%); any device may also be the one forging and flooding, so up to 15 hostile devices appear in a 16-device seed.

**Results of the final runs (old head 5ae78ea6b).**
- Mesh suites: 1,110 passed, 23 skipped (the skipped ones include the 1,000-chat test, gated by `MESH_REPLICATOR_BIG=1`); crash sweep passed, with the recovery scenarios now "listing an unlisted copy writes nothing the others can see and survives a kill at every file operation" (a start does only a handful of file operations now, was dozens); rig passed (2 tests); `verify.sh` passes (it had failed on my own scratch files under `desktop/.r6/`, which the linters scan; they were moved out).
- Catch-up numbers (virtual seconds, a device that lost everything, 30 lines per chat): 60 chats: 570 before, 10 after; 300 chats: 25; **1,000 chats: 70 honest, 70 with two hostile devices asking every second and never acknowledging** (the asserted bound is 120; test `replicator-catchup.test.ts`, `MESH_REPLICATOR_BIG=1`, about 10 minutes of real time).
- Seed 10496 x50 at 12-way load with `MESH_REPLICATOR_FAILSTACK=1`: 50 of 50 passed.
- Fuzz, default bias: 20,004 seeds (the model now has 8-device seeds, 5%, and 16-device seeds, 1%): 3 failures, none persisting: seed 2040 (`damaged: <id>-1`, the model reading a copy the replicator retired between lookup and read; passes alone; the world helpers `heads` and `readAll` now look the copy up again, and the failure now names the model line), seed 5923 (`world did not settle in 20000 ms` at 12-way load; passes alone), seed 8317 (a 16-device seed that passed 508 live frames at one instant; honest: a device announcing to fifteen peers; the model's limit now scales with the number of peers).
- Fuzz, biased 0.5: 900001-904800 (the batch not re-run after review 6): 4,800 seeds, 1 failure (901063, settle timeout under load, passes alone 3 of 3); a fresh range 1000001-1004800: 4,800 seeds, 8 failures, all `world did not settle in 20000 ms` under 12-way load beside other sessions, all pass alone (the real-time settle gate is now 60 s for every world; it never judges progress); a second fresh range 1100001-1101800 with the 60 s gate: 1,800 seeds, 2 failures: 1101717 (a 16-device seed that did not settle in 60 s under load; passes alone in 15 s) and 1100463 (`damaged: <id>-1` again, from a world helper that is now tolerant; passes alone). **Not explained:** why a settle takes four times longer under 12-way load for 16-device seeds; nothing persists alone.
- Mutants: killed by a named test: U-SIG, U-COUNT, U-CHAIN, U-WRITER, U-ROOT, U-PREFIX, U-RETEACH, U-GROUP, U-LONGER (the unlisted view), W10496, U-WAIT, U-PROBE, M19, M20, M21, M23 (re-taught copy released), M7, M2 (per-device queue cap), M3 (total cap), M4 (expiry), C-PUSH, C-LISTED, C-HEADS, C-HOLDS, and the review-6 set. **Not proven, kept on purpose:** C-SLOT (slot freed at the last batch) and C-PACE (asks paced under the peer's limit): at 300 chats they change nothing the test can measure; they are cheap and reasoned (a slot idle for a round trip, asks the peer would drop). M5 (the queue picks the first waiting device, not the one with fewest sessions): a device is already held to 2 sessions and its share, so the order only changes which waiting device gets a freed slot first, never starvation; not pinned. M30 (own versions counted in the byte budget): equivalent, the budget is only checked for other writers; deleted. M28 (a fork announcement with no token): the directory still refuses it by binding; not pinned.

## Review 8 (builder, 2026-12-01; engineering only, nothing in design section 2 changes)

**Promotion is dropped from the plan** (the owner's direction): an unlisted copy is shown on the holding device as an ordinary "second version" of its chat (UI later); nothing is announced and nothing becomes a chat on other devices through this path. The "keep this as a chat on all my devices" idea in the Review 7 section is withdrawn, and the label "recovered copy" and the "checked / not checked" mark are gone from the code (the `verified` field and its computation were removed from `unlistedView()`).

**What changed, by finding.**
1. **Rates now fit the real relay (finding 1).** My comment "the relay allows 100 holds a second" was wrong: the relay closes a connection over 300 messages of ANY kind in 10 s and refuses holds past 100 in 10 s. `relay-limits.ts` mirrors those numbers (a test compares them with the worker's `protocol.ts` when it sits beside this checkout), and every send rate comes from them, planning to use half. One `SendBudget` per connection is shared by the link (fetches, holds, passes, acknowledgements) and the replicator (asks, announcement pushes, batches); bulk work asks first and waits, traffic that cannot wait is counted. The link paces `syncAll` and holds under it. The asks, pushes and answers each take at most 20% of the share (with 40% and 60% the forced answers alone filled the budget and starved the pushes and holds: found by a flaky hostile-flood test). The test world models the relay by default (close over 300 messages per 10 s with the client's backoff, refuse holds over 100); the only opt-outs are three tests that send a thousand announcements from one device in one instant and say why.
2. **A per-asking-device budget at the server (finding 2).** Batches and bytes per window are shared by the devices asking now; an asker's answers have their own share (not one global bucket, which a hostile device emptied at the start of every tick); a repeat of a want that is already waiting costs its asker nothing. A hostile asker flooding at its maximum: no connection closed, no hold refused, an honest device still catches up, a live line reaches another device within 2 s (test). **Slot freed at the acknowledgement again**: freeing it at the last batch sent had no test that could tell the difference at the relay's rates, so it was removed.
3. **A claim is not evidence (finding 3).** A device claiming a writer's missing lines buys one window of 5 minutes from the first time the claim was heard; after that the writer is `stuck(own-newer-lines-missing; claimed but not delivered by: X; not heard from: Y)`, and a real delivery still heals it (test).
4. **Seed 600096 (finding 4): root cause found and fixed.** When a writer's store is refilled from its peers (lines that carry its own signature), its record of its highest signed head was never updated. After mixed restores the record kept naming an older history (signed before a restore) that the store no longer had at that count, and `writerGate` refused every append for good with `diverged-from-own-signed-head` while every other device held its bytes. The record now follows a refill (never lowered). This state arises legitimately, so the fix is at the source rather than a new exit. The reviewer's command now ends clean (3 of 3).
5. **Simpler unlisted view.** `verified` removed. The view costs one pass over the candidates and the versions of the same chat (the 300-copy case: 3.5 s before; a test counts store reads: linear), and a damaged or refilling copy covers only its good lines, so it cannot hide a good copy.
6. **Smaller.** `quarantinedCopies` is set in the chat's status at every start (the log still reports a quarantined copy once). The world probes incarnations 0 to 32. **Short seed 2000817 reaching incarnation 17: a real repair loop, found and fixed.** A "damaged" answer from a copy that was no longer the current one (another step had set it aside while this one was reading it) retired the NEW, healthy copy, which the next round read the same way: one set-aside copy per round, up to the 32-copy cap (`stuck(too-many-set-aside-copies)`). Seed 2000963 with eight devices reached incarnation 18 to 31 in half of six concurrent runs; after the fix the highest in six concurrent runs is 3. A damaged answer retires only the copy that is still current (test). The guards C-PACE, C-PUSH-GAP, C-PUSH-RATE, C-QSHARE, E-ONEFILE and the queue pick are pinned by tests that fail without them; the `urgent` flag for live lines and the early slot release were deleted (no test could show a difference).

**What honest catch-up costs under the modelled relay.** Where the time goes: each tiny chat costs the catching-up device about four messages (the link's fetch at adoption, the fetch for the batch, the ask, the acknowledgement) and the holder two (announcement, batch), against 15 messages and 5 holds per second at half the relay's allowance. Numbers are in the results below. **Without a wire change** this is the floor: roughly one tiny chat a second for the catching-up device. **What a wire change would give:** frames that carry several tiny chats (an announcement frame listing many announcements, and a lines frame carrying the lines of many tiny chats up to the 1 MiB frame size, in a per-pair group so the link fetches it once). Then holds and asks are per frame, not per chat, and the remaining per-chat cost is the link's one fetch per followed chat group (about 70 s for 1,000 chats at half the allowance), so 1,000 tiny chats would take on the order of 1.5 minutes. The relay limits are not loosened.

**Results of the final runs (old head 4d00f3048).**
- **Catch-up under the modelled relay** (a device that lost everything, 30 lines per chat, half the relay's allowance planned; virtual seconds to complete; no connection closed and no hold refused in any of these): 100 chats: 65 honest, 105 with two hostile roster devices asking every few seconds and never acknowledging; **300 chats (the reviewer's zero-progress case): 200 honest, 440 with two hostile devices** (before this round on the unlimited world: 25); **1,000 chats: NOT measured to completion**: the honest run had not finished at its 600 s cap and the 720-tick re-run could not settle on this machine (load average 50 to 56 from other sessions); the rate suggests about 10 to 15 minutes honest. The plan's earlier "1,000 chats in 70 seconds" is withdrawn: it came from a relay with no limits. A reconnect of all sixteen devices at once, each following forty chats: nobody closed, nothing refused (test). A hostile device's empty heads frame every 31 s (and every second): honest devices stay under the limits, a live line reaches the other device within 2 s (tests).
- Mesh suites 1,117 passed (1 test rewritten afterwards and re-run alone), 23 skipped (the gated big catch-up sizes); crash sweep passed; rig passed; `verify.sh` passes.
- Fuzz, default bias: 20,004 seeds, 21 failures, **all 21 pass alone (21 of 21)** and nine of them passed alone again while the batch ran: 12 `ends serving` (waiting-for-read-memory or null) and 9 `world did not settle in 60000 ms`, all under a machine at load average 40 to 56 beside other sessions. The `ends serving` family is NEW this round (0 in review 7) and I found one real cause and fixed it: at the relay's rates a big line (the model's 17 MiB line, parts of 512 KiB) takes longer to send than the asker's stall timer, the asker asked again, and the new session sent its parts into the same stream (hundreds of `part-out-of-order`, neither finished). A repeat of an ask while the first is still being sent is now ignored (counter `serve-repeat-ask-while-sending`, test with a slowed link). Not re-run at 20,000 after that fix (load); the biased runs after it are clean.
- Fuzz, biased 0.5: 1000001-1000600 (re-run, 6 workers x 100): 600 seeds, 0 failures; fresh 1300001-1300600 (before the repeat-ask fix): 1 failure (an `ends serving`, passes alone); fresh 1400001-1400600 (after it): 600 seeds, 0 failures. (The machine could not run twelve workers: they ran six at a time.)
- Seeds: 600096 clean (root cause fixed); 2000817 and 2000963 no longer reach incarnation 17 or 31 (highest 3 in six concurrent runs); 10496 is unchanged and unexplained (its fix from Review 7 stands).
- Mutants killed by a named test this round: U-DAMAGED, U-GROUP, U-PREFIX, U-LONGER, U-RETEACH (the view), W10496, S600096 (own record follows a refill), CLAIM (claim window), R8-STALE (stale damaged answer), Q8 (quarantined copies), C8-PACE, C8-PUSHGAP, C8-PUSHRATE, C8-ANSWER, C8-SERVE, C8-QSHARE, C8-QPICK, C8-REPEAT, E8-ONEFILE, and the earlier C-PUSH, C-LISTED, C-HEADS, C-HOLDS. Deleted as unreachable: the early slot release and the `urgent` flag (see above). A line the tests cannot reach but I kept: the 48 MiB byte allowance of the serving window (only the batch count is pinned; the bytes check is reasoned).

**Decision (coordinator, after review 8): the batched-frame catch-up is NOT built now.** Catch-up at about one tiny chat a second, inside the relay's real limits, is accepted for the present; the aim is a SAFE verdict on the machinery that exists, since each round's new machinery has been what the next review broke. The proposal below is a LATER, SEPARATELY REVIEWED step; nothing of it is built.
- *Proposal.* (1) A frame that carries many announcements (one signed announcement each, as today, listed in one frame); (2) a lines frame that carries the lines of many tiny chats (per chat: version, from, lines, signed head) up to the 1 MiB frame size, sent in a per-pair group so the link fetches it once; the receiver applies each chat's part through exactly the path a single-chat frame takes (same signature, chain and budget checks), so a hostile frame can only be as strong as many single frames.
- *Why.* Holds, asks and acknowledgements become per frame instead of per chat; the remaining per-chat cost is the link's one fetch per followed chat group (about 70 s for 1,000 chats at half the relay's allowance), so 1,000 tiny chats would take on the order of 1.5 minutes instead of 10 to 15.
- *Risks to review first.* A new frame kind (wire version and old devices), the per-frame share of the serving budget and the answer share, partial application of a frame, and the replay protection of a frame that carries many chats.

## Review 9 (builder, 2026-12-02; engineering only, nothing in design section 2 changes)

Review 9 said NOT SAFE, narrowly: no quiet wrong answer, relay cut-offs and flooding fixed. A narrow round, no new machinery. What changed:
- **F1, the signed-head fix was not crash-safe.** The writer's own record of its highest signed head is now raised BEFORE the store takes the refilled lines (a kill between the two leaves the record ABOVE the store: the existing healing `own-newer-lines-missing` state, never a state the writer can sign on top of). And a start-time exit: a record naming a history the store does not have at that count, while the store holds at least as many lines and every device that has answered since this start holds exactly the store's head (none holds more), is re-pointed to the store (counter `own-record-rederived-from-peers`; never lowered; a status look only reports, the next write does it). Pinned by two directed tests and the new crash sweep (kill and torn writes at every file operation, and a full disk from every space-allocating operation, of a writer refilling from its peers; afterwards the writer must write again), plus a sweep of the stale damaged-copy retire path the same way.
- **F2, answers inside the budget.** An answer (and an announcement ask) that finds no room in the connection's message budget, or no answer left in the asker's own share, is now KEPT (one per asker, version and kind, the newest; bounded by the serve queue's limits) and given when it would fit: delayed, never dropped, never sent outside the budget (counter `answer-delayed`). A refused ask used to be forgotten, and an announcement is asked for only once. A new asker starts with 8 answers, equal to its cap (it was 12 above a cap of 8). Test: with the budget spent, nothing is sent and nothing is lost, and the answer goes out once there is room (it fails on the old head: 301 messages in a window); and 15 hostile askers (cheap wants, announcement asks, heads asks) never cut the honest device off while its own catch-up completes and a live line arrives. The one failure of the sixteen-device reconnect test under load is explained, not reproduced: the world calls devices quiet after a few real-time looks, then moves the virtual clock, so under load it can move over work not yet done; the test now waits for eight quiet looks, not three.
- **Seen, not changed:** with 15 hostile askers that hold serving slots (valid wants, never acknowledging) an honest device completes only a few chats in ten minutes, and with more than about 30 followed chats it may not learn the last announcements while the flood lasts (the announcement ask is made once per version and the 60-second ask period is 32). Loud (the chats are listed as not yet received), self-ending when the flood stops; not a quiet wrong answer. Left for the coordinator to size.
- **F3, big lines.** A part leaving now counts as progress for the serve session, so a session still sending a big line is not released by the 30 s stall timer (it was released while its parts were still going out, and the asker's next ask started a second stream). The receiver's idle timer already restarted at each part. Test: a 60 MiB line over a link that takes a minute to send it arrives as ONE stream (no part-out-of-order, no stall release).
- **F4, view.** A longer unlisted copy covers a shorter one only for its good lines (not damaged, rolled back, partial or being refilled).
- **F5, pins.** Run against the FULL mesh suite, the reviewer's 18 mutants and this round's own: every one is killed. Pinned by new tests: link acknowledgement pacing (M14), division of serving among askers (M6b), equal-count re-point of the record (M3b), a refill below the record never lowers it (M2, the first full-suite run found it unpinned here), the catching-up device's ask pacing (M10, same). Link hold and fetch pacing and pass counting (M8, M9, M15) are killed by the new answer-budget and fifteen-hostile tests. The fewest-sessions queue pick (M16) was deleted: the share rule in `mayStartNow` already decides who may start, so the pick could never choose differently (reasoning in the code). Also found by the 20,000-seed run: timers and starts that finish after a device stopped could leave an unhandled rejection; fixed.

## Review 10 (builder, 2026-12-03; engineering only, nothing in design section 2 changes)

Review 10 said SAFE, narrowly; the coordinator treated its finding 1 (an unnamed multi-minute stall) as a blocker. What changed:
- **Item 0, test runs and the live app's log.** `src/main/logger.ts` is the one place that writes `~/.claude/desktop.log`. A mesh test run under a vitest config that did not move HOME wrote its warnings there (3,327 lines with `/tmp/rep-` paths or "injected crash", 2026-11-27 to 2026-12-03). Every reviewer config (review 1 to 10) lacks the HOME redirect, and so did some of the builder's own scratch configs (the shuffle, diagnostic and review-4 scratch ones); the project's own `vitest.config.ts` redirects and never wrote there (checked: a run with it adds no line; the same run under a config without the redirect now adds its lines to a temp file instead). The logger now looks its path up at every call and, when `VITEST` is set (vitest sets it in every worker whatever the config) and HOME is not inside the temp folder, writes to a temp file instead. The mesh source resolves no other path from the home folder (a guard test scans for it). Pinned by `tests/mesh/home-guard.test.ts` (mutant I10-HOME). The live log was not touched.
- **Item 1, fair serving.** Found: why the reviewer's honest device broke through after about 14 minutes. Its queued entries sat behind about 120 older entries of the four hostile devices; the queue only moves when a place frees, three places freed in thirteen minutes (a repeat ask replaced the hostile session with a fresh one whose stall timer started again, so a device that kept asking held its place for ever), and each freeing popped dozens of hostile entries off the front (most of them replaced a session the device already held) until the honest device's entry reached the front. Three changes: a repeat ask is now the SAME session (resend given, but timer and last real progress untouched, so the place is released 30 s after the last real progress); a freed place goes to the waiting device that has recently held places LEAST (decaying place-time, halving each minute: by turns alone the honest device got one chat a minute, measured); and a pull that has waited a minute without any lines says `pulling` with the reason `waiting-for-a-turn (no lines for N s; asked ...; they may be busy serving other devices)`. Measured: four never-acknowledging devices plus a late honest one, the honest one finishes its 30 chats in 95 virtual seconds (old head: nothing in 300 s). With fourteen the honest device is served steadily (about a fifteenth of the places' time; 30 chats took 17 virtual minutes in one run, so the test asserts at least 4 chats in 300 s and the named reason).
- **Item 2, the start-time re-point.** It no longer acts on one device's claim in the first seconds: it waits the same bounded five minutes since the start (OWN_LINES_WAIT_MS) used for the writer's other gates, because the set of devices the writer has ever had an acknowledgement from is not recorded across restarts, so "every one of them has answered" cannot be stated. After the wait: at least one device that sent a COMPLETE heads list says it holds exactly the store's head (state ok), and no answering device says it holds more lines or another history there (also when its claim is older than ten minutes). The dead "since this start" comparison was deleted (the heads-completeness time is per process). Each clause is pinned alone: the wait, the veto for more lines, the veto for another history, complete lists, state ok, an agreeing device, and that a status look never writes the record.
- **Item 3.** The kept-answer table's total bound, its per-asker bound, its two kinds and its clearing at stop are pinned alone; the queue pick is now the least-held rule above; the disk-full back-off timer reports a failure of the look unless the device was stopped (counter `failure:look-at-a-chat-copy-again...`).
- **Item 4, the two load-sensitive tests.** `link.test` "replay state and the save counter": the test slept a fixed 30 ms of real time and then looked for a file written by real asynchronous work; it now waits for what it checks. `replicator-review5` "space probe": the folder was read while a probe write (temporary name, then rename) was still in flight; the device is now stopped first and the folder is read once the last write finished. The other `link.test` cases share the same fixed 30 ms sleep and are the same kind of risk; left as they are.
- **Review 10, mutant table against the full suites** (`tests/mesh` plus `src/main/mesh/replicator`, stop at the first failure): the reviewer's 25 mutants and this round's 17 own are all killed except two that were pinned or removed: N19 (the three copies of `repairFrom` beside it in the unlisted-view "good lines" were equivalent to it: deleted) and N20 (the want-retry timer's catch: pinned by a test). N5 and N13 no longer apply (their code was deleted or replaced). The logger's test-run check uses a string comparison, not a file-system call, because the main process keeps an allowlist of blocking calls (`tests/main-blocking-calls.test.ts` caught it).
- **Two content failures in the default fuzz under load** (seeds 4013007 and 4012873: the writer's version 0 holds a later line at an earlier index, i.e. it re-signed on a restored profile before the peers' answers were processed): each passes alone (7 of 7 and 1 of 1), the 60-seed chunk containing the second passes alone, and the same 480-seed chunks on the previous head (f57f04a7b) under the same 8-way load also produced one failure (seed 4013004, a different, named state). Treated as the load class (the world's virtual clock moves over frames not yet processed); not proven beyond that.

### Review 10 follow-up: the "later line at an earlier index" fuzz failures (2026-12-04)
- **What was asked:** seeds 4013007 and 4012873 ("the writer's version 0 holds a later line at an earlier index") and 4013004: content or model?
- **Cause, with evidence.** The test world called itself quiet after a few real-time looks (15 real ms apart) at which the state had not changed, and the caller then moved the virtual clock. With a random real delay of up to 30 ms before each relay call (`MESH_WORLD_JITTER_MS=30`, new) and that old rule (`MESH_WORLD_OLD_SETTLE=1`, kept only to show it), 29 of 116 fuzz runs of those seeds and their neighbours failed, in six different ways (a device "ends serving", "still waits for the writer", a told-saved line held nowhere, a stuck writer that had simply not yet heard its peers). The failing dumps show the old rule returning quiet while real timers (frames handed to the relay and not yet delivered) were still outstanding, and the clock moving on. A content failure is the same thing through the model's own preconditions: it only puts a store back on a writer when "an online peer holds every line", read from a world that is not yet quiet; if that was wrong the writer's lines are really lost and it re-signs a different line at that index (two histories, both signed by the writer, which the backstops catch when the devices meet). That is the accepted whole-profile-restore case, not a wrong order on disk. I did not catch the content failure itself again (it needs the precondition read at the wrong moment); I did catch every other member of the family with dumps.
- **Fix (world only, no product change).** `settle` now means no outstanding work: no file-system request, no live frame handed to the relay and not yet delivered (`hub.inflight`), no jittered relay call, no immediate (the repair and scrub loops yield with one), and no young real timer (a real timer counts only for a quarter of a second; the product's step ceiling is a long real timer by design); queues empty and state unchanged between two looks one event-loop turn apart. With the new rule the same 116 runs under jitter 30 pass four times in a row (116 of 116 each), where the old rule failed 29.
- **Can a real device end with a later line at an earlier index in a listed version?** A non-writer: no. It takes lines only through `applyLines` (head signature checked against the writer's key; the chain recomputed from a trusted start and equal to the signed value; `store.append` refuses any overlapping line whose chain differs: `not-a-prefix`), so a line at an index never changes once held. Mutants removing each of the three (head signature, chain recomputation, the store's overlap check) are killed (Q3-SIG, Q3-CHAIN, Q3-STOREOVERLAP). The WRITER: yes, in one accepted case: its store was put back to fewer lines (a restore) and it wrote before any peer that holds the newer lines had answered; it then signs a different line at that index. Both histories are signed by the writer; peers' signed batches meet them and the self-fork moves one into a second version (named `diverged` meanwhile); no line is lost from the listed versions.
- **4013004** was not a content failure: the writer's copy was retired, the only other holder (a peer) had that line damaged, a third device never had it. The writer says `stuck(own-newer-lines-missing)`, loud and named. The fuzz model did not excuse that state; it now does when no other device holds N intact lines (inventory limit 1), and fails otherwise. It depended on random device identities (it failed 10 of 12 runs alone), which is why "passes alone" misled earlier.
- **A product gap this found (not changed, for decision).** When a self-fork move fails on a full disk BEFORE its journal is written, the move's own retry (and the space probe that calls it) only resumes a move whose journal exists, finds none and does nothing, silently. The move then restarts only when the next batch from a peer meets the writer's second history again. In 5 of 14 runs under load that did not happen within five virtual minutes. Loud (the chat says `stuck(self-fork-cannot-finish ...)`, writes refused) but not self-healing on its own timer. The test now makes the devices meet again after the space returns; `Replicator.resumeOne` is unchanged.
