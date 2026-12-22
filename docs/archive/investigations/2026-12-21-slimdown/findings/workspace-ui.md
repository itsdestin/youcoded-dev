---
status: active
date: 2026-12-21
---
# workspace-ui: files, comments, pages, menus, browser, buddy, mascot, games, themes

App paths below are under `youcoded/desktop/`; R = `src/renderer`, C = `R/components`. App at c8f6295d4.

## Verdict
The file viewer core is healthy: one viewer (`ActiveArtifactView`), one read hook, one registry, one save channel with a changed-on-disk check, used by both the chat file drawer and the Projects screen. The weak spots are the things built beside that core: a second, unguarded editor for instruction files, two hand-copied header toolbars, two near-identical multiplayer game clients, and theme options that are accepted and then never applied. Games, buddy and mascot are large but coherent; I found no dead half among them (the old second buddy window system is gone).

## Findings

### workspace-ui-1: The instruction-file editor is a second save path with none of the safeguards
- Kind: reliability.
- Where: `src/main/project-context.ts:172-176` (`fs.promises.writeFile`, no temp file, no changed-on-disk check); `C/project-view/ContextEditorOverlay.tsx:105-130` (save), `ContextEditorOverlay` → `ProjectDetailOverlay.tsx` (`useEscClose` + scrim `onClick={onClose}`), `ProjectView.tsx:~1195` (`onClose={() => setEditingContext(null)}`).
- Today: edits CLAUDE.md / global instructions / memory files. (a) Esc, a click outside, or the ✕ while editing throws the typed text away with no question. (b) Save overwrites whatever is on disk, even if the assistant changed the file while it was open (memory and CLAUDE.md are exactly what the assistant edits). (c) Not atomic: a crash or full disk mid-write leaves a truncated instruction file.
- Simpler version: read returns mtime, write takes `baseMtimeMs` and writes through `atomicWrite` (resolve symlinks first: a CLAUDE.md is often a link and a rename would replace the link); register the unsaved-changes prompt on close. Better still, open these files in `ActiveArtifactView`, deleting most of the 293-line overlay, but that changes how the screen looks and needs Destin's approval.
- Net lines: minimal fix +40 (estimate). Folding into the shared viewer about -150 (estimate: overlay is 293 lines, its banner/meta about 90 would stay).
- Could break: symlinked instruction files (see above); phone already cannot write (`remoteAllowed: false`, `src/main/ipc/project.ts:58`).
- User notices: a "Save / Discard?" question and a "changed on disk" message.
- Why it is so: predates the drawer's save machinery. Disproof tried: `isAllowed` only restricts which paths; rg for any other writeContextFile implementation or guard found none; the overlay never calls `guardDirtyEditor` or `holdUnsavedEditor`.
- Confidence: high.

### workspace-ui-2: Two hand-written file toolbars, already drifted
- Kind: reduce + reliability + agent-friction.
- Where: `C/SessionDrawer.tsx:505-560, ~1140-1180` and `C/project-view/tabs/FilesTab.tsx:1245-1370` (Edit/Save/Cancel/Done, Comments, Office, Open, Reveal, Download, Copy path); absolute-path join written three ways (`SessionDrawer.tsx:511`, `FilesTab.tsx:50`, `ActiveArtifactView.tsx:43` plus inline copies at `:95` and `:264`).
- Today: drift is real. "Open" failing shows a notice in the drawer (`SessionDrawer.tsx:544`) and nothing in Projects (`FilesTab.tsx:1271`). On Windows the two Copy path buttons give different slash styles (`FilesTab.tsx:52` picks backslash, drawer forces `/`).
- Simpler: one `artifactAbsolutePath()` and one `useFileActions(record)` hook (reveal, open, download, copy + copied state); each host keeps its own button styling.
- Net lines: about -60 to -90 (estimate: ~40 duplicated handler lines per host, plus 4 path joins of ~6 lines).
- Could break: Windows path style of one screen's Copy path. User notices: Projects now says when Open fails.
- Why: FilesTab was built as a second host after the viewer was extracted; only the viewer was shared. Disproof: button markup differs on purpose (icons vs labelled), so only the handlers are claimed.
- Confidence: high.

