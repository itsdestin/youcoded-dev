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
work: session/338-youcoded-llama, session/338-own-engine
---
Progress
Done: Finding 2026-12-12: the app runs llama.cpp's VULKAN build on AMD by default (ROCm is an opt-in labelled 'usually slower in real use', gpu-detector.ts BACKEND_LABELS); our patches only change the ROCm/CUDA builds, so a straight swap speeds up nobody by default. Older unpinned numbers: patched ROCm beats stock Vulkan on prompt reading (Qwen4 ~1176 vs ~771 t/s d0) but Vulkan writes replies faster at depth (Qwen4 d64k 35.7 vs 27.5). Linux ROCm also needs system ROCm libraries.
Next: Destin to choose: head-to-head patched-ROCm vs stock-Vulkan in app-like conditions first (recommended), then decide whether ROCm becomes the Strix Halo default and whether we build our own ROCm archives
Blocked: nothing.

Chats
- 2026-12-25 session/338-own-engine: chat started
- 2026-12-12 session/338-youcoded-llama: chat started
