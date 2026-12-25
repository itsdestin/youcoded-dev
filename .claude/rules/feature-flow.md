---
paths:
  # Workspace-root paths, written plainly like landing-page.md's `scripts/ui-review/**`:
  # the audit's glob check requires a slash before a `**/` prefix, so `**/scripts/…`
  # matches nothing at the root. A worktree session's project root IS the worktree, so
  # the plain form fires there too.
  - "scripts/ui-review/deck/**"
  - "scripts/ui-review/review-cards.py"
  - "scripts/ui-review/contract-agent.md"
  - "scripts/ui-review/code-reviewer.md"
  - "scripts/ui-review/ux-tester.md"
  - "scripts/ui-review/grader.md"
  - "scripts/ui-review/tester-kit.md"
  - "docs/active/design/**"
  - "scripts/close-out.sh"
last_verified: 2026-11-10
verify:
  - path: scripts/ui-review/deck/contract.py
    contains: "def check_contract"
  - path: scripts/ui-review/contract-agent.md
  - test: scripts/ui-review/tests/test_contract.py
  - test: scripts/ui-review/tests/test_words.py
  - path: scripts/ui-review/templates/walkthrough.json
  - test: scripts/ui-review/tests/test_rethink.py
  - path: scripts/ui-review/deck/gate.py
    contains: "def check_gate"
  - test: scripts/ui-review/tests/test_gate.py
---
# Feature flow — the deck is the one surface

No contract. Depth: `scripts/ui-review/deck/AUTHORING.md`.

## The order
1. **Explore first:** screens, code, his earlier decisions.
2. **First deck.** "Here is how I understand this" (Holds / Fails), then scope and hard-rule questions, and one skippable box for how he pictures the screens.
3. **Design.** First a fresh helper on `reference-finder.md` picks three to five finished screens to match. Then two to four designs per screen, made in the app where the finished screen will live, with a fake backend. Before he sees one, a fresh helper on `wording-editor.md` goes over its words. (Hands-off work uses both helpers too.) When he picks: remove the others from the app, then show every state on one card (`states_of`): the usual five, plus what a fresh helper finds by asking of each part "what if this is late, missing, or left open through a restart?". Steps 2-7 are ONE growing deck per feature (`"grows": true`), AT one `"stage"` you advance; never a new deck per step.
4. **Before build pages**, ending in the checks menu.
5. **Build**: connect the approved screen to the real thing; anything visible that has to change goes to him first; the checks he switched on run, then the grader, then a list "What changed while building": each row built as planned, or adjusted and why.
6. **After build pages**, the main steering round. Finished when `review-cards.py walkthrough-check <before.json>` passes: every request is a row (`"from"`, or `"dropped"` with why), every approved design has its finished screen beside it, every check left on has a result, both lists are there and answered, and he changes nothing. No merge without his word.
7. **Wording pass** on the real screens (`screen` steps), last.

**Hands-off:** when he tells a session to do the work without him (no questions, no feedback), that is the go-ahead: skip steps 2-4, ask nothing, bring no earlier deck. Explore, follow the design guide, run default checks; stop for money, deletion, privacy, anything hard to undo. End with ONE growing deck at stage `after` with `"hands_off": "<his exact words>"` and the lists "What you asked for" and "Choices I made for you" (`templates/hands-off.json`); `walkthrough-check <deck>.json` gates it. **Route:** name it in your first message, then go ahead. **Guard:** `test_gate.py`, `test_rethink.py`, `test_hands_off.py`.

## What is asked, shown, listed, never shown
**Invariant:**
- **Asked in words, early:** scope and hard rules (money, privacy, anything that removes or changes a control, where understandings differ).
- **Decided on drawings, early, never in words:** layout, placement, the path between screens, how parts interact.
- **Listed as rows:** defaults and phone layout first, then failure states, sizes, order, speed. Unsure: list it.
- **Wording:** last, on real screens (early only if he asks, on a mockup).
- **Never shown:** code organisation, libraries, a reviewer's raw report. Tests added or removed ARE shown, plainly.


## Reuse the app's own parts
**Invariant:** per screen, adopt every existing part that could do the job and record what is reused and new behind each design's (i), never in chat.

## The walkthrough, before and after
**Invariant:** the growing deck's Before and After build pages, same pages: asked for · screens · behind the scenes · choices · checks · what is left. After the build, rows he approved, unchanged, fold shut (`approved_before`).
**Guard:** `test_build.py`, `test_rethink.py`, `test_after_repeats.py`.

## The checks menu
**Invariant:** before the build the Checks page lists every check and reviewer (`scripts/ui-review/{code-reviewer,ux-tester}.md`) with Will run / Skip and why for THIS build. **On unless he switches them off:** code review, tracing rows to answers, the fresh grader (`grader.md`), the done gate; the UX tester is off unless asked. A comment on a check goes to that checker. After the build each chosen check is a row with status and proof; the code review's row carries `"check": "code-review"`. Never report a check not run.
**Guard:** `test_gate.py`.

## Records
**Invariant:** `docs/**/*.answers.json` are tracked; older separate decks of a feature live in its `earlier-rounds/`. **Guard:** `test_grows.py`.

## The build stage
**Invariant:** design → reviewer rounds in `docs/active/reviews/` (cap three) → tasks → build (`.claude/rules/performance.md`).

## Older work with a contract
**Invariant:** a feature with a signed `<feature>.contract.json` finishes under it (`contract-check`, `close-out.sh`). Write no new contract.
**Guard:** `test_contract.py`, `close-out-contract.test.sh`.
