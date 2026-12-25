---
status: active
---
# Phone waits, measured 2026-12-25

Galaxy Z Flip7, 30-34 °C, separate "YouCoded Timing" copy of `session/polish-campaign` 3e8e5cc73, not signed in. Medians, ms from process start.

| Wait | Runs | Total | Unpack | Backend start | Page (backend ready to cover gone) |
|---|---|---|---|---|---|
| First launch (data cleared) | 5 | 4106 | 2131 | 768 | 786 |
| Opening after an update | 5 | 1934 | 520 | 513 | 604 |
| Normal opening | 10 | 1363 | none | 624 | 464 |
| Backend restart (from relaunch; a 1 s pause, doubling on repeats, comes first) | 4 | 1406 | none | 881 | 512 |

Setup's own checks finish before the setup screen appears. Not measured yet: starting a chat, reconnecting to a computer, a signed-in normal opening, a hot phone.
