---
status: active
---
# My YouCoded and Incognito: start here

Card #57 (absorbed #58; #198 also touches incognito). Destin chose it on 2026-12-28 as the next build, and as the first feature built the new way (this branch's `feature-flow.md`, decisions page and helpers). Success is judged on repeated decisions, confusing decks and rounds of fixes: keep a count.

## What Destin has said (exact words)
- 2026-12-28, chat: picked "My YouCoded and Incognito" from a list that read "A built-in home project for everyday chats, and private chats that never sync. They replace 'No folder' and Home." **"Never sync" was the assistant's wording, not his. Ask him.**
- 2026-12-27, Mesh deck Q-80: "i think this doesnt really matter. cuz we eventually plan to replace no folder/home with new incognito/your assistant (which i just realized we should change to "my youcoded" on relevant card) options. i assume incognito will not have real files to sync at all, while "my youcoded" will be a normal synced project built in to the app."
- 2026-12-27, Mesh deck Q-81: "also we should never really count the "home" folder as a synced or syncable project. this will probably be another special case like "incognito" and "my youcoded". however, when we add "my youcoded", we should not offer home by default and only show home folders if the user explicitly adds to their project list."
- 2026-12-26, polish review b-s9: "i still think there may be value in helping users more clearly manage global VS project-specific instructions and such."
- 2026-12-26, polish review b-preset: environments get "a toggle for ... whether or not it loads Claude MD for the project, and a toggle for ... the global Claude MD".
- 2026-12-14, chat: "i want to default to "no folder" in the project/folder selector when a user has not added or created any project folders". My YouCoded may replace this default. Ask him.
- 2026-09-23, chat: "global skills/mcps can be managed in the new "home/Your Assistant" project".
- 2026-09-19: the assistant itself is a project: "the rules it follows and the ways it behaves and the things it knows about you… is something that you get to build and design and change your way. It'll work fine if you don't change anything."
- 2026-09-19, on No folder: "we didn't really like think that through… I didn't test it at all".
- #198: "fully-isolated zero-context sessions and subagents, for incognito work or independent reviewers that cannot view other documents on my pc or be biased by plan docs".

Sources: Mesh `mesh-sync.simplify.answers.202612271054.json` (branch `session/64-mesh-sync-build`); polish decks `docs/active/design/2026-12-26-*` and `scratch/campaign/history/{instructions,environments}.md` in the `polish-campaign` worktree; card #57. The folder list's approved look: D96 in `docs/active/design/2026-11-18-design-guidance/decisions.md` (names only, "No folder" a normal row, search above five).

## Not decided: his to answer
1. What an Incognito chat keeps after it closes: text, past-chats list, search, titles and tags, memory, attached or made files. Whether its text ever syncs.
2. What Incognito gives the assistant at the start: global instructions, memory, skills, connections. How that sits beside Assistant Environments.
3. What My YouCoded holds and shows on day one, and whether it is the default for a new chat.
4. What happens to existing No folder and Home chats and files.
5. Whether My YouCoded can be renamed, removed or stopped from syncing.

## Today (read in code by the Mesh and polish chats, not run)
- No folder is one shared app-data folder; Home is the computer's home folder. Fixed ids: `desktop/src/shared/no-folder.ts`. Chat text syncs under Mesh like any other; files in either folder never do.
- YouCoded's engine reads `~/.claude/CLAUDE.md`, then each folder's instructions down to the chat's folder. Card #57's line saying it does not is out of date.
- Projects has "Instructions & memories" with Global instructions and Memory.

## What Mesh needs
- Incognito: a mark on the chat itself, set before its first line is written, never worked out from the folder path. One check where chats enter sync. If nothing may be left elsewhere, also search index, tags/notes/titles and Claude's project notes.
- My YouCoded: one fixed id on every device, not in `INTERNAL_PROJECT_IDS` (those are hidden). Each device finds its own folder by id. Not under app data, not Home. `~/YouCoded/Projects/<name>` also belongs to the older GitHub sync: take care. Decide what happens when a folder of that name exists.
- Starting content must be byte-identical everywhere, or each pairing makes second versions. iPhone has no project files for now.
- Ask "Taking over mesh sync work" once a design is picked.

## Out of scope
The "How context works" popup, per-project skills (#75), environments, the wider Projects page. The polish chat ("1.3.4–1.3.6 active session triage") owns those and is changing `NewSessionForm.tsx`, `BuddyNewSessionForm.tsx`, `SessionStrip.tsx`, `environments.tsx`, `AddProjectModal.tsx`, `ProjectView.tsx`, `FilesTab.tsx` and `first-run/*`. Tell it before editing them. The built-in environment is already named "Assistant": avoid a name clash.

## The app branch
It starts from polish commit `3d1ee4e34` plus the approved designs. The polish branch keeps moving; ask that chat before joining newer work. Do not join app master here: the polish chat resolves that clash and it arrives with its next version. It stays local for now. **Never push `youcoded` on this branch** (its push target is set to a name that does not exist, on purpose; do not work around it). Back it up as a git bundle on the desktop PC, as the polish chat does. This workspace branch is pushed as usual.

## From the Mesh and polish chats, 2026-12-30 (their reports, not Destin's words)
- Draw on `3d1ee4e34`, matching the Mesh layout in `origin/session/64-mesh-join` (`2e16241d4`, frozen). Build on the joined Mesh and polish tree (next section). Draw the new-chat form last; Environments round 2 changes it.
- Closing one chat is `CloseSessionPrompt.tsx`, which nobody is redrawing. `QuitSessionsPrompt.tsx` on the Mesh branch is the approved look to match: existing dialog, one compact warning, one danger button.
- Incognito is decided when the chat starts: never in the Mesh, other devices' lists, "Continue here", the super-host or the server.
- My YouCoded syncs only while the Mesh is on (off by default). Two devices' My YouCoded, each with its moved chats and files, must become one project. Ask the Mesh chat before building that.
- For the deck: Incognito on, then a Claude Code or Gemini subscription model picked.

## The joined tree to build on, 2026-12-30
- Commit `4452fbe87b5bc747010acfffb56317f6c054ca9e`, local branch `session/polish-campaign` in `/home/destin/youcoded-dev/worktrees/sessions/polish-campaign/youcoded`. **Local only: never push it or anything built on it.** Checked here: it contains `3d1ee4e34` and `2e16241d4`. Reported by the polish chat, not checked here: full suite and type check pass; nobody has tried the app by hand.
- A second commit follows, with Mesh and automation fixes, mostly in `main/`.
- Joined into the app branch on 2026-12-30 (`a86806d3b`), after the picks. The drawings from before are at the local branch `backup/57-before-join`.
- To build: the company sentence in the empty chat is hidden for models on the person's own computer; the drawing always shows it.
- It needs `@noble/curves` 2.4.0, missing from this worktree. Copy the whole `curves` folder from the polish worktree's `youcoded/desktop/node_modules/@noble/` (the `hashes` 2.4.0 it needs is nested inside; the `mesh-join` copy lacks it). Leave the top-level `hashes` 2.2.0 alone. No npm install.
- Its Close window prompt is the Mesh version. Ask "Taking over mesh sync work" whether Destin has approved it before drawing on it.
