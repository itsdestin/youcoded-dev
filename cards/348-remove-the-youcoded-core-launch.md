---
id: 348
title: Remove the youcoded-core launch cleanup once 1.2.x installs are gone
stage: explore
tags: dev-workspace, housekeeping
branch: 348-remove-the-youcoded-core-launch
created: 2026-12-11
why: youcoded-core retirement finished in the app 2026-12-10; the only code left is legacy-cleanup.ts and the hook-reconciler's legacy roots, which tidy up old 1.2.x installs at launch, plus the themes' source value 'youcoded-core' that live registries still use. Remove when telemetry or release age shows no 1.2.x installs; desktop/tests/no-youcoded-core-guard.test.ts pins the remaining mentions and must shrink with it. Plan: docs/archive/plans/2026-04-21-deprecate-youcoded-core.md.
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
