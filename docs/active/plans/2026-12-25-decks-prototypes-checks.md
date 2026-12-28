---
status: active
---
# Second part: decks, prototypes and screen checks

Follows `2026-12-25-decisions-page.md`. Destin saw the rerun (`docs/active/design/2026-12-23-agent-workflow/trial/results.md`) and said "you can continue" on 2026-12-25: first make the tool copy approved text in full, then build this part. Same branch, `session/agent-workflow-redesign`. Nothing is on for other chats until he has seen it.

## What he approved, copied in full
A changed row carries his own words, which win over the row.

### L-second: What follows only if the first test passes
- **deck** Each deck opens with your goal and the list of parts, and every row says when it happens and what changes. The deck tool would refuse a row that does not.
- **proto** A design cannot be called finished while unpicked versions are still in the app. Approved and finished pictures appear side by side, with differences pointed out.
- **checks** A deck with one of the simple screen mistakes does not reach you until it is fixed. You approved this earlier. If a check flags something that is actually fine, the check gets corrected, so agents do not waste time working around it.
- **cost** Work will start a little slower. Agents have to sort your decisions and pass more checks first. If that turns into busywork, it gets cut.

### L-proto: How a design would become the real screen
- **same** Every design is made in the app itself, in the place the finished screen will live. It uses made-up chats and devices until the real ones are connected. There is nothing to rebuild. The design is the screen.
- **pick** When you choose between designs, the others are removed from the app straight away. Their pictures stay in the deck, so you can still ask for one back. Later rounds change the one you picked. The first way becomes the only way.
- **states** You see every version of a screen before it counts as approved. That includes loading, empty, something went wrong, offline, and the phone.
- **connect** After you approve it, building only connects the screen to the real thing. If anything you can see has to change, it comes back to you first.
- **check** Pictures of the approved and finished screens are compared automatically. Differences are fixed or shown to you. This catches things that moved, but not whether buttons work, so that is still tested separately. The tool would flag differences, and take pictures of the whole screen, including parts you scroll to.

### L-decks: How decks would change, unless you change it
- **k1** Staying: one deck per feature, at any length, from first questions to finished build. So do your comment boxes, the lists of small choices, and choosing which checks run. Nothing here is removed.
- **k2** Better: every row has to say when you would run into it and what changes for you. The deck tool would refuse a row without it, as it already does for questions. Rows get the same treatment as questions.
- **k3** Better: a picture shows what comes before and after it. For anything with steps, you would see the steps side by side. Related screens are shown together, including the phone.
- **k4** Better: a finished screen appears beside the picture you approved. You can see at a glance whether it was built the way you chose. Both are on the card. A helper compares them first.

### L-fix: How wording and screens would get better
- **copy** Before designing, a helper finds two or three finished screens that do the same job. The new screen copies their parts, and the deck shows them next to it. Anything newly invented is pointed out to you.
  > wont always necessarily be "the same job", but it should look through a bunch of screens and choose a handful that will provide the best visual/vibe reference for whatever we're building
- **words** Agents get a short wording guide built from your own corrections. It has before-and-after examples and a list of words the app already uses. You would approve it first.
- **auto** A check catches the simple things before you see them. Lines across boxes, scrolling lists that cut off sharply instead of fading, button order, uneven heights, labels written as questions, and changes to your exact words. A deck with one of these problems would not reach you until it is fixed.
- **early** Wording is written properly from the first design. You still do your final wording pass on the real screens, but you stop seeing rough text before it. A helper who only does wording goes over each design before you see it.
- **warn** Every warning has to earn its place. The agent asks in order: can we prevent it, can it fix itself, can the person do something? If not, it is not shown, unless it is about safety, privacy or losing work.

## Pieces
- **A. Copying:** `scripts/ui-review/deck/decisions.py`. An entry with no words of his (ticked, picked, approved) keeps the whole text he approved, not only its headline. Cause: trial run S09.
- **B. Screen checks:** `scripts/shoot/`, `scripts/ui-review/design-check`. The six simple mistakes named in L-fix/auto, found on the real rendered screen.
- **C. Deck and prototype gates:** `scripts/ui-review/deck/`. Goal and parts first; every row says when and what changes; approved beside finished; no finish with unpicked versions left in the app.
- **D. Joining B to C:** a deck with a screen that fails B does not build. After B and C.

## Rules for all pieces
- Extend what exists; delete what a piece replaces. No second tool for a job one already does.
- A check that flags something fine is corrected, never worked around. There is no per-deck off switch.
- Decks already in progress in other chats must still build and save.
- `session/workflow-review` owns `find-answers.mjs`, `workspace-start.mjs`, `CLAUDE.md`, `ux-tester.md` and lines in `feature-flow.md` and `review-deck.md`: do not edit those here. Never write to the Mesh worktree.
