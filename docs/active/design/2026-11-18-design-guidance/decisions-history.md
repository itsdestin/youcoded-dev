# Design guide rebuild: replaced decisions
Not current. Do not build from this page.
## page
- D10 | 2026-11-18 | design-guidance#Q-2 | pic: none | replaced-by: D22 | He picked after both comments: extend the Screens tab, with pieces and examples built first, together.
  Which parts of the kit should be built first? He picked: Examples first
  > i think examples/pieces together. idk what exactly "screen atlas"  means or how that would differ from what already exists
  Approved proposal: Pick an order. Every part gets built in the end.
  Approved option text: Ready-made examples and the pieces they use, then the full pieces list, then the screen atlas.
  Approved option pro: Targets the biggest cause of misses soonest.
  Approved option pro: Each example is approved once and reused forever.
  Approved option con: The full screen atlas comes last.
- D20 | 2026-11-18 | design-guidance#Q-2 | pic: none | replaced-by: D22 | He picked after both comments: extend the Screens tab, with pieces and examples built first, together.
  Pieces and examples come first, together. Should the kit also show every screen, to see where each piece is used? Something else.
  > i think that's untrue. i can see screens in the work board screen page, right? wouldn;'t this just be duplicating that kinda? may make sense given slightly different purposes, but idk
  >
- D9 | 2026-11-18 | design-guidance#Q-1 | pic: none | replaced-by: D21 | He asked for a self-updating YouCoded page, then picked a tab on the Work board.
  How should you open the kit? Something else.
  > unsure. how would we access these? what is the real benefit of having both? want to consider more thoroughly
- D19 | 2026-11-18 | design-guidance#Q-1 | pic: none | replaced-by: D21 | He asked for a self-updating YouCoded page, then picked a tab on the Work board.
  Where do you open the kit: a link from chat, a file you open any time, or both? Something else.
  > could we make it a self-updating youcoded page?
## page-surface
- D30 | 2026-11-25 | design-guidance#K-3 | pic: pictures/kit2-P1.png | replaced-by: D33 | He picked the redrawn popup: facts left, picture right, and the where-it-is trail as the title.
  An area he marked on the picture (65.4% from the left, 14.1% down) for: What should a surface's popup add, now that it belongs to a template? Its template, one button
  > still dont like the visual styling and deadspace here
- D31 | 2026-11-25 | design-guidance#K-4 | pic: pictures/kit3-Q3.png | replaced-by: D33 | He picked the redrawn popup: facts left, picture right, and the where-it-is trail as the title.
  How should a surface's popup lay out its facts, without the empty space? He picked: Situations in the side panel
  > lets try puttin the main image on the right and the text and such on the left
  Approved proposal: Facts become small labels in one row, and the template becomes a card with its picture. Drawn inside the real Work board; pictures are a month old, counts made up.
  Approved option text: Side panel: where it is, what it is for, the fact labels, the template card, then the list of situations filling the rest. The picture grows taller.
  Approved option pro: No empty space: the situations list fills the panel.
  Approved option pro: Biggest picture of the surface.
  Approved option pro: Everything about the surface sits in one column.
  Approved option con: A long list of situations scrolls inside the panel.
  Approved option con: Situations move from under the picture, where they are today.
- D32 | 2026-11-25 | design-guidance#K-4 | pic: pictures/kit3-Q2.png | replaced-by: D33 | He picked the redrawn popup: facts left, picture right, and the where-it-is trail as the title.
  An area he marked on the picture (12.6% from the left, 14.2% down) for: How should a surface's popup lay out its facts, without the empty space? No side panel, facts on top
  > i think this can move to replace the singular "close session" in the header.
- D34 | 2026-11-27 | design-guidance#K-4 | pic: pictures/kit3-Q4.png | replaced-by: D36 | The next round listed each fact with keep or cut, and he ticked every row.
  An area he marked on the picture (12.5% from the left, 21.8% down) for: Which side should the facts sit on, now that the where-it-is trail is the title? Facts left, picture right
  > it not entirely clear to me what all of these are, or that they're all actually useful/helpful context when looking at this detail page. what are they for, how are they supposed to be used, and how can we make them clearer and more useful? which actually add value, and which should be removed?
## design-corrections
- D62 | 2026-12-26 | design-guidance#T-menus | pic: pictures/tpl-menu-c.png | replaced-by: D74 | He answered this again on 2026-12-26.
  Menus and pick lists: Something else. (also: pictures/tpl-dropdown-c.png, pictures/tpl-menu-p.png, pictures/tpl-dropdown-p.png, pictures/tpl-picker-c.png, pictures/tpl-picker-p.png, pictures/tpl-menu-x.png)
  > for "search and add", i feel like this is another instance where we have a few different unique variants throughout the app.
- D63 | 2026-12-26 | design-guidance#T-menus | pic: pictures/tpl-menu-c.png | replaced-by: D74 | He answered this again on 2026-12-26.
  An area he marked on the picture (20% from the left, 28.5% down) for: Menus and pick lists: “Small menu, computer”
  > this is realllly bad. we always need to make sure the hover/select containers for options inside a thing have corner rounding that matches the outer container.
- D58 | 2026-12-26 | design-guidance#T-empty | pic: pictures/tpl-first-c.png | replaced-by: D75 | He answered this again on 2026-12-26.
  Empty, loading and full-screen error: Something else. (also: pictures/tpl-first-p.png, pictures/tpl-pick-c.png, pictures/tpl-loading-p.png, pictures/tpl-screenerr-c.png, pictures/tpl-screenerr-p.png, pictures/tpl-screenerr-x.png)
  > a few issues here. i think the "loading" text/spinner, empty state notice, and errors and such, on phone should always be centered in the window, instead of sitting at the top.
