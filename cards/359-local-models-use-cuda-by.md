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
Done: Doc drift found at wrap-up 2026-12-14: youcoded/docs/engine-dependencies.md:498-502 (and comments in engine-acquisition.ts:293-297, engine-acquisition.test.ts:402) still say the Windows CUDA switch is 238 MB + 373 MB = 611 MB; the b13146 release lists the engine zip at 360 MB (cudart 373 MB), about 733 MB. Not yet corrected. Decision 2026-12-14: no bigger-margin work (see the desktop result above); the 'suggest CUDA' tip already exists.
Next: Correct the sizes in those three places (small app-repo PR) if the download size is ever shown to users; otherwise leave open as the home for a Windows CUDA 12.4 check.
Blocked: nothing.

Chats
