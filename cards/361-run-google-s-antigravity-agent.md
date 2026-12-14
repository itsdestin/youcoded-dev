---
id: 361
title: Run Google's Antigravity agent (agy) as a session provider
stage: explore
tags: sessions, native-harness, feature, desktop
related: 326, 63
vision: chat.converse, yours.model.any
branch: 361-run-google-s-antigravity-agent
created: 2026-12-14
why: Destin, 2026-12-13: 'i think i'm primarily interested in pulling in full agy as a separate session provider.' Shape chosen: the agent is Antigravity's and YouCoded draws it, the way it does for Claude Code, over agy's documented ACP or headless interface; never a model backend for YouCoded's own tool loop.
---
Progress
Done: nothing yet.
Next: Map every connection point between agy and YouCoded (spawn, sign-in, send, interrupt, streaming, tool cards, permission asks, model picker, usage, queue, naming, chat search, conversation store, skills/MCP, specialists, background commands, remote/phone, Android, detach, buddy) and recommend ACP vs headless. Terms (antigravity.google/terms clause 6): wrapping the unmodified agy harness in a third-party UI, calling it as a tool, and headless use are allowed; using its OAuth credentials in third-party software, or the harness as a raw model proxy, is not. agy is not installed on Destin's machine — ask before installing it or spending any quota.
Blocked: nothing.

Chats
