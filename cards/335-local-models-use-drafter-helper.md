---
id: 335
title: Local models: use drafter helper files to make big models answer faster
stage: explore
tags: local-models, performance, desktop
related: 334, 300
branch: 335-local-models-use-drafter-helper
created: 2026-12-07
why: Destin asked whether using a model's separate drafter (MTP) file was underway anywhere; it is not. #334 only stops offering them as fake small versions.
---
Progress
Done: Checked 2026-12-13: no separate drafter file is needed for Qwen4; #358 (the real gap) is fixed on its branch.
Next: Plan it. Lab note (Strix Halo benchmarks session, Dec 2026): the Inkling DFlash2 drafter file tested there was broken (would not work as a drafter), so check each drafter file actually works before offering it. Engine is now b13146 (#300); dense and mixture-of-experts models already use their built-in MTP heads.
Blocked: nothing.

Chats
