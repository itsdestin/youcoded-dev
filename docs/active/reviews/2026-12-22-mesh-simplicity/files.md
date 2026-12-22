---
status: active
---
# Mesh simplicity review: files, Pages and the rest of a chat

Commit `3104807a6`, paths under `desktop/src/main/`. Read only; nothing was run. All of it applies once the Mesh is switched on (it is off by default, `mesh/config.ts`).

## Verdict

The design is sound: one signed log for small facts, and git histories for folders, with strong guards against losing files. The extra size comes from building each new need beside what existed (a second repository, then code to undo its disk cost; a push transfer and then a pull transfer; a separate path for each kind of setting). The bigger problem is at the edges: moving off the older GitHub sync is unfinished, and two pieces of built code are never connected.

## Map

| Fact | Owners today | Should be |
|---|---|---|
| Project files, live | `.youcoded/sync.git` plus a checking copy, `mesh-remote.git` | one repository |
| Project files, backup | `backup.git` to GitHub (push only); Drive/iCloud daily copy | unchanged until the backup rebuild (decided, DECISIONS §8) |
| "Is this project synced?" | older GitHub project list (what the screens read) and `mesh/project-ids.json` | the Mesh |
| Tags, project names, notes | app files plus log, joined by `mesh-records-bridge.ts` | the same; it works |
| Pin, complete, tags on a chat | chat record and log flags, joined only on screen | log, written into the record |
| Effort, Fast | `youcoded-chat-modes.json`, device file, log; watcher also asks the host | fine |
| Permission mode | saved: `chat-modes.json`, `permission-modes.json`, log `permissionMode`, log `sealedMode`, transcript. In memory: SessionInfo, record facts, `modeTrust`, `chatOnlyModes`, native `modeFor`, `#carry` | 3 saved, 5 in memory |

**GitHub and the Mesh.** Two systems, two jobs after the switch: Mesh for live sync, GitHub push-only as backup. Keep both for the first release. But the screens still drive the old one (bug 2).

**How many ways does a small setting sync?** One transport (log entries: settings, flags, renames), which is enough. The duplication is in how each reaches the app's files: `applyKey` handles records, notes, effort and Fast; `permissionMode` is read at resume; flags are only overlaid on list rows.

## Proposals, best value first

**1. Simplify: move chats' flags into the records, as notes already are.** `mesh-records-bridge.ts:81` never applies chat flags; `mesh/browse-rows.ts:35-44` overlays them only for chats hosted elsewhere. That overlay has already needed two patches (`importChatTags`, and the "never replace tags with nothing" rule). Apply flags in `applyKey`/`applyAll`; then the overlay and its special cases go. About -20 net lines. Risk: low; keep `records-sync`, `browse-rows-tags`. Fixes bug 3.

**2. Simplify: connect history repair, delete the unused adapter.** `MeshFilesTransport implements SyncTransport` (`mesh/files/transport.ts:44-81`), but the service calls only `register`, `unregister`, `handleFrame`, `helloAll`. So `push/pull/history/maybeGc/repair/...` are used by tests only. Call `repair()` from a failed round; delete the rest and `index.ts`'s barrel. About -30 lines. Re-test `store-share-rejoin`, `stop-waits`, `carrier`. Fixes bug 1.

**3. Rebuild: permission mode.** (a) Put the mode inside the signed seal entry (`control/entries.ts:80`; no released format). This removes `sealedMode`, its `lease:lines:mode` pattern and the matching in `carried-mode.ts`. (b) On arrival, write `permissionMode` with its time into the local file, as effort and Fast are; resume then weighs only that and the transcript. `newerRecord` and the log source go. The unsealed fallback in `pickCarried` (`carried-mode.ts:226`) is already dead: `lastChatMode` ignores it. About -100 lines (counted over those functions). Keep the stricter-on-tie rule, `none`, `SessionModeTrust`; re-test `resume-mode`, `carried-mode*`. Keeps Destin's "always reopen with the same permissions".

