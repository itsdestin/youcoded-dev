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
Done: Cause confirmed 2026-12-19 (no fix built). Electron bug: app.relaunch() starts a helper process with default launch options, and Chromium then sets no_new_privs on it; the flag is permanent and inherited, so the later allow_new_privs=true in relauncher_linux.cc has no effect (missing in shell/browser/relauncher.cc, v44.10.0). Reproduced with a throwaway app on Electron 44.10.0 started clean through systemd-run --user: before restart NoNewPrivs 0; after app.relaunch() NoNewPrivs 1 and sudo refuses. Same test restarting through a detached Node child that waits for the old pid, or through systemd-run --user: stays 0, sudo asks for a password. Our callers: update-service.ts appRelaunch and app-restart.ts relaunch (both app.relaunch(); settings restarts use the latter). First seen in the installed 1.3.6 after its in-app update. pkexec in an affected process fails at once, exit 127 'pkexec must be setuid root'; update-installer.ts installs .pacman/.deb/.rpm through pkexec, so by code reading the NEXT in-app update also fails ('install-failed' plus the manual command) until a full quit and reopen. Not run: the full YouCoded dev build, and a menu launch of the installed app. Upstream: electron/electron#55528 (open, also reported on 43.8.4 and 44.10.1), older #41463 closed as stale, fix PR #55537 closed unmerged because it was untested.
Next: Needs Destin's go-ahead. Likely fix: on Linux only, replace both app.relaunch() calls with one shared helper: a detached Node child that waits for the old process to exit, then starts the app again (no systemd dependency; keeps arguments). Check: AppImage restart (start the new AppImage file, not the old mount), single-instance lock, held/cancelled quit must not leave a restart armed, the 10 s watchdog exit, Wayland/desktop environment. Limit: a detached child inherits the flag, so an already affected app stays affected until fully quit and reopened; and the update that delivers the fix is restarted by the OLD version, so it needs one manual quit and reopen too. Decide whether to show a notice for that (startup can read NoNewPrivs in /proc/self/status). Drop the workaround when Electron ships a fix.
Blocked: nothing.

Chats
- 2026-12-19 session/370-linux-restart-password: chat started
