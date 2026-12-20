---
id: 354
title: Sent message bounces between chat and queue, or vanishes for seconds
stage: merged
tags: claude-code-integration, chat-data, sessions, bug
related: 193
branch: 354-sent-message-bounces-between-chat
finish: A Claude Code send goes box → chat and stays; a waiting send goes to the queue and back with no blank gap; independent review clean; Destin approves.
created: 2026-12-13
why: Destin, 2026-12-13 (v1.3.4): when sending a message, it sometimes rubberbands between message box/queue/send; sometimes after sending it disappears entirely for a few seconds before showing up in the queue or sent.
work: session/354-queue-bounce
---
Progress
Done: Built both fixes (steady queue/chat decision; strip row → chat bubble at once); independent review: 6 findings, 4 fixed, 2 noted; verify.sh all green
Next: Destin tries it in a dev window; then merge on his word
Blocked: nothing.

Chats
- 2026-12-13 session/354-queue-bounce: chat started
