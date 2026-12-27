---
date: 2026-12-26
status: active
type: plan
topic: Replace the whole-project file watcher with "watch only what is on screen"
---

# File watching rebuild

Approved by Destin 2026-12-26 (visible trade-offs, and building on the polish branch). Work item #396. Designed in a three-round debate between Claude Opus 5.6 and Gemini Neon (XHigh), written
separately first. Line references are to `session/polish-campaign` at `2bb0522d3`.

## Why

`desktop/src/main/artifacts/project-watcher.ts` watches a project six levels deep to keep one open file and one visible
folder current. Measured on the workspace project, 2026-12-26:

- Its rules allow about 99,000 files in 15,500 folders.
- 2,447 of the 3,168 tracked files that exist there are in places it never watches (nested repos, dot and build folders).
- One watch per file means a hardlink added or removed anywhere reports every linked file as changed. Such a flood,
  with a 29 ms map rebuild per event (`resolveArtifactId`), froze the app for about 19 minutes.
- Polish carries the identical file.

## Design

**A screen names what it shows. Main watches only that folder, looks when hinted, and speaks only if something changed.**

### `src/main/watch-hub.ts` (new, about 130 lines; no Electron import)

```ts
watchPath(absPath, kind: 'file' | 'folder', onChange: (e: { gone: boolean }) => void): () => void
ownWrite<T>(absPath, work: () => Promise<T>): Promise<T>
recheckAll(): void
stopAll(): void
```

- One non-recursive `fs.watch` per real folder, shared by every caller. A file watches its parent folder.
- An event is only a hint. Hints coalesce (300 ms quiet, 2 s at most), then `look()` compares a signature:
  - file: mtime, size, inode. Never ctime (hardlinks move it) or atime (reading moves it on Windows).
  - folder: child names and types, plus each subfolder's mtime and inode. Symlinks, `*.tmp` and
    `.youcoded-import-*.part` are left out.
- `gone` is reported only after a second look (400 ms; longer on Windows if the probe says so), so delete-and-rename saves
  never flash "deleted".
- `look()` also compares the folder's inode with the one opened. Different, missing, or the watch failed: close, and retry
  every 2 s while someone is subscribed. Each retry looks, so this is also the fallback when the OS refuses a watch.
- One quiet look shortly after start covers the macOS arming delay.
- `ownWrite` holds pushes for that path while the app writes it, then stores the new signature. It replaces
  `noteOwnWrite`, its 2.5 s timer and its sweep.
- `recheckAll()` looks at everything subscribed. It runs on window focus, resume from sleep, phone reconnect, Android
  foreground, and when an assistant's tool call finishes (at most once a second, with a final run). It pushes nothing unless
  a signature moved.

The folder signature was tried on real files: quiet for in-place edits, temp-and-rename saves and hardlinks; fires for a new
file, a new file inside a subfolder, a recreated subfolder, and a file replaced by a folder. 0.4 to 0.9 ms on workspace
folders, 10.5 ms on a 10,000-file folder.

### Channels

`artifacts:watch` / `artifacts:unwatch`, `{ projectRoot, artifactId }` or `{ projectRoot, relDir }`, replace
`watch-project` / `unwatch-project`. Handled in `src/main/artifacts/artifact-watch.ts` (new, about 85 lines):

- The path is resolved once by the functions that already guard reading, so a phone can watch only what it can read: files
  through the `records: true` gate, folders through the stricter known-root gate, private files refused. Caps per phone:
  8 files, 4 folders.
- The push echoes the id the screen asked with. No path-to-id map exists any more.
- Pushes go only to subscribers, phones included. Refs drop on close, navigation, crash and socket close.

### Screens

