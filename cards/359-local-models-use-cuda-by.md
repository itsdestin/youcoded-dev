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
Done: Tested 2026-12-14 on a throwaway engine copy (own port and temp folder; the live app was not touched): the engine's spare-memory setting 'fit-target' works from the models.ini [*] section in router mode: the router hands it to the model process (--fit-target 90000 seen in the child's arguments), and the engine's fit tool changes its layout when it is raised (Qwen4 at 32k context on this 116 GB machine: margin 1,024 MiB keeps every layer on the graphics chip, 112,000 MiB moves the experts of layers 5-40 to the processor). Default margin is 1,024 MiB. The app never writes fit-target today and does not list it as a reserved option.
Next: Still needed: the right CUDA margin, measured on a real Windows CUDA 12.4 engine (needs a Windows NVIDIA PC). Lab hint only: the crash happened at the layout where 26 layers' experts were on the processor, and 28 was stable, which is a few GB on a 12 GB card, not a guess at the number. Then write it into the preset only when the engine is CUDA (model-presets.ts), with a test. Backend only, no new screen.
Blocked: nothing.

Chats
