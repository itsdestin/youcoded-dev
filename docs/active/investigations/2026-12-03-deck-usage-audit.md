---
status: active
---
# How sessions are using review decks: audit, 2026-12-03

**Checked:** every deck built since the new deck system landed on Nov 18, measured against the 85 decisions you made from Nov 9 on. Those decisions come from your answers on every round of the deck rethink, your messages in this chat, and your messages in other chats.

| Deck | System | Stage | Session |
|---|---|---|---|
| Waiting notice | new | finished | waiting-notice |
| Comment box after-build | old walkthrough | finished | comment-box |
| Media creation | new | design | 267-media-creation |
| Design guidance | new | design | 150-design-guidance-rebuild |
| Phone menu | new | design | narrow-screen-proposals |
| Alternatives page | new | design | discoverability |
| 3 discoverability question decks | old | — | discoverability |
| Pages sharing | new | understanding | 90-pages-finish |
| Test-suite designs | old (picture pick) | — | test-suite-rethink |
| 7 campaign decks | old | — | marketing-suite |
| Code review, 4 rounds | old | — | code-review |

**Method:** four reviewers each photographed every page of their decks, at full width and at a narrow window size. They worked from private copies, so no session's live deck or answers file was opened. I re-checked the biggest claims myself (marked **verified**).

---

## The short version

Most of the bad decks are **not sessions ignoring the rules. The rules and the tool sent them there.** There are four causes:

1. ~~Out-of-date sessions never got the new system.~~ **Corrected by Destin, Dec 13:** "this was not the issue. its fine that only new sessions get the new deck. the new sessions with new decks were the source of any/all failures i mentioned." Fix 1 (refuse an out-of-date builder) is dropped.
2. **The always-read instructions still point to the old deck.**
   - CLAUDE.md says "four or more questions → copy `questions.json`". That makes a separate, non-growing deck every time, and never mentions the growing deck.
   - The deck rules open with a menu of seven separate deck kinds (Approve, Brief, Choice, Decide, Clip, Live, Question). "One growing deck per feature" only comes after that menu.
   - The retired contract template is still in the templates folder, and the authoring guide still lists it.
   - Discoverability followed these instructions exactly and built three separate question decks on Nov 27.
3. **The growing deck can't hold one kind of design question.** The design-stage rule says drawings belong inside the one growing deck. But the builder refuses the "pick one of these pictures" slide in a growing deck (**verified**). So the test-suite session had to build a separate pictures deck, with the broken footer you screenshotted.
4. **Switching from separate decks to a growing deck loses everything you said before.** No step brings earlier answers across.
   - Pages sharing started a fresh growing deck on Dec 3 with none of your answers from its ~30 earlier decks.
   - You had to say "again", "I thought we had previously established", and "please review all of my previous messages".
   - Code review round 4 got the same from you: "I definitely answered some of this already".

---

## What sessions did wrong on their own

These are the sessions' calls, not the tool's.

1. **Design guidance dropped your written vision.** You asked for the design kit to be "filterable and sortable", with clear hierarchy, showing where each button or error type is used. Nothing in the next round mentions any of it, and none of the drawings offers filtering or sorting. Your notes on picks were all handled; free-text answers have no tracking.
2. **Media creation has asked about the "Reading" pill six times.**
   - Each round is a whole-window screenshot with a pill about 65 pixels wide, never zoomed in.
   - Your last three notes asked for a pill or bubble, not the flag it introduced.
   - Its current pick is between "label on a box" and "own line at the foot", and it recommends the one you never asked for.
3. **Media creation half-overrode your "plan/build all of these together".** The page still says "pictures come first, then read-aloud, then video".
4. **Design guidance asks "what should the situations be called?" but both options have identical names.** They differ only in grouping, so the question can't be answered by picking. The cards also use internal shorthand ("Bare, Meta unreadable, cc, native, stress"), and its drawings are a made-up tool screen.
5. **Phone menu has been yes/no on one drawing for three rounds.** Each round is about small spacing changes. After the first round it never showed alternatives, its pictures are tight crops with chat text bleeding through, and the "Games" tile is cut off.
6. **Discoverability's third question deck never reached you.** Its questions were folded into the alternatives drafts without your approval. Several of its cards have no options at all, just Yes/No/Other.
7. **The test-suite designs deck asked product questions you called out of scope.** "This kinda seems beyond the scope of what I asked you to do", twice.
8. **The comment-box after-build deck says "As proposed in chat."** You can't see chat from inside a deck. It also put four different lists on one page titled "Checks".
9. **Early code-review and campaign cards were one-liners.** You answered "confused", "what?", "super undercooked", "idk what this means". Cards written after the four-field rule (Today / Problem / Proposal / Options) are mostly fine.