- D66 | 2026-12-26 | design-guidance#T-panels | pic: pictures/tpl-panel-c.png | replaced-by: D76 | He answered this again on 2026-12-26.
  Side panel and full screen: Approve. (also: pictures/tpl-panel-p.png, pictures/tpl-full-c.png, pictures/tpl-full-p.png, pictures/tpl-chip-c.png, pictures/tpl-chip-p.png, pictures/tpl-panel-x.png)
  > improve centering on phone
  Approved change: Agents copy these to choose where something opens. The top bar opens a side panel or a full screen. Popups open only from Settings or a status chip.
  Approved notice: New features will open like Games and Session files at the side, or Your library and Projects in full screen.
- D65 | 2026-12-26 | design-guidance#T-chips | pic: pictures/tpl-chips-c.png | replaced-by: D77 | He answered this again on 2026-12-26.
  Chips, pills and tags: Something else. (also: pictures/tpl-chips-p.png, pictures/tpl-chips-x.png)
  > no. this is terrible. like actually actively the opposite of many decisions i've made. the "sync" or whatever chips should ALWAYS be at the top right (fully right-aligned inside the card) unless i explicitly approve/request otherwise. i also think there are way too many different stlyes of tag/chip on this single card and it looks really janky
- D80 | 2026-12-26 | design-guidance#P-error | pic: none | replaced-by: D90 | He answered this again on 2026-12-26.
  How should an error attach to its text box? Something else.
  > okay lets just go back to how it was last round, with row under. but add the red outline to the text box
- D69 | 2026-12-26 | design-guidance#A-empty | pic: none | replaced-by: D92 | He answered this again on 2026-12-26.
  What should a list show when it has nothing in it? Something else.
  > idk. i think i'd need to see more examples. idk if i love either of these, there might be a cleaner middleground somewhere.
- D72 | 2026-12-26 | design-guidance#A-banner | pic: none | replaced-by: D93 | He answered this again on 2026-12-26.
  Should View details on the Marketplace banner move to the bottom right? Something else.
  > idk if i like either of these. neither feels quite as clean as i'd like
- D61 | 2026-12-26 | design-guidance#T-form | pic: pictures/tpl-form-c.png | replaced-by: D98 | He answered this again on 2026-12-27.
  Form controls: Something else. (also: pictures/tpl-form-p.png)
  > i feel like in this case, the "may already taken" error should be more clearly attached to the text box?? but idk. i also feel like we have a few different variants of these form-style controls throughout the app, and i'd like to maybe see them side-by-side so i can try to unify or make them more consistent. 
## real-screens
- D78 | 2026-12-26 | design-guidance#P-notice | pic: none | replaced-by: D89 | He answered this again on 2026-12-26.
  Which look should notices and errors have? Something else.
  > i dont know if any of these quite fit what i was looking for? i definitely prefer the colored boxes tho, and think i prefer the expanded details row.
- D79 | 2026-12-26 | design-guidance#P-labels | pic: none | replaced-by: D91 | He answered this again on 2026-12-26.
  How should the labels on a card look? Something else.
  > we're regressing a bit it seems with this round? i'm also not sure which real card variants these would appear on? i think i need to see examples of this on real surfaces to judge appropriatley
- D81 | 2026-12-26 | design-guidance#A-empty | pic: none | replaced-by: D92 | He answered this again on 2026-12-26.
  What should an empty list inside a screen show? Something else.
  > its hard to tell what these would look like in various real applications. like idk what pages/surfaces/etc this would appear on, so i cant really judge any of these well.
- D82 | 2026-12-26 | design-guidance#A-banner | pic: pictures/r3-banner-today-c.png | replaced-by: D93 | He answered this again on 2026-12-26.
  How should the Marketplace’s Featured banner look? Something else. (also: pictures/tpl-f-left-p.png)
  > once again these seem to be getting worse somehow and drifting further from existing app ui principles.
- D87 | 2026-12-26 | design-guidance#P-search | pic: none | replaced-by: D95 | He answered this again on 2026-12-26.
  Should every list you search and pick from look the same? Something else.
  > confused. i feel like i need to see more of each in context under the various new proposed designs. hard for me to envision otherwise
## search-lists
- D94 | 2026-12-26 | design-guidance#S-folder | pic: pictures/r4-folder-today-few.png | replaced-by: D96 | He answered this again on 2026-12-27.
  The folder list in New session, redrawn to match the model menu below it: Something else. (also: pictures/r4-folder-now-few.png, pictures/r4-list-now-new.png, pictures/r4-folder-now-many.png, pictures/r4-folder-now-search.png, pictures/r4-folder-now-none.png, pictures/r4-folder-today-phone.png, pictures/r4-folder-now-phone.png, pictures/r4-folder-now-phone-many.png, pictures/r4-folder-now-dark.png)
  > this is not right at all. try again. there are still huge inconsistencies between the proposals (look at the model vs project search boxes side by side). also, these labels (code/projects/your home folder/etc) on project were not approved and also seem entirely meaningless?
- D97 | 2026-12-27 | design-guidance#P-switcher | pic: pictures/r5-switcher-box.png | replaced-by: D100 | He answered this again on 2026-12-27.
  Should the search in the project switcher get a box too? He picked: Same box as the model menu (also: pictures/r5-switcher-box-phone.png, pictures/r5-switcher-box-dark.png)
  > not sure how i feel about either. kinda like a, but dont like thte x right next to the search line. maybe try normal header "your projects" with search bar under header and line? idk for sure though
  Approved proposal: Use the same search box here. Nothing else in the popup changes.
  Approved option pro: All these lists search the same way.
  Approved option pro: It is clearer where you type.
  Approved option con: The popup gets slightly taller.
  Approved option con: On a computer, the search text gets slightly smaller.
