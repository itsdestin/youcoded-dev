# Design guide rebuild
Goal: New UI that a fresh agent gets right on the first try, by copying approved designs instead of inventing its own version.
## everywhere | What applies to every part | current
- D1 | 2026-11-18 | design-guidance#U-1 | pic: none
  The goal is new UI that a fresh agent gets right on the first try, with no rounds of correction. Holds. (answered)
  Approved change: Today a new screen usually takes several decks of fixes before it looks like YouCoded.
  Approved notice: Success is measured by how often a first design comes back with no changes from you.
- D2 | 2026-11-18 | design-guidance#U-2 | pic: none
  This work covers the written and visual design guidance only, not the approval process or decks. Holds. (answered)
  Approved change: The deck and approval process is being redone in a separate session.
  Approved notice: Problems I found with decks themselves (about 13% of your pushbacks: no picture, no context) get handed to that session, not fixed here.
- D3 | 2026-11-18 | design-guidance#U-3 | pic: none
  The biggest cause of misses is agents inventing their own version of something the app already has. Holds.
  > or, when inventing something new, not matching the soul/spirit/structure of what already exists within the app. agents may sometimes need to create new ui elements, and that is acceptable, but those elements should never feel entirely unique or out of place.
  Approved change: Six reviewers read about 1,145 of your pushbacks since August. Every one ranked this first: hand-made error boxes, buttons, cards, dropdowns, fades.
  Approved notice: The fix usually landed only once you named the existing piece yourself, often after three to six rounds.
- D4 | 2026-11-18 | design-guidance#U-4 | pic: none
  Written rules alone do not stick. Approved examples to copy and approved pictures to match would have prevented most misses. Holds. (answered)
  Approved change: About 60% of pushbacks pointed to a missing example or picture, 18% to a missing rule. Several mistakes kept happening after a rule existed, like buttons at the bottom-left.
  Approved notice: The rebuild leads with things to copy and look at, and keeps rules short.
- D26 | 2026-11-25 | design-guidance#U-9 | pic: none
  Three words, everywhere: components, surface templates and surfaces. Holds. (answered)
  Approved change: Components are the small parts (a button, a switch). A surface template is a design assembled from components. A surface is a real screen, popup or menu in the app, each one a template in action.
  Approved notice: The Work board's Screens tab becomes Surfaces, and the rewritten guide uses only these three words.
- D25 | 2026-11-24 | design-guidance#K-3 | pic: pictures/kit-S2.png
  An area he marked on the picture (65.3% from the left, 13.2% down) for: How should a screen's popup show what it is built from? Examples, then the rest
  > this has become far too busy, and i feel like a lot of this information is either duplicative, poorly structured/displayed, or just unhelpful. i think we need to change "screens" to "surfaces". then change "examples" to "surface templates", where each real deployed "surface" serves as an example of the "surface template" in action. then the smaller "pieces" can be relabeled "components".
- D43 | 2026-11-18 | chat:befb157e-54cd-4e9c-a404-a870adc9a8b7 | pic: none
  Said in chat, about: the scope and aim of this work
  > we should just focus on the actual prose and visual guidance. we should attempt to clean up old/outdated docs and resolve any open contradictions. i want to discuss how we can rebuild our written/visual design/ui guidance materials to maximize uitility and reduce time spent iterating on ui. i want to get as close as we can to one-shotting all ui for new features.
## examples | How ready-made designs are used | current
- D44 | 2026-11-18 | chat:dd2c17f0-c54a-464b-ac39-64cea3b6d71d | pic: none
  Said in chat, about: option A, “A living kit plus a short guide”, as the agent put it: one page inside the Workbench that draws every real piece and about 20 approved ready-made examples. Each has a short name, an approved picture, a “don't do this” picture beside it, and the screens that use it. The guide shrinks to principles, plus “pick your examples by name” and a short wording guide. Before building, an agent writes down which examples it's using, then copies their real code. Automatic checks catch the repeat offenders. The open questions get answered first, in a few decks. Cons it named: the most work up front, and each example needs your approval once. (Changed later: where the page lives, D21; when the open questions are asked, D13.)
  > i think i'm broadly okay with a, but definitely want to better understand some of the specifics of the design and such
- D42 | 2026-12-23 | agent-workflow#Q-guide | pic: none
  What should happen with the unfinished design guide rebuild? He picked: Those three first (picked)
  Approved proposal: Those three would help every feature. The rest could follow later. I tried to ask that chat where it stands, but my message did not get through.
  Approved option pro: Goes straight at what you correct most.
  Approved option pro: This chat builds them, using what you already approved.
  Approved option con: The examples page waits.
  Approved option con: If the design guide chat is still active, you would need to tell it.
