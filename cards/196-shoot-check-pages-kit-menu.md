---
id: 196
title: shoot --check: Pages kit menu-open screen still times out under machine load
stage: explore
work: session/android-ux-test
priority: P3
tags: dev-workspace, testing
branch: 196-shoot-check-pages-kit-menu
created: 2026-10-23
why: RECURRED 2026-10-22: scripts/shoot/shoot.mjs waits for focus in the page iframe before the Escape check; raised 10 s -> 30 s today and still failed once at load ~20 in the queue-delivery session (passes alone in 2.6 s). The menu opens on the frame's own load event (fixtures/kit-pieces-page.ts); a raised budget twice is a treadmill — needs a signal the page itself sends.
---
Progress
Done: RECURRED 2026-12-19 (session 89 merge prep): page-kit-pieces#menu-open not taken at load ~170 (765/766); passed alone 3 times
Next: Close as fixed, or keep as a watch item. If it ever recurs, session/android-ux-test adds a way to slow the page on purpose to reproduce it.
Blocked: nothing.

Chats
