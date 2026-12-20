---
title: Lighter checks - do less, reuse what already passed, and take turns
status: draft
date: 2026-12-19
branch: session/lighter-checks
cards: 196 (the unreliable Pages menu screen)
---

# Lighter checks

**Goal:** stop development sessions overloading the computer, without letting more mistakes through.

**Scope:** development tools only. Nothing in the YouCoded app changes.

## The problem, measured 2026-12-19

| Finding | Evidence |
|---|---|
| Heavy checks overlap | 41 of 145 saved runs began while another was running; up to 7 at once |
| Overlap makes them slow | Full screen check: under 2 min at best, 7 min typical, 10-28 min that day |
| Most full screen checks find nothing | 104 of 136 passed completely; 5 of the 32 failures were hundreds of timeouts at once |
| Full test runs repeat GitHub's work | About 1,000 of 2,800 recorded runs used the full suite (may include repeated log lines); GitHub runs it on every app change |
| One early edit makes every later check heavy | The tool looks at everything a branch ever changed, not what changed since the last pass |

Saved runs are only the newest 10 per workspace, so these are samples, not totals.

## How it will work

| Moment | What runs here | What runs on GitHub |
|---|---|---|
| **Working** | Quick checks, related tests, the screens being changed | Nothing |
| **Fixing a failure** | Quick checks, plus only what failed | Nothing |
| **Finishing** | Quick checks, related tests, all screens once, click-through paths | Full tests |
| **Reviewing** | Reuses the passes above; the reviewer reads the code | Nothing extra |

Rules that keep this safe:

1. Finishing needs a full pass on the **exact final code**, including after merging in other work.
2. Only passes are reused. Failures, partial runs and interrupted runs never are.
3. If it is unclear whether something changed, the check runs again.
4. Every skipped or reused check says so. Silence never means "passed".

## What gets built

### 1. Working mode and finishing mode
- `verify.sh` becomes the light, everyday check. It no longer opens every screen or runs the full
  test suite by itself; it prints what it left for the finish.
- `verify.sh --screens <names>` adds the screens being changed.
- `verify.sh --retry-failed` repeats only the last run's failed screens and tests, plus quick checks.
- `verify.sh --final` requires all work to be committed and up to date with master. It opens all
  screens if the branch changed anything on screen, then reads GitHub's test result for that exact commit.
- `verify.sh --final` has three answers: **passed**, **failed**, or **not finished** (for example,
  GitHub is still running). Successful GitHub runs take 8 minutes typically, 23+ for the slowest tenth, 49 at worst
  (last 200 proposed changes).
- `--full` stays for when GitHub is unavailable, or for an unusually wide change. It waits its turn.
- Push as soon as the work looks ready, so GitHub's tests run during the final screen check and review.
- `verify.sh --status` says whether the current code has its final pass.
- A Claude Code hook refuses to merge an app change without one. YouCoded's native sessions do not
  run these hooks, so for them it is a written rule plus a warning from `close-out.sh`.

### 2. Reusing passes
- Passes are stored once for the whole computer in `~/.cache/youcoded-checks/`, so sessions share them.
- **Screens:** the key is the contents of the *built* practice app, which is what the browser opens.
  That avoids guessing which source files matter. The key also covers the screen tools, the Office
  editor's files and Chrome's version.
- **Click-through paths:** the same key, plus the path files.
- **Tests:** the key is every file in the app repo, the installed packages, Node's version and the
  list of tests. Tests can read any file, so nothing is left out.
- Quick checks are not stored. They are cheap enough to always run.
- Passes expire after 7 days. `--fresh` ignores them.
- The screenshot tool's current "unchanged" test uses file dates and folder locations, so it cannot be
  shared between sessions. It keeps its present job of reusing the built app.

### 3. Taking turns
- One heavy job at a time: a full screen check, any photo run over 50 pictures, a full test run, or a
  related run over 300 test files.
- Quick checks never wait, and their results print first.
- First come, first served. A waiting job says who is ahead and repeats that every minute.
- It builds on `scripts/lib/lock.mjs`, which already recognises a crashed owner.
- A heavy job ends if the session that started it goes away, and stops itself after 30 minutes.
- The turn is taken inside the screenshot tool itself, so running it directly also waits.
- Sessions run heavy jobs in the background, because foreground commands are cut off at 10 minutes.

### 4. Stopping hopeless runs, and the unreliable screen
- If 20 of the last 30 screens timed out, the run stops and reports "computer overloaded, no result".
  It never counts as a pass, or as a fault in the code.
- **Unreliable Pages menu screen, likely cause:** since the 2026-12-16 fix (`d3251fc9b`) the check puts
  focus on the page itself, but focus was also its signal that the menu had opened. It can now press
  Escape before the menu exists. Confirm by delaying the menu, then wait for the menu itself.

### 5. Instructions
- Update the files that tell sessions when to check: `CLAUDE.md`, `docs/workspace-workflows.md`,
  `scripts/ui-review/code-reviewer.md` and the wrap-up skill.
- Replace text rather than adding to it; card 349 is trimming these files.

## Build order

| Step | Work | Done when |
|---|---|---|
| 0 | Build the same code twice, in two folders | Both builds match. If not, find what differs; until then passes are shared only within one folder |
| 1 | Run log, then working and finishing modes | Each mode runs exactly its list; `--final` refuses uncommitted or outdated code |
| 2 | Taking turns | Two at once: the second waits. Kill the first: the second starts |
| 3 | Reusing passes | Changing any one input forces a fresh run; changing nothing reuses |
| 4 | Early stop and the unreliable screen | A forced overload stops early; the screen passes 10 times running with a delayed menu |
| 5 | Instructions and the merge guard | Merging without a final pass is refused |
| 6 | Independent review, then one real finish | Destin sees before-and-after numbers; merge only on his word |

Modes come first because they remove the most work. Every step has automatic tests.

## Risks

| Risk | Protection |
|---|---|
| An unrelated screen breaks and is noticed late | Still caught before merging; sessions can run all screens early after a wide-reaching change |
| An old pass is wrongly trusted | Built-app key, one test per input, 7-day expiry, `--fresh` |
| GitHub is slow, down or at its limit (20 jobs at once on a free account; one app change starts about 8) | Related tests still run here first; `--full` is the fallback |
| The line gets stuck | Crashed owners are skipped, 30-minute limit, and an off switch (`YOUCODED_CHECKS_LINE=off`) |
| Master keeps moving, forcing repeat finishes | If the merged-in work leaves the built app identical, the screen pass still applies |
| Open sessions keep the old behaviour | Expected until each merges in master; the overlap shrinks gradually |
| Clash with `test-suite-rethink` | It edits `shoot.mjs` and `engine.mjs` but not `verify.sh`; put new logic in new files and keep edits there tiny |

## How we will know it worked

Compare a week before with a week after, from the run log and saved runs:

- Full screen checks per finished piece of work: 1-2.
- Full screen check with nothing else running: under 4 minutes.
- Heavy jobs overlapping, among updated sessions: none.
- Runs failing with hundreds of timeouts: none.
- Problems first found on master that the old checks would have caught: none. **If this happens,
  restore the wider check for that kind of change.**

## Not included

- Changing hidden browsers' priority: Chrome and the system's own rules both override it.
- Cleaning up old test windows and temporary files: real, but not the cause of the slowdown.
- Android builds and local AI experiments joining the line: add later if the numbers show a need.
- Full screen checks on GitHub: revisit once `test-suite-rethink`'s nightly version has landed.
