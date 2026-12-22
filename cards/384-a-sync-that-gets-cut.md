---
id: 384
title: A sync that gets cut off halfway finishes or undoes itself safely
stage: explore
tags: sync, settings/sync, bug
related: 127, 64, 98, 121
vision: sync.follow.safety
branch: 384-a-sync-that-gets-cut
created: 2026-12-22
why: If the app closes in the middle of a sync, some files can be left half updated until the next sync. Three attempts to undo a cut-off sync on the cleanup branch (youcoded commits 2f9892db6, 08579ab10, 45c3c41fb) each risked losing text in review, so they were taken out again. Destin chose on 2026-12-22 to save it as its own item. The rule for the fix: undoing a cut-off sync must never lose anything typed since.
---
Progress
Done: Three attempts, taken out again; the facts and one design are in docs/active/specs/2026-12-22-interrupted-sync.md. On Windows, a file that does not sync is no longer replaced by an incoming folder (youcoded#886)
Next: Decide on the design: apply the merged files one by one, only over unchanged files
Blocked: nothing.

Chats