### workspace-ui-3: Connect 4 and Chess each carry their own copy of the whole room client
- Kind: reduce.
- Where: `R/hooks/usePartyGame.ts` (337), `R/hooks/useChessGame.ts` (305).
- Today: connect, forced-back-to-lobby cleanup, player-joined/left/room-full/chat/rematch, leave, challenge, room-code generator. difflib on non-blank non-comment lines: 151 of 252/224 lines identical and in order (138 in runs of 3+). Every room bug must be fixed twice (the comments show several were: same-name opponents, rematch, room-ended).
- Simpler: `useVersusRoom(gameRules)` where rules give start state, apply-own-move, apply-received-move, side swap.
- Net lines: about -150 to -180 (from the 151 matched lines, minus an adapter of ~30 each).
- Could break: multiplayer turn guards and rematch; `tests/arcade-authority`, `arcade-move-turn-guard`, `chess-board`, `game-same-display-name` cover both. User notices: nothing.
- Why: chess was added by copying (`useChessGame.ts:1` "Chess's own PartyKit client"). Disproof: `useChessGame` imports rules only from `game/chess`; the differences are board representation, which an adapter covers. Third versus game would make a third copy.
- Confidence: high.

### workspace-ui-4: Three theme options are read, checked and then never applied
- Kind: reliability (promise to theme authors) / reduce.
- Where: `R/themes/theme-types.ts` (`icons`, `cursor`, `scrollbar`), resolved in `theme-asset-resolver.ts:87-94, 122-126, 146-150`; no other reader in `src/` (rg for `.icons`, `.cursor` on a theme, `.scrollbar`, `thumb-image`, `track-color`). `icons`: 2 registry theme(s) set `icons.send`; `scrollbar`: halftone-dimension sets a thumb picture; `cursor`: none. The theme-builder skill offers "icon overrides / cursor / scrollbar" (`wecoded-marketplace/wecoded-themes-plugin/skills/theme-builder/SKILL.md:178`).
- Today: a theme author sets a send icon or scrollbar picture and nothing happens.
- Simpler: Destin decides: implement, or delete the types/resolver lines and remove them from theme-builder.
- Net lines: about -35 if deleted (estimate: resolver ~20, types ~15).
- User notices: nothing if deleted.
- Disproof: `custom_css` cannot read manifest keys; `appIcon` is separate and does work; `shared/theme-icons.ts` is about app icons only. Not checked: git history for a removed consumer (pickaxe only showed the initial import).
- Confidence: high that nothing applies them.

### workspace-ui-5 (carried: review-2026-11-18 renderer "five colour-math copies"): still open
- `R/themes/theme-validator.ts:10`, `theme-engine.ts:~255`, `C/artifact-views/cm/syntax-colors.ts:47`, `cm/cm-theme.ts:18`, `C/office/office-theme.ts:36`. One `themes/colour-math.ts`: about -40 (estimate, ~10 lines x 4 copies). Note office's accepts `rgb()` and returns null; validator treats non-`#rrggbb` as black. Confidence: high.

### workspace-ui-6: Comments that now mislead
- Kind: comments.
- `R/styles/float-chrome.css:15-17` says `float` is set only by a theme or the workbench; Settings → Appearance sets it too (`LookSettings.tsx:348`). Same header: "separate file because globals.css is at its line-budget ceiling" (the limit is gone).
- "PartyKit" in `useChessGame.ts:1,286`, `usePartyGame.ts:315`, `state/game-reducer.ts:20`, `game-types.ts:148`, `game-registry.ts:42,62`, `ArcadeShell.tsx:40`, `App.tsx:993`: the host shut down; rooms run in our Worker (`party-client.ts:6-9`).
- Line-budget justifications: `C/office/use-office-edit-screen.tsx:2,7,29` (carried).
- Confidence: high.

### Other carried items, re-checked as still present
- Renderer review 2026-11-18, `dirty-editor-guard.ts`: one slot, so a second file host overwrites the first's guard and unregistering leaves none (code unchanged). Worth fixing: it can drop unsaved text.
- Same review: direct `navigator.clipboard.writeText` (fails on remote over plain http) still in BrowserPanel (3), OfficeFileList, ShareSheet and ~9 other files.
- dup-and-dead: relative-time formatters (now 9: PagesView/OfficeView `relative` are identical) and ~11 `basename` helpers.

