---
status: active
---
**Recommendation: rebuild the transfer layer as one pull. Simplify the repository and history part in place. Leave merge, apply, deletion evidence, trash, watcher and pacing alone.**

Paths are under `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/` unless given in full. "After" figures are estimates from reading; I ran no tests.

## 1. Now

There are three piece-moving engines, not four, driven by four separate job/retry layers:
- **Live changes:** sender-pushed bundles (`files/project.ts`, `inbox.ts`, `wire.ts`).
- **Prepared file, pulled:** first copy, the project's own `.git`, and already attachments and specialists' work (`files/fetch.ts`, `side-files/sync.ts:142-146`).
- **Large files:** a separate pull (`files/large-fetch.ts`).

| | Count |
|---|---|
| `files/` | 7,886 lines (`project.ts` 2,441) |
| `side-files/` | 1,690 lines |
| Pacing, other projects, etc. | 477 lines |
| Timer call sites | about 55 (grep hits in `files/` and `side-files/`) |
| Named waits and limits | about 50 |
| Resume records | 8 |
| Download phases / failure reasons | 5 / about 25 |
| Per-device memory maps in `project.ts` | about 16 |

Each project has `sync.git` and `mesh-remote.git`. The second normally borrows the first's objects, so it is no longer an independent backup. Repair must first copy objects out of the damaged one (`project.ts:2385-2389`).

## 2. Target

**One rule:** the receiver names what it lacks, pulls it by hash, resumes at the partial file's size, verifies, then places it by rename. If the connection drops, it keeps the partial and asks again when a device is on.

**Modules**
- `files/transfer.ts` (new, about 260 lines): serve and pull, grown from `FetchHolder`/`FetchClient`, keeping their pacing and direct-connection handling.
- `files/project.ts`: save, announce, merge, apply.
- `files/fetcher.ts`: folder choice, space check, progress and final rename only.

**Messages**
- `tip {project, head}`: announcement.
- `pack {project, want, have[]}` → `{sha, total}`: a prepared bundle.
- `side {chat, want}` → `{sha, total}`: small files stay bundled, because the relay limits message counts.
- `repo`: the project's own `.git`.
- `get {sha, at, len}` → `piece {sha, at, bytes | gone | later}`.
- The existing confirmation and project-list questions stay.

**Flow**
- **Live change:** a tip not in my history triggers `pack` with my heads, then pull, check, merge, apply.
- **First copy:** the same with `have=[]`, into the temporary sibling folder.
- **Large file:** its note already holds the hash, so it goes straight to `get`.

**On disk per project:** `sync.git`, `state.json`, `journal.json`, `here.json`, `large-seen.json`, `in/<sha>.part`, `out/<sha>`, `tmp/`, `deleted/`. Incoming commits sit under `refs/mesh/<sender>/` until the integrity and file-list checks pass. A refused ref is deleted.

**Keep git.** The merge code settles 1,000 of 1,000 random schedules, against 68 of 150 failing with git's own merge (figures recorded in the project, not rerun). A file-list engine would lose line merging and history, and all of that would need proving again.

## 3. Files

| File | Before → after |
|---|---|
| `files/project.ts` | 2,441 → 1,750 |
| `files/fetcher.ts` | 944 → 520 |
| `files/fetch.ts` | 802 → 200 |
| `files/transfer.ts` | 0 → 260 |
| `files/fetch-wire.ts` + `wire.ts` | 288 → 170 |
| `files/inbox.ts` | 193 → 0 |
| `files/large-fetch.ts` | 305 → 130 |
| `files/store-share.ts` | 177 → 35 |
| `side-files/sync.ts` + `transfer.ts` | 821 → 745 |
| `files/transport.ts` | 125 → 95 |
| `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/sync-spaces/git-transport.ts` | about −50 (`commitInSteps`, :538) |
| `files/stopped-history.ts` | 17 → 0, only if approved (section 6) |

**Net: about −2,200 lines. Engines go 3 → 1, resume records 8 → about 4, and waits roughly halve.**

**Failure cases that cease to exist**
- An update whose base is missing, and parked updates.
- "Send everything again" and guessed shared bases.
- Size-limited steps, and stopping after three restarts.
- Lost "done" messages and expired kept copies.
- Postponed repair.

**Statuses that go:** `update-never-arrived`, `transfer-stopped`, `repair-postponed`. If approved, also `history-rebuilt` and `diverged`.

