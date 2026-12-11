---
id: 303
title: Messages between sessions on YouCoded's own engine and on phones
stage: explore
tags: native-harness, sessions, feature
related: 302, 59
branch: 303-messages-between-sessions-on-youcoded
created: 2026-12-04
why: 2026-12-04: Destin asked for full parity for cross-session messaging; only Claude Code desktop sessions can message each other today
---
Progress
Done: Checked 2026-12-04: YouCoded's own engine (src/main/harness) has no cross-session messaging at all — no SendMessage-to-session or ListAgents tool, and it cannot receive Claude Code's peer messages. Phone (Android) sessions run Claude Code with their own --messaging-socket-path folder (session-manager.ts claudeMessagingSocketDir), so they reach only other sessions on the phone, never the computer's.
Next: Decide with Destin what 'parity' means: (a) native sessions can list and message each other and Claude Code sessions (speak Claude Code's socket protocol, or route through the app); (b) the same held / deliver / decline rules and cards; (c) a phone and a computer reaching each other's sessions (likely through the Mesh, card #64). Needs #302's chat design first.
Blocked: nothing.

Chats
