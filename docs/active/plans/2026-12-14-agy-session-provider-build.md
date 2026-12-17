---
status: active
archive: at-merge
updated: 2026-12-16
---
# Antigravity (`agy`) session provider: build plan

**Archive at merge** (marked 2026-12-17; do not move before): this plan, `docs/active/investigations/2026-12-13-agy-session-provider/` (whole folder) and `docs/active/design/2026-12-13-agy-session-provider/` (the questions deck) go to `docs/archive/` with `status: shipped` when the branch merges. The living docs that replace them: `youcoded/docs/antigravity.md`, `youcoded/docs/agy-dependencies.md` and the Antigravity row in `docs/MAP.md`.

**This is the only current plan.** Rewritten 2026-12-16 after a full review; it replaces the slice plan of 2026-12-14 (git history has it). Evidence for every claim: `docs/active/investigations/2026-12-13-agy-session-provider/06-review-2026-12-16.md`. Card 361.

**Goal (Destin):** "conceptually simplest, most robust and reliable, most tos-compliant integration that allows a user to fully utilize antigravity and their google ai subscription within youcoded, much as they would utilize claude code."

**Shape:** the agent is Antigravity's; YouCoded draws it over ACP (`agy acp`, one process per chat), plus a small plugin of **reporting-only** hooks for what ACP does not send.

**Built before 2026-12-16 and kept:** provider capability table, ACP client, translator, per-chat host and manager, own chat store, model and effort picker, skills sync, usage popup, send/Stop/resume/queue.

## Decisions (Destin)
- 2026-12-14 deck: name "Antigravity"; sign-in "should work much like claude code using the native antigravity browser flow"; Antigravity's own mode words; data notice once, then in info; installed skills included before shipping; Android out of v1; real account may be used for testing.
- 2026-12-16: hooks are IN, for reporting only, delivered by a small YouCoded plugin installed into Antigravity. "Always allow" is IN, remembered and answered by YouCoded (supersedes deck Q-4). V1 ships before chats move between devices (Mesh). Visible pieces reuse existing YouCoded designs and are all shown in one after-walkthrough deck before anything merges.

## Out of v1
Mesh/cross-device resume, Android as host, rewind, swarm/workflow cards, editing or cancelling a message Antigravity already took, API-key and enterprise sign-in, a switch for `--dangerously-skip-permissions`.

## Global Constraints
- Work only in `/home/destin/youcoded-dev/worktrees/sessions/agy-provider-mapping` (app repo `youcoded/`, desktop at `youcoded/desktop`), branch `session/agy-provider-mapping`. Commit there by explicit path; no other branches; no push, merge, amend, reset, stash or `npm ci`.
- Never run, signal or modify the installed YouCoded app. Never create or write the real `~/.gemini`; every real `agy` run uses a private HOME. Never read, copy or log Antigravity credentials; never modify or proxy its runtime (Terms §6).
- Hooks only report: they never approve, deny, rewrite or delay a tool call. If hooks are missing, broken or disabled, chat, approvals and results still work.
- Nothing may default an unknown provider to Claude or native; provider branches are explicit (`PROVIDER_CAPS`).
- Tests first. Fixtures are real recordings (`desktop/tests/fixtures/agy/`), never invented shapes; say so where a shape is documented but not observed. No wall-clock assertions or fixed sleeps. No blocking calls in `src/main`.
- Reuse existing cards, chips, popups and buttons; no new visual design. Plain words in user copy; never invent an error cause (`docs/error-message-standards.md`).
- Any new or changed IPC goes through `preload.ts`, `remote-shim.ts` and `backend-contract.ts` together.
- A WHY comment at each non-trivial edit. Read the `docs/MAP.md` rows and path-scoped rules for files you touch first.
- Anything a user would notice that the task does not name goes in the report, not silently into the code.

## Task 1: Current base and real fixtures
Merge `origin/master` into the app branch. Add the 1.5.32 recordings as fixtures under `desktop/tests/fixtures/agy/` with machine paths replaced by `/home/user/...`, and extend the fake `agy` test server so a fixture can be replayed through the real client, host and translator, including agent-to-client requests (permission, elicitation). Add a replay test per recording that asserts today's correct behaviour; behaviour fixed by later tasks is left to those tasks, not pinned wrong.

## Task 2: Truthful cards
- `call_mcp_tool` (its ask has `kind:"execute"` and no command) and eager `mcp_<server>_<tool>` draw as an MCP tool card naming the server, the tool and its arguments, in the card and in the approval. No approval may ever show an empty command: an unrecognised ask shows the tool name and raw arguments.
- `update_steps` draws the existing task list (`TodoWrite`; pending / in_progress / done mapped), not repeated cards.
- `invoke_subagent` draws as the existing sub-agent card (one per call). `send_message`, `define_subagent`, `manage_subagents`, `manage_task`, `schedule`, `generate_image`, `list_resources`, `read_resource` get a plain, correct name. A generated image shows if its file is reported.
- Command output loses the "Command exited with code N.\n\nCommand output:\n" wrapper (a non-zero code marks the card failed) and `\r\n` becomes `\n`.
- Any tool still open when a turn ends is closed, whatever the stop reason, except a command Antigravity reported as still running in the background.
- Unknown update types, unknown agent requests and protocol errors are written to the app log (type and tool name only, never content) and never break the chat.
- `file://` links in a reply, with `#L12` endings, open the file the way existing in-app file links do, for paths the app already allows. Other schemes stay blocked.

## Task 3: Environment
Antigravity's process gets the same environment rule as Claude Code sessions (full environment minus the identity and secret variables removed there), replacing the allow-list. `GEMINI_API_KEY`, `GOOGLE_API_KEY` and similar are still removed so a stray key never replaces the subscription sign-in.

