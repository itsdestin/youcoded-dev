# Inbox rebuild: visual brief

What the Inbox does is approved. This covers only how it looks. Marks: **[saw]** in a picture, **[code]** read in source, **[opinion]** mine.

Checkouts (all under `/home/destin/youcoded-dev/worktrees/sessions/`):
- **PAGES** `workflow-review/youcoded`: the rejected Inbox, Automations, Pages. Old permission cards.
- **MASTER** `workflow-review-master-ref/youcoded`: old permission cards, no Automations, no `PageChatPane`.
- **POLISH** `polish-campaign/youcoded` (branch `session/polish-campaign`, another session's; read only): new permission cards **and** Automations and Pages. No Inbox.

Paths below are relative to `desktop/src/renderer/`.

## 0. Read first: the new permission cards are not on master

The redesign Destin approved on 12-23/24 (deck "Chat cards redesign", PR #892) was merged into `session/polish-campaign`, not master. **[saw]** Master still draws small solid green/blue/red pills. Using "latest master" literally would copy the look they replaced.

**[code]** PAGES is 5 commits (all Inbox drawings) on top of an older point of POLISH, which has 4,432 commits it lacks. A trial merge conflicts in 5 files: `pages/PageHost.tsx` and four practice-app files (`dev/workbench/`: `fixture-loader.ts`, `mock-shim.ts`, `screens/chat.ts`, `screens/pages.ts`). `components/inbox/*` does not conflict.

**[opinion]** Bring POLISH into the Inbox branch before drawing. Copying the cards across by hand means chasing dependencies through 4,432 commits. This is the launching session's decision.

## 1. Each complaint: cause and fix

Rejected files: `components/inbox/InboxParts.tsx`, `ColdCards.tsx`, `InboxView.tsx`. All causes **[saw + code]**.

| Destin's complaint | Cause | Use instead |
|---|---|---|
| Tags/chips should be on the right | `OpenCard`: `Pill` directly after the title, `Chip`s on a row under it | Session switcher row, `SessionStrip.tsx` ~2660: name left, `StatusPill` at the right end of the line; folder + project left and model right on line two |
| "Step 4 of 5" unclear, square, adds dead space | `Chip` (`rounded-sm`) in a row under the title, so the icon tile has a gap below it | Delete it. If progress matters, say it in words in the "Now" row. No chip row under a title |
| Bottom buttons, bare outlines | `Button variant="secondary"` × 3 (Open chat, Ask about this, Snooze) | Move them off the bottom: `ghost` icon buttons at the card's top right, as on Resume browser cards. The bottom holds only the answer |
| Iconography | `Glyph`: 36px bordered tile with a 20px icon | `KindIcon`, 16px, accent colour, no tile, on the title's first line (`ask-card/glyphs.tsx`, POLISH) |
| Notes button top right | `Bar`: outlined `Button` beside a taller `Select` | Notes becomes a tab, `ui/SegmentedTabs` (Project page: icon + label + count) |
| Layered headings | `Heading` (16px) used for both "Needs you" and each job, then a project line, card title, and a 16px question | One group label per job; the question is the card title. See section 2 |
| "Why this exists" is bare grey text on the card | `Labelled`, used by `Story` and `Weight` | `AskFacts` (`ask-card/AskCard.tsx`, POLISH): light panel, name column, value column, tapered lines |
| How options are styled | `Choices`: a bordered box per option, each with its own "Choose" button | New question card: `.ask-option` radio rows in one `.ask-panel`, then own-words box + filled Send on one line (`tool-card/AskUserQuestionCard.tsx`, POLISH) |
| Permission cards need the actual permission | `inbox-drawing.ts` holds no command, file or details | `PermissionAsk` (`tool-card/PermissionAsk.tsx`, POLISH). See section 3 |
| Stopped: grey text right of the model chip | `StoppedCards`: `Pill` followed by a bare `text-fg-muted` time | Put the time inside the status pill: "Stopped 2h ago" |
| Stopped: title centred on a huge icon | `items-center` against the 36px tile | 16px icon in an `h-5` box, `items-start`, title `leading-5` (`AskFrame` header) |
| Working / snoozed | `Working`: grey "doing" text pushed far right, nothing holding it | Session switcher rows; "what it is doing" on line two, left |
| After days away | Outlined + filled buttons, same tile and headings | Same card shell, `AskFacts` for what happened, one filled button |
| Manager leaves dead space | `chatRoom` adds right padding for the full height, but the pane is only `min(75%, 560px)` tall (`PageHost.tsx`) | Full-height right pane, as in Office comments. See section 4 |
| Notes "really bad" | `Notes`: 2×2 grid of equal cards with bare lines and outlined Edit | One column of settings-style rows. See section 4, Notes |
| Phone round button | `page-chat-fab`, `Button size="icon-lg"` (`PageHost.tsx` ~1102) | Full-width bar pinned above the bottom tiles, as "+ New session" is on the phone session menu |

## 2. Visual system

**Headings: at most two levels above any text.**
1. Group: job name, `SectionLabel` (12px medium grey), project at the right end of the same line. *Session switcher "Sessions in this window"; phone session menu groups.*
2. Card title: the question itself, 14px semibold. *`AskFrame`.*
- No "Needs you" heading: the page is the Inbox. Show the count in the tab.
- "Working" and "Snoozed" are the same `SectionLabel`. *Session switcher.*

**Card header.** Line 1: 16px icon, title, then at the right the status pill and quiet icon actions. Line 2, starting under the icon: folder icon + chat name. *`AskFrame` for alignment; Resume browser for actions at the top right.*

**Pills and chips.** Status is a round `Pill` with `dot`, right end of line 1, one per card, with time inside it. No `Chip` in the Inbox. *Session switcher.*

**Icons.** `KindIcon`, 16px, accent, no tile. Question = `question`. Permission = the action's own icon (terminal, file, globe…). `KindIcon` has no stopped or finished drawing: add both to `glyphs.tsx`, taking the shapes from `StoppedIcon` and `CheckIcon` in `Icons.tsx` (those two are faded to 60%, so do not use them directly). *New permission cards.*

**Facts.** Never loose on the card; always `AskFacts`. *"Use Calendar: Create Event?" permission card.* Suggested rows: Why · Now · Takes · Holding up · Undo. "What you're deciding" becomes the line under the title (`why`).

**Buttons.**
- One filled button per view. In a permission card, the three coloured buttons are the answer.
- Everything else is `ghost`, icon-only with a `Tooltip`, 28px (44px on phone).
- **[code]** The app has no shared soft-filled button. `raised` (panel fill + thin edge) is nearest, meant for controls over pictures. The Money page's soft buttons belong to that page alone. A new soft style would need Destin to see it.

**Choice rows.** Dot, bold label, grey consequence after it, wrapping under itself. "Suggested" is a `Pill tone="info"` at the right end. Selected = accent tint. *New question card.*

**Closed cards.** Two lines, same shell and header, no facts. *Session switcher.*

**Spacing.** Card padding 10px; header to panel 10px; panel to buttons 10px; between cards 8px; between groups 16px. No full-width divider; tapered lines inside panels only. *`styles/ask-card.css`; Destin: "no fully bisecting horizontal lines".*

**Where the design guide loses to Destin's words**

| Guide (`2026-10-13-ui-design-guide.md`) | Destin |
|---|---|
| Secondary buttons are outlined | "not a huge fan of the bare outline styling" |
| Chips go right under the name | Right-hand side |
| Date is grey text at the bottom right | Hates bare grey text beside the chip |
| Icon centred against title and description | Hates the title centred on a big icon |
| Permission and question cards not covered | Now settled by the approved Chat cards deck |

## 3. Permission card inside the Inbox

What the new cards show **[saw, both themes; code]**, top to bottom:
1. 16px icon + bold plain question ("Change Header.tsx?", "Install the project's packages?"). "1 of 3" at the right if several wait.
2. One grey line, when needed: what Always allow covers, or the danger note.
3. One light box with the real thing being agreed to:
   - short command: `$ npm install` + copy button
   - long command: numbered plain steps, then "Show the command"
   - file change: name, folder, +1 −1, the changed lines
   - service or picture: fact rows
4. One row of equal-width buttons: **Always allow** (blue) · **No** (red) · **Yes** (green). Always allow opens a menu when there are several versions, and is absent on some requests.
5. No opens a "Do this instead…" box with Back and Say no.
6. Danger: the whole card turns red with a warning triangle. Always allow then asks to confirm: Always allow / Just this once.

In the Inbox **[opinion]**:
- Order: header → story panel (`AskFacts`: Why, Now, Holding up) → permission box → buttons.
- **Nothing between the permission box and the buttons.** Destin: "buttons should always be directly below the command line with no copy in between."
- One card, one title. Do not put a finished permission card inside an Inbox card: that repeats the title and icon. Pass the story in with the `card.thing` content, above the box, so `PermissionAsk` draws the only frame.
- Same order, colours and words as in chat. Show only the Always choices the assistant sent. Destin: "straightforward and direct passthrough".
- Pass `noKeyboard`, or Enter anywhere on the page could answer Yes.
- The photo example should be a danger card: "Delete 214 duplicate photos?", red, with the real command or folder and count.

## 4. Layout directions

### A. Two full-height panes: list left, manager right (recommended)
- **Wide:** the list fills the left. The right pane (about 360–400px) runs top to bottom, always open, with `SegmentedTabs`: **Manager | Notes**. One open card at a time in the list. The project menu sits in the list's top row.
- **Phone:** the list, with a full-width "Ask the manager" bar pinned above the tiles. It opens a full-height sheet with the same two tabs.
- **Dead space:** none beside the list, because the pane is full height and always has content. The list drops its `max-w-3xl` limit and fills its side.
- **Borrowed from:** Office document comments (full-height side panel) **[saw]**; phone session menu's pinned button **[saw]**.
- **For:** fixes the docked-manager complaint directly; "Ask about this" lands in a pane already in view; removes both the Notes button and the round button; keeps the approved "One open at a time".
- **Against:** the list is narrower all the time. With few items the list's lower half is empty, though Working and Snoozed help fill it. Below about 900px it must switch to the phone form.

### B. List and details
- **Wide:** narrow grouped list left; the selected card in full on the right, with the manager's message box at its foot. Notes is a list entry.
- **Phone:** the list, then a full-screen card with Back.
- **Dead space:** a short card leaves the detail pane half empty.
- **Borrowed from:** Resume browser **[saw]**.
- **For:** most room for a card that explains everything; steady position while working through items.
- **Against:** **Destin turned this down** in question E-1 (picked "One open at a time" over "List and details"), and its listed drawback was little room for the manager. Show it only labelled as reopening that choice.

### C. One column, manager at the bottom
- **Wide:** tabs **Inbox | Notes** at the top, one centred column, a message box pinned at the bottom. Replies open above it.
- **Phone:** identical.
- **Dead space:** wide side margins, even on both sides, as in chat.
- **Borrowed from:** the chat screen's message box; Project page tabs **[saw]**.
- **For:** simplest; same on phone; the manager is always one tap away.
- **Against:** a manager reply covers the list being discussed. Wide windows still look empty at the sides, close to the original complaint.

**Choice: A [opinion].** It is the only one that answers the dead-space complaint without reopening an approved decision. Draw C as the alternative.

### Notes, in any direction
One column of boxed rows: 16px icon, title, one-line summary, chevron, opening in place. *Settings list; `ui/FoldRow`.* Order: Goals (open), Chats, Preferences, Log, Archived. Each opened note is text in one panel with a quiet pencil at its top right. No 2×2 grid, no "Back to inbox".

## 5. Traps

- **`tool-card/PermissionButtons.tsx` in MASTER and PAGES** is the old look.
- **Automations cards** look like a natural source but contain what was rejected: 36px tile, chips under the title, heading over heading.
- **`AskBubble`** is shaped for chat: 470px wide, one sharp bottom-left corner. Use `AskFrame` in a card with even corners.
- **`.ask-danger`** has a −10px margin and that same sharp corner. `.nested-ask` (used by `specialists/SpecialistAskBlock.tsx`) evens the corners but sets the margin to 0, so inside a padded card the red becomes an inset box. For a danger card, give the Inbox card no padding of its own.
- **`PermissionAsk`** sends real answers through `window.claude.session.respondToPermission`. A drawing needs `custom.answer`.
- **`PermissionAsk` has no slot for the Inbox's status pill or its Open / Ask / Snooze icons.** Its top right shows only the count, or Back while confirming. It needs a small addition (extra content for `aside`). Do not solve it with a second header above.
- **The Always allow confirm step** redraws the card with only the command or file, so the story panel disappears until Back. Acceptable, but photograph it.
- **`AskFacts`** scrolls past 320px and its name column is 64px, or 96px if a name has a word over 8 letters. Keep names short.
- **`page-chat-fab`** and the floating pane serve every page, including Money. Destin chose floating for ordinary pages (11-05, "Floating over the page"). Change the Inbox only; changing the rest is a separate question.
- **`PageChatPane`** is built to float. Full height needs its position and size passed differently from `PageHost`; its inner chat can stay.
- **`StatusPill`** (`SessionStrip.tsx`) has a breathing dot and fixed session wording. Use `ui/Pill` with `dot`.
- **Shared parts differ between PAGES and POLISH.** Check props in the checkout actually built on.
- **Only in POLISH:** `ask-card/`, `styles/ask-card.css`, `PermissionAsk`, `ApprovalGroup`, `permissions/ScopeChoices`, `CopyButton`.

## 6. Limits of this review

- Pictures were taken in two themes, youcoded and midnight. Midnight was viewed large only for the new cards and the docked manager.
- Seen only as small thumbnails: Library, Manage pages, Resume preview in midnight, project files and conversations, open tasks, Marketplace on phone, page settings.
- No direction here has been drawn. Widths and the 900px switch point are estimates.
- The merge was only tried, not done; whether the merged app runs is untested.
