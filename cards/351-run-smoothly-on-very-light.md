---
id: 351
title: Run smoothly on very light hardware: processor-only drawing, 30 fps cap, zero idle drawing
stage: planning
tags: perf, performance, desktop
vision: together.workflow.perf, yours.look.reduced
branch: 351-run-smoothly-on-very-light
created: 2026-12-12
why: it just shouldnt be this damn slow ... i should be able to run youcoded on my raspberry pi without issues. we should also not be drawing at 180fps ever if possible ... i'd much rather the whole app be permanently locked at 30 fps. build this into our existing performance lab. (See also #100 theme costs, #94, #96.)
---
Progress
Done: youcoded#843 + youcoded-dev#425: Reduce visual effects is fully solid (no blur/particles/animation, update pulse stops); one-time offer window when drawing without the graphics chip; chat text redraws at most 30/s; perf-lab light-hardware lane (--hardware light). Measured: slow keys 234->1, idle CPU 108%->1.4% with Reduce visual effects on.
Next: Lock ALL app motion at 30 fps (not only chat text); zero drawing while idle with full effects; a real Raspberry Pi run; the 8 frosted rules the production build silently empties (float chrome, buddy, minimal input bar, command drawer).
Blocked: nothing

Chats