- D41 | 2026-12-23 | agent-workflow#L-fix/copy | pic: none
  He asked for a change to: Before designing, a helper finds two or three finished screens that do the same job.
  > wont always necessarily be "the same job", but it should look through a bunch of screens and choose a handful that will provide the best visual/vibe reference for whatever we're building
- D45 | 2026-12-23 | agent-workflow#L-looks/ignored | pic: none
  Does this match what you see? → For screens, the rules mostly exist. Agents break them anyway. (ticked)
  Approved row ignored: Eight of the ten most repeated problems already have a clear rule. “Do not draw a look-alike” was broken 66 more times after it was written.
  Approved row ignored: More rules would not help here. Agents need the real thing to copy, and checks that catch mistakes.
- D13 | 2026-11-18 | design-guidance#Q-4 | pic: none
  When should the guide's 22 open questions be answered? He picked: As each example needs them (picked)
  Approved proposal: Pick when to settle them.
  Approved option text: Each question is asked with pictures when the example it affects is designed.
  Approved option pro: You decide with pictures, not words.
  Approved option pro: No long question deck up front.
  Approved option con: Questions no example touches stay open longer.
- D46 | 2026-12-01 | design-guidance#R-1/b-lookup+b-compare+b-skip-tools | pic: none
  What to borrow from shadcn, Storybook, Vercel and others → Adopt: a parts list agents must look up first • Adopt: compare new screens with the kit's pictures • Skip: installing Storybook, shadcn, v0 or Figma tools (ticked)
  Approved row b-lookup: Shadcn and Storybook give agents a searchable list of every part. Ours would be made from the Design kit, so it never goes stale.
  Approved row b-lookup: Before building, an agent searches the list: name, job, picture, and use this instead of that.
  Approved row b-compare: Playwright, the tool behind our own screenshot rig, can compare a new picture with an approved one.
  Approved row b-compare: A changed screen is compared with its template's picture, and differences show up on the deck.
  Approved row b-skip-tools: Each is built around its own parts or design files, not ours.
  Approved row b-skip-tools: We copy their ideas, not the tools.
- D49 | 2026-12-25 | chat:d08f1394-0e86-4480-a8c9-d6d518c41d07 | pic: none
  Said in chat, about: This chat takes over the design guide work and builds the ready-made screens first, then the shorter guide, then the page that shows them, last. The unanswered question about what to call situations waits until that page. Review renders waits until the ready-made screens have been tested.
  > sounds good!
## examples-kinds | Which designs come first | built
- D11 | 2026-11-18 | design-guidance#L-1/ex-one-job+ex-notice+ex-failed-action+ex-button-rows+ex-settings-group+ex-multi-group-popup+ex-detail-page+ex-card-grid+ex-menus-lists+ex-empty-loading+ex-chips-pills+ex-side-panel | pic: none
  The first ready-made examples, picked from the mistakes you corrected most often → One-job popup • Notice and error box • Failed action • Button rows • Settings group • Popup with several groups • Detail page • Card grid • Menus and pick lists • Empty, loading and full-screen error • Chips, pills and tags in a row • Side panel and full screen (ticked)
  Approved row ex-one-job: A small popup that does one thing, one card holding its words, box and stacked buttons. Took six decks to settle.
  Approved row ex-one-job: One approved example every new small popup copies.
  Approved row ex-notice: The one tinted box, its sentence, a Details fold, buttons inside at the right. Hand-made versions were corrected about 20 times.
  Approved row ex-notice: Info, warning, error and unknown-error versions to copy.
  Approved row ex-failed-action: When Send, Install or Download fails: the notice takes the buttons' place and keeps what you wrote.
  Approved row ex-failed-action: One example of a failure replacing its buttons.
  Approved row ex-button-rows: One, two and three buttons: side by side, stacked, red confirm, costs money. Bottom-left buttons were corrected in about ten decks.
  Approved row ex-button-rows: Every approved arrangement shown, wide and narrow.
  Approved row ex-settings-group: A small label over one card of rows with switches, a fold-out row and a full-width follow-up button.
  Approved row ex-settings-group: One assembled group to copy.
  Approved row ex-multi-group-popup: Labelled cards, the body scrolling under a fade, buttons pinned to the bottom line.
  Approved row ex-multi-group-popup: One example with the pinned bottom line.
  Approved row ex-detail-page: Something you open from a card: top card with name, status, chips and actions, then two columns.
  Approved row ex-detail-page: One example any new detail view copies.
  Approved row ex-card-grid: Raised cards for things you open or install: name and status, one chip row that scrolls sideways, two lines of description.
  Approved row ex-card-grid: One example card and grid.
  Approved row ex-menus-lists: The small menu under a control, a dropdown, a quick picker with search, and a list's manage row at the foot.
  Approved row ex-menus-lists: One example of each list kind.
  Approved row ex-empty-loading: First-time card with one button, the quiet nothing-picked line, the loading line, and a whole screen that cannot load.
  Approved row ex-empty-loading: Each state shown in a real screen frame.
  Approved row ex-chips-pills: Status pills with dots, fact chips, tags and filter chips beside a search box, all the same height.
  Approved row ex-chips-pills: One example lining them up together.
  Approved row ex-side-panel: Which surface a new feature uses: top-bar button opens a panel or full screen, popups only from Settings or a status chip.
  Approved row ex-side-panel: One example of each, with where each opens from.
