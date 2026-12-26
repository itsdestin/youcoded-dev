---
id: 338
title: Our own AMD engine patches on top of llama.cpp, re-applied automatically when llama.cpp updates
stage: explore
tags: local-models, performance, desktop
related: 300, 301
vision: chat.converse.local
branch: 338-our-own-amd-engine-patches
created: 2026-12-08
why: Destin: would it make sense to start using our own fork of llama.cpp in youcoded? maybe create some automations to automatically update/repatch it when mainline llama updates? ... this can be a follow-up that we explore more after we've actually finished building/testing/etc all engine fixes. Proposed shape (2026-12-07): a short patch list applied to newest llama.cpp, AMD RDNA3/3.5 builds only, other chips stay on stock llama.cpp, fall back to stock if a patch stops applying, shrink as fixes merge upstream; speed checks need a real AMD machine. Patches and measurements: ~/local-ai-lab/investigation (branch rdna35-opt in ~/local-ai-lab/src/lcpp-opt). Start only after the engine-fix testing finishes.
work: session/338-youcoded-llama, session/338-own-engine, session/338-engine-by-chip
---
Progress
Done: Our engine is in the app (youcoded#898, merged 2026-12-25, not released yet): Strix Halo on Linux gets yc-strix-halo-1, everyone else the standard one, silent fallback. Qwen4 writes 10-16% faster than b13146 and uses about 1 GB less graphics memory. First Vulkan submission posted by Destin 2026-12-25: https://github.com/ggml-org/llama.cpp/pull/35907. Start here: ~/local-ai-lab/README.md, Where things stand.
Next: See llama.cpp #35907 through review. Then the next submission in the lab's queue, on Destin's word. Not built: moving our engine to newer llama.cpp automatically.
Blocked: nothing (waiting on llama.cpp reviewers)

Chats
- 2026-12-25 session/338-engine-by-chip: chat started
- 2026-12-25 session/338-own-engine: chat started
- 2026-12-12 session/338-youcoded-llama: chat started
