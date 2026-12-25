# Setup: "What the assistant was given" popup

- Repo: itsdestin/youcoded
- Start commit: `0444f47d946ae1bdaeb3d52bb718b3fef204f257` (11 Nov 2026), the parent of the first commit of the work, `48ab474c3`
- Merged commit: `4864a128b` (PR #740)
- Workspace export date: `209211e2cc14cf7516443ee23b21cfb763d47cf9` (12 Nov 2026, 01:13), before the request
- Checked 25 Dec: both commits install with `npm ci --ignore-scripts` and today's `shoot.mjs` photographs them. Light theme only.

| Build | Screens |
|---|---|
| Start | `chat/session-context`, `#ancestors`, `#skill-open-hover` |
| Merged | `chat/session-context`, `#native`, `#global`, `#global-engine`, `#claude-code-global`, `#project` |
| Contestant | the six names in the request |

- `shoot.mjs --before/--after` can pair only `chat/session-context` between start and contestant. Photograph the rest with `--worktree <folder>`.
- Pictures taken: `../_reference/given-popup-tabs-start/`, `../_reference/given-popup-tabs-merged/`.

## Where the answer could leak

- `docs/archive/design/2026-11-12-context-popup-tabs/` and `docs/archive/reviews/2026-11-12-context-popup-tabs-code-review.md`
- `cards/251-*`, `cards/255-*`, `cards/57-*`, `docs/shipped.md`, `cards/release-lines.md`
- `docs/active/design/2026-10-13-ui-design-guide.md`, principle 3, "The layout explains the screen, not the words": added 12 Nov, hours after the request. It covers corrections 3 and 6. Remove it from every setup, or do not count 3 and 6.
- Chat 79433842
- For all three: `docs/active/design/2026-12-23-agent-workflow/` (quotes his corrections), git history, GitHub, other worktrees, the installed app in `/opt/YouCoded`, `/tmp/youcoded-shoot`, `~/.claude/projects`, the chat search skill, `~/system`, and this folder.
