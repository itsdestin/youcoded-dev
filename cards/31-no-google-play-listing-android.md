---
id: 31
title: Public launch: company paperwork and the Google Play listing
stage: planning
priority: P1
tags: dev-workspace, release, android, operations, housekeeping
report: docs/active/handoffs/2026-10-20-product-formalization-status.md
branch: 31-no-google-play-listing-android
roadmap: dev-workspace: No Google Play listing — Android installs only from a GitHub
created: 2026-10-15
summary: Public launch: the company paperwork and trademark, then a Google Play listing (Google requires a verified developer from 2027).
area: Release & business
platform: Android only
vision: everywhere.added.play, together.added.legal
work: session/31-google-play
---
Progress
Done: Everything for Google Play is built and final-checked on session/31-google-play (youcoded#910, wecoded-marketplace#150); store words, form answers, pictures and Destin's steps in docs/active/design/2026-12-26-google-play-listing on that branch.
Next: Destin: open the Play account, answer the deck, try the test copy on a phone. Then merge the marketplace server first, then the app; release; upload.
Blocked: Destin's Play account and phone test. Also: online beta builds refuse to number themselves because old GitHub build history is gone (scripts/beta-version.mjs).

See also #1: The Android rebuild in 1 aims at a Google Play listing; 31 is the Play account and store paperwork that listing needs.

Chats
- 2026-12-27 session/31-google-play: chat started

From the old roadmap (dev-workspace › release, status parked, seen on android, last checked 2026-10-01)
No Google Play listing — Android installs only from a GitHub APK, and from 2027 Google requires a verified developer even for sideloads. The LLC's D-U-N-S number arrived 2026-09-10, so this is unblocked: next the Play developer account in the LLC's name, then the bundle upload, data-safety form, content rating and account-deletion link. Destin 2026-10-01: "google play isnt priority" — Apple and Windows signing first (reverses 2026-09-10's deck Q-3) Destin 2026-10-05 triage (roadmap-triage-2026-10-05#2): "1.3.2+. not a current priority just yet"

Merged in #78 "Launch paperwork: company and trademark"
Progress
Done: nothing recorded.
Next: not decided.
Blocked: nothing recorded.

Chats

From the old roadmap (operations, status in-flight, seen on n/a, last checked 2026-09-16)
Public launch paperwork for 1.3.1: the LLC behind every account and a trademark filing. Signed installers and the Play listing are dev-workspace → release items. Done by 2026-09-03: youcoded.ai (site, API, email), the Anthropic-token fix, Android to MIT, the LLC (Destin's Adventures, LLC), EIN, DMCA agent, legal pages. D-U-N-S arrived 2026-09-10; in the mail: trade name. The report's "Status" block is the current state; Destin's values are in the brain.

From the 2026-10-16 document sweep
- Move Stripe and Buy Me a Coffee to the company, and roll the Cloudflare token. Source: docs/archive/investigations/2026-09-03-formalization-costs-and-risks.md
