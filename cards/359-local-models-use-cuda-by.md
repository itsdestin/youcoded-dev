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
Done: Measured 2026-12-14 on the lab's NVIDIA desktop (RTX 4070 SUPER 12 GB, Linux, driver CUDA 13.4) with the OFFICIAL upstream b13146 Linux CUDA 12.8 engine (the lab had used its own CUDA 13.4 build). NO out-of-memory crash anywhere: (a) app-shaped server runs (--spec-default, MTP, --fit-target) on Qwen4-35B, 64k context, margins 1,024 and 2,048 MiB, 3 rounds each, prompts up to 43k tokens: all 30 requests fine; (b) same at 32k context, prompts up to 23.7k tokens, 6 runs fine; (c) the lab's exact crash test (llama-bench, --n-cpu-moe 26 and 28, 16k depth, 3 rounds each): 6 of 6 fine, 878 and 827 tokens/s. The engine's own layout at the default margin keeps about 1.1 GB of video memory free at peak (11,153 of 12,282 MiB). Margin cost: 1,024 MiB puts 28 layers' experts on the processor, 2,048 puts 31 (about 6% slower reading per 2 layers moved, from the 26 vs 28 runs). Conclusion: the lab crash does not reproduce with the official CUDA 12.8 engine, so it was probably specific to the lab's own build; Windows CUDA 12.4 still untested.
Next: Ask Destin whether to drop the bigger-margin work (no evidence it is needed) or keep it as a Windows-only check. Desktop left awake with ~830 MB of engine files in ~/cuda-vs-vk/cuda128 and results in ~/cuda-vs-vk/margin.
Blocked: nothing.

Chats