- D28 | 2026-11-25 | design-guidance#K-1 | pic: pictures/kit2-T1.png
  An area he marked on the picture (12.6% from the left, 81.3% down) for: Which layout shows, at a glance, how components, surface templates and surfaces fit together? A row per template
  > i feel like "failed action" would probably be more of a reusable componenet than a surface
## guide | The shorter written guide | planned
- D5 | 2026-11-18 | design-guidance#U-5 | pic: none
  The written guide should be general rules plus pointers to real screens, not a description of every screen. Holds.
  > i'd want to review the final rebuilt one before we lock in. 
  Approved change: Your words from an earlier deck: "this should be about more general rules/principles/design instructions that will apply when building new surfaces, with only pointers to existing surfaces to reference."
  Approved notice: Today's guide is 935 lines. The rebuilt one is much shorter.
- D12 | 2026-11-18 | design-guidance#Q-3 | pic: none
  What should happen to today's written design guide? He picked: Short guide that points at the kit (picked)
  Approved proposal: Pick what the written guide becomes once the kit exists.
  Approved option text: Principles, a 'which example do I use' table, a short wording guide, and pointers into the kit. Screen descriptions move to their own notes.
  Approved option pro: Quick to read; every rule has a picture beside it in the kit.
  Approved option pro: One place for each rule.
  Approved option con: Rewording 935 lines takes care not to lose a decision.
- D15 | 2026-11-18 | design-guidance#Q-6 | pic: none
  Should the guide include a short wording guide? He picked: Include it (picked)
  Approved proposal: A one-page wording guide: good and bad examples, a word budget per kind of text, and a list of words to avoid.
  Approved option text: Short, with real before and after examples from your decks.
  Approved option pro: Fewer rounds on copy.
  Approved option con: Wording is still edited on real screens last; this only makes the first try better.
- D8 | 2026-11-18 | design-guidance#U-8 | pic: none
  Outdated and contradictory design docs get archived or fixed as part of this work. Holds. (answered)
  Approved change: Several docs disagree with each other or still describe rules you reversed, such as a filled "Back to chat" button.
  Approved notice: One current source for each rule. Old records stay in the archive as history.
- D39 | 2026-12-23 | agent-workflow#L-looks/missing+full | pic: none
  Does this match what you see? → For wording, some of the rules were never written, or never arrived. • You want fewer lines, but complete sentences in the ones that stay. (ticked)
  Approved row missing: There is no list of preferred words. Four rules from your November 7 comments were saved only with another unfinished feature, called Pages, so other chats never see them.
  Approved row missing: They go into one short wording guide that every agent gets when it writes text.
  Approved row full: When you rewrote text yourself, 9 of 10 came out longer. Agents think you want everything shorter, so they write fragments.
  Approved row full: Remove what is not needed, then write what is left as a normal sentence.
- D47 | 2026-12-23 | agent-workflow#L-fix/words+early+warn | pic: none
  How wording and screens would get better → Agents get a short wording guide built from your own corrections. • Wording is written properly from the first design. • Every warning has to earn its place. (ticked)
  Approved row words: It has before-and-after examples and a list of words the app already uses. You would approve it first.
  Approved row early: You still do your final wording pass on the real screens, but you stop seeing rough text before it.
  Approved row early: A helper who only does wording goes over each design before you see it.
  Approved row warn: The agent asks in order: can we prevent it, can it fix itself, can the person do something? If not, it is not shown, unless it is about safety, privacy or losing work.
- D50 | 2026-12-25 | chat:6f2011ff-365e-40bd-a1af-de42d4a0ad50 | pic: none
  Said in chat, about: Which word the app uses for helpers, sub-agents and specialists: Specialist everywhere.
  > i prefer specialists i think
