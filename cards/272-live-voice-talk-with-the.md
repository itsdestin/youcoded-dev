---
id: 272
title: Live voice: talk with the assistant out loud, back and forth
stage: explore
tags: feature, user-interface
related: 267, 145, 117
vision: chat.converse.voice
branch: 272-live-voice-talk-with-the
finish: You can talk to the assistant and hear it answer within about a second, interrupt it mid-sentence, and it works with any model.
created: 2026-11-18
why: Destin 2026-11-18, media-creation deck (#267): asked how true live modes (OpenAI, Gemini) differ from a model plus a voice key and how we'd build live mode 'down the line'; then 'please create a card for live mode as a future follow up'. Context: a relay (speech to text, then the model, then a voice) leaves a few seconds of silence, loses tone and is hard to interrupt; true live models hear and speak directly, reply in under a second and can be cut off, but are less capable, cost more per minute and tie you to one company. Plan sketched in chat: step 1 a fast relay built on what exists (local voice typing for hearing, #267's built-in read-aloud voice for speaking): notice when you stop talking, speak the reply sentence by sentence as it is written, go quiet when you speak; any model, free with the built-in voice. Step 2 optional true live mode for OpenAI or Google keys, connected to the app's own tools. Needs #267's read-aloud voice and sound card first; phone microphone gaps are #117; smaller voice download idea is #145(b). Unverified: whether Claude's own voice mode is a live model or a fast relay; live-model prices.
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats

From the market gap review (2026-12-05)
Comes after read-aloud (G28). Later step: a fully offline loop, nothing leaving the device, as its own project (G31). Also: showing the assistant your camera or screen live (L-3). Source: market gap review, docs/active/design/2026-12-04-market-gap-review/ on branch session/market-gap-review (deck answers 2026-12-05).
