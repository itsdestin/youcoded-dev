---
id: 214
title: Rebuild and improve the first-run tour
stage: explore
priority: P3
tags: onboarding, user-interface, polish
branch: 214-rebuild-and-improve-the-first
finish: A tour that points at the right thing on every screen size and platform, uses no raw paths, and survives button renames
created: 2026-11-02
why: Destin, 2026-11-01: the buddy tour is slightly broken/janky on desktop and phone; easy fixes landed with card #213, rebuild later. Known problems: Projects 'Project files' shows the app's own home folder and config files (providers.json) and raw /data/... paths; the bubble sits in fixed corners instead of next to what each stop points at, per screen size; stop wording names buttons and drifts when labels change; touch-screen behaviour; whether the Files stop makes sense for a brand-new user with no files; the backup stop's placement.
---
Progress
Done: nothing yet on the rebuild. The first tour shipped 2026-09-11, and small fixes landed 2026-10-12 and 2026-10-13 (youcoded 871eaff2c, cb151d203, 46a03c314).
Next: plan it, starting with a questions deck.
Blocked: nothing.

Chats

From the market gap review (2026-12-05)
First run should end with you building something of your own (G26). Source: market gap review, docs/active/design/2026-12-04-market-gap-review/ on branch session/market-gap-review (deck answers 2026-12-05).
