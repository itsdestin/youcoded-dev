---
id: 392
title: Phone app opens instantly; setup choices sit lower on the screen
stage: explore
tags: android, android-only, perf, performance, onboarding, user-interface
related: 1
vision: everywhere.platforms.android
branch: 392-phone-app-opens-instantly-setup
finish: On the phone, first launch goes straight to setup with no waiting screen; the choices sit centre or below; every other start-up wait is timed, reduced at its cause, and what is left runs in the background; a full phone or other real failure is still shown clearly
created: 2026-12-25
why: opening should feel instant: never show 'starting your assistant' or another waiting screen before sign-in/setup on first launch; move the phone setup options down to centre or lower and the title down less; then cut or hide every other start-up wait after fixing its cause
work: session/phone-instant-open
---
Progress
Done: Built, approved by Destin, checked on his phone, and merged into session/polish-campaign (youcoded#901, 94972d624). Not on master or released yet.
Next: Close this card when session/polish-campaign reaches master.
Blocked: nothing.

Chats
- 2026-12-25 session/phone-instant-open: Timing the phone's waits; setup layout deck out for Destin's pick
