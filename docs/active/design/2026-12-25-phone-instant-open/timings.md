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

Setup's own checks finish before the setup screen appears.

## Signed in

| Wait | Runs | Result |
|---|---|---|
| Normal opening, phone's own assistant | 6 | 1483 total: backend start 613, page 598 |
| Reopening onto the computer (Tailscale on) | 7 | 2128 total: backend start 620, page load to local connect about 300, connecting to the computer about 210, drawing the computer's chat about 580 |
| New chat, app settled | 2 | Create to box usable 463-471 |
| New chat, about 3.5 s after launch | 4 | Create to box usable 582-706 |
| First ever chat | 1 | 2.0 s to Claude Code's one-time colour question, then a security note |

First reply arrived 2.3-4.0 s after sending (model and network included).
Not measured: reopening with Tailscale off (code: 15 s connect limit, behind the loading cover), a hot phone.

## After the build (Galaxy Z Flip7, app start to first useful screen)

Old and new installed in turns, 2 rounds of 5 openings each, phone awake and unlocked. New = commit 0d88fe100.

| Opening | Before (median, range) | After (median, range) |
|---|---|---|
| Normal, last chat | 1.49 / 1.52 s (1.41-1.62) | 0.457 / 0.454 s (0.438-0.478) |
| After an update (3 runs) | 1.9 s (earlier run) | 0.456 s (0.445-0.468) |
| Everything unpacked again, last chat shown (3 runs) | 4.1 s for a first launch (earlier run) | 0.461 s (0.460-0.462) |

Unpacking itself: 2.1 s before, about 0.25 s after. The assistant answers about 0.77-0.9 s after a normal opening.

Not valid: the runs of commit 0fac73f02 (1.0-1.3 s). The phone was folded and locked, and Android does not draw an app there.
Still to do on the phone: that commit again, a brand-new first launch, restart with a chat open, Tailscale off and on, forced failures.
