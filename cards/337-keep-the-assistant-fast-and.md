---
id: 337
title: Keep the assistant fast and cheap with many connected services: tool search and code mode
stage: explore
tags: native-harness, tools, cost, skills-mcp
related: 155, 59
vision: chat.harness.tokens
branch: 337-keep-the-assistant-fast-and
created: 2026-12-08
why: Destin, 2026-12-07: wanted an understanding of OpenCode's code mode and how it relates to YouCoded
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats

What this is (2026-12-07 harness review)
Two answers to one problem: every connected tool's description is sent to the model on every request, and a job that touches many items (200 emails, every file in a folder) costs one round trip per item. Both grow as YouCoded connects more of a person's life.
(a) Tool search: send only a short list of tools and let the assistant look up the rest when it needs them. Anthropic's Tool Search Tool reports 72K → 8.7K tokens for 50+ tool-server tools; OpenCode and Hermes both have a tool_search. Research from the Google/Microsoft connections work (docs/active/investigations/2026-09-26-integrations-rebuild/research/02-competitors.md) found small local models collapse once they are offered too many tools, which makes this matter most for local models.
(b) Code mode: the assistant writes one short script that calls its own tools as functions inside a sealed box; only the script's result goes back to the model. Differs from Bash: Bash runs outside the app (it cannot reach connections whose sign-ins live in the app, and the app cannot see what a script does inside); code mode can only call the assistant's tools, each still passing the normal approval checks, and works the same on every device including the phone. Who has it: OpenCode (own interpreter, the main tool surface since v2.2, 2026-10), Pi (QuickJS in WebAssembly, opt-in), Hermes (Python kernel calling tools over a socket), Cloudflare Code Mode, Anthropic programmatic tool calling (37% fewer tokens on research tasks, Anthropic's figure). OpenCode published no numbers.
Risks: the sealed box must really be sealed; approvals inside a script must stay clear to the person; partial failures are not rolled back; small local models write worse scripts.
Suggested first step: an opt-in trial limited to read-only tools and tool connections, measured on cost and finish rate before and after (the harness evaluator; paid runs need Destin's OK).
