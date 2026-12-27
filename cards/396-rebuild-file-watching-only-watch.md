---
id: 396
title: Rebuild file watching: only watch what is on screen
stage: build
tags: files, files-panel, performance, desktop, bug
related: 93, 227, 41
branch: 396-rebuild-file-watching-only-watch
finish: Open files, the Files list, comments and the git footer stay up to date by watching only what is shown; the old whole-project watcher is gone; proven on Linux, Windows, macOS and Android.
created: 2026-12-27
why: "i want to skip the small fix, i just want to prioritize the real fix now." The app froze about 19 minutes on 2026-12-26: it watched every file in the project.
work: session/file-watch-rebuild
---
Progress
Done: Final check passed on b52b337a7 (draft PR 909)
Next: Destin tries it in a test copy; then merge into polish on his word
Blocked: nothing.

Chats
- 2026-12-27 session/file-watch-rebuild: Rebuilding file watching on top of the polish branch