## checks | Automatic checks | current
- D14 | 2026-11-18 | design-guidance#Q-5 | pic: none
  Should automatic checks catch the mistakes you corrected most often? He picked: Add them (picked)
  Approved proposal: Add checks for the repeat mistakes that can be measured. You would never see them, only fewer misses.
  Approved option text: Checks for filled buttons at the bottom-left, lines across boxes, hand-styled buttons and mismatched heights in a row.
  Approved option pro: A repeat mistake is stopped before you ever see it.
  Approved option con: Some extra build time; a check may need tuning if it flags a fine design.
- D40 | 2026-12-23 | agent-workflow#L-fix/auto | pic: none
  How wording and screens would get better → A check catches the simple things before you see them. (ticked)
  Approved row auto: Lines across boxes, scrolling lists that cut off sharply instead of fading, button order, uneven heights, labels written as questions, and changes to your exact words.
  Approved row auto: A deck with one of these problems would not reach you until it is fixed.
## page | The page that shows the designs, on the Work board | planned
- D48 | 2026-11-18 | chat:041a725f-e02d-4e03-a705-afd7d5ae97ce | pic: none
  Said in chat, about: the visual guide he asked for
  > I only took a thorough investigation slash audit slash analysis of basically everything in the workspace relating to U code's design principles and UI guidance and UX guidance. Um I want to see all of this, I want it to be explained to me, and then we're going to after that take a second and maybe think through how to improve some of this and make some better visual guides for U Code UI that let both me and Agent kind of see what components exist, what kinds of screens exist, what kinds of menus exist, what kinds of errors and tools and et cetera exist. Um so I can have a visual guide that I can like reference when building new UI to be like, oh I want this, this, that, the other thing. If that makes sense. 
- D6 | 2026-11-18 | design-guidance#U-6 | pic: none
  You want one visual reference you can point at: every building block, every ready-made example, every screen. Holds. (answered)
  Approved change: Nothing like this exists. Today there is an icon sheet, a status-pill sheet and an old August screenshot gallery.
  Approved notice: You could say "I want this popup, with that notice, and those buttons" by pointing at named things.
- D21 | 2026-11-18 | design-guidance#Q-1 | pic: none
  The kit is a YouCoded Page that updates itself. Should it be a new tab on the Work board, or its own page? He picked: A tab on the Work board (picked)
  Approved proposal: Either way: the page redraws from the newest code when opened, and its pictures, the kit's and the Screens tab's, are retaken automatically whenever a change to the app's look lands. Agents still copy the real code.
  Approved option text: A Design kit tab beside Screens. Each piece and example links straight to the screens that use it, in the same page.
  Approved option pro: One page for screens and pieces; "where is this used" is one click.
  Approved option pro: Uses the page you already open every day.
  Approved option con: The Work board gets one more tab.
  Approved option con: Only on your devices, like the Work board; not something other users get.
  Unsettled: D7 says the kit is drawn by the app's real code, not pictures. D21 puts it on a Page, which can only show pictures, retaken automatically. Ask before the page is built.
- D22 | 2026-11-18 | design-guidance#Q-2 | pic: none
  The Work board already shows every screen. Should the kit build on its Screens tab instead of a second gallery? He picked: Extend the Screens tab (picked)
  Approved proposal: Pieces and examples are built first, together. Then screens and pieces get linked both ways.
  Approved option text: Each screen gains its list of pieces and examples, worked out automatically when it is photographed; each piece links back. Its pictures start refreshing automatically too.
  Approved option pro: No duplicate gallery.
  Approved option pro: Answers "where is this used" from either side.
  Approved option con: Touches the Work board's existing tab, so it comes back to you on a deck.
- D18 | 2026-11-18 | design-guidance#Q-9 | pic: none
  Anything about how you picture the kit? Skip if nothing comes to mind. He wrote his own answer.
  > I want this to be like filterable and like sortable in a lot of ways. Like the visual hierarchy should be pretty clear. It should be pretty easy for me to find different elements and also like see how those elements interact with specific screens, like where a specific button or error type is used frequently in the app if that makes sense. Uh.
- D23 | 2026-11-24 | design-guidance#K-1 | pic: none
  How should the Design kit tab lay out its examples and pieces? Something else.
  > i dont htink i love any of these. i particular dislike the piece/example nomenclature. what is an example? is that a class of elements? a single specific element? how do pieces and examples interact? i should be able to figure out pretty much all of this with one quick glance/click-through of the page (DO NOT add a bunch of random explainers. i mean the visual structure/heirarchy of this page should lend itself to a clear intuition of what each card/option/button is and how it relates to others). 
