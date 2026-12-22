# sync-conversations — findings

Checked 2026-12-21 against `youcoded` HEAD c8f6295d4. Paths are under `youcoded/desktop/src/main/` unless said. Read-only: nothing was run or reproduced; every claim is from reading code and searching.

## Verdict

The newer code (leases, verified handoff, record stores, locked writes) is careful. The weak spot is the plain transcript copy between a device and the synced folder, which decides who wins by file size alone and can drop one side of a conversation. Four backup/sync paths coexist, and the oldest (`sync-service.ts`, 1,388 lines) is still the only one that backs up memory, CLAUDE.md, settings and skills, so it cannot simply be deleted. The largest safe reductions are retiring old one-time repairs that still run on every launch and one unused handoff path; most other cleanup is small.

## What coexists

| # | System | Status |
|---|---|---|
| 1 | Sync Spaces: git/GitHub sync of Personal and each project (`sync-spaces/`) | current, primary |
| 2 | Conversation Store + transcript mirror on top of the Personal space; two transfer routes (size-gated copy, and hash-checked handoff) | current |
| 3 | DailyBackup: dated copies of the spaces to Drive/iCloud (`sync-spaces/daily-backup.ts`) | current |
| 4 | SyncService: dated snapshots of `~/.claude` files to the same Drive/iCloud (`sync-service.ts`) | old design, still the only backup of memory/settings/skills |
| 5 | Leftovers inside 4: `github` backup type (copies nothing), flat config keys, backend auto-detect, frozen `conversation-index.json` | legacy |
| 6 | Mesh | only on `origin/session/64-mesh-sync-build` |

## Do not clean: rebuild branch

`git diff --diff-filter=DR` from the merge base to `origin/session/64-mesh-sync-build` (75d13d206) is empty: **the branch deletes and renames nothing.** It edits `sync-spaces/{git-transport,service,engine,project-registry,repo-trust,repo-visibility,managed-roots,types}.ts`, `artifacts/project-manager.ts`, `sync-setup-handlers.ts`, `conversations/{service,transcript-mirror,tag-registry}.ts`, `chatsearch-index/outbox-drain.ts`, and adds `mesh/switchover/*` and `sync-spaces/backup-lane.ts`.

Likely to be superseded later, after the switch-over's rollback window (my inference from `mesh/switchover/`, not a stated deletion list; do not refactor): git pull/merge, hub socket, lease client, takeover, `handoff-*`, the materialize (space → local) paths. Stays even with Mesh on: `mirrorIn`, the reconciler's local bookkeeping, DailyBackup, SyncService.

## Findings (biggest first)

### sync-conversations-1 — A conversation continued on two devices can silently lose one side
- **Kind:** reliability. **Where:** `conversations/transcript-mirror.ts:116-158`; `sync-spaces/git-transport.ts` ~870-1000 (`applyOrigin`).
- **Does:** `mirrorIn` (device → synced folder) copies when the local file is larger; `materializeOut` copies the other way when the synced one is larger. Contents are never compared. A git conflict on a transcript saves this device's version as a `(from Device, date)` copy and makes the other version the main one.
- **Loss path:** A and B both add turns while no lease can be taken (offline, or hub down). B pulls: main = A's text, B's text goes to a copy file. If B's local file is larger, `mirrorIn` overwrites the main file with B's; A then receives it and `materializeOut` overwrites A's local file. A's new turns are gone from every visible place (only git history has them; there is no "from A" copy). If A's is larger, B's local file is overwritten and B's turns survive only in a copy file the app never reads.
- **Disproof tried:** conflict-copy handling (`isConflictCopyName`) covers only `.json` records, projects, devices and names, never `.jsonl`. `heldForks` (the only freeze) is set by slug repair alone. Liveness/pin checks protect only a session open right now. The handoff route does compare bytes and refuses divergence, but it is a separate route.
- **Simpler/safer:** before overwriting, check the smaller file is a prefix of the larger (`handoff-transcript.ts` already has `prefix()`); if not, keep both (snapshot the loser, or hold as a fork). No net line saving; about +30 to +60 lines (estimate).
- **Could break:** a legitimate rewrite (compaction, `/clear`) would now count as divergence; needs a test for each. Reading both files costs time on large transcripts.
- **User would notice:** nothing normally; in the clash case, both versions kept. Showing that to the user needs Destin's approval.
- **Carried:** `~/Documents/youcoded-review-2026-11-18/REPORT.md` #8 and cards 121/125. The interaction with the git conflict copy is the added detail.
- **Confidence:** high from reading; not reproduced. Rare in practice.

