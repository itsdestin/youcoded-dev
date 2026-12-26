---
id: 389
title: Loading a local model should never freeze the computer
stage: planning
tags: local-models, performance, desktop, bug
related: 262, 300, 338, 359
branch: 389-loading-a-local-model-should
finish: On Windows, Mac and Linux, a local model that is too big or needs too much memory is stopped or refused, and the computer stays usable.
created: 2026-12-25
why: Destin 2026-12-24: 'it froze my computer when i tried to load qwen 35 q6'; 'loading a local model should never be able to entirely freeze my pc, even if the model turns out to be too big or it would take too much memory'; 'on all of windows/mac/linux'.
---
Progress
Done: Investigated: which loads skip the memory check, what happened on 2026-12-24, and what Windows, Mac and Linux offer (docs/active/investigations/2026-12-24-local-model-memory-freeze.md).
Next: Design with Destin first: what people see when a model will not fit, is making room, or is stopped. Then a check every load must pass, a watcher, and the engine kept apart from the app.
Blocked: nothing.

Chats
