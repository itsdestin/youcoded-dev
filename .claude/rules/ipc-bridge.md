---
paths:
  - "**/desktop/src/main/preload.ts"
  - "**/desktop/src/main/ipc-handlers.ts"
  - "**/desktop/src/main/ipc/**"
  - "**/desktop/src/shared/backend-contract.ts"
  - "**/desktop/src/shared/bridge-methods.ts"
  - "**/desktop/scripts/build-preload.mjs"
  - "**/desktop/src/renderer/remote-shim.ts"
  - "**/desktop/src/renderer/utils/ipc-error.ts"
  - "**/desktop/src/main/remote-server.ts"
  - "**/desktop/src/main/dev-tools.ts"
  - "**/app/**/HostJsBridge.kt"
  - "**/desktop/src/main/remote-local.ts"
last_verified: 2026-12-21
verify:
  - path: youcoded/desktop/src/main/preload.ts
  - path: youcoded/desktop/src/renderer/remote-shim.ts
    contains: "REJECT_ON_NOT_OK"
  - path: youcoded/desktop/src/main/remote-server.ts
  - test: youcoded/desktop/tests/ipc-error.test.ts
  - path: youcoded/desktop/src/main/dev-tools.ts
    contains: "buildIssueBody"
  - test: youcoded/desktop/tests/ipc-channels.test.ts
  - path: youcoded/desktop/src/main/ipc/channel-table.ts
    contains: "serveRemoteChannel"
  - path: youcoded/desktop/src/shared/backend-contract.ts
    contains: "desktopOnly"
  - path: youcoded/desktop/src/shared/bridge-methods.ts
  - path: youcoded/desktop/scripts/build-preload.mjs
  - test: youcoded/desktop/tests/channel-table-complete.test.ts
  - test: youcoded/desktop/tests/phone-open-set.test.ts
---

# IPC bridge (cross-platform parity)

Desktop, Android and remote browsers run the same React UI over one JSON protocol. Depth: `youcoded/docs/shared-ui-architecture.md`. Drift guard: `ipc-channels.test.ts`.

- **`preload.ts` and `remote-shim.ts` expose the same `window.claude` shape**, typed by `Window['claude']` in `shared/backend-contract.ts`; a missing shared API crashes React. Exceptions only: `window.claude.window`, `window.claude.android`, `voice.sendAudio`, `voice.micAccess` and the `voice` namespace in a plain browser.
- **Message type strings are identical on every surface.**
- **The phone runs the desktop backend:** the app's own page is the local OWNER, so `desktopOnly`/`remoteAllowed:false` refuse only visiting phones; phone-only calls go through `invokeAndroidHost` and `HostJsBridge.kt`.
- **Electron loads the bundled preload** (`npm run build:main`). A bare `tsc` leaves one that cannot load, and the window has no `window.claude`.
- **A desktop-only channel REJECTS elsewhere:** add it to `REJECT_ON_NOT_OK` or an array caller gets an object.
- **One feature = one table entry:** (1) `ChannelTypes` and `IPC` names in `backend-contract.ts`; (2) `defineChannel` in `main/ipc/<family>.ts`, listed in `channel-table.ts`; (3) the method, once, in `shared/bridge-methods.ts`; only a method whose payload, reply or timeout differs between the window and a phone is written in `preload.ts` and `remote-shim.ts`. No hand-written `ipcMain.handle` or `remote-server.ts` case (`channel-table-complete.test.ts`).
- **Phone policy lives on the entry**; what a phone may call is pinned in `phone-open-set.test.ts`, and changing it is Destin's decision.
- **Claude Code coupling** (parsing its output, files or behaviour) gets an entry in `youcoded/docs/cc-dependencies.md`.
- **Android packaging needs the web bundle** (`bundleWebUi` / `scripts/build-web-ui.sh`) or the WebView is blank; `transcript-watcher.ts` is the only transcript parser.

## Settings → Development
- `dev:*` types come from `IPC`; setup, install-workspace and open-session-in are desktop-only.
- `submitIssue` sends `{kind, title, summary, description, log?, label}`; main builds the body (`buildIssueBody()`), not the renderer. Keep its GitHub labels on `itsdestin/youcoded`.
- An existing `~/youcoded-dev` gets `git pull` and `bash setup.sh`. The summarizer pipes the prompt to `claude -p` via stdin.