- D27 | 2026-11-25 | design-guidance#K-1 | pic: pictures/kit2-T3.png
  Which layout shows, at a glance, how components, surface templates and surfaces fit together? He picked: Stacked tiles (picked)
  Proposed before his pick: Drawn inside the real Work board with its own styles. Pictures inside are a month old and counts are made up.
  Approved option text: Each template is a tile with its real surfaces fanned behind it and its components along its foot. Components have their own tab.
  Approved option pro: Most pictures per screen.
  Approved option pro: The stack shows "one design, many uses" at a glance.
  Approved option con: Surfaces behind are only hinted at until you click.
  Approved option con: Components are a tab away.
- D7 | 2026-11-18 | design-guidance#U-7 | pic: none
  The kit is drawn by the app's real code, so it can never drift from what the app looks like. Holds. (answered)
  Approved change: The August screenshot gallery went out of date within weeks because it was pictures, not the real pieces.
  Approved notice: Change a button in the app and the kit shows the new button automatically.
## page-surface | What opens when you press a design on that page | planned
- D24 | 2026-11-24 | design-guidance#K-2 | pic: pictures/kit-D1.png
  What should open when you click an example or piece? He picked: Same popup as Screens (picked)
  Approved proposal: Drawn inside the real Work board with its own styles. The screen pictures inside are a month old and the counts are made up; the real tab has live ones.
  Approved option text: Picture on the left with a pill row to switch versions; its job, rules, a don't and the screens using it on the right.
  Approved option pro: Matches the Screens popup exactly, arrows to step through included.
  Approved option pro: Short: one version's picture at a time.
  Approved option con: You switch versions one at a time instead of seeing them side by side.
- D29 | 2026-11-25 | design-guidance#K-3 | pic: pictures/kit2-P1.png
  What should a surface's popup add, now that it belongs to a template? He picked: Its template, one button (picked)
  Approved proposal: Add only what is new: which template it follows. Drawn inside the real Work board with its own styles. Pictures inside are a month old and counts are made up.
  Approved option text: One line: the template it follows, as a button that opens it in the Design kit.
  Approved option pro: Quietest: one line added.
  Approved option pro: Components are one click away, on the template.
  Approved option con: You don't see from here when a surface strayed from its template.
- D35 | 2026-11-27 | design-guidance#K-4 | pic: pictures/kit3-Q4.png
  An area he marked on the picture (16.7% from the left, 46.6% down) for: Which side should the facts sit on, now that the where-it-is trail is the title? Facts left, picture right
  > i also think, for all of our surfaces, the "situations" need to be clearer/more intuitive. there needs to be some mechanism (either a hover note or a new text box) that actually explains what a specific situation is, when a user would encounter it, how it differs from and is simlar to the others, etc.
- D37 | 2026-12-01 | design-guidance#K-6 | pic: pictures/kit4-Q7.png
  An area he marked on the picture (16.7% from the left, 37.4% down) for: How should each situation explain itself? A card under the picture
  > i still don't love the names for each situation. these could be clearer/more inutitive. "usual" is just unnatural for example.
  Unsettled: he picked neither drawing for how a situation explains itself. The deck took the one he drew on (a card under the picture) as chosen.
- D33 | 2026-11-27 | design-guidance#K-4 | pic: pictures/kit3-Q4.png
  Which side should the facts sit on, now that the where-it-is trail is the title? He picked: Facts left, picture right (picked)
  Approved proposal: Both drawings put the trail in the title. They differ only in which side the facts sit. Pictures are a month old, counts made up.
  Approved option text: Title is the trail. Left column: what it is for, the fact labels, the template card, the situations. Picture on the right.
  Approved option pro: You read what the surface is before looking at it.
  Approved option pro: The situation you click sits right beside the picture it changes.
  Approved option con: Opposite of the Design kit's template popup, which keeps its picture on the left.
- D36 | 2026-12-01 | design-guidance#K-5/f-job+f-template+f-situations+f-work+f-kind+f-place+f-clicks+f-flags+f-first | pic: none
  Which facts earn a place in a surface's popup? → Keep: what it is for • Keep: its surface template • Keep: situations • Keep, only when there is some: work changing it • Cut: kind (popup, full screen, menu) • Cut: place (Leaving & updating) • Cut: clicks to reach • Cut: has typing, phone version, error picture • Keep when true: shown only before first use (ticked)
  Approved row f-job: The one line saying the surface's job. It is the fastest way to know what you are looking at.
  Approved row f-job: Stays at the top of the left column.
  Approved row f-template: The card naming the template it follows, with its picture. Click it to see the template and every surface using it.
  Approved row f-template: Stays under the job line.
  Approved row f-situations: Every version of the surface you can view. Their explanations are the next topic.
  Approved row f-situations: A list in the left column, each one explained.
  Approved row f-work: Open work items that will change this surface, so you know a picture may soon be out of date.
  Approved row f-work: Shown only when a work item names this surface.
  Approved row f-kind: What sort of surface it is. Used to group surfaces on the tab.
  Approved row f-kind: Kept as the tab's grouping, gone from the popup.
  Approved row f-place: Which part of the app it belongs to. Used to group surfaces on the tab.
  Approved row f-place: Kept as a filter on the tab, gone from the popup.
  Approved row f-clicks: How many clicks from the main window.
  Approved row f-clicks: Gone from the popup.
  Approved row f-flags: Filters for finding surfaces on the tab.
  Approved row f-flags: Kept as filters on the tab, gone from the popup.
  Approved row f-first: Marks screens that only appear during first-time setup.
  Approved row f-first: A short line under the job line, only on those screens.
