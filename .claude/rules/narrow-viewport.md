---
paths:
  - "**/desktop/src/renderer/**"
last_verified: 2026-12-21
verify:
  - path: youcoded/desktop/src/renderer/hooks/use-narrow-viewport.ts
    contains: "max-width: 639.98px"
  - path: youcoded/desktop/src/renderer/components/OverflowMenu.tsx
  - path: youcoded/desktop/src/renderer/components/NarrowViewToggle.tsx
  - path: youcoded/desktop/src/renderer/styles/globals.css
    contains: "touch-reveal"
  - test: youcoded/desktop/src/renderer/components/OverflowMenu.test.tsx
  - test: youcoded/desktop/src/renderer/components/NarrowViewToggle.test.tsx
---

# Narrow viewport (phone or remote browser)

**The breakpoint is 640px and `useNarrowViewport()` decides it** (hook when structure branches, `max-sm:` for classes). No new numbers; `globals.css` still has one old `max-width: 700px`.

- **Never hide a control without another entry point:** collapse into the `|||` menu, and move its badge there too (danger/info dots, challenge pulse). Guard: `OverflowMenu.test.tsx`.
- **Narrow accommodations stay narrow-only.** Guard: `ProjectHero.test.tsx`.
- **A parent going 100% wide does not resize children:** check fixed child widths (drawer `<aside>`).
- **`.drawer-pane` (`z-index:11`) covers the frame border painted by chrome-glass (`z:10`):** inset it with margins, not by un-hiding `.frame-edge` spacers (terminal view has only one).
- **A test of a viewport-branching component declares the viewport:** stub `matchMedia` (jsdom lacks it, read as wide).
- **Touch has no hover:** add `.touch-reveal` and `.coarse-hit` (44px); no load-bearing `title=` copy.
- **`pointer: coarse` is the primary pointer only** (false on touch laptops); for "is the user touching now" follow the last `pointerdown`'s `pointerType`. Guard: `InputBar.test.tsx`.
- **The narrow chat/terminal toggle shows the view you would switch TO.** Guard: `NarrowViewToggle.test.tsx`.
- **A phone browser adopts `platform: 'desktop'`** unless `preservePlatform`, so `isTouchDevice()` is false there: feature-detect.
