---
id: 383
title: Switching a chat between a cloud and a local model leaves its notification instruction behind
stage: explore
tags: native-runtime, bug
related: 232
branch: 383-switching-a-chat-between-a
finish: After switching models mid-chat, the assistant is told about notifying you only when it can, with no new chat needed.
created: 2026-12-22
why: Found in the last review of #232 (youcoded#883). The tool follows the switch; the sentence in the starting instructions does not. Local to cloud: it may never write its own words on the light (Response ready still shows). Cloud to local: it is told to use a tool it does not have. native-session-host.ts canNotify at start; setBinding does not rebuild it.
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
