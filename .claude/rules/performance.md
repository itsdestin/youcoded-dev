---
paths:
  - "**/desktop/src/renderer/**"
  - "**/desktop/src/main/**"
last_verified: 2026-12-21
verify:
  - path: youcoded/desktop/src/renderer/state/chat-context.ts
    contains: "useSyncExternalStore"
  - path: youcoded/desktop/src/renderer/hooks/useSessionAttention.ts
    contains: "useSyncExternalStore"
  - test: youcoded/desktop/tests/root-selectors-skip-token-rerenders.test.tsx
  - test: youcoded/desktop/tests/chatview-skips-uninvolved-sessions.test.tsx
  - test: youcoded/desktop/tests/chat-reducer.test.ts
  - test: youcoded/desktop/tests/project-view-files-tab-stays-mounted.test.tsx
  - path: scripts/ast-grep/rules/filestab-mounted-with-hidden-prop.yml
  - path: scripts/ast-grep/rules/filestab-memoized.yml
  - path: scripts/ast-grep/rules/filestab-no-artifact-context.yml
  - path: scripts/ast-grep/rules/mascot-rig-pauses-when-hidden.yml
  - path: scripts/ast-grep/rules/no-unstepped-infinite-animation.yml
  - test: youcoded/desktop/tests/SessionStrip-layout-effects.test.ts
  - test: youcoded/desktop/tests/animation-frame-budget.test.ts
  - test: youcoded/desktop/tests/main-blocking-calls.test.ts
  - test: youcoded/desktop/tests/busy-app-render-budget.test.tsx
  - test: youcoded/desktop/tests/memo-while-closed.test.tsx
  - test: youcoded/desktop/tests/chat-state-paused.test.tsx
  - test: youcoded/desktop/tests/wheel-scroll-stays-native.test.ts
  - test: youcoded/desktop/tests/zoom-controls-guard.test.tsx
  - test: youcoded/desktop/tests/create-runtime.test.ts
  - test: youcoded/desktop/tests/compile-cache.test.ts
---
# Performance: every new app element

Guards for the whole set: `busy-app-render-budget.test.tsx` (eight tabs, render counts) and `main-blocking-calls.test.ts`. Depth: `youcoded/docs/renderer-chrome.md` ("Lists and render cost"); perf lab `scripts/perf-lab/`.

1. **Main never blocks:** no `*Sync` fs, `execFileSync`/`spawnSync` or whole-file parse on a path a click, IPC call, reply end or timer reaches; `async` without `await` still blocks. The allowlist may only shrink. Guards: `main-blocking-calls.test.ts`, `create-runtime.test.ts`.
2. **Hidden means idle:** no timers, listeners, drawing or other sessions' subscriptions. Pause xterm explicitly; read chat state with `useChatState(id, { paused: !visible })`. A kept-mounted tab gets `hidden`, `React.memo`, stable props and no context read of its own; a surface shown only while `open` is wrapped in `memoWhileClosed`. A session switch reads no layout in the strip. Guards: `filestab-*` ast-grep, `project-view-files-tab-stays-mounted`, `mascot-rig-pauses-when-hidden`, `memo-while-closed`, `chat-state-paused`.
3. **Subscribe to a slice:** widely read state is a `useSyncExternalStore` selector store (memoising a Context value is not enough). No `useChatStateMap()` on a render path, no `store.getState()` during render. Guards: `root-selectors-skip-token-rerenders`, `chatview-skips-uninvolved-sessions`.
4. **Per-event work never grows with history or session count:** never copy a whole Map/Set per streamed word; keep the reducer's `toolCalls`/`toolGroups` refs; coalesce polls and watchers, and send only to subscribed windows. Per-event id checks read memory only (`isNative`, never `isNativeSessionId`). Guards: `chat-reducer.test.ts`, `create-runtime.test.ts`.
5. **Keystroke-frequency state stays local:** drafts, queries and carets never live in App or a shared parent; no effect re-subscribes per keystroke.
6. **Layout and paint stay cheap:** no read-after-write layout or dependency-less measuring `useLayoutEffect` per frame or key; animate `transform`/`opacity` only; coalesce frequent style writes to one `requestAnimationFrame` and skip unchanged values (not `@property`); `infinite` animations carry `steps()`. Guards: `SessionStrip-layout-effects`, `animation-frame-budget`, `no-unstepped-infinite-animation`.
7. **Lists of the user's things draw only what is visible:** `renderer-lists.md`.
8. **Wheel and touch listeners are passive:** one `passive: false` above a scroller makes every scroll wait for the main thread. Guards: `wheel-scroll-stays-native`, `zoom-controls-guard`.
9. **Streamed text redraws at most `STREAM_REDRAW_TARGET_HZ` (30, the owner's choice)** via `state/transcript-batch.ts`; an open code fence draws in 20-line pieces. Guards: `transcript-batch-frame-gap`, `markdown-blocks`.
10. **No one-time setup at the moment the user waits:** share one pre-warmed `AudioContext`; never re-encode images or re-count a whole history per loop step. Guards: `sounds-shared-context`, `wire-adapter`, `fit-summary-tool-outputs`.
11. **A placeholder's height is set inline,** never through an inherited CSS custom property (`--yc-lines` must not be read by the stylesheet). Guard: `code-block-holds-real-height`.
12. **Reading position is held:** content arriving never moves a reader who scrolled up (`captureScrollAnchor`, `releaseStick()`). Guards: `stick-to-bottom`, `chatview-prepend-scroll-anchor`, `first-draw-stability` journey.
13. **Linux's first keychain call is made by the helper process, never main:** read secrets through `getSecretStorage()`, never Electron's `safeStorage`. Guard: `recoverable-safe-storage.test.ts`.
14. **Launch is measured:** nothing runs before the window that could run after it unless the first screen needs it; compile cache stays on (`bootstrap.ts`, `headless-main.ts`). Guards: the lane's `launch` scenario, `compile-cache.test.ts`.