## later | Later: brand fixes, Pages, other ideas | planned
- D38 | 2026-12-01 | design-guidance#R-1/b-chat-ui+b-safe-pages | pic: none
  What to borrow from shadcn, Storybook, Vercel and others → Own work later: rich cards and mini-apps in chat • Own work later: simple Pages from approved parts (ticked)
  Approved row b-chat-ui: MCP Apps lets a tool show a chart or form inside chat, and already works in Claude and ChatGPT.
  Approved row b-chat-ui: Becomes its own work item, for a separate decision. Not part of this rebuild.
  Approved row b-safe-pages: Google's A2UI and Vercel's json-render let the assistant describe a screen that the app draws from approved, themed parts.
  Approved row b-safe-pages: Gets noted on the Pages kit work item, to weigh when that work starts.
- D16 | 2026-11-18 | design-guidance#Q-7 | pic: none
  Should the kit for Pages (apps people build in YouCoded) share the same examples? He picked: Later, on its own
  > yeah there may already be open cards/items to improve the page builder. we should link or integrate with those to make a more comprehensive page builder kit eventually that provides more re-usable components and such
  Approved proposal: Decide whether Pages join this rebuild now or later.
  Approved option text: Build the app kit first; Pages adopt its examples in a follow-up.
  Approved option pro: This work stays focused.
  Approved option pro: Pages get examples that are already approved.
  Approved option con: Pages guidance stays behind a little longer.
- D17 | 2026-11-18 | design-guidance#Q-8 | pic: none
  Should brand mismatches in the app be fixed in this work? He picked: Include here (picked)
  Proposed before his pick: Decide whether they ride along here or get their own small piece of work.
  Approved option text: Fixed alongside the guide clean-up.
  Approved option pro: Done sooner.
  Approved option con: Mixes a visible app change into docs work.
## approved-templates | Designs for you to approve | current
- D51 | 2026-12-26 | design-guidance#T-onejob | pic: pictures/tpl-onejob-c.png
  One-job popup: Approve. (also: pictures/tpl-onejob-p.png, pictures/tpl-delete-c.png, pictures/tpl-onejob-x.png) (answered)
  Approved change: Agents copy this for a small popup that does one thing, such as renaming, confirming, deleting or entering a key.
  Approved notice: New small popups will look like Rename session, Remove project and the OpenRouter key popup.
- D52 | 2026-12-26 | design-guidance#T-groups | pic: pictures/tpl-groups-c.png
  Popup with several groups: Approve. (also: pictures/tpl-groups-p.png, pictures/tpl-groups-x.png) (answered)
  Approved change: Agents copy this for a longer popup. The cards scroll, and the buttons stay at the bottom.
  Approved notice: New longer popups will look like Close session, Submit a ticket and the unsaved changes warning.
- D53 | 2026-12-26 | design-guidance#T-detail | pic: pictures/tpl-detail-c.png
  Detail page: Approve. (also: pictures/tpl-detail-p.png, pictures/tpl-detail-x.png) (answered)
  Approved change: Agents copy this for what opens when someone presses a card. It shows the name, status, facts and buttons first, then the reading.
  Approved notice: New detail pages will look like plugin and connected service details in the Marketplace.
- D57 | 2026-12-26 | design-guidance#T-failed | pic: pictures/tpl-failed-c.png
  Failed action: Approve. (also: pictures/tpl-failed-p.png, pictures/tpl-download-c.png, pictures/tpl-failed-x.png) (answered)
  Approved change: Agents copy this when Send, Download or Install fails. The message replaces the buttons, and nothing the person wrote is lost.
  Approved notice: New failures will look like a ticket that could not be sent and a Marketplace install that failed.
