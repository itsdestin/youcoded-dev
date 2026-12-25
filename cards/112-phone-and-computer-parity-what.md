---
id: 112
title: Phone and computer parity: four gaps left
stage: planning
priority: P2
tags: remote-access, one-core, remote, feature
branch: 112-phone-and-computer-parity-what
roadmap: remote-access: Phone and computer parity: what is still missing after one-c
created: 2026-10-15
summary: Using YouCoded from a phone still lacks some things the computer has: file uploads, the game lobby, and some buttons that lag.
area: Devices & sync
side: both
platform: Phone and web
vision: sync.follow.remote, everywhere.platforms.web
work: session/112-remote-parity, session/112-settings-folder-check, session/112-office-on-phone
---
Progress
Done: Files, browsing the computer, Git, wallpapers, friends, integrations, bug reports and reopening closed chats landed in youcoded#889 (Windows test fix #891). Office editing from a phone, the phone file screen, and press-and-hold selection are merged into session/polish-campaign (youcoded#893, a7a6800fb), not yet in the main app
Next: The assistant's browser from a phone, then voice (needs #115). When polish reaches the main app: bring the Office add-on's session/112-office-on-phone branch (released as v0.1.48) into its main before the next add-on release, and archive the file-screen drawings on the workspace branch of the same name
Blocked: Nothing. Real-device pass still owed: PowerPoint on an iPhone (can freeze on simulated iPhones, older than this work), Office in the installed Android app, signed-in friends, installing an integration, sending a bug report. Known limits: a file deleted or renamed on the computer while a phone has it open cannot be saved from the phone; Discard after 30 s offline may offer the changes again

See also #1: 112's remaining item (a), Android joining the shared phone protocol, is phases A2 to A4 of the Android rebuild in 1.

Chats
- 2026-12-23 session/112-office-on-phone: chat started
- 2026-12-23 session/112-settings-folder-check: chat started
- 2026-12-22 session/112-remote-parity: chat started

From the old roadmap (remote-access › one-core, status confirmed, seen on remote, last checked 2026-09-11)
Phone and computer parity: what is still missing after one-core (youcoded#604), four things. (a) Remote protocol: versioned API and event record delivered; Android joining the same protocol (A2–A4), and documenting the API, remain (blocked; sequence with the Android runtime work). (b) Native sessions work from a phone now. Destin (2026-09-11: "native sessions should work fine in remote access, no? remote access should be identical to the desktop?") still has to decide whether a phone may add or change provider keys. (c) Buttons wait for the computer before changing (Destin: "i [want] all buttons to feel as close to instantaneous as possible"): Stop, permission answer, Close, idle native send and mode chip are now instant; a native send into a busy chat, AskUserQuestion answers and keyboard Esc stop still wait. (d) Still missing over remote: the game lobby stays empty, files cannot be uploaded or edited from a phone, other unopened namespaces — each a one-line switch, Destin's call (report: docs/archive/investigations/2026-09-01-remote-unbridged-channels.md).

From the 2026-10-16 document sweep
- Safe file editing over the phone connection. Source: docs/archive/specs/2026-09-09-remote-access-first-milestone.md
- Owed after the one-core merge: Destin's real-phone pass, and re-recording the Claude Code capture corpus on the current version. Source: docs/active/handoffs/2026-09-24-one-core-START-HERE.md
