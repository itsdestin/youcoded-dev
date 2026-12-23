---
id: 104
title: Slowdown recorder: settings and privacy choices
stage: explore
priority: P3
tags: perf, performance, feature
report: docs/archive/investigations/2026-10-04-performance-gap-review.md
branch: 104-hitch-recorder-owner-decisions-a
created: 2026-10-15
summary: Decide whether people can turn the built-in slowdown recorder off, and whether its summary may go with bug reports.
area: Settings
side: both
vision: together.workflow.perf, together.contribute.bugs
work: session/perf-hitch-audit, session/perf-recorder-thumbs
---
Progress
Done: Recorder shipped (youcoded#616, #806, #870). Destin 2026-12-21: (a) NO Settings on/off switch, not needed; (b) YES, a summary with private details removed may go with bug reports, shown in full before sending and can be unticked.
Next: 1) Design the bug-report summary (what it says, where the tick sits) and show Destin before building. 2) After Destin has used an update containing youcoded#870 and #874 for a few days, run scripts/perf-lab/hitch-report.mjs on the installed app's data (read only): did freezes drop, and are the rest the computer being busy or drawing the screen?
Blocked: Nothing. (Older lines below that say Destin's decisions are pending are out of date.) Phones and remote browsers have no recorder by design.

See also #107: Both note the hitch recorder does not exist on phones and remote browsers and was checked on Linux only.

Chats
- 2026-12-21 session/perf-recorder-thumbs: Recorder repairs: freezes across a sleep dropped, startup line kept after rotation, open pane and whole-computer busyness recorded; report splits app code vs other (script names are hidden in installed builds, verified)
- 2026-12-04 session/perf-hitch-audit: Perf rebuild: hitch audit, lane, launch (plan 2026-11-27-performance-rebuild)

From the old roadmap (perf, status decision, seen on n/a, last checked 2026-10-08)
Hitch recorder, owner decisions: (a) the recorder is always on (`YOUCODED_HITCH_LOG=0` is the only off switch) - decide whether people get a Settings on/off; (b) whether a redacted summary may be attached to bug reports (owner's privacy decision); (c) the same recorder for Android and remote browsers does not exist; (d) it now needs to say whether a build is installed or a developer build (`packaged` on the startup line) so dev-window data is not read as installed-app data. The recorder shipped 2026-10-08 (youcoded#616) and is on in every build; the first real data is whatever Destin's installed app writes from now on. Reader: `scripts/perf-lab/hitch-report.mjs`; file `<userData>/perf/hitches.jsonl`
