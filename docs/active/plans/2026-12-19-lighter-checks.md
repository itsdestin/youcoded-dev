---
title: Lighter checks - do less, reuse what already passed, and take turns
status: active
date: 2026-12-19
revised: 2026-12-19 (independent review applied; see the end)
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

1. Finishing needs a full pass on the **exact final commit**. If master has since changed files this
   branch also changed, merge it in and finish again; otherwise the pass stands, as it does today.
2. Only passes are reused. Failures, partial runs and interrupted runs never are.
3. If it is unclear whether something changed, the check runs again.
4. Every skipped or reused check says so. Silence never means "passed".

## What gets built

### 1. Working mode and finishing mode
- `verify.sh` becomes the light, everyday check. It no longer opens every screen or runs the full
  test suite by itself; it prints what it left for the finish.
- `--screens <names>` adds the screens being changed. `--retry-failed` repeats only what failed last time.
- `verify.sh --final` needs all work committed and pushed. It runs the quick checks, related tests and
  click-through paths, opens all screens if the branch changed anything on screen, and reads GitHub's result.
- The code-pattern check (ast-grep) does not run on GitHub for app changes, so it always runs here.
- GitHub only tests a branch that has a **pull request**. The session opens a draft one when the work looks
  ready, so GitHub works during the final screen check and review. A draft does not merge anything.
- Three answers: **passed**, **failed**, **not finished**. A cancelled, skipped or still-running GitHub
  run is "not finished". The answer names what GitHub ran, because documents-only changes skip the tests.
- Successful GitHub runs take 8 minutes typically, 23+ for the slowest tenth, 49 at worst.
- `--full` stays for when GitHub is unavailable, or for an unusually wide change. It waits its turn.

### 2. Reusing screen passes
- Passes are stored once for the whole computer in `~/.cache/youcoded-checks/`, so sessions share them.
- The key is the contents of the *built* practice app, which is what the browser opens. That avoids
  guessing which source files matter. It also covers the screen tools, the list of screens, the Office
  editor's files, the click-through path files and Chrome's version.
- A pass is saved only when every screen opened. It records any screen that needed a second try.
- A job that waited its turn looks for a saved pass again before starting.
- Passes expire after 7 days. `--fresh` ignores them.
- The screenshot tool's current "unchanged" test uses file dates and folder locations, so it cannot be
  shared between sessions. It keeps its present job of reusing the built app.
- Test passes are **not** stored: any merged-in change would clear them, and GitHub is the real test gate.

### 3. Taking turns
- One heavy job at a time: a full screen check (including building the practice app), any photo run over
  50 pictures, a full test run, or a related run over 300 test files.
- Quick checks never wait, and their results print first. If the run log shows them piling up, limit them too.
- Numbered tickets give first come, first served. `scripts/lib/lock.mjs` alone has no order; it is used
  for spotting crashed owners.
- A job takes one turn and its own child processes share it, so a run can never wait for itself. The
  click-through paths run inside the screen check's turn.
- A job stops after 5 minutes without progress, not after a fixed total. Waiting time never counts.
- A job also stops if the session that started it is gone. A slow but living job is never pushed aside,
  because that would put two heavy jobs on the computer.
- Waiting jobs say who is ahead and for how long, every minute. Sessions run heavy jobs in the
  background, because foreground commands are cut off at 10 minutes.

### 4. Stopping hopeless runs, and the unreliable screen
- If 20 of the last 30 screens timed out, the run stops and reports "computer overloaded, no result".
  It never counts as a pass, or as a fault in the code.
- **Unreliable Pages menu screen, likely cause:** since the 2026-12-16 fix (`d3251fc9b`) the check puts
  focus on the page itself, but focus was also its signal that the menu had opened. It can now press
  Escape before the menu exists. Confirm by delaying the menu, then wait for the menu itself.

### 5. The merge block and instructions
- The block lives on GitHub, not in a local hook: a required "screens" result on each app change.
  `verify.sh --final` posts it. It covers every kind of session and the website, and a new commit clears it.
- Changes that touch nothing on screen get that result automatically, so documents, updates from bots and
  outside contributions are not stuck.