### sync-conversations-2 — Old-bug repairs still run on every launch
- **Kind:** reduce. **Where:** `conversations/slug-repair.ts` (949) + `slug-repair-state.ts` (102), run from `main.ts:1952` and `headless/headless-boot.ts:369`; `pruneNativePhantomRecords` `conversations/service.ts:242,311`; `sweepLegacyLeaseDir` `conversations/lease-client.ts:139` (called `main.ts:1930`, `headless-boot.ts:366`); `conversations/symlink-sweep.ts` (64, already marker-gated).
- **Does:** each repairs damage or layout from an earlier version. Slug repair scans every transcript folder (with a first-line cache) at each start, with mirroring paused.
- **Simpler:** first give slug repair a "ran clean" marker (like the symlink sweep); one or two releases later delete the repair code, keeping only the reader of held forks. Delete the other three at the same time.
- **Net lines:** about −950 to −1,100 in source (estimate from the file sizes above minus the kept reader), plus their tests.
- **Could break:** someone upgrading straight from a version with the bug would not be repaired. A wrong marker could skip a real repair. Losing the held-fork list would let mirroring overwrite forks.
- **User would notice:** slightly faster start. **Why it is so:** shipped as self-healing with no retirement date. **Disproof:** other callers searched; only the two boot paths. I did not verify whether slug repair can still find new damage from current code — check that before retiring.
- **Confidence:** high that it runs each launch; medium that it is safe to retire.

### sync-conversations-3 — Two backup systems write to the same Drive/iCloud
- **Kind:** reduce + reliability. **Where:** `sync-service.ts` `pushDrive` :693, `pushiCloud` :830, `push` ~:1032; `sync-spaces/daily-backup.ts`; `sync-spaces/backup-targets.ts`.
- **Does:** two timers, two markers, two dated layouts (`Backup/<date>` and `Backup/spaces/<date>`), one shared backend setting. "Back up now" (`ipc/sync.ts:63` → `forceSync`) runs only SyncService, so it does not copy conversations or project files.
- **Simpler:** one daily backup with one list of things to copy (the spaces plus the personal `~/.claude` set).
- **Net lines:** −250 to −450 (rough estimate: the two push methods are ~330 lines of the 1,388, plus duplicated marker/prune/scheduling; the file list itself must stay).
- **Could break:** backup folder layout and restoring from old backups. **User would notice:** yes (where files land, what "Back up now" copies) — needs Destin's approval. Not blocked by Mesh, which keeps both.
- **Disproof:** DailyBackup copies spaces only; SyncService no longer copies conversations (`sync-service.ts:765,928`), so the two sets do not overlap and neither is redundant today.
- **Carried:** deep-sync #59 / REPORT item 3 (Back up now). **Confidence:** high on the facts, medium on the estimate.

### sync-conversations-4 — An unused second handoff path
- **Kind:** reduce. **Where:** `renderer/state/resume-lease-gate.ts:22-31`; `conversations/takeover.ts:336-401` (`createRequesterTakeover`); channels `syncspaces:lease-takeover` / `lease-force` (`ipc/sync-spaces.ts:66-67`, preload, remote-shim, contract, types); wiring `main.ts:1049`, `headless-boot.ts:233`.
- **Does:** the gate uses the old ask-then-force route only when no `onHandoff` is passed. Both callers (`App.tsx:2978`, `BuddyResumeList.tsx:149`) always pass it, so the old route never runs from this UI. Keep `lease-query` and the holder side.
- **Net lines:** −130 to −170 (estimate from the block sizes), plus tests in `resume-lease-gate`, `BuddyResumeList`, `mock-shim`, `ipc-channels` and the phone channel fixture.
- **Could break:** a phone or browser still running a UI from before 1.3.4 and connected to a newer computer would call a missing channel. No `app/src` (Kotlin) reference.
- **User would notice:** nothing. **Why:** left in when verified handoff replaced it (da169c0ed, 2026-09-23). **Disproof:** searched renderer, tests, app; the rebuild branch's renderer is the same shape. It sits in "to be superseded" territory, so coordinate with that branch.
- **Confidence:** high that current UI never calls it; medium on removing.

