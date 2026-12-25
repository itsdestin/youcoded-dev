---
id: 390
title: Test copies: reuse the Office add-on and Electron another workspace already has
stage: explore
tags: dev-workspace, desktop
branch: 390-test-copies-reuse-the-office
finish: The first launch from a new workspace starts without downloading files that are already on this computer.
created: 2026-12-25
why: 2026-12-24: a new workspace's first run-dev launch sat downloading office-addon (pin in desktop/office-pin.json, scripts/fetch-office.mjs) and then node_modules/electron/dist; copying both from a workspace with the same versions fixed it. workspace-start already hard-links node_modules, but the source had no electron/dist.
---
Progress
Done: Hit again 2026-12-25 (session/resume-freeze): after fill-missing-deps.mjs --fresh there was no node_modules/electron/dist, so scripts/shoot/office-editor.mjs gave up at 30 s while office-workbench-server.mjs downloaded Electron (31 s), and verify.sh --final failed twice. Starting the server once by hand fixed it. Nothing built.
Next: plan it.
Blocked: nothing.

Chats
