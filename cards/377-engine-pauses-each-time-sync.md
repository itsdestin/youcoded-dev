---
id: 377
title: Engine pauses each time sync or GitHub sign-in starts a git/gh process
stage: explore
tags: perf, performance, sync, desktop, bug
related: 98, 64, 104, 241
branch: 377-engine-pauses-each-time-sync
created: 2026-12-21
why: Field freeze log (installed v1.3.6, 2026-12-18..21, read 2026-12-21): saved engine snapshots show starting git processes from the main process costing 1.0-1.6 s of engine time per ~30 s window in 2 of 3 short-stall profiles (git-transport.ts:339 via execFile/spawn; spawn self-time 1.5 and 1.6 s), and 0.4 s in the third (that one was mostly the file watcher: chokidar setFsWatchListener/_addToNodeFs ~0.9-1.7 s). Separately, GitHub token lookup (github-client.ts ghToken -> execFile gh) took 0.72 s inside the 8 s stall at 2026-12-19 20:20 local. Starting a child process from Electron's main process blocks it even when the call is async. Likely fix: run git/gh starts from a helper process (the pty worker or a small spawn helper), and cache the gh token instead of asking gh each time. Measure first with the lane (plan docs/active/plans/2026-11-27-performance-rebuild.md, class C1). Overlap: the mesh/sync rebuild may replace git-transport; check before building. Not the cause of the long 3-27 s freezes (those profiles are mostly idle; separate question). Copies of the log and profiles: /tmp/claude-1000/s/764251489892/scratchpad/perf (temporary).
work: session/64-mesh-sync-build
---
Progress
Done: nothing yet.
Next: session/64-mesh-sync-build: measure, then move git/gh spawns to a shared helper process and cache the gh token, then re-measure.
Blocked: nothing.

Chats
- 2026-12-21 session/64-mesh-sync-build: Mesh build owns #377: the Mesh adds more main-process git calls (mesh/files/git-run.ts via git-transport, plus switchover lane/merge/project/restore-github). Plan: measure a git spawn's main-process stall, move git and gh spawns to one shared helper-process runner, cache the gh token, measure again.