---

## What the tool does wrong (fix once, every deck benefits)

1. **The footer in your screenshot.** The "pick one picture" footer is a three-column grid from before the microphone existed. "None of these" and "Other" take two cells and leave the third empty. At narrow widths Save & Next drops to its own row, and the footer covers the picture behind it.
2. **Pictures are drawn at a fixed width of about 585 pixels.** That leaves empty space beside them, and the tool never zooms in on the part the question is about. Attachment tiles are about 220 pixels wide, too small to read. On the comment-box deck, the before/after pictures of the bug itself were folded away behind "Attachments 2".
3. **Page intros go stale.** When a page shrinks, its one-line intro still describes what used to be there. Media creation says "pick one each" on a page with one question. Finished Understanding pages still say "Mark each one Holds or Fails".
4. **Fully answered pages stay as separate near-empty pages.** On media creation, design guidance and waiting notice they say "Nothing needed from you". They lengthen the deck and make the progress bar look mostly done.
5. **Finished-stage pages are walls of "You answered…" lines.** The question, its pictures and its options are hidden behind "Show the full card". One says "anything wrong goes in the comment box at the foot of the page", but finished pages have no comment box.
6. **The wording page repeats "Click any words… retype them" three times:** the page intro, every card, and a third line on every card.
7. **The finish dialog's "N steps have no answer" message** repeats the page name once per question, about 15 times in a row.
8. **The builder only checks shape, not sense.** It checks that a visual question has a picture. It doesn't check that options actually differ on what the question asks, that page intros match their contents, or that free-text answers got a "what I did" line.

**Already fixed this week, not counted above:** wording screens now zoom onto the notice, keep the theme font, and let you edit the notice text (Nov 28).

---

## Checked and dropped

- **"Rows approved without looking" on the comment-box deck.** A reviewer read matching timestamps as a bulk auto-approve. In fact a "Passed" status is only saved when someone presses that row's status button; the matching times are just when the page was saved. So you set those yourself.
- **The rejected History button.** It doesn't appear on any growing deck; it's hidden there. It is still on the old non-growing walkthrough deck, and no session used it.

---

## Destin's answers (Dec 13) and what was done

- **Extra problems he named:** "far too many and often duplicative questions/quick-check rows"; new rounds "confusing to navigate and poorly organized, with changed/new questions that actually need my response being difficult to find"; "resetting questions and asking me the same thing across multiple rounds for no real reason or obvious change". Built: the builder refuses a reopened card that did not change; rules say one card per decision, never twice. Finding what needs him in a new round is a design question for the next round.
- **The always-read instructions:** the ui-mockup skill was a source too (it still sent sessions to a separate questions deck and a contract). Fixed with CLAUDE.md, the rules and workflows.
- **Footer:** "also just kinda broke when the browser/question scales differently". In the footer fix.
- **Wording screens:** "often the wrong text is editable and the right text in question is inaccessible/unclickable". Fixed for clipped, faded, scrolled-out and see-through-covered text.
- **Fixes 2-7:** all approved and built (fix 6, screen beside question, comes as drawings first).

## Proposed fixes

None of these adds a new deck variant.

1. **Out-of-date sessions:** the deck builder refuses to build when its own copy of the deck tool is behind master's, and says "update your branch first". A session can then never build an old-style deck again.
2. **One set of instructions:**
   - CLAUDE.md, the deck rules and the authoring guide point every feature to the one growing deck.
   - The kind menu becomes "what a page inside the growing deck can hold".
   - The contract template is deleted.
   - `questions.json` stays only for a one-off set of questions that isn't part of a feature.
   This is the "one template, fixed pages per stage" plan, still waiting on your OK.
3. **"Pick one picture" works inside the growing deck,** so design drawings never need a separate deck.
4. **Bringing earlier answers across:** a growing deck can import the answers from a feature's older separate decks as "Previously answered", so you never repeat yourself.
5. **Free-text answers are tracked like notes:** the next build is refused until each one says what was done with it.
6. **A screen question shows its screen large beside the question,** with a zoomed crop on the part asked about. This is the layout you asked about on Nov 26.
7. **Visual fixes:**
   - The footer grid.
   - Pictures fill the card's width.
   - Readable attachment tiles.
   - Page intros regenerated when a page changes.
   - Fully answered pages folded into one summary page.
   - Finished-stage pages without the false "comment box" line.
   - The hint said once on the wording page.
   - The finish message lists each page once.

The session-specific problems (the first list above) are each session's to fix; nothing here touches those sessions.
