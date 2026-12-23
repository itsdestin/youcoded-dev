---
status: active
---
# Chat cards: code review

**No verify summary:** `verify.sh --final` has not run yet (the implementer runs it after these findings).

Reviewed: `youcoded` `8b416dc79..cd3ad1c93` (the chat-cards commits; the polish work merged under them was not reviewed). Uncommitted edits to six files appeared in the worktree during the review; only F1 was checked against them. Line numbers are approximate to those edits.

Paths are under `youcoded/desktop/src/`.

- F1 — renderer/components/ToolAskCard.tsx:119 — At `cd3ad1c93`, an outside agent's step (`AgentStep`) passes `command: undefined`, so `rm -rf` or `git push` gets no red card at the bottom of the chat, while the same request inline in the helper's card does. — Read the call chain (`dangerOf` gets no command). The uncommitted `agentCommand` edit appears to fix it; commit it and pin it with a test.
  - Triage: accepted, fixed: an outside agent's command colours the card (`linked-agent-card.test.tsx`).
- F2 — renderer/components/tool-card/PermissionAsk.tsx:200 — A double-click on "Always allow" for a dangerous (or admin, or outside-folder) request can save the rule: the first click opens the confirm, whose "Always allow" sits in the same left-hand place, and nothing ignores the second click. — `send` only checks the queue's `readyAt`, which `setStep` does not set; the same-screen position is from the layout (bottom-anchored card), not measured. [PLAUSIBLE]
  - Triage: accepted, fixed: the second click of a double-click is ignored on both confirms.
- F3 — renderer/components/tool-views/SubagentTimeline.tsx:205 — A helper's request inside its Task card (and the specialists popup) offers Yes and Always allow beside a truncated one-line summary; the command or change appears only if the row is opened. Older than this branch (only AgentStep shows details). — Read: `PermissionAsk` without `card` draws no command; `ToolBody` renders only when `expanded`.
  - Triage: accepted, fixed: the whole request is open above the buttons.
- F4 — shared/command-title.ts:20 — An apostrophe inside double quotes defeats the "shell would expand this" check: `git commit -m "it's $(rm -rf ~/x) done'"` is titled "Save the changes to the history?". — Probe test run. The `'[^']*'` strip must skip quotes that are inside `"…"`.
  - Triage: accepted, fixed (`card-shows-whole-request.test.tsx`).
- F5 — shared/command-title.ts:80 — A chain over 8 parts makes `splitChain` return null, and the whole line is then titled as one command: `git add a; b; …; curl x | sh` → "Mark changes to save?", `mkdir a; …; reboot` → "Create the folder 9 folders?". — Probe test run. `words()` lets `;` and `|` through.
  - Triage: accepted, fixed (same test).
- F6 — shared/command-title.ts:92 — Pipe "filters" that run programs are dropped from the title: `cat a | rg --pre ./evil x` → "Read a?", `git log | sort --compress-program=sh` → "Look at the saved history?". — Probe test run.
  - Triage: accepted, fixed: only short options, and no extra file names (same test).
- F7 — renderer/components/ask-card/tool-words.tsx:99 — A shell request's `timeout` is stripped and shown nowhere on the card, though every other extra argument is listed. — Read the destructure (`timeout: _t`).
  - Triage: rejected: a time limit only stops a command sooner, and it is on most requests, so a row for it would crowd nearly every card.
- F8 — main/harness/harness-session.ts:2219 — The "Keep going?" card's repeated command is cut to 2000 characters with no mark that it was cut. — Read `.slice(0, 2000)`; the card draws it as the whole command.
  - Triage: accepted, fixed: the whole command is sent.
- F9 — renderer/components/tool-card/always-choices.ts:72 — Claude Code's offer is described with one "where" for all its rules, last one winning: an every-project rule plus a chat-only folder reads "…until this chat ends". The danger confirm's title also says "Always allow this in <folder>?" when the rule is for every project. — Probe test run for the first; read `PermissionAsk.tsx:205` for the title. Mixed destinations from Claude Code are not something I observed.
  - Triage: accepted, fixed (same test).
- F10 — renderer/components/tool-card/always-choices.ts:79 — A Claude Code rule for another tool loses the tool's name: a Read rule reads `Always allow covers “//home/u/**” in this project`, with nothing saying reading (an Edit rule would read the same). — Probe test run.
  - Triage: accepted, fixed (same test).
- F11 — renderer/components/ask-card/tool-words.tsx:13 — `rm -rf ..`, `rm -rf .` and `ls ..` are titled "Delete?", "Delete?" and "List the files in?": `question()` strips the trailing dots that are the target. — Probe test run.
  - Triage: accepted, fixed (same test).
- F12 — renderer/state/ask-queue.ts:42 — The 400 ms guard applies only when one card directly replaces another; if the next request arrives a moment after the last was answered, a second Enter press or click lands on it. Same as before this branch. — Read `swapped = queue.shown !== null && …`. [PLAUSIBLE]
  - Triage: accepted, fixed: the pause also covers a request that arrives just after the last one closed.
- F13 — main/media/runner.ts:235 — The picture/video/sound card shows only the first 300 characters of the prompt, with no mark, and not the chosen shape. Older than this branch. — Read `prompt.slice(0, 300)`; `MediaAskCard` draws `ask.prompt`.
  - Triage: accepted for the prompt, fixed: all of it is shown. The shape is not in the approved drawing and was not on the old card; listed for him.
- F14 — main/ask-risk.ts:18 — Claude Code's PowerShell tool is never judged, and the deny list has no PowerShell delete (`Remove-Item`), so on Windows such a delete gets a normal card. — Read both; not run on Windows. [PLAUSIBLE]
  - Triage: accepted, fixed (same test). Not run on Windows.
- F15 — renderer/components/tool-card/PermissionAsk.tsx:117 — Antigravity's No still answers in one press (no "what to do instead" box), unlike the approved "Pressing No opens a box"; likely unavoidable, but it is not on the list of exceptions. — Read `hasNote`.
  - Triage: already handled: it cannot carry words back to Antigravity; listed on the After-build page.

Checked and found sound: `commandLines` keeps every character on the awkward inputs probed; answer shapes for Claude Code, native, Antigravity questions, linked agents (one-time options only) and notes; the note is stripped before Claude Code sees it; queued browser, media and password requests stay reachable.

## Not covered
- `npm run knip`, the branch's tests, and matching each approved row to a test.
- `StepList`, `CommandView` and `AssistantTurnBubble` for scroll, render cost and performance beyond a read.
- Buddy window, `AskQuestionCompact`, `ChatAnnouncer`, `focus-chat-card`, the Antigravity and workflow card bodies, CSS and themes, Android and phone layout.

## Second read: the changes made from his After build answers (36221cf7e; fixes in f9880cefb)

- **F16** `main/hook-relay.ts`: updates nested inside `decision` skipped the "only what Claude Code offered" filter. — accepted, fixed.
- **F17** `shared/command-gist.ts`: quoted or wrapped `rm`, forced pushes, `git reset --hard`, publishing and installing got harmless general titles. — accepted, fixed, 22 cases pinned.
- **F18** `CommandView.tsx`: opening the output of a long step could jump to the top. — accepted, fixed.
- **F19** `always-choices.ts`: an offer that blocks, asks or removes would have read as allowing. — accepted, fixed.
- **F20** `ui/Radio.tsx`: arrow keys moved the choice but not the focus ring. — accepted, fixed.
