---
status: active
---
# Store area review: how chats are stored and copied (app commit `3104807a6`)

Paths are under `desktop/src/main/mesh/`. All findings come from reading and repo-wide search; nothing was run.

## Verdict

The base design is sound: append-only copies with hash chains, one writer per copy, signed heads, and nothing ever deleted on damage. The extra size is mostly machinery nothing uses (eviction with no setting, "start over", extras, parked writes) and several layers each protecting against the same rare events, added across ten adversarial review rounds. The weakest point is not size: "which copy is the chat" is answered by different rules in different places, and second copies and stuck states never reach the screen.

## Map: facts and owners

| Fact | Owners today | Should be |
|---|---|---|
| The chat's lines | store version folder; the app's own chat file feeds it | same |
| Which copy is "the chat" | `chat-read.ts:155-163`, `chat-facts.ts:33`, `devices-ui.ts:285`, `host-change.ts:~100`, `chat-feed.ts:~501`, `audit.ts:120` | one function |
| How far a copy got / did it go backwards | store head, checkpoint (2 slots), high-water file, writer's own-record (2 copies), feed note, signed points | head + checkpoint + own-record |
| Why a second copy exists | takeover fork, restore self-fork, rewritten file, second file, import "differs", start-over leftover, damage recopy, placed copy | fine to have; two are dead |
| Are the bytes on this device | store eviction record, high-water, storage-state.json, confirmed-pairs.json | always yes |

## Proposals (best value first)

### 1. Delete "let old chats go from this device" for release 1. Delete. OWNER
- **Wrong:** `setStorageMode`, `storageSweep`, `openChat`, `fetchChat`, `strandedByRemoval`, `storageStranded` in `service.ts:1457-1481` have no caller (searched desktop and Android). Yet the sweep runs from the control timer (`service.ts:2495` → `storage-policy.ts:155`), and phones default to "recent" (`storage-policy.ts:56`). Android starts the Mesh (`headless-boot.ts:345`). So phones will let chats go with no setting to stop it, causing bug A below.
- **Patches it caused:** byte proofs, nonces, clock guard, stranded list, crash sweep (2026-12-04 review), `confirmed-pairs.ts`, eviction branches in store load/recovery/high-water, "evicted" branches in `become-host`, `new-chat`, `real-prompt`, `rollback`.
- **Simpler:** every device keeps every chat. Add it later with its screen.
- **Removed:** about 1,100 product lines (policy 584; store evict/restore ~170 at `store.ts:1304-1475` plus ~80 reconciliation; replicator fetch/solicit/take-bodies ~140; service ~90; misc ~30) and about 800 test lines. Estimated from section sizes.
- **Risk:** medium; it touches store loading. Phones use more space. Stopgap: make the phone default "everything" (one line).
- **Re-test:** store crash, fault and fuzz suites; takeover; super-host catch-up.
- **OWNER:** design 2.2 and the phone rule in DECISIONS say phones keep recent chats. He should choose "later" or "build the setting and fix it now".

### 2. One "copy of record" function. Simplify (fixes bug B)
- **Wrong:** the list uses "the takeover's copy, else longest" (`chat-read.ts:163`); takeover uses "longest, tie to takeover copy" (`host-change.ts` ~101, written after run 11 showed the first rule resumes without the newest turns). Screens and watching use the first.
- **Simpler:** the writer marks each rewritten generation (the signed announcement already has a token), and one function picks the newest generation of the host's copy. All six sites call it.
- **Removed:** about 40 lines. **Risk:** medium. **Re-test:** runs 10, 11, 12 and 14 takeover and move tests; watching.

### 3. Delete dead store features. Delete
- **Extras** (`store/extras.ts` 128 lines, `putExtra`/`readExtra`/`hasExtra`, options): no callers.
- **Parked writes** (`store/parked.ts` 145 lines plus ~100 in store, types, repair): the replicator never writes past its head (`receive.ts:131`), writer refill and self-fork write at or below it, and `repair.ts` releases any park it finds. Parks cannot happen in the app. Make a gap a typed refusal. Keep `checkRefill`.
- Unused: `keptBytes`, `parkedControl`, `quarantineControl`.
- **Removed:** ~450 product lines plus their tests. **Risk:** low to medium (park cases are woven into the fuzz model).

### 4. Delete "Start this chat over" and the unlisted-copy view, or give them a button. Delete. OWNER
- `startChatOver`, `leftovers`, `leftoverLines` (`service.ts:1244-1260`) have no caller. `replicator.ts:448-625` (`scanOrphans`, `startOver`, `unlistedView`) feeds only those, plus a "checking" state in the list.
- Owner deck 17 approved "start over" as a person's action, so it is promised but unreachable. Set-aside bytes stay on disk either way.
- **Removed:** ~200 product, ~175 test (`start-over.test.ts`). **Re-test:** replicator orphan and damage-recopy tests. **Risk:** low.