**4. Simplify: one project repository instead of two.** Incoming history is unpacked into `mesh-remote.git`, checked, then fetched into `sync.git`. That doubled disk use, which caused `files/store-share.ts` (alternates, pins, repack), `checkMr`, copy-back before repair and postponed repair. Instead fetch into refs inside `sync.git` with the same git object check, run the same tree scan, and only then merge. A refused update's ref is deleted. Unmerged objects cannot run, and senders are paired devices Destin decided to trust fully (q14). About -350 to -450 lines (store-share 177 plus its use in `project.ts`), plus a 190-line test. Risk medium-high: `carrier-safety`, `evil.ts`, `inbound`, `disk-use` must still pass. Loses one isolation layer.

**5. Rebuild, after release: one file transfer.** Ongoing sync pushes bundles (`wire.ts`, `inbox.ts`, send/ack/re-ask in `project.ts`, with four timers). First copy pulls a bundle (`fetch.ts`, `fetch-wire.ts`). Announce the new head and let the receiver pull with the fetch loop, which already resumes. Perhaps -400 to -600 lines (rough, from file sizes). Risk high: many hard-won transfer fixes (`live-content`, `inbox`, `real-link`, `fetch-*`).

**6. Delete, after release, OWNER: the two-way half of GitHub sync** (lease client, takeover, discovery, hub, pull). `lease-client.ts` and `takeover.ts` alone are 952 lines, and they are not Mesh code. Keep while the switch-over can still fall back to `old`.

**7. Comments.** State the rule first. Stale now: `files/transport.ts:2` says nothing is switched on; `carried-mode.ts:4` gives the old `sealedMode` shape.

## Leave alone

- Deletion brake, "folder gone" and identity checks, hold-back of files still being written, apply journal, trash/holding place: each stops real file loss.
- `share-guard.ts`, `survey.ts`: stop another device making this one copy the wrong folder.
- `proc-runner/`: a clean, general answer to a frozen window; used by GitHub, git and Mesh.
- `project-here.ts`: 47 lines, one job.
- `chat-provider-record.ts`: 42 lines; provider setup is per device, so it does not belong in the shared log.
- `persisted-mode.ts`: stops on-screen text loosening a reopened chat.
- Personal Pages as a hidden shared folder: reuses the carrier instead of a third system.
- The closed settings list and the bridge's one-time import: existing users have tags, names and notes to bring in.

## Bugs

1. **Confirmed (search of src): a damaged project history is never repaired.** Only tests reach `repair()`. A crash leaves a broken `sync.git`; every round fails from then on. The screen's "repair postponed" line can never appear.
2. **Confirmed by reading, serious, OWNER: projects already synced by GitHub stop syncing, with no way to turn it back on.** Both devices have the folder, so the Mesh copy answers `already-here` (`files/fetcher.ts:122`); `shareFolder` has no caller outside tests. "Turn on sync for this project" still calls the GitHub import (`ImportProjectModal.tsx:73`), which after the switch only backs up. Design §2.9 promises such projects are recognised as the same "without asking"; I found no code for it. Likewise, other files in the Personal folder stop travelling between devices, while Backup & sync still says they are kept the same (`SyncPanel.tsx:52`).
3. **Confirmed by reading: pin, complete and tags revert.** Tag a chat while device B runs it (B off), or before it moves to A. Once A runs it, A shows its own old record.
4. **Plausible: first pairing does not bring tags, project names, notes or Pages across until the app restarts.** The bridge runs once at start (`mesh/boot-hook.ts:232`); with no paired set both writes throw, and nothing retries.
5. **Confirmed by reading: disk and GitHub leftovers.** `sync.old-<time>.git` is never removed (`files/project.ts:243`). After the switch, adding a project also makes a two-way `sync.git` with its own remote (`sync-spaces/service.ts:964,997`) beside `backup.git`.
6. **Plausible, minor:** if a chat's mode could not be read at start, a later move still seals this device's default as the chat's mode (`modeOf` uses `modeTrust.current`, which ignores `unsure`).
7. **Plausible, minor:** effort or Fast set in a new chat's first seconds is adopted to the chat's id without being sent (`chat-modes.ts` `adoptChatModes`) until restart.

## Not checked

Nothing was run. `merge.ts`, `inbound.ts`, `fetcher.ts` and `fetch.ts` internals only sampled; screens; Android; the switch-over driver and rollback; disk figures. Line estimates come from reading and file sizes, not from a trial change.
