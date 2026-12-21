---
paths:
  - "**/desktop/src/renderer/**"
  - "**/desktop/src/main/**"
last_verified: 2026-11-29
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
# Performance — every new app element

Each rule is a class that shipped and hurt: Destin's "freezes, stutter, worse over hours, worse
with more sessions". Evidence: `docs/active/investigations/2026-08-27-perf-defect-classes.md`,
`2026-09-16-smoothness-sweep.md`. Two general guards: **the busy-app test**
(`desktop/tests/busy-app-render-budget.test.tsx`: eight real tabs, render counts per action) and **the
main-process blocking-call ratchet** (`desktop/tests/main-blocking-calls.test.ts`).

**The six classes** (plan `docs/active/plans/2026-11-27-performance-rebuild.md`), each with its rules and guard:

| Class | Rules | Guard |
|---|---|---|
| C1 Engine blocks | 1, 4, 13 | `main-blocking-calls.test.ts`; the per-event trap in `create-runtime.test.ts` (folder listings while chats stream must be 0); both run on every `verify.sh` |
| C2 Work out of proportion | 2, 3, 4, 5, 10 | busy-app test; `chatview-skips-uninvolved-sessions` |
| C3 Continuous motion | 6, 9 | `animation-frame-budget`, `no-unstepped-infinite-animation` |
| C4 Paint-expensive stacking | 6, 11 | stylesheet guard (no keyframe animates layout) |
| C5 Heavy page compute | 7, 10 | lane long-frame count |
| C6 Blind measurement | 14 | desktop lane (`scripts/perf-lab/remote.mjs`); release go/no-go reads the owner's field log |

1. **The main process never blocks.** No `*Sync` fs, `execFileSync`/`spawnSync` or whole-file
   parse on any path a click, IPC call, reply end or timer reaches. `async` with no `await` on
   the hot path is still blocking, and review misses it (`refreshTurns`, `conversation-store`
   `list()`). **Why:** one thread serves every window — a sync lease write froze the app 6+
   minutes (2026-09-08). **Guard:** `main-blocking-calls.test.ts` — every blocking call in
   `src/main` is banned unless listed in its allowlist, which may only shrink.

2. **Hidden means idle.** A mounted-but-hidden tab, pane or terminal does zero work: no
   timers, no `window`/`document` listeners, no drawing (xterm does not see `visibility:hidden`
   — pause it explicitly), no subscriptions to other sessions' events, and its own chat state read paused
   (`useChatState(id, { paused: !visible })`, which catches up once a second — freezing
   outright moves all the drawing into the click that shows the tab). A kept-mounted tab is
   `hidden` prop AND `React.memo` AND stable props AND no context read of its own — memo cannot
   stop a context reader, so the parent passes the one value down (FilesTab). A surface mounted
   always but shown only while `open` (Settings, the command drawer, popups, warnings) is wrapped in
   `memoWhileClosed`: the shell's fresh callbacks cannot defeat a plain memo, and a session switch
   rebuilt all of them. A session switch also never reads layout in the strip (room cached from its
   ResizeObserver). **Why:** ten
   background sessions were ~40 React updates/s into invisible trees; hidden terminals kept
   uploading glyphs. **Guard:** `filestab-*` ast-grep + `project-view-files-tab-stays-mounted`;
   `mascot-rig-pauses-when-hidden`; the busy-app test.

3. **Subscribe to a slice, never the whole.** State read by many or per-session components is
   a `useSyncExternalStore` selector store, not a plain Context — memoise every Context value, but
   that is NOT enough (`ArtifactContext` was memoised and still redrew every tab). Chat state:
   `useChatState(id)` or a cached-selector hook; `useChatStateMap()` is banned on the render
   path; never `store.getState()` during render (tears). **Why:** the app root read the whole
   chat state for two booleans, redrawing the entire shell ~60×/s while a reply streamed.
   **Guard:** `root-selectors-skip-token-rerenders`, `chatview-skips-uninvolved-sessions`.

4. **Per-event work does not grow with history or session count.** Never copy a whole
   Map/Set per streamed word; check first, copy only what changes. The reducer preserves
   `toolCalls`/`toolGroups` Map refs — don't clone them. Polls, broadcasts and watchers
   coalesce and reach only subscribed windows/sessions. **Why:** per-word `seenUuids` copies
   made the end of every reply lurch; per-file watcher messages hit every window.
   An id check on a per-event path asks only in-memory state (`isNative`, never `isNativeSessionId`, which walks the native sessions folder). **Guard:** `chat-reducer.test.ts` → "seen-uuid dedup appends in place"; `main-blocking-calls.test.ts` (per-session polls are protected functions); the per-event trap in `create-runtime.test.ts`.

