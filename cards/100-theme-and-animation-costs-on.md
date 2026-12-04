---
id: 100
title: Themes and animations may cost too much power
stage: planning
priority: P3
tags: perf, performance, themes-screen, polish
branch: 100-theme-and-animation-costs-on
created: 2026-10-15
summary: Some themes' effects make the graphics chip work much harder than plain themes; decide defaults for weaker computers.
area: Settings
side: both
vision: yours.look.reduced, yours.look.themes
work: session/perf-hitch-audit
---
Progress
Done: Destin 2026-11-13: keep particle and glass effects on by default. youcoded#810: particles pause while another app has focus (desktop); idle whole app 33% -> 1.4% of a core. youcoded#809: hidden chats stop their scroll-fade animations. Lane cost split (particles -11 pts typing, blur -6) in plan docs/active/plans/2026-11-27-performance-rebuild.md.
Next: Nothing; real-graphics-card cost still unmeasured.
Blocked: the high-refresh smoothness check needs Destin's eyes on the real screen.

Chats
- 2026-12-04 session/perf-hitch-audit: Perf rebuild: hitch audit, lane, launch (plan 2026-11-27-performance-rebuild)

From the old roadmap (perf, status confirmed, seen on all, last checked 2026-07-31)
Theme and animation costs on screen (3 things). (a) Theme mascot companions may animate at full display refresh rate, unmeasured (report: docs/active/investigations/2026-09-26-startup-resume-real-scale.md); (b) community CSS may keep an always-visible animation running at full rate when Reduced Effects is off (report: docs/active/investigations/2026-09-01-theme-css-animation-unsanitized.md); (c) other card grids may repeat the per-tile blur cost found in the command drawer. Update 2026-10-05: `scripts/perf-lab/gpu-cost.mjs` measures per-process GPU time with no visible window (companion theme and card-grid scenes not yet built). Findings are in the theme-GPU entry below.

Merged in #105 "Themes may cost more graphics work than they should; all found by reading except the first real-GPU readings…" (Destin, roadmap-move deck, 2026-10-15)
From the old roadmap (perf, status decision, seen on all, last checked 2026-10-05)
Themes may cost more graphics work than they should; all found by reading except the first real-GPU readings of 2026-10-05, and all need a real graphics card: particle themes make every glass chat bubble re-blur 30 times a second (6 of 8 registry themes); two registry wallpapers are 8K (~132 MB each decoded); theme fonts download after the app shows; Reduce Visual Effects does not touch wallpaper size, custom blur or the buddy breathing loop. Readings: particle plus glass themes ~4% of the chip idle, glass themes 11-15% while streaming vs 2.4% plain; Reduce Visual Effects returns both to plain cost. Owner decision: the default for particle/glass effects on weaker hardware
