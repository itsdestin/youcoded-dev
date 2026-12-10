---
paths:
  - "**/desktop/src/main/prerequisite-installer.ts"
  - "**/desktop/src/main/first-run.ts"
  - "**/desktop/src/main/remote-config.ts"
  - "**/desktop/src/main/sync-setup-handlers.ts"
last_verified: 2026-11-19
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

# Prerequisite installer (desktop first-run)

The Windows-11 clean-machine install path. A real-user `spawn EINVAL` motivated these — don't regress. CC-coupling for the Claude installer is tracked in `youcoded/docs/cc-dependencies.md`.

- **Always spawn `.cmd`/`.bat` via `runCommand`, not raw `execFile`.** Node's CVE-2024-27980 mitigation makes `spawn`/`execFile` REFUSE `.cmd`/`.bat` on Windows unless `shell:true` → surfaces as `Error: spawn EINVAL`. `runCommand` auto-flips `shell:true` when `win32` AND the path matches `/\.(cmd|bat)$/i`; real `.exe` paths take the no-shell route (preserving the no-injection guarantee). Any new `execFile` in this file goes through `runCommand`; any new file spawning Node-CLI shims (npm, gh) on Windows replicates the condition.
- **`installClaude` uses Anthropic's native installer, not `npm i -g`** (`claude.ai/install.ps1`/`.sh`) — eliminates the `.cmd` shim chain (`npm.cmd` during install AND `claude.cmd` on every later `--version`/`auth`). Two-stage bootstrap (downloads the binary, runs `<binary> install` to register PATH). Don't reintroduce the npm path. **Native installer URL is CC-coupled** — if Anthropic moves distribution off `claude.ai/install.{ps1,sh}`, `installClaude` breaks; refresh cc-dependencies each CC review. (Android still installs CC via npm — the paths intentionally diverge; don't switch `Bootstrap.installClaudeCode`.)
- **Git for everyone; Node only on demand (Destin, 2026-10-02).** Node runs only Claude Code and Terminal sessions, so setup installs it only for a machine already signed in to Claude Code; everyone else gets it via `ensureNode()` (Claude login, `claude-code:install`, `engine:run-in-terminal`, `startSession` for non-native sessions). Guard: `first-run-node-on-demand.test.ts`.
- **Windows Git/Node are user-folder installs, never winget.** PortableGit (not MinGit — no `bash.exe`) into `~/.youcoded/git`, the Node zip via System32 `tar.exe` into `~/.youcoded/node`, SHA-256 pinned; `applyWindowsUserToolsToEnv()` re-adds both to PATH at launch and after `refreshPath()`. Relative `-ogit` + `cwd` dodges quoting a home path with a space. Clean-VM verified 2026-10-02. Linux Git: `pkexec` + package manager, typed command as fallback.
- **Claude Code is NOT a setup prerequisite any more (2026-09-14).** `installMissing()` installs Git (and Node only as above); Claude Code installs when the user presses *Log in with Claude* (`handleOAuthLogin`) or *Install Claude Code* in Settings (`claude-code:install`). Local-model, ChatGPT and API-key users never wait for it. Spawns after an in-process install go through `resolveClaudeCommand()` (PATH, else `~/.local/bin/claude`) — the running app's PATH predates the install. Don't re-add `claude` to the setup list. Guard: `bridge-surface.test.ts` (`claude-code:install` parity).
- **Post-install detection failure means "PATH didn't propagate" — surface the message, don't loop.** `installClaude` returns a clear "Quit and reopen YouCoded" error; the binary is on disk but its dir hasn't reached the running Electron process's PATH. Restart is the deterministic fix — no polling loop, no forced PATH rebuild.
- **`getRegPath()` returns a QUOTED path; `getPowerShellPath()` returns UNQUOTED — do not unify.** `getRegPath` is interpolated into an `execSync` template routed through `cmd.exe` (parses the quotes). `getPowerShellPath` is passed to `runCommand → execFile(..., {shell:false})`, which hands the literal string to `CreateProcess` — embedded quotes become part of the filename → `ENOENT`. Rule: a path used as the `file` arg of `execFile`/`spawn` with `shell:false` must be UNQUOTED. (Verified 2026-05-21.)
- **`detectWinget()` is the upfront guard for winget-dependent installs — wire new callsites through it.** `winget.exe` is an MSIX alias, not a guaranteed Win32 binary (absent on Server, older LTSC, sandboxes, policy-disabled). Bare invocation → cryptic `spawn ENOENT`; `detectWinget()` probes `winget --version` and returns an actionable message. Current callers: `RemoteConfig.installTailscale` (`remote-config.ts`), `installRclone` (`sync-setup-handlers.ts`), `github-auth.ts` (gh install). Any new winget flow runs it first.

- **`refreshPath()` must expand `%VARS%` and keep the launch-time PATH (`buildRefreshedPath`).** The registry's Path values are REG_EXPAND_SZ; copied in raw, `%SystemRoot%\system32` and `%USERPROFILE%\...\WindowsApps` vanish from PATH, so winget went `ENOENT` right after another install (clean Win11 VM, 2026-10-02).
- **Mac: watch the file, never run `git`, while Apple's tools install; raise the window once.** `/usr/bin/git` is a stub that re-opens Apple's dialog. `waitForMacCommandLineTools` raises the installer with `open -a` only after `pgrep` finds it (no AppleScript — that would ask for automation permission).

**Guard:** `youcoded/desktop/tests/prerequisite-installer-pins.test.ts` pins `buildRefreshedPath` and the two decision-level invariants — the `runCommand` shell-flag decision (via the extracted pure `shouldUseShell(cmd, platform)`) and the `getRegPath` quoted / `getPowerShellPath` unquoted asymmetry (win32-guarded, since they read System32). The remaining machine-state footguns (winget/PATH-propagation/native-installer behavior) have no unit test — verify those by running the first-run flow on a clean Windows box.
