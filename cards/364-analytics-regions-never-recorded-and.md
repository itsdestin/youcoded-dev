---
id: 364
title: Analytics: regions never recorded, and a device seen in two countries counts twice under Where
stage: explore
tags: analytics, backend, dashboard
related: 363
branch: 364-analytics-regions-never-recorded-and
finish: Regions (state/province) are recorded from Cloudflare's request data and show on the Where card; a day's Where list says when one device appears in two places.
created: 2026-12-14
why: its odd that i have 4 regions for only 3 new devices
work: session/364-analytics-regions
---
Progress
Done: Server reads region from Cloudflare's request data (wecoded-marketplace#142, live).
Next: Close once /admin/analytics/regions shows a real region (e.g. US-CA); then the two-countries note on Where.
Blocked: nothing.

Chats
- 2026-12-21 session/364-analytics-regions: chat started
