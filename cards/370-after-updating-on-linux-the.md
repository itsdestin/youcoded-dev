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
Done: Fix built, independently reviewed twice and checked (session/370-linux-restart-password, app commit 923001115). Linux restarts go through our own waiting helper (desktop/src/main/linux-relaunch.ts) instead of Electron's app.relaunch() (electron/electron#55528, open). Also fixes AppImage copies never reopening after a restart. Tested with small packaged apps on Electron 44.10.0 through simulated updates: installed, AppImage, AppImage run unpacked. Not run: the full YouCoded app, real .deb/.rpm installs. One-time notice dropped by Destin 2026-12-19. Review: docs/active/reviews/2026-12-19-linux-restart-password-code-review.md (workspace branch).
Next: Destin's word to merge. Release notes need one line: 'On Linux, quit and reopen YouCoded once after this update.' AppImage users on an older version will also have to reopen by hand after that one update.
Blocked: nothing.

Chats
- 2026-12-19 session/370-linux-restart-password: chat started
