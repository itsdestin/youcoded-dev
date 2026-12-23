# Error Message Standards

**Status:** Active workspace convention (adopted 2026-07-14). Applies to ALL future coding sessions and every repo in this workspace (desktop, Android, worker, plugins).

## The rule

**Never write, generate, or ship a generic error message that guesses at a cause you have not verified.** A misleading error is worse than no error — it sends the user (and the next debugging session) down the wrong path.

Every user-facing error must fall into one of two shapes:

### 1. Specific and accurate
Surface the *real* underlying cause. That means capturing and including the actual failure detail:
- subprocess **stderr** / exit code
- the caught exception `message` / `errno` / `code`
- the failing **path**, **port**, **URL**, or **argument**

If a child process, network call, or file op can fail, capture its real error and either display it or route it into the diagnose flow. **Do not `catch` and replace the real error with a hardcoded guess.**

### 2. General but explicitly non-committal
When you genuinely can't surface a specific cause at that layer, use a *general* message that does NOT assert a cause — e.g. **"Error: Unable to run local models."** — paired with two actions:

1. **Report bug / submit PR** — link the user to the issue-report path.
2. **Diagnose with Claude** — hand the real error context to Claude for investigation (the same pattern as the bug report in **Settings → Help & feedback** — `dev:summarize-issue` / `dev:submit-issue`, which shell to `claude -p` with logs).

A general message is acceptable. A general message that *invents a plausible-sounding cause* is not.

### Every error state offers an action