## Cost of games, buddy, mascot (wc -l, master; tests also measured on origin/session/test-suite-rethink)
| | App code (renderer + main + shared + css) | Tests master | Tests on #865 | Notes |
|---|---|---|---|---|
| Games incl. friends/presence | ~8,060 (renderer 7,140, main 840, shared 77) of which friends/presence/social ~1,650 | ~5,300 | ~4,360 | + Worker `games/` + `social/` ~1,700; + workbench fakes 430 |
| Buddy | ~5,430 (main 2,165, renderer 2,100, shared 465, css 700) | ~4,170 | ~3,560 | not counting buddy lines inside main.ts (139 mentions), App.tsx (84), preload (69) |
| Mascot (excluding buddy) | ~1,350 rig/poses/sanitiser/css + ~490 built-in SVG | ~1,100 | ~660 | BuddyMascot.tsx counted under buddy |

Do they work today?
- Games: the client points at `wss://api.youcoded.ai/parties/...` (`game/party-client.ts:11-14`), the dead PartyKit host is gone. Checked live today: `/health` 200; a WebSocket upgrade to `/parties/chess/probe` answers 400 "invalid room code" (the new room router is deployed); `/games/records` answers 401 without sign-in. The fix commit 5ae5a5ca6 is inside v1.3.6. A full two-player match was not tried. Builds older than 2026-11-01 cannot play Connect 4/Chess.
- Buddy: not runtime-checked. One open card (#210, tray icon stays after turning Minimize to tray off, Linux). The unreachable overlay variant (audit M1) has been deleted.
- Mascot: not runtime-checked; all 8 registry themes supply a rig.

## Checked and dropped
- Several file viewers: `FileViewerOverlay` is a read-only marketplace preview via `marketplace.readComponent` (not project files); `RemoteFileCard`/`BinaryFallback` are fallbacks, not viewers.
- Two text editors (textarea for md/txt, CodeMirror for code): deliberate, stated at `RendererRegistry.getEditViewer`.
- Office inline editor vs Office page: both host the same `EditorFrame`.
- Menus: one `ContextMenu` component renders right-click, session pill, Office row, browser and selection menus; `build-menu.ts` is the single DOM-based definition. ProjectHero's own dropdown is separate but not a duplicate list.
- `chrome-style: 'float'` used by no theme: it is a user setting ("Minimalist"), so live.
- `overlay`, `header-style: hidden`, `input-style: terminal`, rain/ember/snow: no shipped theme uses them, but user-made themes can and Appearance offers the particles; small, keep.
- `validateTheme` vs `validateCommunityTheme`: second is a two-line wrapper adding CSS sanitising; fine.

## Comments
Read ~48 sampled blocks plus those in files read above. About 32% of non-test lines in the area are comment lines (15,099 of 47,282, script count). Judgement from the sample (estimate): 55% worth keeping, 30% shorten (history, review ids, dates around a good reason), 12% delete, 3% wrong.
- Keep: `PdfView.tsx:183` reason for lazy drawing (trim the date); `SheetGrid.tsx:210` measuring natural height avoids oscillation; `theme-engine.ts:884` Chromium does not repaint blur on variable change.
- Shorten: `ProjectView.tsx:326` (12 lines, one point: a timed toast is too short for this); `CommentCard.tsx:30` (answer-file path and E-1..E-6); `FilesTab.tsx:713` (class history).
- Delete: `theme-asset-resolver.ts:96` "// Mascot"; `ContextTab.tsx:190` "Plain-text load badge"; `ProjectView.tsx:378` "consent modal for the ACTIVE project".
- Wrong: `float-chrome.css:15`, `useChessGame.ts:286` "PartyKit room", `float-chrome.css:20` line-budget ceiling.

## Features that may cost more than they are worth
- Games: ~6,400 lines of app code (without friends) and ~5,000 of tests for Flappy, 2048, Connect 4, Chess. Removing loses all four games and leaderboards. A middle option: drop one of the two versus games or the solo games. Destin's call; the code itself is not rotten.
- Mascot companions/ghosts and buddy captions add surface but are used by 4 themes; not proposed.

## Coverage
- Read in full or mostly: RendererRegistry, useArtifactContent, ActiveArtifactView (top, save/edit half), ContextEditorOverlay, ProjectDetailOverlay, FileViewerOverlay, usePartyGame, useChessGame, party-client (top), theme-types, dirty-editor-guard.
- Partly: SessionDrawer, FilesTab (toolbar regions), build-menu (top), look-overrides, theme-engine, float-chrome header, project-context.
- Not read (searched or counted only): comments/*, pages/* (page-kit, page-theme, PageHost, socket/video hosts), office/*, git/*, browser/*, buddy/*, mascot/*, game screen components, parser/, utils/, globals.css, buddy.css. No duplication verdict for those; earlier reviews cover many of them.