- It prevents forgetting, not deliberate bypass: an owner account can still override it in an emergency.
- It is switched on last, after open sessions have had time to update, because it blocks those that have not.
- Update `CLAUDE.md`, `docs/workspace-workflows.md`, `scripts/ui-review/code-reviewer.md` and the wrap-up
  skill. Replace text rather than adding to it; card 349 is trimming these files.

## Build order

| Step | Work | Done when |
|---|---|---|
| 0 | Build the same code twice, in two folders | Both builds match. If not, find what differs; until then passes are shared only within one folder |
| 1 | Fix the unreliable screen, on its own | It passes 10 times running with a deliberately delayed menu |
| 2 | Run log, then working and finishing modes | Each mode runs exactly its list; `--final` refuses uncommitted work and never reads a skipped GitHub run as a pass |
| 3 | Taking turns and the early stop | Two at once: the second waits. Kill the first: the second starts. A forced overload stops early |
| 4 | Reusing screen passes | Changing any one input forces a fresh run; changing nothing reuses |
| 5 | Instructions | Reviewers and sessions are no longer told to repeat passes |
| 6 | Independent code review, then one real finish | Destin sees before-and-after numbers; merge only on his word |
| 7 | Switch on the merge block | An on-screen change without a final pass cannot merge; a documents-only change can |

Modes come first because they remove the most work. Every step has automatic tests.

## Risks

| Risk | Protection |
|---|---|
| An unrelated screen breaks and is noticed late | Still caught before merging; sessions can run all screens early after a wide-reaching change |
| An old pass is wrongly trusted | Built-app key, one test per input, saved only when complete, 7-day expiry, `--fresh` |
| GitHub is slow, down or at its limit (20 jobs at once on a free account; one app change starts about 8) | Related tests still run here first; `--full` is the fallback |
| The line gets stuck | Crashed owners are skipped, jobs without progress stop, and an off switch (`YOUCODED_CHECKS_LINE=off`) |
| Master keeps moving, forcing repeat finishes | Only overlapping changes force a repeat (recently 1-11 changes land a day), and an identical built app keeps its screen pass |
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

## Independent review, 2026-12-19

Verdict: build with changes. Accepted: draft pull requests, the narrower master rule, tickets, stopping on
lack of progress, dropping stored test passes, labelling what GitHub ran, and moving the merge block to GitHub.

Not adopted:
- *Treat a job as dead after 2 minutes without a heartbeat.* An overloaded but living job would be pushed
  aside and two would run. Whether the owner is alive, plus the progress limit, covers it.
- *Community themes might differ between computers.* The check uses one built-in theme (`shoot.mjs`).

Still unproven: identical builds (step 0), the unreliable screen's cause (step 1), and how much is saved.

## Destin's decisions, 2026-12-19

- Build steps 0-6. Step 7 (the merge block) stays off; ask him again once the new checks have been seen working.
- Sessions may open **draft** pull requests without asking. Merging needs his approval exactly as before.

## As built (2026-12-19)

Built on `session/lighter-checks`, except step 7 (the merge lock), which stays off until Destin decides.
What differs from the text above:

- **Step 1 dropped.** `session/test-suite-rethink` already fixes the unreliable Pages menu screen. Until it lands,
  a full screen check on master fails on that one screen, so no full screen pass can be saved. Both branches edit
  `shoot.mjs` and `docs/MAP.md`: when they meet, the overload guard must also wrap that branch's retry.
- The photo build (about 5 s) happens before the turn, because the saved-pass key is made from it.
- Click paths take their own turn. Related tests are capped at a quarter of the threads, not queued.
- `--status` dropped: the final record and a close-out warning do that job until there is a lock.
- **Found while building:** comparing the finished pictures for look-alikes took 335 of 979 s on one core; it now
  stops at the first difference that settles a pair, with the same answer. A cut-off run now stops everything it started.
- **Changed by the code review:** timeouts count as "overloaded" only when the computer measurably is, so an app
  that will not open still FAILS; `--final` opens the screens for any change under `desktop/` except tests and notes;
  a saved pass also depends on window size and theme; a check that crashes without naming anything is rerun whole
  by `--retry-failed`; the next heavy job starts only when the last one is really gone.
