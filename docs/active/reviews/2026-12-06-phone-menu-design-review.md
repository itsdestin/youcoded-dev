# Phone menu: independent design review (2026-12-06)

Pictures (390x844): /tmp/claude-1000/design-review-shots/chat/sessions#menu-tiles/{light,halftone-dimension}.png, /tmp/claude-1000/design-review-shots/chat#top-menu/. Comparisons: desktop dropdown /tmp/claude-1000/design-review-shots2/chat/sessions/halftone-dimension.png; Resume page at phone width /tmp/claude-1000/design-review-shots3/chat/resume/halftone-dimension.png. Code: components/header/phone-screen-menu.tsx, SessionStrip.tsx.

## Findings

**R1 (UX, biggest) Tapping a past chat does not resume it.** SessionStrip.tsx:2652 passes `onOpen={() => { setMenuOpen(false); onOpenResumeBrowser(); }}`; the tapped row is ignored. A user taps "fix login bug" and lands on a different screen where they must find it again. Proposal: resume that exact chat (same call the Resume page's Resume button uses). If the chat's folder is missing or not synced, show the Resume page's existing notice on the row rather than opening the page.

**R2 (UX) Open chats fill the screen; past chats are almost invisible.** In the picture, 11 open chats take the whole list, and "Previous sessions" shows one half-hidden row behind the search box. The new design's main promise (see all past chats) is not visible. Proposal: show at most ~5 open chats (needs-input first, then newest), with a "Show all 11" row; or make "Active sessions" a collapsible heading. Keeps both groups on screen.

**R3 (simplify/consistency) Two different row looks in one list.** Open rows carry a status badge, model, tags, a pencil, a pin and a folder, in four text sizes; past rows are two plain grey lines. Proposal: one row shape for both (see Q1).

**R4 (touch) Floating Search and New session are 30px tall** (phone-screen-menu.tsx, `h-7.5`). The guide (section 4.8) requires 44px touch areas. They also float over scrolling text, so a thumb aimed at a row near the bottom can hit them. Proposal: 44px tall each, put New session beside a compact search (one row, 44px) so the block is no taller than today; give the block a solid backing so rows do not show through (in the light picture the half-hidden row text under "Search chats" looks like a glitch).

**R5 (touch) Pencil icon on every open row is about 14px and sits right next to the row's own tap area.** A fat-finger miss renames instead of switching. Proposal: remove the pencil on phones; rename and the rest move to a long-press / "..." menu (see Q3).

**R6 (touch) Open rows are drag-reorderable** (SessionStrip drag handlers) inside a list that also scrolls by finger. On a phone, pointer-down handlers can fight scrolling. Proposal: no drag on phones; if reorder matters, a "Move up" item in the "..." menu.

**R7 (consistency) The Places tiles are 72px wide with 10-11px labels.** Labels like "YouCoded analytics" shrink to 2 lines of tiny text and the row is cut off at the left ("ames"). Tiles are tappable but the text is below comfortable reading size. Proposal: label 12px minimum; allow the row to peek ~half a tile so it is clear it scrolls (it already does, but the cut tile looks broken).

**R8 (performance) The past-chat list is fetched with `session.browse()` every time the menu opens** (phone-screen-menu.tsx ScreenMenuPrevious) and filtered/sorted in the component; the same data the Resume page loads. For heavy users this is a full scan per tap. Proposal: share one cached list between the menu and Resume page (refresh in background, show cached instantly); the 40-row cap is good but should become the shared chunked reveal as the code comment already says.

**R9 (simplify) Search only matches names.** Resume page search also matches more (and offers filters). Reusing the Resume search function (resume-browser-filters.ts) removes a second implementation and keeps results the same in both places.

**R10 (consistency) Header says "YouCoded" and changes to the tile name on leave** (a good touch), but Active/Previous labels use a different small grey style than the Resume page's headings. Minor: reuse the shared section label sizes.

**R11 (UX) No empty/loading state for past chats**: while loading, the section is blank and the list jumps when it arrives (the spacer returns alone). Proposal: a one-line "Loading past chats..." placeholder of the same height.

## The four questions

**Q1. Row look.** Recommendation: a two-line card-less row used for both groups. Line 1: chat name (bold if open/needs input). Line 2: folder, then relative time (past) or a small status dot + word (open). Tags only as small coloured chips on line 2 if there is room; model and size dropped on phone (they are on the Resume page preview). From desktop cards keep: the status badge (only for Working / Needs input; "Inactive" is noise: 7 of 11 rows say it) and the pin. From Resume cards keep: tags and the time. Alternative A: full Resume-style cards (rounded, outline) with tags on their own line: clearer, but each row is ~100px so about 6 fit; the list gets long. Alternative B: today's plain rows plus a status dot: most compact but loses tags/project context.

**Q2. Tap comfort.** Recommendation: every row at least 56px tall with the whole row as one tap target; Search and New session 44px; tiles 56px+ high with 12px labels; no icon smaller than 24px inside a 44px area. Put the close X inside a 44px box (it appears to be). Trade-off: roomier rows show fewer chats at once (about 9 vs 11); R2 fixes that. Alternative: keep rows tight but make only the controls bigger; fewer changes, but rows stay about 46px.

**Q3. Rename, tags, close.** Recommendation: swipe left on a row reveals Close (open chats) / Mark complete (past), plus a "..." button at the row's right (44px) opening a small sheet: Rename, Tags, Pin, Mark complete, Close session. Same actions as the Resume cards, in one place. Close on an active chat asks nothing if idle, confirms if it is Working (same rule as desktop). Alternative A: long-press opens that sheet (hidden for beginners, so also add "..." for discoverability). Alternative B: tap the row opens it, and the chat's header holds the details (less on this screen, but it adds a trip to change a tag).

**Q4. Complete chats and Resume filters.** Recommendation: the phone menu shows only non-complete chats, with no filters, and a last row "Older and completed chats..." that opens the full Resume page (which keeps Show complete, project folder, tags). Reason: the menu's job is quick return to recent work; filters make it a second Resume page. Also add one small chip row only if the search box is empty? No: skip it. Search should still find complete chats (show them with a "Complete" label) because a user typing a name expects it to be found. Alternative A: one "Show complete" toggle at the top of the Previous group (same wording as Resume); simple, but adds a control to a crowded screen. Alternative B: copy the folder and tag filters as chips; most power, but duplicates the Resume page and costs vertical space.

## Order of work
R1 first (it is a broken promise), then R4/R5/R6 (touch), R2/R3 with Q1, then R8/R9 (shared list and search).
