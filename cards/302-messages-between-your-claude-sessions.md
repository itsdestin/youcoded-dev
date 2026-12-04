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
Done: Branch session/cc-workflows-messaging (youcoded): the 'Held message from another session' pop-up is now a card in chat with Deny / Deliver (was invisible; the session silently waited); a message Claude sends to another session reads 'Sent a message to the session X' (was 'a note to a helper'); ListAgents reads 'Looked up your other sessions'. Reproduced live with a throwaway Claude Code 2.1.336 session; real capture in tests/fixtures/popup-corpus/held-peer-message.json. Shapes in youcoded/docs/cc-dependencies.md 'Cross-session messages and Workflow cards'.
Next: Design deck (Destin chose design-first): (1) show INCOMING messages in chat — today every one is hidden (Claude Code marks them isMeta with origin.kind 'peer', or queues them as a queued_command attachment), so Claude seems to reply to nothing; (2) name sessions by their YouCoded titles, not Claude Code's 'youcoded-dev-eb' (map the sender's verified pid / cc-socks/<pid>.sock to the app's own session); (3) the sender's card shows delivery: held by the other session / delivered after approval / declined / expired (Claude Code writes system 'informational' lines for each); (4) a setting for Claude Code's crossSessionInbound (accept / ask / refuse) instead of the hidden /config path; (5) the [Cross-session idle notice] from notify_when_idle; (6) subagent hand-backs that arrive as peer messages (origin.kind peer, handback true).
Blocked: nothing.

Chats
- 2026-12-04 session/cc-workflows-messaging: held-message card, session wording; design deck for incoming messages