| Screen | Subscribes to |
|---|---|
| Open file, git review | that file |
| Files list | the folder shown, also while hidden (keeps `missedChangeRef` as is) |
| Files search and type filter | nothing; re-lists when it starts, on focus, and on the app's own changes |
| Chat drawer list | nothing (it comes from the chat's record) |
| Git footer | `.git` as today, from the FILE's folder so nested repos work; root `.gitignore` and `.gitattributes`; re-reads on focus |
| Comments | the one sidecar of the open file (or the Office file itself); never creates folders |
| Office editor | the open document |
| Pages | its own watchers, unchanged; a first `Pages/` folder is noticed by watching each listed project's `Pages` path through the hub |

The Pages row needs its cost checked in step 2 (one watch per project). If it is not trivial: re-list on focus and after a tool call instead.

## Code

| | Lines |
|---|---|
| Deleted: `project-watcher.ts`, `useProjectWatch.ts`, `office-watch.ts` | -471 |
| Shrunk: `doc-comments-watcher.ts` (251 to about 70), `git-watcher.ts` (146 to about 95), `noteOwnWrite` and `invalidateSidecarIdCache` callers | about -240 |
| Added: `watch-hub.ts`, `artifact-watch.ts`, `useArtifactWatch.ts`, wiring | about +300 |
| **App code** | **about -400** |
| Tests: `watching-a-project-folder.test.ts` (-578) replaced by behaviour tests (about +240) | about -330 |

Estimates. A step that grows the total is a reason to stop and rethink.

## What was settled in the debate

| Question | Outcome |
|---|---|
| Delete the project watcher, screen names what it shows | Both, independently |
| Drop own-write handling entirely (Opus) | No. A save takes up to 3 s to return and the editor stays live; the echo then shows a false conflict. Gemini found it |
| 65 watches for subfolder counts (Opus) | No. Subfolder mtimes in the signature do it with none |
| Tell every screen after each tool call (Opus) | No. Gemini showed once-a-second reloads. Recheck, and push only on a difference |
| Climb to a parent folder when one vanishes (Gemini) | No. Retry every 2 s |
| Separate polling system on Windows (Gemini) | Only if the probe fails. Today's watcher already holds every folder there |
| Watch every ancestor's ignore files (Gemini) | Root only, plus focus |

## Steps

Built on `session/polish-campaign`: it rewrites the same screens (Files tab, open file, drawer). The app works after each step.

0. **Probe on real Windows and macOS CI machines**, extending `desktop/scripts/diag/fswatch-probe.mjs`. With and without a watch:
   delete, delete then recreate, rename, remove the parent, ten git checkouts; is the watch alive afterwards; events lost in a
   1,000-file burst; events from reading only; longest gap in a retried rename; macOS arming delay. If watching makes any
   file operation fail on Windows, or changes stay lost after the 2 s retry and recheck, Windows gets a small stat poll inside
   the hub instead. CI has no antivirus or OneDrive, so one check on a normal Windows PC stays open until release.
1. `watch-hub.ts` and its tests.
2. Move Office, comments and git onto it. Delete `office-watch.ts`.
3. `artifact-watch.ts`, the channels, phone gates and caps, `ownWrite` at Save and Restore.
4. Switch the screens; wire `recheckAll`.
5. Delete the old watcher, hook, channels, caches and test. Update MAP, `docs/artifacts.md` and `.claude/rules/artifacts.md`.
6. Fresh code review, `verify.sh --final`, Android checks, then a walk-through in a dev copy.

## Progress

- Step 0, Windows (real CI machines, Node 22 and 24): with a watch held on a folder, renaming any folder ABOVE it failed 25 of 25
  times and never succeeded within 3 s; without the watch, 0 failures. Everything else (delete, recreate, rename itself, swap a
  file, git checkout) worked. A 1,000-file burst overflowed to 2 events, still alive. So Windows holds no watch and looks every 2 s,
  through the same retry path a refused watch uses.
- Steps 1 to 5 built. App code -411 lines, tests about -370.
- Changed from the plan: Office saves do not use `ownWrite` (comments must hear them); Pages asks each listed project for a
  `Pages/` folder at every recheck instead of holding a watch per project; Android has no foreground recheck (its watches keep
  queued events).
- macOS (real CI machine): a watch blocks nothing; events start 20 to 50 ms after it is opened. The new tests pass on Windows
  (136, 4 not for Windows) and macOS (140).
- A fresh review found 12 points. Fixed: a renamed file is followed; a file being written is reported once it holds still for half
  a second; names inside subfolders are looked at every 5 s (no event exists for them); a search reads the disk, not a 10 s old
  list; git, reloads and phones leave no watch behind. A timed look may use at most 1% of the time.
- Test copy of the app, 30,000-file project: linking and deleting 30,000 copies gave no false news and a slowest reply of 21 ms.
  Outside edits, swapped-in saves, deletes and returns showed in about 0.8 s; an in-app save showed no false conflict.
- A second, independent review: one blocker (a dead network drive could use up the app's file threads) and seven smaller points.
  All fixed but one, accepted: a phone app and a computer on different versions do not refresh each other's files live.
- Merged into the polish branch in youcoded PR 909. Open until release: a normal Windows PC with antivirus or OneDrive, and a
  real Android phone.
- When this lands on master: `scripts/perf-lab/watcher-burst.mjs`, its test and the `watcher` case in `stall-core.mjs` measure the
  deleted watcher. Remove them then; until then master still has it.

## Tests that must exist

Each is a real failure, run on real files where the platform allows:

- 300 linked copies deleted: no push, and the app stays responsive.
- Open file in a nested repo, dot folder, build folder and seven levels down refreshes.
- Delete-and-rename save: no "deleted". Real delete: says so. Folder deleted and recreated: refreshes again.
- Typing during a slow save: no conflict notice. An outside edit right after the save: noticed.
- 5,000 files unpacked beside the open file: at most a few looks, no push for the file.
- Watch refused by the OS: still refreshes through the retry.
- Phone: cannot watch a private file, a link to one, or an unknown folder; caps hold; another phone's changes never arrive.

Must stay green: `open-file-viewer`, `file-preview-reload`, `deleted-files-viewer`, `unsaved-editors`,
`project-view-files-tab-stays-mounted`, `files-tab-*`, `artifacts/folder-listing`, `git-file-status-refresh`, `git/git-watcher`,
`document-comments-*`, `office/*`, `pages-*`, `files-from-a-phone`, `phone-cannot-read-secrets`, `remote-browser-files`,
`main-blocking-calls`, `channel-table-*`, `bridge-wire`.

## What people will notice

**Better:** open files refresh wherever they are; commits in nested repos update the git footer; this freeze cannot recur;
opening a big project does less work; phones hear only about what they show.

**Worse:** search results in Files do not gain a new file while you sit on them. On some network drives, a change made by
another computer shows after you return to the window or the assistant finishes a step.

## Not in this work

The tracked-file record itself (17,865 entries, 10.9 MB, 11,786 of them for files that no longer exist) and the sync engine's
own whole-folder watcher, which needs the whole tree.
