---
id: 331
title: Use the AI chip (NPU) for small jobs: speech to text, read aloud, chat naming
stage: explore
tags: local-models, performance, feature
related: 262, 272, 145
vision: chat.converse.local, chat.converse.voice
branch: 331-use-the-ai-chip-npu
created: 2026-12-07
why: Destin: we should at least add a card to optimize various npu chips for like tts/stt, sessions naming, and other small ai tasks in YouCoded for devices like strix and nvidia spark chips that have a decent npu. Measured on the Z13 (Strix Halo, 2026-12-05, FastFlowLM 1.0.14): the NPU gets every quiz answer right but runs 27B at 2-3 tok/s, Inkling 2 Mini ~11.5, Qwen 3.5 9B ~9.5, so it suits small background jobs that run beside a big model on the graphics chip, or on battery; power draw not yet measured. Bench notes: ~/local-ai-lab/results.
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
