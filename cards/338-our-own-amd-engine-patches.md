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
Done: Our engine tried in a test copy (long file 34 s to 20 s with Qwen4). Published as prerelease yc-strix-halo-1. App picks it on Strix Halo Linux and falls back to the standard engine: draft PR youcoded#898.
Next: Real test of the published file and the fallback, guess-ahead and memory comparison, independent review, final checks, then Destin tries it. Biggest llama.cpp speed-up (mmid-rows) needs its tests rerun, then a walkthrough. All in docs/active/handoffs/2026-12-24-engine-by-chip.md on session/338-engine-by-chip.
Blocked: The models drive dropped out on 2026-12-24 and needs replugging.

Chats
- 2026-12-25 session/338-engine-by-chip: chat started
- 2026-12-25 session/338-own-engine: chat started
- 2026-12-12 session/338-youcoded-llama: chat started
