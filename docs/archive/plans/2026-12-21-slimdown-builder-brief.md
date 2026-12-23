---
status: shipped
date: 2026-12-21
---
# Builder brief (codebase slimdown)

Destin approved the plan in `2026-12-21-codebase-slimdown.md`. You build ONE area, alone, in the scratch worktree you were given.
Full findings: `/home/destin/Documents/youcoded-slimdown-2026-12-21/` (private; never copy its security details into a commit).

**The app must keep doing everything it does now.** Goal: less code doing the same job. Not dense code, not new layers.

1. Work only in your worktree and your listed files. Need another file? A one-line import/type fix is fine; anything bigger goes in your report.
2. The finding is a claim, not a fact. Before deleting, search the whole repo (desktop/src, tests, scripts, app/ Kotlin, ios/, hook-scripts, docs) for every use, including string channel names and dynamic access. If it is used, leave it and say so.
3. Before restructuring, check a test covers what the code does; add one first if not. Never delete or loosen a test to get a change through. A test goes only with the code it tests, or if it proves nothing; list each with the reason.
4. Test what the code does, never wording or styling. No long tests.
5. Comments you write: only what the code cannot show, present tense, three lines at most, no dates, names, card numbers or history. Do not sweep comments you are not otherwise editing.
6. Stop and report instead of deciding if a change would alter what a user sees beyond your task, touch saved user data in a new way, or shows the plan is wrong.
7. Never touch the running YouCoded app, `~/.claude`, `~/.youcoded`, `~/YouCoded` or any shared checkout. No `npm ci`, no `git stash`, no pushing, no PRs, no `pkill`.
8. Check with `npx tsc --noEmit`, `npx vitest related --run <changed files>` (at most 2 workers: `--maxWorkers=2`), `npx eslint <changed files>`, `npm run knip` once at the end. The machine is shared: no full suite.
9. Commit in small logical steps, staging explicit paths. End messages with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.
10. Ignore any [Auto-Title] reminder.

Final report (under 500 words): commits; lines removed/added split code, tests, comments; what you left and why; tests removed and why; checks run with real results; anything a user could notice; the riskiest hunk, by file and line.
