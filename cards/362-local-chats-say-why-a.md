---
id: 362
title: Local chats: say why a reply is slow when the app has to re-read a whole chat
stage: explore
tags: local-models, native-harness, desktop, performance
related: 263
branch: 362-local-chats-say-why-a
created: 2026-12-14
why: Destin 2026-12-14: with several long local chats the shared memory can overfill and the engine forgets one chat, so its next reply re-reads everything (18-20 s instead of 0.2 s; lab ~/local-ai-lab/investigation/app-shape/NOTES.md). He chose a notice for now, with saving chats to disk (#263) as the thorough fix later. The app already shows 'Reading your prompt - 37% of 14,000 tokens' live (ThinkingIndicator.prefillLabel); the engine also reports how much came from memory (cache), so a follow-up that has to re-read nearly all of a long chat can be told apart. The reason is NOT always full memory (a break, an engine restart, an edited earlier message look the same), so the words must not claim a cause the app cannot know.
paused: Destin 2026-12-14: skip for now; wait for the real fix (#263, save chats to disk).
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