- D59 | 2026-12-26 | design-guidance#T-buttons | pic: pictures/tpl-buttons-c1.png
  Button rows: Approve. (also: pictures/tpl-buttons-c2.png, pictures/tpl-buttons-p.png, pictures/tpl-buttons-x.png) (answered)
  Approved change: Agents copy these whenever they place buttons: one, two or three, deleting something, or spending money.
  Approved notice: New buttons will sit like those in Rename session, Remove project, Fast mode and Backup & sync.
- D60 | 2026-12-26 | design-guidance#T-settings | pic: pictures/tpl-settings-c.png
  Settings group: Approve. (also: pictures/tpl-settings-p.png, pictures/tpl-settings-open-c.png, pictures/tpl-settings-open-p.png, pictures/tpl-settings-x.png) (answered)
  Approved change: Agents copy this for a few related settings. A row can open to show more.
  Approved notice: New settings will look like Remote access, Performance and Submit a ticket.
- D64 | 2026-12-26 | design-guidance#T-grid | pic: pictures/tpl-grid-c.png
  Card grid: Approve. (also: pictures/tpl-grid-p.png, pictures/tpl-grid-x.png) (answered)
  Approved change: Agents copy this for things people open or install. The facts stay on one line and fade at the end.
  Approved notice: New card pages will look like Your library and the Marketplace.
## app-looks | Looks and small fixes in the app | current
- D67 | 2026-12-26 | design-guidance#A-heights | pic: pictures/tpl-a-same-c.png
  Should cards already in the app get the one-height labels too? He picked: One height everywhere (picked)
  Approved proposal: Give every card in the app one label height. The main thing you would see is slightly taller tags.
  Approved option pro: New and old cards match.
  Approved option pro: Each card looks tidier.
  Approved option con: Tags get slightly taller across the app, so cards with tags grow a little.
- D70 | 2026-12-26 | design-guidance#A-outlines | pic: pictures/tpl-d-visible-c.png
  Should switches that are off, and circles not picked, get a visible outline? He picked: Visible outline (also: pictures/tpl-d-visible-cd.png, pictures/tpl-d-visible-p.png) (picked)
  Approved proposal: Give both a clear outline. This would change every switch and circle in the app.
  Approved option pro: You can see every choice at a glance.
  Approved option pro: What is on or picked still stands out most.
  Approved option con: Settings pages with many switches look slightly busier.
- D71 | 2026-12-26 | design-guidance#A-status | pic: pictures/tpl-e-right-c.png
  Where should a card’s status sit? He picked: At the far right (picked)
  Proposed before his pick: Put it beside the name. You already chose that for friends. Marketplace and library cards would move theirs. The session list stays as it is.
  Approved option pro: Statuses line up, so many cards are quick to scan.
  Approved option con: On a wide card it sits far from the name.
  Approved option con: Friends and detail pages would have to change.
- D73 | 2026-12-26 | design-guidance#F-1/installed+menu+enter | pic: none
  Tick each fix you want → Make “Installed” green on Marketplace cards • Mark the current choice in small menus • Make Enter work on Install and the star (ticked)
  Approved row installed: When you browse the Marketplace: “Installed” is green on the cards, as it already is on the detail page. Today it is grey.
  Approved row installed: The cards use the green one.
  Approved row menu: When you click your status in Games: The menu shows which one is on now, Online or Incognito. Today neither is marked.
  Approved row menu: The current choice gets a grey background in every small menu that has one.
  Approved row enter: When you reach Install or the star with the keyboard and press Enter: It installs or adds the star. Today it opens the card’s details instead.
  Approved row enter: Enter does what the button says. Clicking with a mouse stays the same.
## unsorted | Not filed yet | current
- D54 | 2026-12-26 | design-guidance#T-notice | pic: pictures/tpl-notice-c.png
  Notice and error box: Approve. (also: pictures/tpl-notice-p.png, pictures/tpl-notice-cd.png, pictures/tpl-notice-x.png) (answered)
  Approved change: Agents copy this to tell someone about news, a warning or a problem, with the buttons inside the box.
  Approved notice: New notices will look like the ones in Backup & sync, Performance and failed Marketplace installs.
  For the part: approved-templates
- D55 | 2026-12-26 | design-guidance#T-notice | pic: pictures/tpl-notice-p.png
  An area he marked on the picture (2.8% from the left, 33.4% down) for: Notice and error box: “Phone”
  > i hate this. i absolutely despise when we have taller cards like this, then wrap the text early and like vertically center the button in the card. these buttons should always be bottom or top aligned
  For the part: approved-templates
