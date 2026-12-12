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
work: session/338-youcoded-llama
---
Progress
Done: All knowledge for the patched llama.cpp (branch, PRs, decisions, test infra, results, backlog) is in private repo itsdestin/supadupallama — start at its README.md
Next: Wire the patched build into the app's llama.cpp packaging (reapply.sh on each upstream bump, fall back to stock if any patch fails); optional full-clock re-measure
Blocked: nothing.

Chats
- 2026-12-12 session/338-youcoded-llama: chat started
