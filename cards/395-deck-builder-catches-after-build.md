---
id: 395
title: Deck builder catches After build faults before Destin submits
stage: explore
tags: dev-workspace, rigs
related: 295, 388
branch: 395-deck-builder-catches-after-build
finish: build refuses a stage-after deck whose check result rows lack "from" (the gate's own row checks, run at build); a page test pins that a deck with every topic answered saves and submits; the page tests have a time limit (they hung 4 h 41 min once).
created: 2026-12-26
why: On #388 the done gate failed only after he had submitted: the check-result rows had no link to the checks he switched on. He had to submit a second time, and that second deck (every topic already answered) could not save at all until page.js was fixed.
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
