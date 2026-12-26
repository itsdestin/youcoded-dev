# shoot — pictures of any screen, by name

```
node scripts/shoot/shoot.mjs 'settings/*'                every Settings screen, default themes (quote globs)
node scripts/shoot/shoot.mjs 'chat/menu/*' --themes all   any names, every theme
node scripts/shoot/shoot.mjs --tag error-state            by tag
node scripts/shoot/shoot.mjs 'settings/*' --before <base> --after .   side by side
node scripts/shoot/shoot.mjs settings/about --before-file desktop/src/renderer/components/ui/FoldRow.tsx@HEAD
                                                         before = this checkout with just that file from HEAD
node scripts/shoot/shoot.mjs --list                       every screen name and its tags
node scripts/shoot/shoot.mjs --all                        everything
node scripts/shoot/shoot.mjs --check [names]              open every (or each named) screen once (light); exit 1 on a miss, 75 = no result
```

**`--page`** also saves each screen as `<theme>.html` beside its picture: one still web page (the
screen's elements and styling, pictures and fonts packed in, all code removed — `freeze.mjs`), for a
review deck's edit-the-words-on-the-real-screen step (`scripts/ui-review/deck/AUTHORING.md`).

**Which code:** `--worktree`, `--before` and `--after` take a worktree name (`ui-review-infra`),
a branch that has a worktree, or a folder — a checkout, or a workspace worktree (`.` from its
root). `master` means the shared checkout exactly as it sits on disk (it may be behind, or not
build); for a clean base, make a worktree of it first (`workspace-start`). Each side is built
on its own; `--before` also needs the base to have the screen list (merged 2026-09).

**`--before-file <path>@<ref>`** (repeatable; path from the app checkout) makes the before side
itself: a copy of the after checkout (default: this one) with only those files from `<ref>`, kept in
`scratch/shoot-before-file/` and reused, so its build is cached. For a one-file change it replaces
swapping the file by hand; `--before` rewinds every other change on the branch too.

A screen name never has a space: an argument with one is refused (a zsh variable holding several
names arrives as ONE argument — pass each separately, `${=VAR}`).

Options: `--worktree <name|branch|path>` (default: the checkout next to this script) ·
`--themes a,b | all` (default meadow-mist,halftone-dimension — Destin, 2026-09-24; `all` = every theme the practice app has, read from it: the built-in ones plus the community ones, 14 on 2026-10-12) ·
`--width N [--height N]` · `--contrast` · `--out <dir>` (default `scratch/shoot/<time>`).

**Pictures are 1.5× by default** (Destin's screen density; a clipped chip border showed only there,
2026-10-05): a 1440×900 screen is a 2160×1350 picture. `--check`, `--collect` and `--contrast` stay at
1× (their boxes are read by a script); `SHOOT_SCALE=<n>` overrides both. The manifest records each
picture's `scale`, and the review deck turns `panel` boxes (CSS pixels) into picture pixels with it.
Chrome is launched at that density for real (`CHROME_FLAGS`' `scale`), not only told to pretend:
with the real one left at 1, taking a picture sent a late pointer event to the hovered point ÷ 1.5,
and a hover picture lit the row above (project switcher, 2026-10-06; pinned in `engine.test.mjs`).
Text sits up to a pixel differently from 1.5× pictures taken before that date — compare a
before/after only within pictures taken the same way.

Output: `<out>/<screen name>/<theme>.png`, `manifest.json` (per picture: ok, reason, the
screen's panel box, page errors), and a contact sheet per theme. **Re-shooting a few screens into
an existing `--out` folder keeps its other pictures in the manifest** (a re-shot screen × theme
replaces its record; one whose file is gone is dropped) — a deck reading that folder loses nothing.
To start a folder over, delete it first.

## How it works

- **Nothing clicks.** Each screen registers how to open it in the component that owns it
  (`useScreenOpen`) and marks its own panel (`<Dialog screen=…>` / `<ScreenMark>`), in a
  photo-only build the app and the website never contain (`desktop/src/renderer/shoot-mode.tsx`,
  guarded by `desktop/tests/shoot-build-guard.test.ts`). The list of names is the app's own:
  `desktop/src/renderer/dev/workbench/screens/*.ts`, one file per area.
- **A picture counts only when its screen is showing** — the mark is on screen and not covered.
  Two different screens that come out identical are flagged (`LOOK-ALIKE`) unless the list says
  `sameAs` with a reason; the check caught three stale states while the list was built.
- **A `#state` name** (`settings/sync#oversize`) is the same screen under other practice data:
  the entry's `scenario`, `params` (mock-shim switches) or `session` (a practice session to
  select first).
- **Open this first** — an entry's `open: ['Your status: Online']` clicks that button (by the label a
  person sees, like a journey) once the screen shows, then checks the screen is still showing and takes
  the picture. Use it for an OPENED state (a menu, an unfolded card) instead of a workbench switch in the
  app's code; a step may also be any journey step (`{ do: 'key', key: 'ArrowDown' }`). `expect` is
  refused there — that belongs in a journey. A label ending in "…" (`'Recent logs…'`), or a
  target's `labelStarts`, matches the START of a name — a row's name is its title and its hint
  together, so a new hint no longer breaks every step that clicks it. A step may also use the name
  the browser gives (text inside `aria-hidden` parts left out: `'Add a note'` finds "+ Add a note"). When the last pointer step
  was a click, the pointer is then moved off the page, so the clicked row keeps no hover tint; a
  closing `hover` step is kept (it is the point). Examples: `chat/games#status-menu`,
  `marketplace/skills#account-menu`. It cannot reach what only exists once another part is open (the
  friend details popup's opener lives inside the opened card, so that screen still uses `friendsOpen`).
- **A state that ends on another dialog's mark** (the ticket handing over to Contribute) names it:
  `mark: 'settings/help/contribute'`; shoot checks that mark instead of the state's plain name.
- **A state only the new code has** (`newIn: 'after'`) is skipped on the before side of a
  `--before-file` run, said in the log. `--before <checkout>` needs no mark: it lists its own screens.
  Remove the mark when the change merges.
- **`waitMs`**: the screen is checked and its panel measured AFTER the wait, so the manifest's box is
  the state photographed, not the spinner before it.
- **Hover pictures need no `SHOOT_SCALE=1`** since 2026-10-06 (below): a hover at 1.5× lands on the
  row pointed at.
- **The engine** (`engine.mjs`) builds the photo-only copy (cached until source changes; each build in a
  folder of its own, renamed into place when complete and never emptied while a run may serve it — several
  sessions shoot from one checkout, and an in-place rebuild once pulled the files from under the others), serves
  it on a free port, and runs a few headless Chromes with private tabs sized from the core
  count. It waits for the screen to be still — no fetch in flight, animations done, images
  loaded — never a fixed time; every browser call has a time limit; a crashed run's browsers are
  cleaned up by the next. **A page a tab opens (`window.open`, a link to GitHub) is closed at
  once**: it became the front tab, our page went hidden, a hidden page draws no frames, and the
  next screens on that tab hung 20 s each (`shoot --check` under load, 2026-10-07).

## Checks every picture makes

- **The screen is showing** — its mark is on screen and not covered (above).
- **Look-alikes** — two screens whose 480px thumbnails match are compared again at full size
  (more than 50 pixels differ → different). Declare `sameAs` only for screens that truly look the same.
- **Parts agree** (`parts-agree.mjs`) — on marked rows (`data-parts-agree` — the shared notice's button
  rows carry it — the Marketplace detail pages' `[data-detail-chips]` / `[data-detail-actions]`, and a
  Marketplace card's `[data-trust]` chip row): every child is one height (within 1px), and in
  a row that clips (a sideways scroller), every child keeps room inside the clip edge. A finding prints
  `PARTS` and fails `--check`. Mark a chip or button row with `data-parts-agree="<name>"` to opt in.
- **Centres agree** (same file) — for a row whose parts are DIFFERENT heights on purpose (a name beside
  its status pill, a button beside two lines of text): every part on the first part's line shares one
  centre line (within 1px). Words directly in the row count as a part; a wrapper holding one element is
  looked through to it. Mark the row `data-centres-agree="<name>"` (the Games name + pill, friend rows,
  your name + status, a detail page's name + status, Specialists' label + warnings, Settings → Local
  models' "Local engine" + pill — 1.4px off at 1.5× until 2026-10-12, when the pill moved out of the
  title's line of text onto a flex row). Prints `PARTS`.
- **The Office editor** — Office screens need its server. Each run starts its own and stops it at the
  end: on 4717 when free, otherwise on a free port, told to the app with `?officePort=`. It never
  reuses or stops one it did not start — not even this checkout's, because the run that started it
  stops it when that run ends (an overlapping run then lost every editor screen, 2026-10-13).

## The icon sheet

`shoot dev/icons` photographs every shared hand-drawn icon at 48px in one picture
(`dev/workbench/IconSheet.tsx`, photo-only build). Look at it after drawing or changing an icon — a
malformed drawing that reads fine at 12px is obvious there. Icons drawn inline inside a component are
not on it; export them to put them on it.

## Several designs of one real screen

To show Destin two or three versions of a real screen (a Choice slide), not a mockup:
1. Add a workbench-only switch in `desktop/src/renderer/workbench-mode.ts` — it returns the shipped
   value outside the workbench and the photo-only build, so a typo shows the real screen
   (`workbenchScreenFrame` is the model).
2. Read it where the screen draws; build each version from the shared pieces.
3. List one screen state per version in `screens/<area>.ts` with `params: { <switch>: '<value>' }`
   (`settings/x#version-b`); the plain name shows the shipped one.
4. Shoot them; a Choice slide names each as a variant `crop`. Cut a close-up with
   `"crop": "<screen>@WxH+X+Y"` (deck AUTHORING.md) when the difference is small.
5. When Destin picks, delete the switch, the losing branches and their screen states.

## Adding a screen

1. In the component that owns the open state: `useScreenOpen('area/name', () => setOpen(true))`.
2. On its panel: `<Dialog screen="area/name" …>`, or `<ScreenMark name="area/name" />` inside a
   custom panel. Mark only once the content has loaded (a spinner must never pass).
3. Add the entry to the area file in `screens/`. `tests/shoot-screens.test.ts` fails until the
   list and the registrations agree, and on any `<Dialog>` with neither `screen=` nor
   `noScreen="<why it cannot open directly>"` — so a new dialog cannot be missed; `shoot --check` (run by `scripts/verify.sh --final`
   when a screen could have changed) fails until it opens.

Moments that need a pointer, a drag, typing or a game played out (the magnifier lens, a Flappy
crash, a result after a click) are not screens — they belong to `explore`, below.

Measured 2026-09-26: 162 screens (186 after every dialog was named); `--check` ~13 s; every screen in the two default themes
~77 s; all six themes (972 pictures) ~2.5 min. The old click-plan sweep took 14.4 min for three.

# explore — click through the app one step at a time

```
node scripts/shoot/explore.mjs start [--scenario empty] [--screen settings] [--width 390] [--dev]
node scripts/shoot/explore.mjs click 7 | right-click 7 | hover 7 | type 7 "hi" | key Escape
node scripts/shoot/explore.mjs drag 4 to 9 | scroll down | back | stack | errors | stop
node scripts/shoot/explore.mjs save <name>  ·  explore replay <name>
```

Every step answers with a picture (and a copy with a number on every control), the numbered
controls — the top layer's first — and the open layers, top first. The model picks a number;
it never writes a selector or a plan. `explore --help` has every command; the AI reviewers'
guide is `scripts/ui-review/tester-kit.md`.

- **What the page is asked** lives in `explore-page.mjs`: what counts as a control (roles,
  real controls, pointer-cursor elements), what counts as a layer (layer roles, the overlay
  system's `data-layer`, anything fixed to the window at z-index 30+ — but a `role=listbox` only
  when it floats: a list laid out inside a dialog is part of that dialog), and the check that a
  click lands on its control. Before any click the page must stop moving (two equal readings),
  and the point is re-checked: a late row once pushed the message box under a quick chip.
- **A background helper** holds the app between steps (one per workspace worktree; `start`
  replaces it; it stops after 10 minutes idle). `back` starts a fresh private tab and replays
  the other steps by label and role — the same way a saved journey (`journeys/`) replays.
- **`--dev`** attaches to a window `bash scripts/run-dev.sh` started, and only through the
  marker it writes (`desktop/.dev-instances/<offset>.json`, naming its own live pid). The
  installed app never runs run-dev.sh, so it can never be attached to. `back` and `save` are
  refused there (a real app cannot be reset).
  With several dev windows from one checkout, set `YC_DEV_OFFSET=<offset>` (the number you gave `run-dev.sh --offset`) so
  `explore` and `shoot --dev` attach to YOUR window instead of whichever marker sorts first.

# journeys — the core paths, replayed on every renderer change

```
node scripts/shoot/journeys.mjs                 all of them (~30 s; scripts/verify.sh --final runs it)
node scripts/shoot/journeys.mjs switch-model    one
```

A journey is a saved `explore` session: clicks and keys found by role and label, then
`expect` checks on the result (`explore expect "Got it."`, `--not`, `--screen <name>`,
`--control N`). A `wait-scroll-idle` step with `area: "chat"` waits for the visible chat scroller's
scroll and geometry to stay unchanged for 500 ms (bounded to 8 s); it is test-runner synchronization,
not a guarantee that no later asynchronous activity will occur. They live in the app repo,
`desktop/tests/journeys/*.json`, so a change that
renames a button fixes the journey in the same commit. A failure names the step, what it looked
for, what WAS on screen, and a picture.

**Why these seven** (2026-09-26): the paths that would make the app useless if broken, each
ending in a check a user would make — first conversation (create, send, the reply lands under
the message), a permission ask approved twice, theme change, model switch (status bar AND All
Sessions), resume a past conversation, marketplace install, open a project. `shoot` opens
screens directly, so only these notice when the path TO a screen breaks.

**Why in `verify.sh --final`, not on request:** a check nobody runs goes stale. Adding one: record it
with `explore` (start where a user starts, not with `--screen`), end with `expect`, `save`,
then run `journeys.mjs <name>` three times.

**Taking turns and reusing passes (2026-12-19):** a run of more than 50 pictures, and the full click
paths, wait for the one machine-wide turn (`node scripts/lib/heavy-line.mjs status` shows the line).
A full `--check` or `journeys` pass is saved and reused by every session while the built app, these
tools, Chrome and the Office parts are identical; `--fresh` runs it anyway. When 20 of the last 30
screens time out AND the computer is measurably overloaded, the run stops with "NO RESULT" (exit 75):
not a pass, and not proof the code is fine. On a quiet computer the same timeouts are failures.
`node scripts/lib/check-passes.mjs report` counts runs, reuses and waits.

`shoot --check` also presses Escape once on every screen with something open and fails unless
exactly the top layer closed — or, for a screen whose entry sets `escapeStepsBack: '<why>'` (a step
inside a popup that owns its own ✕ and Escape, like the add-a-backup wizard), unless every layer stayed open.

Spec: `docs/archive/specs/2026-09-24-shoot-and-explore.md`. Tests: `node --test scripts/shoot/tests/*.test.mjs`.

## What changed since the last release

`node scripts/shoot/what-changed.mjs [--since v1.3.3] [--after .] [--themes a,b|all] [--only 'settings/*'] [--out <dir>]`
compares every shipping screen at the last release with the current code (`--help` lists every option):

1. **Release side.** A detached checkout of the newest `v*` tag at `scratch/release-<tag>` (made once, reused), with a
   hardlink copy of this checkout's `node_modules`. When the lockfiles differ it goes ahead and names the changed
   packages in `run.json` (a look change caused only by a package update cannot show). Then its **photo copy**
   (`what-changed/photo-copy.mjs`, at `scratch/release-photo/`): the release's own app code with today's photo-only
   screen list, practice pages and sample data laid over it, so the release can be photographed on every screen today's
   list knows. A screen the release cannot open is listed as such, never pictured from the wrong code.
2. **Pictures.** Both sides with `--freeze` (fixed clock, fixed "random", reduced motion), default themes YouCoded and
   Halftone Dimension (Destin, 2026-11-12). Developer catalogues and personal sample Pages are left out. Each picture gets a
   `<theme>.elements.json` beside it (buttons, fields, words, pictures with boxes; `--no-elements` turns it off).
3. **Compare** (`what-changed/compare.mjs`) into `<out>/changes.json` (format: `what-changed/FORMAT.md`). Every
   changed picture is then taken once more per side, and differences that also appear between a side's own two
   pictures (flicker) are dropped.

**The nightly comparison (Destin, 2026-12-13):** `node scripts/manage.mjs` with no `--changes` shows the Screens tab on
`scratch/what-changed/latest` (last release vs latest master, photographed each night on GitHub). Opening the board asks
`what-changed/latest.mjs` for a newer run in the background (at most every 30 minutes, 10 after a failure); the page never
waits for it. The tab's first line says how old the comparison is and, when the check failed (offline, `gh` not signed in,
no nightly yet), says it is the last one downloaded. `--no-latest` shows no run; `--changes <run>` shows that run. Code:
`scripts/screens-latest.mjs`, tests `scripts/screens-latest.test.mjs`. The board installed in the app's Pages folder does not do
this yet (its pictures need a route the Pages folder does not have).

`--compare-only <run>` redoes just the comparison (reusing the repeat pictures). **To look at a run:**
`node scripts/shoot/what-changed/answer.mjs [<run>]` does the next two steps for you. By hand:
`python3 pages/work-board/renderer/make_changes.py <run>`, then `node scripts/manage.mjs --no-git --changes <run>`; the
work board's Screens tab then has "Changed since <release>" and "New since <release>" filters, and each picture's
popup compares both sides. Restart `manage.mjs` after rebuilding, or it keeps serving the old page. A state marked
`newIn: 'after'` in the screen list needs a one-sentence "what to look for" in `screens/whats-new.ts` (a test enforces
it); the board shows it. Remove the release checkout with `git -C youcoded worktree remove --force scratch/release-<tag>`.

### The release review: Keep / Not this, or skip (Destin, 2026-11-02, 2026-11-12, 2026-12-13)

The Screens tab is for looking; it has no answer buttons. The release review is its own review deck. In plain words:

1. The assistant first asks "Review the changed screens, or skip the screen check?" (release skill, step 6).
2. **Review:** after the run is made, `node scripts/shoot/what-changed/review-deck.mjs <run> --candidate <commit>` writes
   and builds `<run>/release-review/release-review.json`: one slide per changed screen (both looks, before and after,
   Keep / Not this; a change that shows in many places is one slide naming the others) and brand-new screens grouped by area and
   then by the next level of the screen's path, at most 8 per slide, every one drawn ("Chat · files (1 of 3)"); Keep all / Not this /
   Other covers exactly the screens on that slide. It is served like every deck.
   The list of slides comes from the run (the Screens tab's own grouping), never from a client.
3. After he submits, `review-deck.mjs --collect <the deck's answers file>` writes `<run>/decisions.json`
   (Keep = keep; Not this and Other = Not this; a slide left unanswered stays unanswered).
4. `node scripts/shoot/what-changed/release-check.mjs <run> --candidate <commit>` exits non-zero, naming what is left, when:
   the run is for other code, a picture was not taken, anything is unanswered or its picture changed since, or anything is
   marked Not this. Only Destin's written override in the release skill's `release-overrides.md` lets a failure through.
5. **Skip:** `release-check.mjs <run> --candidate <commit> --skip "<his reason>"` records his choice and reason in
   `<run>/screen-check-skipped.json` and exits 0; later checks of the same run pass the same way and say so.

Answers live in `<run>/decisions.json` (format: `what-changed/FORMAT.md`); a new run starts with none. Code:
`what-changed/review-deck.mjs` and `what-changed/decisions.mjs` (shared with the check); tests:
`tests/what-changed-review-deck.test.mjs`, `tests/what-changed-decisions.test.mjs`. `pages/work-board/renderer/sample_run.py
<folder>` makes a pretend run (real pictures, invented differences) for building or photographing; never evidence about the app.