### sync-conversations-5 — Many private copies of "safe write" and "lock"
- **Kind:** reliability + reduce. **Where:** shared `atomic-write.ts:39`, and a second one private in `artifacts/cas-write.ts:192` (adds fsync); private copies in `sync-service.ts:631-665`, `sync-spaces/space-manager.ts:198-203`, `sync-spaces/project-registry.ts:191-197` and `:319-321`, `chatsearch-index/index-store.ts:44`, `chatsearch-index/outbox-drain.ts:56`, `artifacts/project-manager.ts:148-153`. Locks: `mutateFileUnderLock` (cas-write), `owned-lock.ts` (backup lock only), `index-store.ts:56` build lock.
- **Does:** most use unique temp names and rename, which is fine. The weak ones: SyncService busy-waits (freezes the main process up to 0.3 s) and after three failures overwrites in place; `space-manager` and `project-registry` have no Windows retry; `slug-repair-state.ts:85` writes in place, and a torn file loses the held-fork list, after which mirroring may overwrite a fork.
- **Simpler:** everything through `atomicWrite` (add a sync variant only where needed); fix `writeState` first.
- **Net lines:** about −60 (estimate: SyncService copy ~35, others 3-6 each).
- **Could break:** callers that need synchronous writes. **User would notice:** nothing. **Disproof:** the three lock styles have different needs (long build lock vs short read-modify-write); I would not merge the locks.
- **Confidence:** high.

### sync-conversations-6 — Backup settings have two readers/writers and can be wiped by one bad read
- **Kind:** reliability. **Where:** `sync-state.ts` (`readBackendInstances` :342, `syncLegacyKeys` :315-335) and `sync-service.ts:350` (`getBackendInstances`, same migration); both write `config.json` without a lock; a failed read becomes `{}` and is written back.
- **Simpler:** one module reads/writes, under `mutateFileUnderLock`, refusing to write after a failed parse; then drop the flat keys (their three readers are listed in the comment at `sync-state.ts:307`).
- **Net lines:** −60 to −100 (estimate). **Could break:** old config files (keep `migrateConfigToV2`). **User would notice:** nothing. Note the wizard uses `DRIVE_ROOT` etc. *inside* each backend's `config`; those are not the flat keys.
- **Carried:** deep-sync #29, simplification audit M3. **Confidence:** medium-high.

### sync-conversations-7 — Auto-detect hides the "No sync configured" warning
- **Kind:** reliability/reduce. **Where:** `sync-service.ts:1254-1263, 1342-1365`.
- **Does:** with no backend enabled, probes `rclone lsd gdrive:` / iCloud. A hit writes `PERSONAL_SYNC_BACKEND`, which enables nothing once `storage_backends` exists (the call just above creates it), and suppresses the warning. So someone with only an old backup folder, and nothing syncing, is told nothing. The code comment at :1245 says this.
- **Simpler:** delete the probe. **Net:** about −40 (measured by reading the two ranges).
- **User would notice:** people in that state would start seeing the warning. Needs Destin's approval. **Carried:** deep-sync #100. **Confidence:** high.

### sync-conversations-8 — Small dead code
- **Kind:** reduce. `.app-sync-active` marker (`sync-service.ts:226,237-265,322`): no reader in `desktop/src`, `hook-scripts`, `app/src` or `wecoded-marketplace` (about −25). `history()` / `SpaceVersion` (`git-transport.ts:1102`, `types.ts:41,71`): no callers including tests (about −13). `findCaseCollisions` (`sync-spaces/guards.ts:121-128`): no callers including tests (−9) — card 127 lists case-only names as open, so wire it or delete it. `syncingBackendId` is always null (`sync-state.ts:493`) and unused by the panel (−4). `cleanupStaleBackendErrorFiles` (`sync-service.ts:416`): one-time leftover cleanup (−13).
- **Net:** about −65. **User would notice:** nothing. **Confidence:** high for the first four (searched); the marker could matter only to the archived youcoded-core hooks.

### Carried, still open (verified today unless noted)
- `carried: deep-sync #23` — Drive upload failures for encyclopedia/skills/plans/specs ignored, then pruning runs (`pushDrive`).
- `carried: deep-sync #59` — "Back up now" skips the space backup.
- `carried: previous review` — `syncSpacesEnable` uses `manager!` before start (`service.ts:689`); `syncSpacesStopProject` (:680) lacks the name check and try/catch that Remove has; create/import swallow attach errors (:806, :836); `git merge --abort` result ignored (`git-transport.ts:953,969`).
- `carried: previous review` — a space whose folder is gone keeps DailyBackup from marking success, so pruning stops (not re-verified line by line).
- `carried: deep-sync #29` — see finding 6.

