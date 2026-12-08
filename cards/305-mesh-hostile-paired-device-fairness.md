---
id: 305
title: Mesh: hostile-paired-device fairness/throughput hardening
stage: explore
tags: mesh, hardening
related: 64
branch: 305-mesh-hostile-paired-device-fairness
finish: From reviews 8-10 and the final review (docs/active/reviews/2026-12-0x-mesh-replicator-*): batched frames so catch-up is ~10x faster than one small chat per second; faster service when many paired devices hold serving places (14 hostile = ~17 min); timed retry and 'not started' wording when a second-version move has no journal after a full disk; freshness limit on the claim used for the 5-minute own-record re-point; clearer status under a relay that replays or renumbers frames; writer says 'waiting for peers to confirm' after a lost push; per-peer rate limit and extra tap for risky approvals when watching (S-14, S-12); relay: member can evict a listed device or drop a chat group; public-relay protections (Y-7, Y-8, Y-2); room re-creation after 90 idle days when the first device was removed; key chat group names with the set secret; format-version items F-12, F-13, F-15.
created: 2026-12-04
why: Deferred from the Mesh build (2026-12-04) so it stops blocking: none of this loses a message or gives a quiet wrong answer. It is about speed, fairness and status wording when a person's own paired devices misbehave, plus catch-up speed.
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