- D56 | 2026-12-26 | design-guidance#T-notice | pic: pictures/tpl-notice-p.png
  An area he marked on the picture (10.2% from the left, 68.5% down) for: Notice and error box: “Phone”
  > and kinda like seen further down, i'm wondering if this should be a full-width button? i think i want to explore a few more ways of styling these on different screens and with different text lengths, box sizes, etc to improve cleanliness and reduce dead space
  For the part: approved-templates
- D58 | 2026-12-26 | design-guidance#T-empty | pic: pictures/tpl-first-c.png
  Empty, loading and full-screen error: Something else. (also: pictures/tpl-first-p.png, pictures/tpl-pick-c.png, pictures/tpl-loading-p.png, pictures/tpl-screenerr-c.png, pictures/tpl-screenerr-p.png, pictures/tpl-screenerr-x.png)
  > a few issues here. i think the "loading" text/spinner, empty state notice, and errors and such, on phone should always be centered in the window, instead of sitting at the top.
  For the part: approved-templates
- D61 | 2026-12-26 | design-guidance#T-form | pic: pictures/tpl-form-c.png
  Form controls: Something else. (also: pictures/tpl-form-p.png)
  > i feel like in this case, the "may already taken" error should be more clearly attached to the text box?? but idk. i also feel like we have a few different variants of these form-style controls throughout the app, and i'd like to maybe see them side-by-side so i can try to unify or make them more consistent. 
  For the part: approved-templates
- D62 | 2026-12-26 | design-guidance#T-menus | pic: pictures/tpl-menu-c.png
  Menus and pick lists: Something else. (also: pictures/tpl-dropdown-c.png, pictures/tpl-menu-p.png, pictures/tpl-dropdown-p.png, pictures/tpl-picker-c.png, pictures/tpl-picker-p.png, pictures/tpl-menu-x.png)
  > for "search and add", i feel like this is another instance where we have a few different unique variants throughout the app.
  For the part: approved-templates
- D63 | 2026-12-26 | design-guidance#T-menus | pic: pictures/tpl-menu-c.png
  An area he marked on the picture (20% from the left, 28.5% down) for: Menus and pick lists: “Small menu, computer”
  > this is realllly bad. we always need to make sure the hover/select containers for options inside a thing have corner rounding that matches the outer container.
  For the part: approved-templates
- D65 | 2026-12-26 | design-guidance#T-chips | pic: pictures/tpl-chips-c.png
  Chips, pills and tags: Something else. (also: pictures/tpl-chips-p.png, pictures/tpl-chips-x.png)
  > no. this is terrible. like actually actively the opposite of many decisions i've made. the "sync" or whatever chips should ALWAYS be at the top right (fully right-aligned inside the card) unless i explicitly approve/request otherwise. i also think there are way too many different stlyes of tag/chip on this single card and it looks really janky
  For the part: approved-templates
- D66 | 2026-12-26 | design-guidance#T-panels | pic: pictures/tpl-panel-c.png
  Side panel and full screen: Approve. (also: pictures/tpl-panel-p.png, pictures/tpl-full-c.png, pictures/tpl-full-p.png, pictures/tpl-chip-c.png, pictures/tpl-chip-p.png, pictures/tpl-panel-x.png)
  > improve centering on phone
  Approved change: Agents copy these to choose where something opens. The top bar opens a side panel or a full screen. Popups open only from Settings or a status chip.
  Approved notice: New features will open like Games and Session files at the side, or Your library and Projects in full screen.
  For the part: approved-templates
- D68 | 2026-12-26 | design-guidance#A-notice | pic: pictures/tpl-b-full-p.png
  On a phone, where should a notice’s only button go? He picked: Full width under the text
  > its hard tho cuz on very wide banner style errors, it sometimes makes more sense to put the button on the right? but most narrow errors look better with it below. and i hate when text wraps to make room for a poorly positioned button, it leave a bunch of dead space. like i feel as tho the error box, text, and button should all be a little more dynamic and aware of eachother
  Approved proposal: Put it under the text at full width. You said before that when text and buttons stack, the button should be full width, not at the right.
  Approved option pro: It is always in the same place and easy to tap.
  Approved option pro: The text gets the whole width.
  Approved option con: A very short notice gets taller.
  Approved option con: It changes the notice you approved, which has its button at the right. Computers keep that.
  For the part: app-looks
- D69 | 2026-12-26 | design-guidance#A-empty | pic: none
  What should a list show when it has nothing in it? Something else.
  > idk. i think i'd need to see more examples. idk if i love either of these, there might be a cleaner middleground somewhere.
  For the part: app-looks
- D72 | 2026-12-26 | design-guidance#A-banner | pic: none
  Should View details on the Marketplace banner move to the bottom right? Something else.
  > idk if i like either of these. neither feels quite as clean as i'd like
  For the part: app-looks
