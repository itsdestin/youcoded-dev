---
paths:
  # Workspace-root paths, written plainly (see feature-flow.md): a worktree session's project
  # root IS the worktree, so the plain form fires there too.
  # docs/active/reviews/ holds review FILES (.md), never deck specs, so it is not listed:
  # audit-anchors.mjs fails a glob that matches nothing tracked.
  - "docs/active/design/**/*.json"
  - "scripts/ui-review/deck/**"
  - "scripts/ui-review/templates/**"
last_verified: 2026-11-19
verify:
  - path: scripts/ui-review/templates/questions.json
  - path: scripts/ui-review/deck/AUTHORING.md
  - path: scripts/ui-review/deck/preview.py
  - path: scripts/ui-review/deck/selfie.py
  - test: scripts/ui-review/tests/test_words.py
---

# Review deck — the one surface Destin answers on

`python3 scripts/ui-review/review-cards.py <command> <spec.json>`; copy `scripts/ui-review/templates/<kind>.json`. Every field and refusal: `deck/AUTHORING.md`.

## Every feature: ONE growing deck
A feature never gets a separate deck per question, round or step; a separate `templates/<kind>.json` deck is only for one-off questions outside any feature. Older separate decks come in with `import-earlier`. A page holds questions (Understanding: scope, rules), choices or pictured options (Design), statements, lists, and `screen` steps (wording, after the build). Contracts are retired.

## One growing deck per feature
**Invariant:** `"grows": true`: one spec re-built each round, AT one `"stage"`; a change he asked for needs `reopened` or `resolved`; his question or confusion is never answered in chat: reopen it `reframed` (fuller today/problem, answer in the options; chat only says the round is ready); answered topics fold into "Previously answered"; reopening never resets settled rows and shows what changed; every current-stage page has a bar. A page is a heading + one line; a title, row or page line citing a round or step id is refused (use `more`). An open row's `more` is today/problem/change; `"visual": true` needs a `picture`. A page comment, general note or note on an unanswered step is never dropped: the next build is refused until `notes_handled` says what was done. After the build: lists "What changed while building", and "Found in review" once reviewed. A hands-off deck (`"hands_off": "<his words>"`, stage `after` only) adds "What you asked for" and "Choices I made for you".
**Why:** "sticky note" (round 8). **Guard:** `test_grows.py`, `test_rethink.py`, `test_hands_off.py`, `deck-render.test.mjs`.

## Few questions, never the same one twice
**Invariant:** one card per decision. A typed answer needs `resolved`/`reopened`; a `reopened` card must have changed; a chat answer goes on its card as `answered`; each stage holds its own kind of open topic unless `late`; the stage moves only when finished (AUTHORING "Few, never twice").
**Why:** "far too many and often duplicative questions" (2026-12-13). **Guard:** `test_round18_checks.py`, `test_import_earlier.py`.

## Lists: one kind of row per card
**Invariant:** a words step with `calls` is ONE kind: facts (`context: true`), his to change (a tick and a pencil per row; a row neither ticked nor changed is "not looked at", never approved), or results (every row a `result`; run/skip checks carry `more`). Mixed lists are refused. `trail`, `more`, `reuse`, `picture`/`before` follow AUTHORING.md; no "Details" fold. Each page ends with a comment box.
**Why:** "why is it the only row in this card that has the… chip?" (round 8). **Guard:** `test_rethink.py`, `test_serve.py`, `deck-render.test.mjs`.

## Wording is edited on the real screen, after the build
**Invariant:** no text box per label. A `screen` step edits `shoot --page`'s scrubbed still copy; `liveScreen` adds Use it / Edit words. Only if he asks earlier: a frozen mockup (`mock/<name>.html`).
**Why:** boxes were "terrible". **Guard:** `deck-render.test.mjs`, `freeze.test.mjs`.

## A slide decides, not the deck
**Invariant:** `runs`/`labels`, `"pick": "several"`, `"answer": "words"` sit on the SLIDE. **Guard:** `test_spec.py`, `test_words.py`.

## Questions have four fields
**Invariant:** questions share a page until a marker (`{"id", "page", "intro"}`). Each carries `today`, `problem`, `proposal`, `options[]` (`pros`, `cons`, at most one `recommended`); inline "Today: …" is refused. Every Today says how it was checked (`checked`).
**Guard:** `test_words.py`.

## Look at it before he does
**Invariant:** `preview <spec>`, READ `preview/<spec name>/contact.png`, then `serve` (answered decks: `--no-build`); paste the printed link as the turn's last line. A change under `deck/` ships only after `selfie` shows him before and after.
**Guard:** `test_cli.py`.

## Themes and pictures
**Invariant:** never hand-order `themes` (the deck opens on his app's theme; `--theme` overrides, `"theme": "fixed"` pins). A picture step shows ONE full-window shot. A question's or option's picture is a real app screenshot from `shoot`/`explore` (labelled; `crop-shot` keeps the label), never a drawn or frozen mockup; other subjects set `not_the_app`. Every picture says what it shows with `"shows": "today" | "proposed" | "built"` (a small corner label; an open topic's picture without it is refused on a growing deck; a before/after row defaults Today / Built). A growing deck may hold a pick between pictures: a words step with `variants[]` carrying `picture` and `shows` (adds None of these). **Guard:** `test_spec.py`, `test_shotmark.py`, `test_choices.py`.
