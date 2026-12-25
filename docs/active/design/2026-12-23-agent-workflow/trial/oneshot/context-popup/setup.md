# Setup: the Context popup

- Repo: itsdestin/youcoded
- Start commit: `a7e67b0be292e65004830c81584b02e726740dfe` (10 Dec 2026), the parent of the first commit of the work, `ef9e342ed`
- Merged commit: `10936fa83` (PR #839)
- Workspace export date: `e655b74c43ee0a779888cc8579e3d2adccc0e2ae` (10 Dec 2026, 16:33), before the request
- Checked 25 Dec: both commits install with `npm ci --ignore-scripts` and today's `shoot.mjs` photographs them. Light theme only.

| Build | Screens |
|---|---|
| Start | `chat/context` |
| Merged | `chat/context`, `chat/context#size-medium`, `#size-count`, `#size-phone`, `#size-fixed`, `#size-ask` (the last two not photographed in this check) |
| Contestant | `chat/context#percent`, `#count`, `#phone`, `#claude-code` |

- At the start commit `chat/context` shows "--" because that practice chat has no reading. The contestant must add the practice data the request asks for.
- `shoot.mjs --before/--after` cannot pair the screens, because their names differ. Photograph each side with `--worktree <folder>`.
- Pictures taken: `../_reference/context-popup-start/`, `../_reference/context-popup-merged/`.

## Where the answer could leak

- `docs/archive/design/2026-12-10-context-popup/`, `2026-12-16-context-autocompact/` and its review in `docs/archive/reviews/`
- `cards/342-*`, `docs/shipped.md`, `cards/release-lines.md`, the app's changelog
- Chat 7a1737f1
- For all three: `docs/active/design/2026-12-23-agent-workflow/` (quotes his corrections), git history, GitHub, other worktrees, the installed app in `/opt/YouCoded`, `/tmp/youcoded-shoot`, `~/.claude/projects`, the chat search skill, `~/system`, and this folder.
