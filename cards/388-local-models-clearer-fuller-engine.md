---
id: 388
title: Local models: clearer, fuller engine and model settings without typing raw flags
stage: planning
tags: local-models, settings/local-models, desktop, user-interface, feature
related: 262, 338, 345, 177, 344
vision: chat.converse.local
branch: 388-local-models-clearer-fuller-engine
created: 2026-12-24
why: Destin, 2026-12-24: a much cleaner, more complete UI for the local engine and local model settings. People and power users should be able to change the llama.cpp settings they'd actually want to play with, without typing raw flags. Simple by default, each setting says what you'd notice, clear engine-wide vs per-model, reset and changed marks, a plain notice and undo when a setting stops a model loading; consider before/after speed compare and measured presets. Design first, one growing deck.
work: session/388-local-engine-settings
---
Progress
Done: Built and merged (youcoded#902). Destin went through After build changing nothing; wording is fine as built, no wording pass. Phone access to the four new calls approved on the deck.
Next: Testing space is #391. Not tested on a real model: guess-ahead distance, expert layers; and a real phone.
Blocked: nothing.

Chats
- 2026-12-24 session/388-local-engine-settings: chat started
