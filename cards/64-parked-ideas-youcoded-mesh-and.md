---
id: 64
title: Ideas: YouCoded Mesh and Cloud
stage: explore
work: session/mesh-sync-design, session/64-mesh-sync-build
priority: P3
tags: native-harness, sessions, feature
needs: 61
branch: 64-parked-ideas-youcoded-mesh-and
created: 2026-10-15
summary: Let your devices share requests and scheduled jobs automatically, with an optional paid cloud fallback when all are offline.
area: Devices & sync
side: both
vision: sync.mesh.handoff, sync.mesh.cloud, agents.background.device
---
Progress
Done: Design interview with Destin on how chats follow you across devices, 2026-11-06 to 2026-11-09. Three question decks (rounds 1 and 2 answered; round 3 saved, not yet submitted), a written explainer, and a draft spec. No app code changed. Record: branch session/mesh-sync-design (youcoded-dev, pushed), folder docs/active/design/2026-11-07-mesh-sync/README.md.
Next: Antigravity chats (session/agy-provider-mapping, card #361) ship kept on the computer they were made on: Destin 18 Dec 'we will have mesh fix this later'. Mesh should sync and resume them, plus their names, tags and folders (youcoded/docs/antigravity.md).
Blocked: Automatic device choice for scheduled jobs may depend on card 61 (Agents & Automations). Not confirmed in the spec.

See also #119: Reaching your computer through a YouCoded account without Tailscale (119) is part of the same long-term Mesh and Cloud idea as 64.

Known bug in the current (old) sync, to be aware of — NOT being fixed now (Destin, 2026-12-18)
Synced copies of native (YouCoded engine) chats usually miss the end of the conversation, typically the last answer. Measured 2026-12-16 on the z13: 411 of 442 native chats' copies in ~/YouCoded/Personal/Conversations/native/transcripts are an exact but shorter prefix of the live file in ~/.youcoded/sessions (Claude Code chats: 3 of 1,454). Cause, read in code at youcoded 1c660e813: conversations/service.ts copies on 'turn-complete' (mirrorIn), but native-session-host.ts forwards that event BEFORE its async append chain writes the final lines, so the copy reads the file too early; the 30-minute catch-up sweep (reconcile) covers Claude Code chats only. A live handoff (flushSessionToSpace) waits and copies again, so it is not affected; opening such a chat on another device without a handoff shows it without its ending. The mesh rebuild should not inherit this: copy after the write is confirmed, and repair existing short copies once. Detail: youcoded-dev branch session/review-southpark-truncation, docs/archive/specs/2026-12-16-native-thinking-and-cutoffs-proposal.md (step 0).

Chats
- 2026-12-26 session/64-mesh-sync-build: chat started
- 2026-12-21 session/64-mesh-sync-build: When Mesh catches up with master: backup fixes (youcoded#878) landed 2026-12-21. Its Android message 'GitHub backups are no longer supported' becomes wrong once Mesh gives Android a working GitHub backup, so reword or retire it then.
- 2026-12-12 session/64-mesh-sync-build: chat started
- 2026-11-14 session/64-mesh-sync-build: chat started

From the old roadmap (native-harness › sessions, status parked, seen on all, last checked 2026-09-08)
Parked ideas: YouCoded Mesh and Cloud — 2 things (v1.4, not a release promise). (a) "YouCoded Mesh" (Destin, 2026-09-08) picks a suitable device of yours for remote requests and scheduled duties without you managing which one; needs suitability, permissions and no duplicate runs designed. (b) "YouCoded Cloud" runs an automation when none of your devices is online, as an optional, possibly paid fallback after Mesh; needs consent, spending limits and privacy designed.

Updated on the old roadmap after the move (master, merged in 2026-10-16)
Parked ideas: YouCoded Mesh and Cloud — 2 things (v1.4, not a release promise).
(a) "YouCoded Mesh" (Destin, 2026-09-08) picks a suitable device of yours for remote requests
and scheduled duties without you managing which one; needs suitability, permissions and no
duplicate runs designed.
(b) "YouCoded Cloud" runs an automation when none of your devices is online, as an optional,
possibly paid fallback after Mesh; needs consent, spending limits and privacy designed.
`all` `parked` `P3` `checked 2026-09-08` `v1.4`

