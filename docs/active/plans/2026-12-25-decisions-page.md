---
status: active
---
# Decisions page: first version

Approved by Destin on the deck `docs/active/design/2026-12-23-agent-workflow/` (third answers, list `L-first`, all rows). Work lives on `session/agent-workflow-redesign` only, until he has seen the trial.

## What he approved
1. Deck answers are copied onto the feature's page on Submit, by a tool, in his exact words. The agent only says which part each belongs to and what it replaces.
2. The agent must go through what he said in chat before it can show a new deck. It marks which messages were decisions; the tool copies the words.
3. The main chat gets the page at start and after every memory reset: goal, list of parts, everything about the current part.
4. A helper cannot start until the main chat names the part it needs; the tool adds that part word for word. Small lookups can be marked as needing none.
5. Before suggesting something to build, check the current app (`origin/master`), and say what exists and how that was checked.
6. New helpers get four Mesh jobs without being told what went wrong. If any miss a decision, stop and tell him.
7. If the trial passes, hand-written decision lists and "read this first" notes are replaced and deleted.

Earlier answers that bind this: one page per feature holding only what is current; replaced decisions move to a separate history; every entry dated; an unclear clash goes to him.

## Files
`decisions.md` and `decisions-history.md` beside the deck. The page has no size limit: everything current stays on it. The limit is on what a chat is given at its start (cut at 10,000 characters; a helper's prompt is not), so each part is at most 6,000 characters, and `everywhere` at most 4,000. A part that outgrows this is split, never trimmed; one answer longer than a part stands in a part of its own at any length. The start text comes in up to three messages, the current part first.

The optional part `everywhere` holds decisions every helper needs (wording, for example); it is delivered along with any other part.

```
# Mesh
Goal: <one sentence>
## devices | Pair, name and remove devices | built
- D12 | 2026-12-23 | mesh-sync.simplify#L-17/wifi | pic: switches.png
  Every switch sits below the lists of devices.
  > his exact words
## unsorted | Not filed yet | current
```

Part line: `id | plain name | state` (planned, current, built). Entry: `Dn | date | source | pic: <file or none>`, then one plain line, then his words after `>`. IDs are never reused. History entries are the same plus `replaced-by: Dn | why`. Source is `<deck>#<step>[/<row>]` or `chat:<message id>`.

## Pieces
- **A. Page and copying:** `scripts/ui-review/deck/decisions.py`, called from submit in `serve.py`; build refusal in `grows.py`. A feature with no `decisions.md` behaves exactly as today.
- **B. Delivery:** `.claude/hooks/decisions.mjs` and `.claude/settings.json`: SessionStart, and PreToolUse on `Agent` needing `Decisions: <part>` or `Decisions: none`. Chats not tied to a feature are untouched. `review-cards.py` records session id → page.
- **C. Mesh page:** seeded from the records of `session/64-mesh-sync-build`, read only.
- **D. Trial:** four neutral tasks (devices page, closing chats, moving a chat with a missing project, pairing window), today's setup against the new one.

## Hook facts (tested 2026-12-25, Claude Code 2.1.358)
- SessionStart text arrives on `startup`, `resume`, `compact` and `fork`. Old copies stay in the chat on resume, so each is dated and says the latest wins.
- PreToolUse on `Agent`: a deny reason reaches the model; `updatedInput` must hold every original field. Works in default, auto and bypass, and for nested helpers and forks.
- Not covered by the `Agent` hook: `SendMessage` follow-ups and helpers started by `Workflow`. Each needs its own matcher.
- `SendMessage` and `Workflow` accept `updatedInput` too. A workflow is handed the text as `args.decisions`. Only an agent id (`recipient_kind: "agent"`) is certainly a helper; a bare name can be another session.
- A forked chat has a new session id, and its record does not exist yet at SessionStart; its first helper call ties it to its parent's page.
- `CLAUDE_CODE_SESSION_ID` equals the hook's `session_id`, also after resume and compaction.

## Boundaries
`session/workflow-review` owns `find-answers.mjs`, `workspace-start.mjs`, `CLAUDE.md` edits, `ux-tester.md`, and lines in `feature-flow.md` and `review-deck.md`. Do not edit those here. Never write to the Mesh worktree.
