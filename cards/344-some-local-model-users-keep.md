---
id: 344
title: Some local-model users keep context compression on without having chosen it
stage: explore
tags: local-models, settings/local-models, desktop
related: 300
branch: 344-some-local-model-users-keep
finish: Decided: leave as is, or reset once to off
created: 2026-12-11
why: From #300 review: before b13146 the app saved both speed switches whenever one was changed, so anyone who only touched Speculative decoding has 'compress context memory' stored as on. It is now off by default because it slows long chats. Destin agreed to record it, no change for now: the app cannot tell those users from ones who chose it, and the switch is visible in Settings. Option if it matters later: a one-time reset to off.
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
