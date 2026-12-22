---
id: 380
title: Rebuild the permission checker for YouCoded's own chats, with a smarter Full auto
stage: explore
tags: security, native-harness, permissions
related: 320, 321, 66, 71
vision: chat.steer.permissions
branch: 380-rebuild-the-permission-checker-for
created: 2026-12-21
why: Destin, 2026-12-21: i kinda want to completely rebuild our permissions classifiers for native sessions anyway. i want to make our full auto mode much smarter and closer to something like claude code's auto mode or other similar alternatives from opencode/hermes/pi/etc. want to simplify as much as possible and make our auto classifier better reflect industry standards.
---
Progress
Done: Investigated in the 2026-12-21 codebase review: nine separate readers of command text that disagree with each other, and protected-path lists written three or four times that have drifted. One good command reader already exists (shell-words.ts) and could replace most of them.
Next: Compare how Claude Code's auto mode, OpenCode, Hermes and Pi decide, then plan one simpler checker. Evidence is on Destin's Z13 in Documents/youcoded-slimdown-2026-12-21/: permission-checker-findings.md, and windows-hidden-command-gaps.md (what the Windows checks read since youcoded#884 and what they still miss). Both kept out of this public repo.
Blocked: nothing.

Chats
