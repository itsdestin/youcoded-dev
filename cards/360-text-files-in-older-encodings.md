---
id: 360
title: Text files in older encodings (some Excel CSV exports, Latin-1) preview again, and maybe can be edited safely
stage: explore
tags: files, bug
branch: 360-text-files-in-older-encodings
finish: These files show a readable preview again; a decision is made, with Destin, on whether to offer safe editing that keeps the file's own encoding.
created: 2026-12-13
why: Since the overnight bug hunt (in 1.3.5), a text file that is not UTF-8 shows as an unreadable file in the Files pane. That stops the app saving garbled text over it, but the user can no longer even read it. Destin, 2026-12-13: 'definitely file a card to explore repairing previews and maybe/maybe not building safe editing for these file types.' Code: desktop/src/main/artifacts/read-service.ts readArtifactText (isUtf8 check).
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
