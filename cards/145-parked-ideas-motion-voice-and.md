---
id: 145
title: Motion, voice and chat images: five parked ideas
stage: explore
priority: P3
tags: user-interface, feature
branch: 145-parked-ideas-motion-voice-and
created: 2026-10-15
summary: Ideas for later: smoother panel animations, a smaller voice download, and letting the assistant show images in chat.
area: Chat
side: screens
work: followup/right-pane-motion
paused: Destin dropped the panel animations for now
vision: chat.converse.voice
---
Progress
Done: 2026-09-18, the Files and Games panel glide was built (youcoded commit 271f0ab82) and then reverted the same morning (d7ceb4ec6). Nothing is in progress. Panels still open with a pop on master.
Next: not decided. Destin would have to choose whether to re-try the panel motion. Re-trying means a fresh build; the old branch is not the starting point.
Blocked: nothing recorded.

Chats

From the old roadmap (user-interface, status parked, seen on all, last checked 2026-09-01)
Parked ideas: motion, voice and chat images (5 things). (a) Files and Games panels still pop open and shut; Destin 2026-09-18: "add animations for opening the files/games panels so they feel less poppy", then dropped it for now. A full build, never reviewed or seen running, waits on youcoded branch `followup/right-pane-motion`: rebase it and show him in a dev window first. Same follow-up owns other places to animate (menus, dropdowns, tooltips vanish instantly; dialogs, Projects, Resume unsurveyed); (b) fallback to built-in Windows/Mac speech for people skipping the ~650 MB voice download, or smaller Moonshine v2 (106 MB); (c) pressing a shorter-named session re-centres the bar ~6 px in one frame (report: docs/archive/handoffs/2026-08-31-session-strip-motion-handoff.md); (d) let a model show an image in chat on purpose (report: docs/active/investigations/2026-09-01-markdown-image-capability.md); (e) panel-opening transitions feel abrupt (Destin, 2026-07-20), no design pass yet.

From the market gap review (2026-12-05)
Promote the lighter backup voice for slow or older computers to its own item (G30). Source: market gap review, docs/active/design/2026-12-04-market-gap-review/ on branch session/market-gap-review (deck answers 2026-12-05).
