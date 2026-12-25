---
status: active
---
# Chat cards: technical design

Built to the approved Before build rows and `pictures/` of `chat-cards.json`. Drawn reference code:
`youcoded/desktop/src/renderer/dev/workbench/mockups/{card-parts,CardRest}.tsx` (deleted at the end of the build).
Base: `session/polish-campaign`, merged into `session/chat-cards-redesign` (8b416dc79).
No permission rule, floor or grant width changes. Paths below are under `desktop/src/renderer/` unless they start with `main/` or `shared/`.

## Foundation: `components/ask-card/`
- `AskCard`: frame, icon, title, `aside`, `why`, `danger`, thing, foot. Replaces PendingAskBubble's inner padding for asks. Danger = whole card tinted, triangle mark.
- `AskButton` (tones yes / no / always), `AskFoot`, `AskFacts` (rows with tapered rules), `CommandBox`, `ThingBox`.
- `StepIcon`, `StepBox`: shared by the opened list.
- `shared/command-words.ts`: `commandTitle(command, description)` gives `{ ask, done }` for common commands, else the description, else the start of the command. A joined-up command is named only when EVERY part is known or harmless (`cd`); otherwise the description. A title never claims less than the command does: a command the danger list matches is always named by its danger family.
- `shared/command-lines.ts`: `commandLines(command)` splits for DISPLAY on unquoted `&&`, `;` and new lines, text kept verbatim; `||`, pipes and redirects stay on their line; null (heredoc, group, unbalanced quote, substitution holding a separator) means show whole. Never used for a permission decision.
- `ask-card/danger.ts`: `dangerOf(tool)` = `denyListed`, `floorStop`, a DESTRUCTIVE_DENY_LIST match on the command (every provider), or Full auto's outside-project edit. Gives title and note from `deny-list-copy.ts`.

## A. Requests
- `ToolCard` draws an `awaiting-approval` tool as `ToolAskCard`. Everything a Yes covers is on the card without opening it: whole command, whole change (scrolls), full address, every argument.
- `PermissionButtons` keeps its decision logic and new layout: Always (left), No, Yes (right). Focus starts on Yes; Always is never the start. `noKeyboard`, `blocked`, `suppressAlwaysAllow` behave as now.
- Always allow: a menu of the choices with each `limits` sentence (load-bearing) and its parts; a dangerous one goes to the confirm card. Admin keeps its three scopes. Claude Code file edits offer no lasting choice: its only one (`acceptEdits`) also allows deleting and moving files unasked.
- No: opens the text box. `decision: { behavior: 'deny', note }`, note trimmed, max 2,000 characters. Main composes the result (`shared/declined-result.ts` `declinedResult(note)` / `declinedNote(text)`): native broker for our engine, `withDeclineReason` and `takeCommentAnswer` for Claude Code. `note` never reaches Claude Code as a field. Antigravity, browser, money, loop, step-limit and outside-agent requests cannot pass on a reason, so No answers at once there. No keys while the box is open; Esc closes only the box.
- One at a time: `AskQueue` in ChatView holds tool asks, helper asks, the four browser asks and the money ask, in first-seen order (password first, no-longer-answerable last). The card on show never changes while it is still waiting. A card that replaces an answered one ignores presses for 400 ms and ignores held keys, so a double press cannot answer it.
- Password, outside comments, outside edit, loop / step limit, website, trust, spending limit: as drawn. A failed or unconfirmed answer keeps its note, under the buttons.

## B. Steps
- Closed row unchanged. `splitIntoBubbles` keeps an ordered `steps` list so reasoning sits among the tools; `buildToolGroupHeadline` counts "reasoned". Reasoning alone is one closed row.
- Opened: `max-height` scroll list with the app's scroll fade, `StepBox` per step, follows the newest while working unless scrolled up. Bounded drawing for long lists (`renderer-lists.md`); 166 steps is a real turn.
- Command: numbered lines, then `# N lines of output`, opening in place; error lines tinted only when the step failed. Background commands keep Stop, live output, exit facts and the log path.
- After No: "Permission denied" pill; opened shows the request and "You wrote: …" from `declinedNote`.
- Raw views become labelled fields; the original stays under Details.
- Running time only from a real start time.

## C. Questions, plans, startup menus
- `AskUserQuestionCard`: one question per page, Back · box · count · Next / Send. Answer payload unchanged. Leaving a question unanswered stays impossible; dismissing stays possible.
- Plans: plan text inside the card; Yes lists the choices Claude Code is showing now, by number, through `answerPlanMenu` unchanged. An unreadable menu still shows no buttons.
- `PromptCard`: colour, sign-in and trust drawn as approved, matched by known title and rows; anything unmatched uses the generic layout with every button. Keys 1 to 9 stay.

## Tests
Update tests that name old labels or order; never weaken what a test protects. New: display split round-trips, titles never understate danger, queue order and double-press guard, note reaches each assistant and is bounded, 1,000-step list, unmatched startup menu shows every choice.
