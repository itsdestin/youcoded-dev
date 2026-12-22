---
status: active
---
# Mesh: helpers' work travels with the chat

Code read at app commit `8c8232260`. Nothing was run.

## What is true today
- **Claude Code chats: confirmed.** The feed reads only `projects/<folder>/*.jsonl` (`mesh/chat-feed.ts`). Everything under `<folder>/<chat id>/` stays behind.
- **YouCoded's own chats: different, and also wrong.** Helpers' files sit beside their parent, so the feed copies each as its own chat and claims it (`service.ts recordChat`; no helper filter in `mesh/`). Other devices would likely list them as separate chats (1,318 of 1,925 native files here are helpers). A move places only the parent. Reports and `.delegations/.plans/.shells.json` stay behind.
- **Antigravity chats: nothing is copied.** `~/.youcoded/antigravity-sessions/` is not a feed folder. None exist on this computer.
- The store's "extras" have no callers and no way to travel.

## What is on disk here
| Kind | Files | Size |
|---|---|---|
| Main chats | 1,491 | 10.4 GB |
| Helpers (`subagents/`, incl. workflow runs) | 8,660 | 19.3 GB |
| Saved long results (`tool-results/`) | about 6,600 | 1.4 GB |
| To-do lists (`~/.claude/tasks/<id>/`), plans (`~/.claude/plans/`) | few | under 1 MB |
| Native helper files (all of `sessions/`: 937 MB) | 1,318 | 554 MB |

- Per chat with a side folder: half under 0.2 MB, 90% under 27 MB, 99% under 427 MB, largest 2.4 GB.
- Chats used in the last 30 days: 2.6 GB of chat, **10.2 GB of side files**.
- Helper files grow while working. None of 8,846 changed more than 5 minutes after its chat did, so "after the reply" is soon enough.
- Pointers: saved results are mostly **absolute paths** inside chat lines (118 of 123 sampled; 13 of 123 targets already gone). Helpers link by file name and `.meta.json`. Three side folders sit under a different project folder than their chat, so search by chat id.
- **Resume** works without any of it (design Phase 0, T3). It is needed to follow up a helper, reread a saved result and keep the task list.
- **Screens:** steps inside a helper's card (`transcript-page.ts`) and live workflow progress. No screen reads saved results.

## Recommendation: pull each chat's side files over the project file transfer
**What.** For Claude Code: the whole `<chat id>/` folder, its task files (not the lock) and the plan files it names. For native: helper chat files (recursively), their reports and the three sidecar files. Native helpers stop being fed as chats. Not copied: `file-history/` (undo, already excluded), `session-env/`.

**When.**
- Chats used in the last 30 days: after each reply. The chat summary gains nothing: after each new reply a device asks the chat's device for its list of side files and fetches what differs.
- Older chats: when opened, read or moved.
- A super-host: everything (question 2).

**How.** The asker sends what it already has. The holder packs what is missing (for a grown file, only the new tail) into one bundle. The existing project transfer (`mesh/files/fetch*.ts`: pieces, whole-file check, resume after a cut, space check) carries it. The receiver unpacks into the real folders, so there is **no second copy on disk**.

**This departs from design 5.3**, which put extras in the relay's waiting room. It holds 1 GB per device set; 10 GB of recent side files would push chats out. Pieces pass through the relay only while both devices are on. With the maker off and no super-host, helpers' work waits.

**Safety.**
- Destinations are built from validated ids and an allowed list of file shapes, never a path sent by a peer. No links followed.
- Each file is checked, written beside, then renamed.
- A file that only grows is replaced only if the new one begins with all of it. A file rewritten whole (to-do lists, plans, helper records, workflow summaries) is replaced if ours has not changed since the two last matched; if both changed, the copy from the device that ran the chat last wins. The other copy is kept aside, a few per file. Nothing is replaced while this device's program for the chat is running.
- Claude Code's own cleanup deletes old files by their date on disk. Side files of chats not run on this device therefore live in the Mesh's own folder and are copied into Claude's only on open, move or Continue here. A cleanup never travels as a deletion.
- Nothing is ever deleted because another device lacks it (Claude Code cleans up old files itself).
- Placed files get today's date, so that cleanup does not take them at once.
- 2 GB per file; bundles about 256 MB; stop before the disk runs low. A skipped file is shown as missing, never silently dropped.

**Different computer paths.** Chat lines cannot be rewritten. On placing, the assistant gets one note giving the new folder (design 5.3). The app's own sidecar paths are rewritten.

**Phones** run the same code and always have different paths. See question 1.

## Needed from the new move protocol
1. Stop replies **and background helpers** on the old device, then list its files.
2. The new chat id and project folder before anything is placed (a move can use a fresh id).
3. A step "fetch side files" after the chat lines and before the assistant starts, with progress and **Continue without them**.
4. A move with the old device off never waits. It records what is missing; it arrives later and does not overwrite files changed here since.
5. One place to hand the assistant the note, including "helpers' records are not here yet".

## One alternative
Pack each chat's side files into one extra append-only stream on the existing replicator.
- **For:** uses its damage checks and the relay's waiting room, so it arrives with the writer off.
- **Against:** every device stores 20 GB twice; it floods the 1 GB relay; it needs a packer and unpacker; old chats cannot be left behind.

Extras are not worth reviving: one frozen blob per version, no transfer, a second copy. Delete them as the simplicity review proposes.

## Files and rough size
- New `mesh/side-files/`: `list.ts` (what belongs to a chat), `sync.ts` (when to ask), `apply.ts` (safe placing).
- Changed: `files/fetch.ts`, `fetch-wire.ts`, `fetcher.ts` (carry a bundle, not only a project), `chat-feed.ts`, `service.ts`, `become-host.ts`, `devices-ui.ts`, one or two screen files.
- About 700–1,000 product lines and 700 test lines (a guess).
- Relay cost of this traffic is unmeasured. Speed ceiling there is about 9 MB a second.

## Tests
- Listing, per chat type, from a made-up home: every kind, unknown subfolders included.
- Two test devices: new, grown and rewritten files; a cut mid-way resumes.
- Refused: damaged bytes, `..` paths, links, unknown shapes, full disk.
- A locally changed file is never lost: it either stays or is kept aside.
- Old chats are not fetched until opened.
- Move with old device on, off, and dying part-way; late arrival after new work.
- Different home folder: note sent once, task list and a helper follow-up work.
- Native helpers never appear as chats.

## What a person would notice
- Usually nothing: helper cards open with their steps on every device.
- More disk use and traffic (up to about 10 GB for a month of heavy use).
- Occasionally: "Helpers' work is still on Desktop. It arrives when Desktop is on." (on a helper card and after a move). Wording and placement need Destin's approval.
- Stray "helper" entries disappear from the chat list.

## Questions for Destin (ANSWERED 2026-12-22, DECISIONS.md section 17 round 2: phones on opening; super-host and any computer with "keep old chats" on keep everything; Antigravity not yet)
1. **Phones:** fetch recent chats' helper records automatically, or only when a chat is opened or moved there? *Recommended: on open or move.* It saves gigabytes of storage and mobile data; the cost is that a phone cannot show a helper's steps while the computer is off. This departs from "on mobile data a phone syncs everything, always".
2. **Old chats:** you were told these download only when opened. Then each may exist on one computer for months, and is lost if it dies. Should a super-host (or also other computers) collect them quietly? *Recommended: super-host yes, others on opening.* Costs about 20 GB there; without a super-host the risk remains.
3. **Antigravity chats:** in the Mesh for the first release? They are not today. *Recommended: not yet*, but say so where the Mesh is set up; it is separate work.
