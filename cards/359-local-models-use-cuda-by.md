---
id: 359
title: Local models: use CUDA by default on NVIDIA (Windows), with more memory headroom
stage: explore
tags: local-models, performance, desktop
related: 262, 300
branch: 359-local-models-use-cuda-by
created: 2026-12-13
why: Lab, 2026-12-13 (~/local-ai-lab/investigation/nvidia-cuda-vs-vk/NOTES.md), RTX 4070 SUPER, Linux, b13146, same flags: CUDA vs today's Vulkan default: Qwen4-35B (experts partly on CPU) prompt +29-38%, replies +38%; Qwen3.5-9B prompt +20-23%, replies +3%. Caveats: CUDA ran out of video memory at 16k depth with the layout the fit tool picks (2 of 3 runs crashed) while Vulkan survived, so the fit estimate needs a bigger margin for CUDA; measured with CUDA 13.4 on Linux, the app's Windows asset is CUDA 12.4 (test once on Windows); part of the Qwen4 gain may be CPU-side; clocks not pinned. Linux would need our own CUDA build (~7 min build, users need ~600 MB of NVIDIA libraries), so Windows first.
---
Progress
Done: Checked 2026-12-14: the 'suggest CUDA' tip Destin chose ALREADY EXISTS. On Windows + NVIDIA the engine card shows 'Faster engine for your NVIDIA chip - CUDA (NVIDIA) is usually much faster than Vulkan' with a 'Switch to CUDA (faster on NVIDIA)' button (gpu-detector.ts backendOptions, EngineCard.tsx backendOptionRow, pinned by tests/local-engine-fields-rendered.test.tsx:231). So his Q-1 answer means: change nothing about the default or the tip. The deck wrongly described this as a button nobody is nudged toward.
Next: Only the CUDA memory margin remains (his Q-2 answer). Backend only, no new screen. Needs: check the engine's --fit-target works in models.ini router mode on a dev instance; then measure the margin on a real Windows CUDA 12.4 engine (needs a Windows NVIDIA PC) before shipping.
Blocked: nothing.

Chats
