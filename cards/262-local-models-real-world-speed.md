---
id: 262
title: Local models: real-world speed and memory testing across models, hardware and settings
stage: explore
tags: local-models, performance, desktop
related: 226
branch: 262-local-models-real-world-speed
created: 2026-11-14
why: Destin, review deck 2026-11-12: default 64k 'plus a comprehensive real-world testing follow-up'. Test many model sizes on different hardware and settings; decide whether the default memory size should be chosen per device. Also re-measure when the engine version is raised: a Strix Halo fork's long-chat reading changes are being offered to the official engine (ggml-org/llama.cpp PR #25494 and others; fork claims +26-34% on Qwen3.6-35B, unverified). Not yet measured: Windows, macOS, Android, faster writing on NVIDIA. Test scripts: scripts/engine-bench/. Numbers so far: youcoded/docs/engine-dependencies.md.
---
Progress
Done: Lab measurements 2026-12-13 (~/local-ai-lab/KNOWLEDGE.md s1, s10): prompt chunk (-ub) on stock Vulkan b13146: ub1024 helps all 5 test models (Qwen4 +8%) and hurts none, ~+0.8 GB; ub2048 Qwen4 +16% but Qwen27B -4% and ~+2 GB. A new AMD prompt kernel in the lab (not in the app's engine) shrinks the ub2048 advantage, so the choice can wait. Multi-chat on Vulkan: no slowdown with 1-4 chats open (0.2 s to first word); the real risk is cache overfill (see #263). NVIDIA: see #359.
Next: Decide the app's -ub (fit-estimator assumes 512) once the engine version that ships is known.
Blocked: nothing.

Chats