**Keep; each prevents file loss:** `merge.ts`, `here.ts`, `trash.ts`, `share-guard.ts`, `watcher.ts`, the apply journal, the large-deletion brake, the hold on files still being written, `side-files/place.ts`, `bulk-pace.ts`, `send-budget.ts`.

## 4. Steps

Run the two-device simulators (`tests/mesh-rig`) after every step.

1. **Remove the one-hour deletion of partial transfers** (section 7). Newer transfers already replace old ones (`inbox.ts` `dropOthers`). Guard: `inbox`, plus a new slow-link case.
2. **One repository.** About −350. Guards: `carrier-safety`, `disk-use`, `store-share-rejoin`, `blocked`, `inbound`, `project-random`.
3. **Pull by hash; large files move onto it.** Guards: `large-*`, `fetch-direct`, `fetch-chunk`, `fetch-pacing`.
4. **Live changes by pull; delete the inbox and push code.** This is the riskiest step. Guards: `project-random`, `real-link`, `project-watcher-safety`, `project-receiving-side`.
5. **First copy becomes the same pull.** Guards: `fetch-job`, `fetch-resume`, `fetch-review*`, `fetch-safety`, `fetch-unshared`, `files-fetch-*`, `project-copy-through-helper`.
6. **Side files use the shared engine directly.** Guards: `side-*`.
7. **With approval only:** histories with no shared base merge as if from empty. Guards: `project-resetup`, `project-sync-again`, `project-stop-travels`, `project-record-repair`.

If work stops after step 3, the result is still smaller and sound.

## 5. Risks to prove again on two real computers

- A large first copy through sleep, quit, and a wifi change: it resumes and never restarts.
- Switching between direct and relay mid-file, and staying under the relay's message limit.
- Edits on both sides during a long pull.
- Power cut during apply.
- A damaged `sync.git` recovering from the other device. **Lost:** the second store as a repair source and as a holding area before checks. Only paired, trusted devices send into it.
- **Lost:** sending in steps, so a huge update is applied only once whole.
- Chat response while copying, disk use, Windows and Mac file names, and a phone in the background.

## 6. Would change what the user decided

- **Step 7** conflicts with "Diverged histories are not auto-combined" (DECISIONS.md:102) and removes the question after a Stop. Nothing would be deleted and clashes would become two files, but files deleted on one side while stopped would return. The merge already behaves this way with no shared base (`merge.ts:286-287`).

Nothing else in the plan does. Separately, about 200-250 lines support a drive mounted inside a project (`project.ts:563-812`, plus part of `here.ts`). I did not find that request, so ask before cutting it.

## 7. Bugs, found by reading and not reproduced

1. **A slow update may never arrive.**
   - A partial transfer is deleted one hour after its *first* piece, even while pieces are arriving (`inbox.ts:46,172-181`). The check runs every round (`project.ts:2284,2308-2309`).
   - The sender reads the empty answer as a refusal. A partial update is then replaced by a full one, which is larger, and a full one stops after three restarts (`project.ts:1602-1610`).
   - Updates may be 256 MB (`wire.ts:31`), so anything that size slower than about 75 KB/s is affected. A disconnection of over an hour also loses the progress.
2. **A missing large file can be hidden.** If every other device is on and says it lacks the file, its row disappears (`large-fetch.ts:127-128`). The project can then look complete. This is deliberate in the code, but what it shows is false.
3. **Tiny overwrite window, acknowledged in the code.** A save between the last check and the rename is replaced (`project.ts:896`).

## Not checked

- **Read only in part:** the project half of `service.ts`, `side-files/place.ts`, `watcher.ts`, and the `git-transport.ts` and `project-registry.ts` changes.
- **Not read:** `inbound.ts`, `trash.ts`, `share-guard.ts`, `survey.ts`, `fetch-place.ts`, `personal-history.ts`, `side-files/{list,bundle,lineage}.ts`, the sync-spaces `service.ts` changes, renderer screens and Android code.
- **Tests:** I matched guards by file name, not contents. Step 4 needs its coverage confirmed first.

### Critical Files for Implementation
- /home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/files/project.ts
- /home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/files/fetch.ts
- /home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/files/fetcher.ts
- /home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/files/large-fetch.ts
- /home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/side-files/sync.ts
