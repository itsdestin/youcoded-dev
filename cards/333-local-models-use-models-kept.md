---
id: 333
title: Local models: use models kept on an external drive or another folder
stage: merged
tags: local-models, settings/local-models, desktop, feature
related: 300, 226, 177
vision: chat.converse.local, yours.model.localsettings
branch: 333-local-models-use-models-kept
created: 2026-12-07
why: Destin keeps his model library on a portable 2 TB drive (models are 30-110 GB each). The app scans one folder, skips links, and shows nothing when the drive is unplugged.
work: session/333-external-drive-models
---
Progress
Done: Shipped in youcoded#815 + youcoded-dev#408/#409; full feature flow, three review rounds, independent final review 'no fixes needed'.
Next: Untested: Windows/macOS paths and volume labels, Android (Gradle blocked by an Alpine busybox pin mismatch r31 vs r32 in app/runtime — needs update-pins.py + a phone test), a hung (not unplugged) drive. Memory-warning wording ('may not fit' reads as 'too big') left as is by Destin: 'good enough for now'.
Blocked: nothing.

Chats
- 2026-12-07 session/333-external-drive-models: chat started
