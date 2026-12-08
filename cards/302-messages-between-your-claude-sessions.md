---
id: 302
title: Messages between your Claude sessions: show them in chat, use real session names, report delivery
stage: explore
tags: claude-code-integration, chat, sessions, feature
related: 281
branch: 302-messages-between-your-claude-sessions
created: 2026-12-04
why: 2026-12-04: Destin: "youcoded doesn't really know how to handle ... cross-session messaging at all" (screenshot of a held message waiting in terminal view)
work: session/cc-workflows-messaging
---
Progress
Done: Destin's answers 2026-12-05: keep incoming messages HIDDEN for now (bigger redesign is its own card); show YouCoded session titles, not 'youcoded-dev-eb'; held messages ask by default, plus a YouCoded setting for crossSessionInbound; the sender's card shows delivery (held / delivered / declined / expired — Claude Code sends '[Cross-session delivery notice]' lines, seen live 2026-12-05).
Next: Build: session titles, the delivery state on the sender's card, the crossSessionInbound setting. Incoming messages in chat moved to the multi-sender card.
Blocked: nothing.

Chats
- 2026-12-04 session/cc-workflows-messaging: held-message card, session wording; design deck for incoming messages
