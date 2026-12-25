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
Done: Office on a phone: real version on session/112-office-on-phone (draft PR 893, on top of session/polish-campaign). Independent review clean. Word typed, held and saved in real Android Chrome on a simulated phone.
Next: Office on a phone is built and passing on session/112-office-on-phone (draft PR youcoded#893, sits on session/polish-campaign; add-on v0.1.47 released): fresh review, then merge on Destin's word. Then the assistant's browser, then voice (needs #115)
Blocked: Nothing. Real iPhone check owed: PowerPoint, hold a word on a slide and drag the handles (simulated iPhones sometimes stop redrawing just after a fresh start, older than this work). Real-phone pass still owed: Android app, signed-in friends, installing an integration, sending a bug report.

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
