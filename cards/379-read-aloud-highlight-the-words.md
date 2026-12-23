---
id: 379
title: Read aloud: highlight the words as they are spoken
stage: explore
tags: feature, user-interface
related: 267
branch: 379-read-aloud-highlight-the-words
created: 2026-12-21
why: how diffiuclt would it be to add some sort of ui/ux to indicate which words are being spoken as the audio plays? ... we can put word highlighting as a follow up
---
Progress
Done: nothing yet.
Next: Design first (drawn options: how the highlight looks, whether the chat follows it). Findings 2026-12-21: sentence highlight is easy (the reading already knows which piece plays and when it starts; the hard part is mapping the spoken plain text back to the drawn markdown). Word highlight: Kitten and cloud voices give no word timings, so estimate within each piece by length; device voices (speechSynthesis) give real word boundary events on most systems. Exact forced alignment rejected: too heavy for weak computers.
Blocked: nothing.

Chats
