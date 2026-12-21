---
paths:
  - "**/desktop/src/renderer/**"
last_verified: 2026-12-21
verify:
  - path: youcoded/desktop/src/renderer/App.tsx
  - path: youcoded/desktop/src/renderer/components/HeaderBar.tsx
    contains: "showCaptionButtons"
  - path: youcoded/desktop/src/renderer/components/overlays/Overlay.tsx
  - path: youcoded/desktop/src/renderer/styles/globals.css
    contains: "chrome-glass"
  - path: youcoded/desktop/src/renderer/state/session-fill.ts
  - path: scripts/shoot/shoot.mjs
    contains: "not showing"
  - path: scripts/ui-review/shot.mjs
    contains: "identical to baseline"
  - path: youcoded/desktop/src/renderer/components/ui/Button.tsx
    contains: "mergeClasses"
  - test: youcoded/desktop/src/renderer/components/ui/Button.test.tsx
  - test: youcoded/desktop/tests/primitive-adoption.test.ts
  - path: scripts/ast-grep/rules/no-hardcoded-z-index-or-scrim.yml
  - test: youcoded/desktop/tests/drawer-card-glass.test.ts
  - path: youcoded/desktop/src/renderer/platform.ts
    contains: "getCapabilities"
  - path: scripts/ast-grep/rules/no-arbitrary-text-size.yml
  - path: youcoded/desktop/src/renderer/dev/workbench/mock-shim.ts
    contains: "MOCK_ONLY|HAND_WRITTEN"
  - test: youcoded/desktop/tests/mock-shim-window.test.ts
---

# React renderer (desktop and Android WebView)

Depth: `youcoded/docs/renderer-chrome.md`, overlays `youcoded/docs/shared-ui-architecture.md`, state sync `docs/remote-state-sync.md`. Speed: `performance.md`, `renderer-lists.md`.

## Platform
- No `process.env`, `require`, `fs`/`path`/`os`: go through `window.claude.*`.
- "Can this screen do X?" is `getCapabilities().x` (`renderer/platform.ts`), not `isAndroid()`/`isRemoteMode()` (look and connection only); never test `location.protocol` inline.
- `showCaptionButtons` includes Linux (frameless too); gate window chrome on "not macOS".

## Shell and glass
- ONE backdrop-filter: the single `.chrome-glass` cut with `clip-path` (per-element filters seam at zoom; `destination-out` is not a blend mode). Blur only via theme-engine's glass sheet so Reduced effects can remove it (guard `float-chrome-pops`). Hidden (`display:none`) when chrome or input style is `floating`; `chrome-style='float'` keeps it mounted with a collapsed `clip-path`. `.chrome-wrapper` stays transparent.
- `data-wallpaper` is on `<html>`, `data-chrome-style` on `<body>`: use a descendant selector.
- The right slot holds the file drawer OR games; both read `--right-pane-width`.

## Colour (guard `audit-theme-contrast.mjs`; thresholds are blocking CI)
- Chat-pane and drawer-pane backgrounds are both `--canvas`: change together, the audit misses it.
- Status colour matches `StatusDot` `STATUS_LABEL` and goes in the ring or tint, never the word.

## Content-Security-Policy (`src/shared/app-csp.ts`, stamped by `vite.config.ts`)
- `srcdoc` frames (HTML preview, Pages) INHERIT the page's policy: tightening `script-src` kills them all. Guard `app-csp.test.ts`.
- Each preview frame also narrows with `html-preview-csp.ts`; the page's list must stay as wide as a preview needs.
- A new off-self fetch or load goes into `buildAppCsp()`.

## Controls, header, overlays
- Every control uses its `components/ui/` primitive; `className` replaces base classes per conflict group (`mergeClasses`; `px-` must not drop `py-`). Guards: `primitive-adoption`, `Button.test.tsx`.
- Chrome is unselectable; content buttons add `select-text`. Guards: `chrome-root-select-none-*`, `unselectable-chrome`.
- No `min-w-0` on the header's left cluster; its layout is space-aware (`packSessions()`, ResizeObserver), with viewport branches only via `useNarrowViewport()`.
- Overlays use `<Scrim>` + `<OverlayPanel>` or `.layer-surface`, never hand-written scrim, z-index, blur, shadow or radius; `SessionStrip`'s `z-[9000]` is load-bearing.
- `.layer-surface` on a repeated tile or row drops paint on Windows. Guard `drawer-card-glass`.

## State sync
- Every screen is filled by `session:open`; new state is a numbered event or record fact. Phones get only watched conversations.
- Live facts (queue, dividers, prompt cards, stuck) come from `session:live`; no screen infers them where `capabilities.sessionRecord`. Guard `session-live-two-screens`.
- Sends carry a `sendId` and are never auto-resent. Guards `send-reconcile`, `instant-buttons`.
