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

Commit 0fac73f02 (all review fixes), same phone, awake and unlocked:

| What | Before | After |
|---|---|---|
| Normal opening onto the last chat (6 runs) | 1.5 s | 0.452 s (0.430-0.492) |
| Brand-new install to setup (3 runs) | 4.1 s | 0.666 s (0.648-0.676) |
| Opening onto the desktop's chat (5 runs) | 2.1 s | 0.492 s (0.449-0.497) |
| Tailscale off, app was in the background: notice | 15 s limit in code | 0.16 s |
| Tailscale off, app had been closed: notice | 15 s limit in code | 0.52 s |
| Tailscale back on: reconnected by itself | not timed | 5.7 s |

Filmed: no visible change when the live chat takes over; a stopped assistant leaves the chat on screen.
Forced on the phone: app closed 0.35 s and 0.5 s into unpacking (next opening recovers by itself); storage that refuses
writes ("Setup stopped / YouCoded couldn't start its assistant", Try again works once fixed).
Discarded: runs with the phone folded and locked (Android does not draw an app there), and desktop openings closed 0.9 s
after Home (Android tells the app it was left about 1 s after Home, so no copy was saved: 1.4 s).
Not forced: a really full phone (it would mean filling 157 GB); its card is checked by picture and test only.
Not measured: the outer screen of the folded phone; the iPhone app.

## Last check on the phone, final version (02868dede)

- Opening to the last chat: 0.52, 0.46, 0.49, 0.46 s. After an update: 0.58, 0.60 s.
- Tailscale off, app in the background: notice in 0.15 s. App closed: 1.0 s in one run (0.52 s the night before).
- One notice each time, below the chips and above the message box, with the chat frame ending above it. Reconnected by itself in 5.1 s.
- No copy button on replies in the live chat.