## Checked and dropped
- Stale backup lock never released: fixed (`owned-lock`).
- DailyBackup one bad space blocking all pruning: partly fixed (per target/space); residue listed above.
- `materializeOut` overwriting a live session: guarded, including a re-check just before rename.
- Records/registry conflict copies losing data: folded on read, locked writes.
- Lease file written non-atomically: an unreadable lease reads as "none"; short-lived, not worth changing.
- `sweepExpiredLeases` each launch: ordinary housekeeping.
- `backfillRegistry` each launch: ongoing and harmless; only its comment is wrong.
- `gc-policy.ts` being tiny: not worth merging.
- `materialization-planner.ts`: small pure core, fine.
- Merging the three lock implementations: different needs; would add more than it removes.

## Comments

5,610 of 16,147 lines in the area are comment lines (regex count of lines starting `//`, `*`, `/*`; 35%). 288 lines carry dates, task/plan numbers or review references. From the comments I read beside code (well over 40; a judgement, not a count): keep about 45%, shorten 40%, delete 13%, wrong about 2% (but the wrong ones mislead).

**Keep:** `conversations/transcript-mirror.ts:136-146` (why `shouldCommit` exists); `sync-spaces/git-transport.ts` above `hasRemote` (corrupt repo looks like "no remote"); `conversations/naming-store.ts` coarse-clock reasoning (`RACY_MS`).

**Shorten:** `conversations/service.ts` ~710-735 (live-session guard: two failure modes in 25 lines → 6); `sync-service.ts:1240-1252` (warning history essay); `conversations/naming-store.ts` conflict-index block.

**Delete:** `conversations/service.ts:658` "Task 8:"; `:782` "Plan 2b Task 9: EXPORTED and renamed from…"; `sync-service.ts:74-77` (narrates removed helpers).

**Wrong:**
- `sync-state.ts:11,131` "so bash hooks still work" (the same file at :307 says those hooks are gone).
- `sync-state.ts:87` "15-minute backup loop" (the snapshot poll is hourly; 15 minutes is a debounce).
- `sync-spaces/daily-backup.ts:2-3` "legacy is untouched until conversations move in Phase 2" (they moved).
- `sync-spaces/service.ts:753` "One-time on enable" (runs on every engine start).
- `sync-state.ts:493` "Set by SyncService at runtime via event" (never set).
- `sync-service.ts:17` "The bash hooks detect .app-sync-active" (no hook does).
- `sync-setup-handlers.ts:154` "rclone is bundled in Bootstrap" (an earlier review says it is not; not re-checked).
- `sync-spaces/git-transport.ts:1295` "NO conflict-copy explosion" (disputed by an earlier review; not re-verified).
- `conversations/service.ts:234,766` "deferred to Plan 2b" / "lands in Task 8" (leases have landed).

## Coverage
- **Read fully or nearly:** `conversations/{transcript-mirror}`, `sync-spaces/{daily-backup,materialization-planner,gc-policy,backup-targets,self-sync-status}`, `chatsearch-index/{index-service,outbox-drain}`.
- **Read in substantial parts:** `conversations/{service,conversation-store,store-core,lease-client,takeover,slug-repair,tag-registry,naming-store,reconciler}`, `sync-service`, `sync-state`, `sync-setup-handlers`, `sync-spaces/{service,engine,git-transport (roughly lines 500-1300),space-manager,project-registry,device-registry,import-project,guards}`, `artifacts/{project-manager,projects-index,cas-write}`.
- **Not read (or grep only):** `sync-error-classifier`, `sync-spaces/{repair,repo-trust,repo-visibility}`, `git-transport` lines 1-500, `conversations/{handoff-attempt,naming-core,resume-admission,resume-model,portable-model,resolve-local-project,lane-guards,transcript-path,tag-registry-core}`, `handoff-{receipt,transport,exit}`, most of `chatsearch-index` (index-core, refresh-core, refs-service, transcript-reader, meta-*, worker), `artifacts` store/central index, shared types, most of `sync-hub-socket`.
- **Tests:** not assessed (PR #865 rewrites them).