### 5. Delete duplicate-copy hiding by content. Delete
- `confirmedAbsorbed` (`chat-read.ts:122-153, 208-260`) and `confirmed-pairs.ts` prune `versions[]`, but no screen reads versions; the running copy is already chosen from the control log. Effect today is limited to the waiting count, last-used time and fallbacks.
- **Removed:** ~200 product, ~110 test. **Risk:** medium. First check `switchover/rollback.ts:105`, which walks every version and might then write duplicates.
- If a versions screen is built, "same head hash, or a prefix" covers most cases.

### 6. Take the audit out of the running app. Simplify
- It is a test tool: only `scripts/mesh-audit.sh` and its test use `audit/`. But the shipped service rebuilds the whole chat list up to once a minute to write `main-versions.json` for it (`service.ts:2495-2507`).
- Delete `noteMainVersions`; move `audit/` out of product code. Also move `store/fault-fs.ts`, `fixtures.ts`, `testkit.ts`, `inventory.ts` (tests only).
- **Removed:** ~25 product lines, ~1,000 moved. **Risk:** low.

### 7. Drop the high-water file (after 1). Delete
- It detects a restored chat folder (`store/highwater.ts`), which the writer's own-record, the send gate, self-fork and peer comparison also cover. It costs one more disk flush per save (its own comment: +30%) and is the eviction witness.
- **Removed:** ~150. **Risk:** medium-high: it also retires a contradicted history. Must keep passing the rollback cases in `restructure.test.ts` and `replicator-selffork.test.ts`. Do only if those pass without it.

### 8. Small: stop sending the conversation hash. Simplify
`replicator.ts:699` sends it; nothing reads a peer's (searched). It remains for local checks. ~15 lines; cheap now, a format change later.

### 9. Regroup store tests by promise. Simplify
`second-/fourth-/fifth-round`, `hardening`, `restructure` (2,727 lines) are organized by review history, overlapping `faults`, `crash`, `fuzz`, `matrix`. Merge only case by case, each old failure kept.

## Do versions, forks, recovery, eviction and repair each serve a promise?
- Takeover fork: yes. Restore self-fork: yes (only guard against losing lines after a restore). Rewrite generation and second file: yes. Damage recopy and repair: yes.
- Eviction: no first-release promise. Start-over: none reachable. Extras and parks: none.
- Exist because of others: confirmed-pairs (because of eviction), most of duplicate hiding (because of the versions that imports, moves and re-pairing create), incarnations (because the store never refills a damaged folder; keep).

## Leave alone
- Body, then index, then checkpoint order; envelopes and two-copy small files. Real power-cut protection.
- Retire-never-delete and incarnations (`idmap.ts`): the three "retired" witnesses are heavy but cheap.
- Writer gate, own-record, self-fork, signed points, acknowledgements.
- `send-budget.ts`, `holding-policy.ts` (30 lines, clear), `transcript-place.ts` (byte-exact id rewrite), `fs-durable.ts` (could later share `store/fsio.ts`).
- Feed's reconcile-against-store-head: the reason nothing doubles.

## Bugs found
- **A. Likely (code path traced, not run): a phone shows old chats as downloading forever.** After 30 unused days the sweep drops the lines. `chat-facts.ts:40-44` then says "arriving" while the host is on, so the list shows a progress bar and "You can read this chat once it arrives". Nothing fetches it: the only fetches are takeover, super-host catch-up, and chats that got new lines.
- **B. Plausible: the list and watching can show a stale copy.** After a takeover, if the chat file is rewritten, the new generation has no takeover token, so `chat-read.ts:163` keeps the older copy while a takeover would use the newer one.
- **C. Confirmed by search: stuck syncing is silent.** `chatFeedStatus` reaches only `test-control.ts`; a chat "no longer followed" after 16 rewrites (`chat-feed.ts:530`) or a version `stuck`/`diverged` shows nothing (`chat-facts.ts` ignores those states). New messages stop reaching other devices unannounced. Against DECISIONS "a lost message is never silent". OWNER (needs words and a place).
- **D. Confirmed by search: second copies are invisible.** The renderer reads no `versions`. Lines that differ are kept on disk but cannot be opened, against "both are kept and shown" (q14 U-10). The versions screens are still open. OWNER.
- **E. Confirmed by search: control-log damage is never reported.** `controlDamage` has no caller.

## Where code differs from its own rules
- Study v2 keeps "retention rules for set-aside copies"; the store never prunes.
- Design 2.2 assumes a storage setting; none is reachable.
- `store.ts:1` still says "called by nothing yet".
- Comments carry review history (about 1 line in 5 of `store.ts`, many very long); state the rule, move history to git.

## Not checked
`replicator/serve.ts`, `directory.ts`, `signed-heads.ts`, most of `receive.ts`; `store/control.ts`, `recovery.ts`, `lock.ts`, `adapter.ts` internals; control-log decisions; whether the Android UI can turn the Mesh on; native chats' rewrite frequency; line estimates were not proven by deleting and compiling.
