---
paths:
  - "**/desktop/src/renderer/components/SessionStrip.tsx"
  - "**/desktop/src/renderer/components/header/use-pill-drag.ts"
  - "**/desktop/src/renderer/components/header/use-pill-packing.ts"
  - "**/desktop/src/renderer/components/header/pill-flow.ts"
  - "**/desktop/src/renderer/components/header/SessionMenuLists.tsx"
  - "**/desktop/src/renderer/components/header/drag-order.ts"
  - "**/desktop/src/renderer/components/header/pack-sessions.ts"
  - "**/desktop/src/renderer/components/header/pill-metrics.ts"
  - "**/desktop/src/renderer/components/header/pill-label-style.ts"
last_verified: 2026-11-19
verify:
  - path: youcoded/desktop/src/renderer/components/header/use-pill-drag.ts
    contains: "setDragActive. = useState[(]false[)]"
  - path: youcoded/desktop/src/renderer/components/header/use-pill-drag.ts
    contains: "if [(]dotIdsRef.current.has[(]id[)][)] continue;"
  - path: youcoded/desktop/src/renderer/components/header/drag-order.ts
    contains: "margin: -12"
  - path: youcoded/desktop/src/renderer/components/header/pack-sessions.ts
    contains: "overflowChipWidth"
  - path: scripts/ui-review/drag-fuzz.mjs
  - path: scripts/ast-grep/rules/session-strip-drag-visuals-are-state.yml
  - path: scripts/ast-grep/rules/session-strip-dot-flows-never-touches.yml
  - path: scripts/ast-grep/rules/session-strip-drop-never-glides-dot.yml
  - path: scripts/ast-grep/rules/session-strip-packs-real-room.yml
  - test: youcoded/desktop/tests/drag-order.test.ts
  - test: youcoded/desktop/tests/pack-sessions.test.ts
  - test: youcoded/desktop/tests/pill-metrics.test.ts
  - test: youcoded/desktop/tests/pill-label-style.test.ts
---
# Session strip motion — the switcher's press, drag and drop

Eleven review rounds (2026-08-31 → 09-03), signed off on round 11. Each rule below is
explained at its edit site; the pins are the `session-strip-*` ast-grep rules
(`scripts/ast-grep/rules/`) and the header unit tests.

## The drag visuals are state until the drop lands
**Invariant:** the twin, the hidden in-flow box and the neighbours' step-aside render off
`dragActive` STATE, cleared only in `releaseVisuals` (the reorder's own render). Never read
`isDragging.current` in render.
**Why:** pointerup flips the ref before `dropResolve` returns; a hand lifting mid-motion
(touchpad, finger) rendered in that gap, snapped the pill home, then jumped it (R10).
**Guard:** ast-grep `session-strip-drag-visuals-are-state`.

## A crossed dot has two images; the swap is at its centre; dots never FLIP
**Invariant:** the flow draws a covered dot at its box and at its mirror one pill-width
across, sizes summing to one; the yield (`DRAG_TUNE.margin = −12`) only swaps which is the
box; the flow runs as a layout effect on every commit that changes `overId`/`settle`; dots
are skipped in the settle's FLIP; only dot-sized pills flow or are veiled.
**Why:** a one-frame race doubled the dot (R9); a FLIP'd dot popped whole under the settling
pill (R10); a closing ex-active pill flowed as a dot drew a ghost of its name.
**Guard:** ast-grep `session-strip-dot-flows-never-touches`, `session-strip-drop-never-glides-dot`.

## The packer packs the room it has; a reserved width is a rendered width
**Invariant:** `stripBudget()` (`use-pill-packing.ts`) subtracts the strip's padding; `packSessions` reserves the
"+N" chip once anything overflows and reports `pillBudget`; `expandedWidth` is exactly
text + tail + chrome; a hover peek opens only into free room, after `PEEK_DWELL_MS`, never
for touch, and never after a drop until the cursor leaves the strip.
**Why:** a squeezed active name made every dot yield 25px too far (R6); a peek widened a
centred row under a drifting hand inside the settle (R8).
**Guard:** `pack-sessions.test.ts`, `pill-metrics.test.ts`, `pill-label-style.test.ts`; ast-grep
`session-strip-packs-real-room`, `session-strip-peek-waits-for-dwell`.

## The All Sessions menu reorders on its OWN drag, not this one
**Invariant:** a menu row's grip (`[data-menu-drag-grip]`) is a native `draggable` and the
list reorders from its `dragover`; `handlePointerDown` returns early for it, and for touch presses on menu rows (a finger swipe belongs to native scrolling, `touch-pan-y`; pills keep `touch-none`). Never widen
that bail beyond these, and never put the attribute on a pill.
**Why:** this path picks its slot from `clientX` against the BAR's rects and ignores Y, so
a vertical list drag could never land — the grip was inert from the day it was drawn until
2026-09-07. Widening the bail would kill the menu's tear-off on Windows/macOS; the
attribute in a pill would silently kill every pill drag.
**Guard:** `SessionStrip.test.tsx` → "All Sessions menu reordering" (incl. "the pill bar carries no grip").

## Verify motion with the sweep, not one drag
**Invariant:** before calling a release change done, run `scripts/ui-review/drag-fuzz.mjs`
(mouse AND touch, `DPR=1.5`, `UNLIMITED=1`, three seeds) and require every release clean
on all five checks. `drag-probe.mjs` is the microscope for one scenario.
**Why:** ten single-drag rounds each fixed a real fault and each missed the next; the sweep
found the one that mattered in its first 60 drags.
**Guard:** none — the sweep is the check (`scripts/ui-review/README.md` → "Drag probe and
drag sweep").

Depth: `docs/archive/specs/2026-08-31-session-strip-and-switch-motion-design.md` (§7.4),
`docs/archive/handoffs/2026-08-31-session-strip-motion-handoff.md` (every round's answer).