## Task 4: Questions
Declare `elicitation` (form) at initialize. `elicitation/create` draws the existing multiple-choice question card: single choice, several choices, several questions, the free-text "Other". Reply accept / decline / cancel per the ACP schema. Stop, a closed chat, a crash and app restart all settle an open question. Works from a remote browser like other questions. Unknown schema shapes fall back to a declined reply plus a visible note, never a hang.

## Task 5: Sign-in and sign-out
When Antigravity reports `-32000 Authentication required`, at chat start or in mid-chat, the chat offers **Sign in with Google**, which runs Antigravity's own `authenticate` with `oauth-personal` (its browser flow); on success the chat continues and an unsent message is kept. Cancel, failure and timeout say only what is known and allow another try. Connection status and Sign out (ACP `logout`) sit where the other providers show theirs. Not installed is told apart from signed out, with Google's official install route. No instruction to open a terminal. YouCoded never sees a token.

## Task 6: Modes and Always allow
- The existing mode chip switches Antigravity's own modes (Default, Accept edits, Auto, Plan; whatever the process reports) through `session/set_config_option`; Shift+Tab cycles as elsewhere. The chip follows what Antigravity confirms, and the choice survives resume.
- "Always allow" on an approval card: YouCoded remembers it with the same scope and matching rules native chats use, and answers the next matching ask. Reuse the native permission store's rules, not a second matcher. It never covers an ask the app cannot fully describe, and is visible and removable wherever native grants are.
- A plan written as `implementation_plan.md` with `RequestFeedback` opens as a readable plan in the chat with the existing plan buttons if they fit; otherwise as a file card and a normal reply.

## Task 7: YouCoded's own tools
Pass the app's MCP servers that Claude Code chats get (links, Pages, browser, doc comments) in `mcpServers` for new, resume and load. Same per-chat identity, gating and safety prompts as Claude Code chats. A server that fails to start never blocks the chat.

## Task 8: Pictures and files
Attached images go as ACP image blocks (type and size limits as native chats); other files as resource links plus their path. The bubble and the saved history stay as they are today. A picture too large or unreadable is said before sending.

## Task 9: Plan usage
Show the weekly and 5-hour limits from `agy usage --json` in the existing plan-usage places (status bar and usage popup), for the group the current model belongs to. Refresh on chat start, after a turn and when the popup opens, at most once a minute, never blocking. Running out of quota gives a clear message with the reset time when Antigravity gives one.

## Task 10: Compact and Clear
Compact shows the existing compacting card, then its done marker, driven by the turn we sent; failure clears it. Clear starts a fresh Antigravity conversation in the same chat with the existing cleared marker. Automatic compaction: show a marker only if a real signal exists; never guess from token counts.

## Task 11: Reporting hooks
- A bundled plugin `youcoded-reporter` (hooks `PostToolUse` and `Stop` only: a hook that never runs before a tool cannot deny or delay it; Antigravity before 1.5.30 treated our `{}` answer as a denial) installed with `agy plugin install`, versioned, updated when the app's copy changes, only on Antigravity 1.5.30 or newer, not on Windows until it has been run there, and left alone if the user disables or removes it. Uses the way existing app hook scripts find a runtime and reach the app, on Linux, macOS and Windows.
- Outside YouCoded chats (no YouCoded variable present) the script exits at once. It always prints `{}` and exits 0, times out quickly, and never prints or stores content anywhere but the app's private channel.
- The app uses `rootConversationId`, `conversationId` and the child id returned by `invoke_subagent` to fill the existing sub-agent card and chip: what each is doing, each action and result, finish, failure and final report; permission asks whose `toolCallId` starts with a child id attach to that sub-agent. Web search results fill the search card. Duplicate and out-of-order reports are harmless; sub-agent details survive restart through our own store.

## Task 12: Simplify
Remove code with no user: support for chats that never shipped, unused exports, and parts of skills sync that the importer already does. Skills sync must keep working (Destin: required before shipping), clean up only what it created, and respect skills the user added. Report anything whose removal a user could notice instead of removing it.

## Task 15: First-use notice
Decided 2026-12-14 (Q-6) but found unbuilt on 2026-12-16. Before a person's first Antigravity chat starts, one short notice, shown once: chats go to Google under Google's terms, where reviewers may read them; and YouCoded adds a small plugin to Antigravity that reports progress back to YouCoded. Afterwards the same words stay reachable from the chat's info and the Antigravity settings card. The plugin is installed only after the notice was accepted. The settings card shows whether the plugin is present and can put it back or remove it. Built after sign-in and hooks are combined; runs before Task 13.

## Task 13: End-to-end testing
Against the real `agy` in a private HOME, through the real app backend and, for screens, an isolated dev window: multi-step coding task; long chat past compaction; several sub-agents with approvals; several questions; app tools; picture and file; skills; each mode including Auto; Always allow; Stop at each stage; a message sent mid-reply; kill the process mid-turn; app restart and resume; several chats at once; signed out; remote browser. Newly seen message types become fixtures. Quota cap: 25% of one 5-hour window. Quota-exhausted and expired sign-in are replayed from documented shapes and labelled as such.

## Task 14: Review and walkthrough
Fresh whole-branch review, fixes, `verify.sh`, living docs (`docs/MAP.md`, a depth doc in the app repo, a version-drift check to run on each Antigravity update), then the after-walkthrough deck for Destin. He does the one thing automation cannot: complete a real Google sign-in from signed out.

## Still open
- Mid-reply message order: a message sent during a reply can sit earlier than in Antigravity's own history. Recommended: place it after the reply that was streaming when it was sent. Settled in the walkthrough.
- Windows and macOS are unrun; CI covers logic only. Say so in the walkthrough.
