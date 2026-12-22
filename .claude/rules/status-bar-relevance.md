---
paths:
  - "**/desktop/src/renderer/components/StatusBar.tsx"
  - "**/desktop/src/renderer/components/UsageCard.tsx"
  - "**/desktop/src/renderer/state/status-widgets.ts"
  - "**/desktop/src/renderer/state/session-totals.ts"
  - "**/desktop/src/renderer/state/usage-snapshot.ts"
  - "**/desktop/src/main/harness/pricing.ts"
last_verified: 2026-12-21
verify:
  - path: youcoded/desktop/src/renderer/state/status-widgets.ts
    contains: "anyUnpriced"
  - path: youcoded/desktop/src/renderer/state/session-totals.ts
    contains: "anyFree"
  - path: youcoded/desktop/src/main/harness/pricing.ts
    contains: "isFreePricing"
  - path: youcoded/desktop/src/main/harness/pricing.ts
    contains: "preferredCostUsd"
  - test: youcoded/desktop/tests/status-widgets.test.ts
  - test: youcoded/desktop/tests/session-totals.test.ts
  - test: youcoded/desktop/tests/statusbar-session-relevance.test.tsx
  - test: youcoded/desktop/tests/statusbar-widget-menu.test.tsx
  - test: youcoded/desktop/tests/usage-snapshot.test.ts
  - test: youcoded/desktop/tests/provider-cost-check.test.ts
  - test: youcoded/desktop/tests/statusline-context-remaining.test.ts
  - test: youcoded/desktop/tests/context-gauge-after-rewrite.test.ts
  - test: youcoded/desktop/tests/abandoned-turn-usage.test.ts
  - test: youcoded/desktop/tests/native-context-occupancy.test.ts
---

# Status-bar numbers say what they count

Depth: `docs/archive/specs/2026-08-25-status-bar-session-relevance-design.md`; known gaps: cards tagged `native-harness`.

- **A chip with no value renders nothing**, never `--` or a made-up `0`. A native zero is hidden; a Claude Code statusline zero shows (cold cache). Guard: `statusbar-session-relevance.test.tsx`.
- **The menu gate is the chip's own render condition** (`widgetUnavailableReason`): chip drawn implies a live switch. Guard: `statusbar-widget-menu.test.tsx`.
- **A reason string is true or absent:** none for `git-branch` or a session that has measured nothing. Guard: `status-widgets.test.ts`.
- **Totals include specialists; free, unpriced and absent differ.** Only `addUsage` sets `anyUnpriced`, requiring `u.free !== true`; `anyFree` is a latch so no-op updates keep object identity. Guard: `session-totals.test.ts` plus the render test.
- **Context is REMAINING everywhere** (`statusline.sh`, `contextPct`). `utilizationColor` (high is bad) and `contextRemainingColor` (high is good) are opposite on purpose. A Claude Code chat measures against its auto-compact size, not `context_window_size`. Guards: `statusline-context-remaining`, `claude-auto-compact`.
- **`/compact` and `/clear` run no turn:** `reprojectContextUsed` subtracts the estimate of what was removed from the last MEASURED reading; a completed turn clears `contextUsedAfter`. Guards: `native-context-occupancy`, `context-gauge-after-rewrite`.
- **Tokens are also spent outside completed turns:** summaries, abandoned turns, specialist compactions, stopped specialists and replayed `subagent-usage` all reach `addTurnUsage`, deduped on event uuid. Guards: `abandoned-turn-usage`, `subagent-usage-event`.
- **Cached reads AND writes leave the prompt before their own rate applies** (`costForUsage`). Guard: `harness-pricing.test.ts`.
- **Show the provider's reported cost when there is one** (`preferredCostUsd`); a missing figure is absent, never `0`. Guard: `provider-cost-check.test.ts`.
