---
id: 350
title: Tell every session when master's Windows or Mac tests are red
stage: explore
tags: dev-workspace, ci
branch: 350-tell-every-session-when-master
created: 2026-12-11
why: RECURRED: master Desktop CI was red on Windows from at least 2026-12-08 to 12-10 (six Windows-only test failures) and nobody noticed until a hygiene session dispatched full CI; the same happened 09-10 to 09-16. PRs run Linux only, so Windows breaks show only after merge, and scripts/ci-health.mjs only helps a session that thinks to run it. Proposal: the session-start report prints one line when master's newest Desktop CI run failed, naming the failing OS and tests (cached, with a short timeout so startup stays fast).
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
