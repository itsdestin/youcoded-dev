---
status: draft
card: 384
---

# Interrupted sync: facts about origin/master, and one design

## What master does after a kill, by step of one pull
1. During `add`/snapshot commit: a stale index.lock stalls sync until reaped by age; then redone. Nothing lost.
2. During fetch: redone. Nothing lost.
3. Held files copied aside, merge not landed or not yet put back: files git does not manage may stay replaced.
4. While git writes merged files (no MERGE_HEAD): the next cycle commits the half state as this device's edits. A file removed or not yet rewritten is committed as a DELETION and sent.
5. Conflicts listed, MERGE_HEAD present: the next cycle's `add -A` commits conflict markers and sends them. A not-yet-written "(from …)" copy is never written.
6. After the merge commit, before kept-here files are rewritten: they stay removed or old.

## Ways of losing text found so far (history = only in git)
- Kill at step 4, file then missing: the other device's edit is deleted everywhere (history).
- Kill at step 5: markers sent; a binary clash keeps one side only (history).
- Kill during write, then typing into a "(from …)" copy: the typed line was in no file afterwards (history; not traced).
- Second same-day clash where git uses the name `x~origin_main`: one side can be left under an odd name, or in history only.

## Stalls (nothing lost, sync stops)
- NO KILL NEEDED: one device turns a file into a folder; every other device fails every pull with ENOTDIR, permanently (holdUnmanaged). Reproduced on master.
- Typing a file where a folder was, after a kill: same error.

## Design: never let git write the folder
1. Commit local changes (as now). Fetch.
2. `git merge-tree --write-tree` HEAD origin/main: the result tree and conflict list, computed in the object store. Build conflict copies into that tree; make the merge commit on a private ref.
3. Apply old tree -> new tree file by file. Replace or delete a file only if its bytes still equal the old tree's; already equal to the new: skip. Otherwise keep it and write the incoming one as a copy. Temp file + rename.
4. Move `main` only when every file is applied. A file next to it names the pending commit; after a kill, step 3 reruns. No age limit, no undo, no `add -A` while it exists.
Cost: we own file modes, links, case-only renames and file/folder swaps that git does today.

## git versions
`merge-tree --write-tree` needs 2.38+ (`--merge-base` 2.40+; unrelated histories: verify on 2.38).
- Windows portable git: 2.56. Android bundle: 2.54. Both fine. A Windows user's own older git is possible.
- macOS: Apple git from Command Line Tools; old installs can be 2.32-2.37.
- Linux: distro git. Ubuntu 22.04 ships 2.34 (too old); Debian 12 2.39, Ubuntu 24.04 2.43.
- The app enforces no git minimum today: needs a version check and today's merge as fallback, or a bundled git.
