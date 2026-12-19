---
id: 370
title: After updating on Linux, the assistant can't do things that need my password
stage: explore
tags: desktop, linux, updates, bug
related: 162, 183
vision: everywhere.added.update, everywhere.added.linux
branch: 370-after-updating-on-linux-the
created: 2026-12-19
why: After YouCoded restarts itself on Linux (Restart to update, or a setting that restarts the app), anything the assistant does that needs the password fails with a 'no new privileges' error instead of a password prompt, until the app is fully quit and reopened.
work: session/370-linux-restart-password
---
Progress
Done: Fix built on session/370-linux-restart-password (app repo): on Linux the app restarts through its own waiting helper (desktop/src/main/linux-relaunch.ts) instead of Electron's app.relaunch(). Cause: electron/electron#55528, open. Tested with small packaged apps on Electron 44.10.0 through simulated updates, installed and AppImage: opens once, new version, password requests still work. One-time notice dropped by Destin 2026-12-19.
Next: Independent review and full desktop checks, then Destin's word to merge. Release notes need one line: 'On Linux, quit and reopen YouCoded once after this update.' (that restart is still done by the old version).
Blocked: nothing.

Chats
- 2026-12-19 session/370-linux-restart-password: chat started
