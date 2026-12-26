---
status: active
---
# Testing work: takeover plan (2026-12-13)

Continues `2026-11-01-real-app-testing.md`. Decisions: `docs/active/design/2026-12-13-test-takeover/test-takeover.questions.answers.json`.

## Destin's answers (13 Dec)
- Goals restated and status: Holds.
- Before landing: "i still think i need a better understanding of what has been built and what remains before we try to land it. i also want the work to be more complete and better tested/reviewed/considered before we merge." → finish the items below, then a before/after walkthrough deck of the whole project, then ask about merging.
- Land as one piece. Approved app changes ride along (Install on Start, first-chat fix, walk-through findings).
- Looks: Destin approves every changed screen (Keep / Not this, release waits).
- Walk-through cadence: measure the real cost, then he picks.
- In this work: phone alerts for failed checks (ntfy + work board), real tests for four thin spots (phone file reads, backup health check, settings screens, theme engine), test speed measured and real waits removed, wording guard covers every form, testing style written into guidance and the "break the code" tool saved, two possible bugs checked and fixed.
- Cards instead: #355 personal-page tests, #356 pretend phone, #357 security plan, #64 sync note.
- Old photo runs (4) and the old viewer deleted (done 13 Dec).

## Work list
| # | Item | Repo | State |
|---|---|---|---|
| 1 | Merge master into the branch (95 predicted conflicts) | app | done |
| 2 | Merge master into the branch; delete old viewer | workspace | done `efb1041af`, `179db8d6b` |
| 3 | Walk-through: model switch is skipped, so every question runs on Opus. Fix it, log token usage per run, cap the spend | app | done |
| 4 | Measure real cost per run → cadence deck for Destin | — | done: ~$0.03/platform/run |
| 5 | Keep / Not this on the Screens tab + `decisions.json` + release check script (release skill step 6) | workspace + admin | done |
| 6 | Alerts: failed daily/nightly check → ntfy + work board | app + workspace | done |
| 7 | Thin spots: user-path tests for four areas | app | done |
| 8 | Speed: time the full check before/after; replace real-time sleeps (94 files) | app | done |
| 9 | Wording guard: regex matchers, toContain on shown text, class/style pins; fix ~157 escapes | app | done |
| 10 | Guidance: testing style in test-suite-hygiene rule + desktop/CLAUDE.md; commit the mutation ("break the code") tool | app + workspace | done |
| 11 | Two possible bugs: comment watcher ignored folder; settings save failure unreported | app | done |
| 12 | Stale items: walkthrough.mjs "KNOWN FAILURE" comment; old plan doc reconciled | app + workspace | done |
| 13 | Re-verify: verify.sh --full, CI, release walk-through on 3 OS from HEAD, Install on Start on a runner without Claude Code, fresh independent review | all | done |
| 14 | Before/after walkthrough deck of the whole project → Destin | workspace | done |

## Round 2 answers (13 Dec, after-build walkthrough)
- Accepted: every "asked for / got" row, every changed screen, choices, review findings. Nightly walk-through; app answers Claude Code's first-run colour question; new screens grouped by area for release review. Spend limit on the test key: done (he marked it).
- Reopened: "this shouldnt be a 3-hour blocking thing that happens at the time of release… the screens tab should kinda always be kept up to date… i should have the option to skip the screen check altogether." → nightly GitHub comparison (both repos public, free runners) + skip option.
- Reopened: "i dont want an always-on keep button on each screens page… this should be an entirely separate interaction surface… you never let me review decisions after that." → Screens tab restored to the approved version; release approvals move to a review deck generated at release time; he reviews that design next round.
- Confused: the model menu without Claude Code ("seems to have separate install claude code lines? and they seem selectable already?"). The menu itself is confusing; reframe next round (redesign now vs card).
- Board install into his Pages: he marked it fine; held until the Screens tab rework is accepted.

## Before merge (must not be forgotten)
- Remove the temporary `push:` trigger for this branch from `.github/workflows/` screens-nightly workflow (youcoded-dev); the nightly schedule only runs from master.
- After merge: confirm the first scheduled runs on master (app nightly real-app, daily outside-services, release walk-through nightly; workspace screens nightly) go green.
- The Claude Code first-run skip (`hasCompletedOnboarding`) also skips Claude Code's "Security notes" screen: Destin to confirm.
- **Merge with a merge commit, never squash or rebase** (review S4): the app repo's `.gitleaksignore` names a commit hash (`582ade4e...`, line 8); squashing or rebasing changes the hash and gitleaks then flags `engine-lifecycle.test.ts`. The temporary `push:` trigger removal above is part of the same merge.
- Until the first master night exists, the Screens tab says "no nightly comparison is available on GitHub yet" (it now takes master's run only). To look at a branch's run meanwhile: `node scripts/shoot/what-changed/latest.mjs --branch <name>`.