Destin, 2026-09-11: a message with nothing to press is a dead end. Every error state carries at
least one of **Try again**, **Report bug** or **Diagnose** — Try again when retrying can help, Report bug
wherever the cause is not known, both when both are true. `<ErrorState>` refuses an error with
no action by type (`tests/error-state.test.tsx`), and its buttons sit in one fixed order with
Try again last, at the right-hand end. The button reads "Try again", never "Retry" (Destin,
error-notices-1#EN-Q1, 2026-10-12).

### "It didn't work" is never an expected state (Destin, 2026-12-22)

"offering a "didn't start" message to a user as though that's something we expected but didnt actually fix is just bad practice". When something can fail, in this order:
1. **Find out why it can happen and fix that**, so the state never exists.
2. **Resolve it without asking** (retry, wait, sign in and carry on, fetch what is missing).
3. **A known cause a person must solve:** say it, with the one button that solves it.
4. **Anything left is a fault in our app:** `<ErrorState>` with Report bug, never a calm notice.

The same goes for lists of problems: a screen that says "Needs you" without saying what to do, or names a state nobody can change, is not a design. Remove the cause first.

### What an error looks like

`<ErrorState>` draws the design guide's notice box (the shared `Callout`, danger tone): a
red tint and red border, the words in the normal text colour, the buttons inside the box at
the right. No red text, no red title, no separate red dot. A one-line error keeps its buttons
on its line; `variant="inline"` (inside a section, menu or card) is the slim one-line box; a
general error puts its buttons on their own line at the bottom right. This replaced the
2026-07-16 "Option C" look (a neutral grey box with a red dot) on 2026-10-12, deck
`error-notices-1`; `tests/error-state.test.tsx` pins that ErrorState's box is exactly the
notice box. A one-line problem with nothing to press is `FieldError`, the box in miniature.

## Never swallow a failure silently (R-1, Destin 2026-11-18)

A `catch {}` or `.catch(() => {})` that ignores a failure is allowed only with a one-line written reason beside it: `// benign: <why ignoring this is harmless>`. The check is real, not advice: `youcoded/desktop/scripts/silent-catch-check.mjs` (run by `verify.sh` and the desktop test suite) fails on any NEW one, and the ~1,270 that existed on 2026-11-18 sit on `silent-catch-baseline.json`, which may only shrink (fix one, lower its count with `--write`). Harmless failures a user could not act on get no message (log them with `reportFailure(..., show: 'log-only')`). Failures where the user loses work or a screen would lie get a message: a small pop-up (`show: 'toast'`, "Couldn't save Fast mode.") for minor things, the red `<ErrorState>`/`Callout` box with Try again when work could be lost. On/off settings snap back to the real value with the message; typed text stays on screen marked not saved, with Try again. Helpers: `renderer/utils/report-failure.ts`, `main/report-failure.ts`.

## The same rule, applied to what the app SAYS IT KNOWS

Errors were the first place this bit, but the rule is not about errors — it is about
never presenting a guess as knowledge. It governs any screen reporting the state of
something: what the assistant was given, what a model can do, what is installed, what
synced.

Destin, 2026-09-10, on the session-context panel: *"reflect what we can reflect
accurately. And then for the stuff that's less certain. We should reflect it as such."*

Three shapes, and the third is the one that gets missed:

1. **Known → state it**, and say how you know. The instruction files on disk and the
   skills the app installed are facts about this machine, not claims about a CLI.
2. **Not knowable here → say whose it is.** "Claude Code chooses its own tools for this
   chat. YouCoded isn't told which, so listing them here would be a guess." Not silence,
   and not a list recited from memory.
3. **Never let "unknown" render as "none".** An unknown tool set sent as an empty list
   reads as *"this assistant has no tools"* — false, and false in the direction that
   makes someone trust it less than they should. Absent and empty are different values;
   keep them different all the way to the screen. Pinned by
   `desktop/tests/claude-code-context.test.ts`.

A number nobody can check is the same failure wearing a friendlier face: the panel shows
"Set by Claude Code" rather than a context window that depends on the user's plan as well
as their model.

## Canonical anti-pattern (why this rule exists)

The local llama.cpp engine (`engine-supervisor.ts`) threw:

> "The local engine exited while starting up — **its build may not run on this machine.**"

Every claim in that sentence was wrong. The build ran fine on the machine. The real cause was that `llama-server` was spawned with `--models-dir ~/.cache/llama.cpp` and **that directory didn't exist yet**, which router-mode treats as fatal. The supervisor spawned the child with `stdio: ['ignore','pipe','pipe']` but **never read the child's stderr**, so the real message (`failed to initialize router models: '…' does not exist or is not a directory`) was discarded and replaced with a confident, false guess about the hardware.

That one message cost a full debugging session to disprove. Multiply that across every user who can't read the code.

**Lesson:** if you're about to write "probably X" into an error string, either prove X and say it precisely, or say nothing about the cause and offer the two actions above.

## Followup — v1.3.1 audit

We will **go back and replace all existing system/app error messages** against this standard as a dedicated pass in **v1.3.1**. Scope:
- Audit every user-facing `throw new Error('…')`, toast, banner, and IPC error string across desktop, Android, and the worker.
- Fix any that assert an unverified cause (specific+accurate) or that are vague without a next step (general + the two actions).
- Where a subprocess/exception detail is available, thread it through instead of swallowing it.
- ~~Wire the two-action fallback UX (report / diagnose-with-Claude) as a reusable component so general errors get a consistent affordance.~~ **DONE — the component exists.** `components/ui/states.tsx` exports `<ErrorState>` with exactly the two modes this standard describes: `mode="recoverable"` (specific message + Try again) and `mode="general"` (title + explainer + **Report bug** / **Diagnose with Claude**). Built 2026-07-23 as change 33 of the UI-consistency migration.

  **Update 2026-07-28 — it has its first TWO call sites** (Remote Access's Tailscale setup failure, K5 of the menu-internals kit): `recoverable` with the real error when we have one, `general` when the installer reports no reason at all. Both modes were chosen for that one verified failure rather than swept in, which is the bar this audit sets. `desktop/tests/primitive-adoption.test.ts` no longer exempts `ErrorState` — that exemption asserts NON-adoption and would now rot. **The audit itself is still outstanding**; the exemption came off early for a mechanical reason, not because the work landed.

  **It had ZERO call sites, deliberately.** Choosing which mode each site gets IS this audit's core decision — adopting it early would have guessed that call at every site, and each guess would then read as settled. So the audit's job is now: for every error surface, pick the mode, and pass the real detail (subprocess stderr, caught exception, failing path/port) rather than a hardcoded cause. The markup is no longer part of the work.

  ~~`desktop/tests/primitive-adoption.test.ts` exempts `ErrorState` by name with this reasoning; **remove it from `INTENTIONALLY_UNADOPTED` when this audit lands**, or the guard will keep covering for it.~~ **Done 2026-07-28** — see the update above. (`FieldError` has since been adopted too: field-error-adoption.)

Tracked as a card (the misleading-errors audit, flagged `v1.3.1`; `node scripts/cards.mjs index`) → `docs/archive/investigations/2026-09-01-misleading-error-audit.md`.
