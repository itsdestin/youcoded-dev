---
id: 326
title: YouCoded engine: use other companies' agents, and better web search without a key
stage: explore
tags: native-harness, feature
vision: chat.steer.websearch
branch: 326-youcoded-engine-use-other-companies
created: 2026-12-05
why: L-4-2
---
Progress
Done: nothing yet.
Next: plan it. Source: market gap review, docs/archive/design/2026-12-04-market-gap-review/ (deck answers 2026-12-05). Destin, 2026-12-13: the mechanism is the Agent Client Protocol (ACP, agentclientprotocol.com) — one client in YouCoded could host any agent that speaks it (Antigravity CLI `agy acp`, Gemini CLI, Codex via codex-acp, Claude Code via claude-agent-acp; open-source agents such as pi, Hermes and OpenCode to be checked one by one). The September position against a general ACP seam still stands where a vendor has its own richer interface (Codex app-server). Antigravity is tracked as its own item, #361.
Blocked: nothing.

2026-12-13: Agent Client Protocol named as the way to use other companies' agents (Destin). Each vendor's terms decide what is allowed: Google's Antigravity terms permit wrapping the unmodified `agy` harness in a third-party UI (ACP named) and headless use, and forbid using its credentials in third-party software or the harness as a raw model proxy (antigravity.google/terms, clause 6).

Chats
