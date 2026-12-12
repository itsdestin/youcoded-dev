---
id: 109
title: Make the app open faster
stage: planning
priority: P3
tags: perf, window-chrome, desktop, performance, polish
report: docs/archive/investigations/2026-10-04-performance-gap-review.md
branch: 109-launch-takes-about-1-3
created: 2026-10-15
summary: The app takes about 1.3 seconds to open with a blank window, partly because rarely used screens load up front.
area: Getting started
side: behind
platform: Desktop only
vision: everywhere.platforms.desktop
work: session/perf-hitch-audit
---
Progress
Done: youcoded#807: Linux keychain no longer freezes launch (4.5-50 s). #809: compile cache, desktop usable 887 -> 804 ms. #813: features load on first use and the phone backend opens before its start-up chores; Android (Z Flip7, cool, 10 launches each) usable 1.86 -> 1.53 s. Loading the phone page while the backend starts was tried and dropped (+0.09 s only, delays backend 0.19 s).
Next: Optional, 0.1-0.25 s each, Android: ipc-handlers import ~245 ms and session-manager ~117 ms at backend start; BackendService.onCreate starts ~200 ms after MainActivity.onCreate in 4/5 runs; ~0.25 s of page script after ready. Measurement scripts were scratch-only; method in plan docs/active/plans/2026-11-27-performance-rebuild.md (Launch row). Heat matters: same build ~5.3 s at 50 C.
Blocked: Fresh Android builds fail until youcoded#793 (stale Alpine package lock) lands; it needs a phone test.

Chats
- 2026-12-04 session/perf-hitch-audit: Perf rebuild: hitch audit, lane, launch (plan 2026-11-27-performance-rebuild)

From the old roadmap (perf, status confirmed, seen on desktop, last checked 2026-10-04)
Launch takes about 1.3 s and the single 3.19 MB main script costs roughly 0.31 s of it to evaluate. Settings, Marketplace, chess and the QR code are still inside it rather than loaded on first use, and the window sits blank about 0.45 s. Splitting means a brief first-open pause for those screens

From the 2026-10-16 document sweep
- First paint waits on a `claude auth status` call (3-second cap); check and remove the wait (unverified). Source: docs/archive/investigations/2026-08-26-perf-lab-plan-corrections.md
