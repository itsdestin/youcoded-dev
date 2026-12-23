---
paths:
  - "**/desktop/src/main/prerequisite-installer.ts"
  - "**/desktop/src/main/first-run.ts"
  - "**/desktop/src/main/remote-config.ts"
  - "**/desktop/src/main/sync-setup-handlers.ts"
last_verified: 2026-12-21
verify:
  - path: youcoded/desktop/src/main/prerequisite-installer.ts
    contains: "runCommand"
  - path: youcoded/desktop/src/main/prerequisite-installer.ts
    contains: "detectWinget"
  - path: youcoded/desktop/src/main/prerequisite-installer.ts
    contains: "PORTABLE_GIT"
  - test: youcoded/desktop/tests/first-run-node-on-demand.test.ts
  - path: youcoded/desktop/src/main/first-run.ts
  - test: youcoded/desktop/tests/prerequisite-installer-pins.test.ts
---

# Prerequisite installer (desktop first run)

Clean-machine installs, mostly Windows. Claude Code installer coupling: `youcoded/docs/cc-dependencies.md`. Guards: `prerequisite-installer-pins.test.ts`, `first-run-node-on-demand.test.ts`; machine-state behaviour is verified on a clean VM.

- **Spawn `.cmd`/`.bat` only through `runCommand`** (raw `execFile` throws `spawn EINVAL` on Windows); any new Node-CLI shim spawn does the same.
- **Claude Code uses Anthropic's native installer** (`claude.ai/install.{ps1,sh}`), never `npm i -g`. Android differs: it ships the official musl build in the APK (`app/runtime/build-runtime.sh`).
- **Git for everyone; Node only on demand** (`ensureNode()`). Don't add `claude` back to setup: it installs when the user presses *Log in with Claude* or *Install Claude Code*, and later spawns go through `resolveClaudeCommand()`.
- **Windows Git/Node are user-folder installs, never winget:** PortableGit (not MinGit, which lacks bash), SHA-256 pinned; `applyWindowsUserToolsToEnv()` re-adds both after `refreshPath()`. Relative `-ogit` with `cwd` avoids quoting spaced paths.
- **A missing PATH after install means "quit and reopen"**: show that message, no polling or PATH rebuild.
- **A `file` argument with `shell:false` must be UNQUOTED:** `getRegPath()` is quoted (cmd.exe), `getPowerShellPath()` is not. Do not unify.
- **Winget flows call `detectWinget()` first** (`winget.exe` is an alias that is often absent).
- **`refreshPath()` expands `%VARS%` and keeps the launch PATH** (`buildRefreshedPath`), or `System32` and `WindowsApps` vanish.
- **Mac:** never run `git` while Apple's tools install (the stub reopens the dialog); watch the file, raise the installer with `open -a` only after `pgrep` finds it, no AppleScript.
