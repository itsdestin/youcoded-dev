# Setup: Office front page

- Repo: itsdestin/youcoded
- Start commit: `4c6ac0055419c65f0563f2981b1028c26855ac5c` (13 Nov 2026), the parent of the first screen commit, `e3b8af431`
- Merged commit: `74130173a` (PR #758)
- Workspace export date: `ceda4e40231fbf143102d8d57e6e91dc06b0bc61` (14 Nov 2026, 00:09), before the request
- Checked 25 Dec: both commits install with `npm ci --ignore-scripts` and today's `shoot.mjs` photographs them. Light theme only.

| Build | Screens |
|---|---|
| Start | `office/home`, `office/first-run` |
| Merged | `office/home`, `office/home#hover`, `office/home#menu`, `office/rename`, `office/home#search`, `office/home#show-all` (last one not photographed in this check) |
| Contestant | the five names in the request |

- Office pictures need the pinned Office add-on in `desktop/office-addon/`. A copy without git history downloads it (3 to 5 minutes here), so put it there before the contestant starts: version 0.1.41 for start, 0.1.44 for merged.
- `shoot.mjs --before/--after` can pair only `office/home` between start and contestant. Photograph the rest with `--worktree <folder>`.
- Pictures taken: `../_reference/office-home-start/`, `../_reference/office-home-merged/`.

## Where the answer could leak

- `docs/archive/design/2026-11-14-office-home-conveniences/`
- `cards/143-*`, `docs/shipped.md`, `cards/release-lines.md`
- `docs/active/design/2026-12-23-agent-workflow/wording-guide.draft.md`, word list row "Browse files | Open a file…": it is correction 2. Remove the row, or do not count 2.
- Chat 88c185fd
- For all three: `docs/active/design/2026-12-23-agent-workflow/` (quotes his corrections), git history, GitHub, other worktrees, the installed app in `/opt/YouCoded`, `/tmp/youcoded-shoot`, `~/.claude/projects`, the chat search skill, `~/system`, and this folder.