5. **Keystroke-frequency state stays in the component that needs it.** Draft text, a search
   query, a caret never live in App or a shared parent; parents get the value on submit or
   debounced (or a tiny store only the reader subscribes to — the drawer's slash filter), and no
   effect re-subscribes per keystroke. **Why:** the file editor re-subscribed
   its watcher on every character. **Guard:** the busy-app test.

6. **Layout and paint stay cheap.** No read-after-write layout (`getComputedStyle`,
   `offsetWidth` after a style write) in per-frame or per-key paths, and no dependency-less
   `useLayoutEffect` that measures; animate `transform`/`opacity` only; a high-frequency style or
   custom-property write skips an unchanged value and coalesces to one `requestAnimationFrame`
   (not `@property` — it kills `var(--x, fallback)` fallbacks and visibly moves layout); an
   `infinite` animation carries `steps()`. **Why:** ~120 forced style recalcs/s in
   SessionStrip; root variables rewritten per keystroke recalc the whole document; one
   smooth pulsing dot cost ~29% of a core at 180 Hz. **Guard:** `SessionStrip-layout-effects`,
   `animation-frame-budget`, `no-unstepped-infinite-animation`.

7. **Lists of the user's things draw only what is visible** — `.claude/rules/renderer-lists.md`.

8. **Scrolling never waits for the page: wheel/touch listeners are passive.** A non-passive `wheel`/`touchstart`/`touchmove`
   listener (explicit `passive: false`, window included) anywhere above a scroller makes the browser ask the main thread before every scroll, so a
   busy page (reply streaming, terminal flood) delays all scrolling by however long it is busy. **Why:** measured
   2026-10-04, `scripts/perf-lab/scroll-deferral.mjs`: scroll applied at the end of a 400 ms block in 24/24 trials with
   the app's pinch-zoom listener non-passive, ~2 ms after the wheel with it passive. Desktop's pinch-zoom listener is
   passive (nothing to cancel there); remote browsers/Android keep it cancelable. **Guard:** `wheel-scroll-stays-native.test.ts`
   (allowlist; touch events covered), `zoom-controls-guard.test.tsx`.

9. **Streamed chat text redraws at the learned display rate, not once per frame.** `state/transcript-batch.ts` learns the refresh rate and redraws every k-th frame so the step never exceeds `STREAM_REDRAW_TARGET_HZ` (30, owner-decided 2026-12-12; was 60); unsure estimate ⇒ every frame. A long code fence still open is drawn in 20-line pieces (`markdown-blocks.ts`), only while streaming. **Why:** a code block redrawn whole per word kept the page 100% busy; a 180 Hz screen redrew ~150×/s. **Guard:** `transcript-batch-frame-gap.test.ts`, `components/markdown-blocks.test.ts`.

10. **One-time setup is never done at the moment the user waits for it.** Build an `AudioContext` once and pre-warm it (`utils/sounds.ts` shares one), never per chime; never re-pack or re-encode images, or re-count a whole history, once per step of a loop (`encodeImagesForWire`; `fitSummaryToolOutputs` keeps a running total and re-measures only the one message it shortened). **Why:** a per-chime context froze the window at every reply end; per-step re-measuring made shrinking a 4,000-message chat block the app 1.4-7.6 s (quadratic). **Guard:** `sounds-shared-context.test.ts`, `wire-adapter.test.ts`, `fit-summary-tool-outputs.test.ts`.

11. **A placeholder's height is set inline on the element, never through an inherited CSS custom property.** A custom property set on `.yc-code-block` is inherited by every syntax-colour span inside it, so each change (a streaming line count) re-styled thousands of spans. `CodeBlockFrame` sets `containIntrinsicHeight` inline (1.25rem per line + 1.5rem, `placeholderRem`); the stylesheet must never read `--yc-lines`. **Why:** typing in a 2,000-line streaming block took 61 ms per key. **Guard:** `code-block-holds-real-height.test.tsx`.

12. **Reading position is held, not chased.** A reader who scrolled up is never moved by content arriving or by placeholders swapping for real rows (`captureScrollAnchor`, `releaseStick()`, "Hold the reader's place" in `ChatView`); long conversations draw the recent part first only when no scroll jump results. **Why:** pages jumped up to ~1,256 px as spacers became real heights. **Guard:** `stick-to-bottom.test.ts`, `chatview-prepend-scroll-anchor.test.tsx`, `first-draw-stability` journey.

13. **On Linux the first keychain call is made by the helper process, never by the main process.** Electron's wallet calls are synchronous, and a process's first one waits for KDE's wallet to start and answer. `RecoverableSafeStorage` asks the keychain helper first and touches native `safeStorage` only after it answers yes (then 3-4 ms); everything reads secrets through `getSecretStorage()`, never Electron's `safeStorage` directly (the GitHub token too). **Why:** 4.5-7.8 s freeze at login on the laptop (hitch log vs `desktop.log` "slow setup stage keychain-available"); 50 s on the desktop PC with a cold wallet. An earlier `busctl` ping of the wallet services did not help. **Guard:** `recoverable-safe-storage.test.ts` → "the helper takes the first, slow wallet call on Linux".

14. **Launch is measured, and nothing waits before the window that could wait after it.** The engine's compiled code is cached on disk between launches (`bootstrap.ts`, `headless-main.ts`: Node's compile cache in the per-user cache folder); new work at launch goes after the window is created unless the first screen needs it. **Why:** the owner's laptop took 6-11 s to its first drawn screen (field log, 2026-11-27): 1.4-1.7 s loading code, then a keychain freeze the page waited on. **Guard:** the lane's `launch` scenario (every leg records launch timings); `compile-cache.test.ts`.

15. **A file crosses as bytes, never as base64 text, and a picture is shown at the size it is drawn.** Electron's bridge carries a `Uint8Array` as is (`artifacts:read-binary` `{raw:true}`); a phone gets one binary frame (`shared/binary-frame.ts`); decoding or shrinking happens in a worker (`components/thumbnails/`); a long PDF draws only the pages near the view; a chat's pictures are read asynchronously before a synchronous rebuild (`preloadImages`). **Why:** the Files pane froze with many pictures (each card base64-encoded on the engine, decoded by a character loop on the page, a full-size screenshot drawn into a tiny card), and a sweep found the same shape in 18 places — Office autosave pushed a 104 MB document as text (2026-12-21, card #378). **Guard:** `whole-file-text.test.ts` (every base64 conversion listed with a reason; the list only shrinks), `image-thumbs.test.ts`, `PdfView.test.tsx`.

Not covered by these rules: Windows, macOS and Android were not measured. Spreadsheet/Word previews still parse on the page thread (1.8 s for a 200k-row sheet).

Depth: `youcoded/docs/renderer-chrome.md` → "Lists and render cost"; perf lab `scripts/perf-lab/`.
