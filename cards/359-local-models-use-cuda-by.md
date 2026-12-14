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
Done: Destin's answers 2026-12-14 (deck local-engine-cuda-and-cache): Q-1 keep Vulkan as the default and only SUGGEST CUDA to NVIDIA/Windows users (a tip on the engine card, with a plain faster line); no default change. Q-2 a bigger spare-memory margin for CUDA only (Vulkan untouched).
Next: Design the engine-card tip as a drawn screen for his approval (copy last); verify the engine's own memory-margin setting works in router mode; measure the margin on a real Windows CUDA 12.4 engine before release. Nothing built yet.
Blocked: nothing.

Chats
