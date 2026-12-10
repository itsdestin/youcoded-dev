---
id: 300
title: Update the local engine to the best-tested llama.cpp
stage: explore
tags: local-models, performance, desktop
related: 299, 226
vision: chat.converse.local
branch: 300-update-the-local-engine-to
created: 2026-12-04
why: Engine pinned at b10665 since 2026-08-27; a Z13 benchmark (2026-12-04) measured ~2x faster long-prompt reading on b12977. Destin: wait have we not been updating this?
work: session/300-engine-update
---
Progress
Done: nothing yet.
Next: Teach the quant parser NVFP4 and TQ1_0/TQ2_0 file names (found by #334's 480-repo sweep: ~26 NVFP4 and ~55 TQ files are invisible in the download list today) — only once the upgraded engine can load them.
Blocked: nothing.

Chats
- 2026-12-10 session/300-engine-update: chat started
