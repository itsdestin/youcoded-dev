---
id: 347
title: Downloads: notice a stalled download, and route engine downloads through the supervisor
stage: explore
tags: local-models, desktop
related: 45
branch: 347-downloads-notice-a-stalled-download
created: 2026-12-11
why: Left out of the shared-downloader work (#45, 2026-12-10) on purpose: no timeout/stall detection (a download that stops receiving bytes waits forever), and D12 (engine manager's direct calls through the supervisor's tracked path) was dropped because tracked requests would stop the engine ever going idle. Needs a design for what the user sees on a stall.
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
