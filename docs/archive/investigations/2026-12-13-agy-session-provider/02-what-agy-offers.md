---
status: shipped
date: 2026-12-13
type: investigation
parent: README.md
---

# Part 2 — What `agy` offers

> **Read `06-review-2026-12-16.md` first; where this page disagrees, that one is right.** This page is from published docs, before anything was run.

Everything here is from Google's and ACP's published pages, fetched 2026-12-13. Nothing in this file was run; the first unauthenticated probe is in `05-answers-and-phase0.md`. "Doc" = a Google page; "ACP" = agentclientprotocol.com/protocol/v1; "third-party probe" = harnessnotes.com/acp (an independent site that records its own `initialize` probes of `agy`; useful, not authoritative).

Versions in the wild: docs mention features up to CLI **v1.5.23–1.5.30**; the third-party probe checked 1.5.14 (2026-11-22) and 1.5.23 (2026-12-04) over stdio. The CLI ships weekly-ish; expect drift (see Phase 0).

## 1. The three doors

| Door | What it is | Good for | Bad for |
|---|---|---|---|
| **`agy acp`** | ACP server, JSON-RPC over stdin/stdout, reuses the CLI's cached sign-in. `--process-per-session` isolates each session in its own worker (registry installs use it). | The chat: streamed text and thoughts, tool calls with kinds and diffs, permission requests, cancel, modes, model/effort pickers, session list/load/resume/fork/close, usage, titles | Not a replacement for the CLI's slash-command set (only `available_commands_update`) |
| **Headless** (`-p`, or `--input-format stream-json --output-format stream-json`) | One long process, one `result` per turn; `init`, `step_update`, `result` events | One-shot jobs, titles, summaries, scripted checks | **No permission callback, no cancel, no model switch, no mid-turn input** (details §3) |
| **Subcommands** | `agy models`, `agy agents`, `agy usage --json`, `agy conversations list`, `agy mcp`, `agy plugin`, `agy --version`, `agy acp --login` | Read-only probes and sign-in | Not a session |

## 2. `agy acp` — what is documented

### Startup and sign-in
- Command: `agy acp [flags]` as a subprocess; stdout carries only ACP messages; logs go to `~/.gemini/antigravity-cli/log/acp-*.log`.
- Flags: `--add-dir` (repeat), `--agent`, `--sandbox`, `--dangerously-skip-permissions`, `--process-per-session`, `--ide-mcp-port`, `--login`, `--log-file`, `--disable-telemetry`.
- Reuses the cached credentials. Without them, requests fail with `-32000 Authentication required`. Advertised auth methods: `oauth-personal` (browser; personal and Gemini Enterprise), `gemini-api-key` (env `GEMINI_API_KEY` or a key passed in `_meta`), `agent-platform` (ADC, `GOOGLE_CLOUD_PROJECT`), and `terminal-login` (paste-a-code, SSH-safe, **only offered to clients that declare ACP terminal authentication**).
- ACP also defines an optional `auth/status` request and `auth/status_update` notification (`authenticated`, `unauthenticated`, `not_required`, `unknown`, plus display-only accounts). **Not shown in `agy`'s docs that `agy` advertises it** — unverified.
- Stored credentials are in the OS keyring (Apple Keychain, Secret Service/dbus, Windows Credential Manager) or an ADC file. **We never read them** (Terms §6(a), brief).

### Sessions (ACP + Google's page)
- `session/new {cwd, mcpServers}` → `sessionId`. `additionalDirectories` supported (multi-root).
- `session/list` (cursor-paged, `cwd` filter), `session/load` (**replays** history as `session/update`), `session/resume` (**no** replay), `session/fork` (new session from a copy; fork-from-message via `_meta.jetbrains.air.fork.messageId`, 1.5.28), `session/close`. Third-party probe: `loadSession` true; `list`, `resume`, `close`, `fork` advertised.
- The list shows **conversations saved by `agy`** (the CLI), not those from the Antigravity App or IDE — those return `-32002 Session not found`. Unknown ids on `load/fork/prompt/set_*` also return `-32002`.
- 1.5.15: `session/load` waits for replay and restores pending approval or question prompts. 1.5.28: stops auto-resuming unrelated interrupted conversations at ACP startup (including process-per-session workers).
- Where history lives (headless doc, hook doc): `~/.gemini/antigravity-cli/…`; per-conversation transcript at `<app_data_dir>/brain/<conversationId>/.system_generated/logs/transcript.jsonl`; conversations are SQLite databases under the app data dir (`agy conversations compact` talks about "idle SQLite conversations"). **The format is undocumented as a contract.** We do not read it (see map).

### A turn
- `session/prompt {sessionId, prompt: ContentBlock[]}` → returns a **stop reason** (`end_turn`, `max_tokens`, `max_turn_requests`, `refusal`, `cancelled`).
- Streaming via `session/update` notifications: `agent_message_chunk`, `agent_thought_chunk`, `user_message_chunk` (on replay), `tool_call` / `tool_call_update`, `plan` / `plan_update`, `available_commands_update`, `current_mode_update`, `config_option_update`, `session_info_update` (title, last activity), `usage_update` (`used`, `size`, optional cost), and — only if our `initialize` advertises them — `notice`, `compaction_update` / `compaction_summary_chunk`, `subagent_update`, `session_message`.
- Message chunks may carry a `messageId`; Google says `agent_message_chunk` and `agent_thought_chunk` carry **step-keyed** ids (1.5.28).
- Tool calls: `toolCallId`, `title`, `kind` (`read`, `edit`, `delete`, `move`, `search`, `execute`, `think`, `fetch`, `switch_mode`, `other`), `status` (`pending`, `in_progress`, `completed`, `failed`), `content` (text/diff/terminal/session), `locations`, `rawInput`, `rawOutput`. Diffs arrive as `{path, oldText, newText}`.
- **Steering:** Google's page says *sending a prompt while a turn runs steers that turn instead of starting a new one*. ACP itself does not define that; it is `agy` behaviour. Unverified in practice.
- **Cancel:** `session/cancel` notification; the agent finishes with stop reason `cancelled`; the client must answer pending permission requests with `cancelled`.

### Permission asks (ACP)
- Agent calls **`session/request_permission`** (a request *to us*) with a tool-call update and options (`allow_once`, `allow_always`, `reject_once`, `reject_always`). We answer `selected {optionId}` or `cancelled`.
- **The agent owns remembered decisions** ("the Agent stores the decision, decides its scope and duration"). `agy`'s own rules (`settings.json` → `permissions.allow/ask/deny`, `action(target)`) still apply: **actions already allowed or denied by those rules never reach us.** So we cannot show a card for something `agy` has already decided, and a user's old `command(*)` allow rule silently removes our cards.
- Rule grammar (permissions page): `read_file`, `write_file`, `read_url`, `execute_url`, `download_url`, `command`, `mcp` with `prefix`, `regex:`, `*` targets; presets Request Review / Auto / Turbo; a terminal sandbox where available.
- Scope editing on the card: Google's own cards let the user widen a file/URL/MCP target before allowing. Whether ACP's options carry that — unknown.

### Config and modes
- Session options (`configOptions`): `model` (models available to the account), `thought_level` (`None`, `Low`, `Medium`, `High`, `Extra`, `Max`, shown when the model has effort variants), `mode` (`Default`, `Accept edits`, `Auto` [only where the OS sandbox exists and the account is personal], `Plan`). Changed with `session/set_config_option`; `session/set_mode` and `session/set_model` also exist. 
- Models seen in docs: Gemini 4 Neon / Carbon / Hydrogen (Hydrogen on every plan), Orchestrator (planner + executor pair), plus partner models (Claude Sonnet 5.5, Opus 5.5) on paid plans. `agy models` lists slugs (e.g. `gemini-4-hydrogen-medium`, `…-xhigh`). Model availability depends on plan and is **not** a fixed list.

### Slash commands, skills, MCP, hooks, subagents
- `available_commands_update` lists the CLI's slash commands and skills in the client's menu; commands run by sending `/name args` as prompt text. Google's page: "Slash commands that Antigravity CLI supports appear in the client's command menu." (Headless streaming mode refuses `/model`, `/usage` — see §3 — ACP behaviour for `/compact` and `/clear` is **not documented** in the pages read.)
- MCP: we pass `mcpServers` on `session/new/load/resume`; ACP requires stdio, optionally HTTP/SSE. `agy` also reads `~/.gemini/antigravity-cli/…` MCP config and `mcp_config.json`; MCP tools are namespaced `<plugin>_<server>` or `mcp_<server>_<tool>`, lazy-loaded by default. Per-tool approval defaults to **Ask**.
- Skills: `SKILL.md` folders (open `agentskills.io` standard) from `<workspace>/.agents/skills/`, `~/.gemini/config/skills/`, and plugins. The agent sees every skill's name and description each turn; shared 20,000-token budget; evicts largest first.
- Plugins (skills + MCP + agents + rules + hooks in one folder, `plugin.json`) install from `~/.gemini/config/plugins/` or `<workspace>/.agents/plugins/`, or `agy plugin install`.
- Hooks (`hooks.json`, `PreToolUse`, `PostToolUse`, `SessionStart`, `Stop`, `PreInvocation`, `PostInvocation`; JSON on stdin/stdout; `PreToolUse` can `allow`/`deny`/`ask`/`force_ask`/`auto_approve`) run inside `agy acp` too. **Google documents them as a customization mechanism, so using them is on the permitted side of §6** — but a hook that pipes events to us is an unusual use I would confirm before relying on it (question in `03`).
- Subagents: `invoke_subagent`, custom agents as Markdown with frontmatter. ACP can expose them as **child sessions** (`subagent_update`) if the client advertises `subagents`; the child has its own `sessionId`, can be cancelled if it advertises `cancel`, **cannot be prompted by the client**. Permission asks from a child bubble up with the child's id.
- Background tasks: `manage_task` tool (`list`, `kill`, `status`, `send_input`) — a tool the *agent* calls; no client-visible lifecycle in the pages read.

### Content in
- Baseline text and `resource_link`; optional `image`, `audio`, `embeddedContext`. Google: "Paste or attach images, audio, video, PDFs, and workspace files." Which prompt capabilities `agy` really advertises is **unverified**.

### Usage
- `usage_update {used, size, cost?}` is in ACP; `agy` support unverified. Separate from that, **`agy usage --json`** (v1.5.22+; unavailable with a Gemini API key) prints one row per quota limit: model group, limit, remaining, reset time. Groups share a weekly and a five-hour limit. This is a free, read-only call.
- Headless `result.usage` and per-step `usage`: `input_tokens`, `output_tokens`, `thinking_tokens`, `cache_read_tokens`, `total_tokens` (cumulative over the session in streaming mode).

## 3. Headless — what it can and cannot do

Documented and verified against the page text:

- `agy -p "…" --output-format stream-json` → `init` (cwd, tools, permission_mode, model, agent), `step_update` (`step_index`, `state` `ACTIVE`/`DONE`, `step_type` `user_input`/`agent_response`/`tool`/`checkpoint`, `text_delta`, `tool_name`, `tool_info {name, parameters, output, error}`, `subagent_info`, `usage`), `result` (`conversation_id`, `status` `SUCCESS`/`ERROR`/`CANCELED`/`INTERRUPTED`/`INVALID`/`WAITING`/`RUNNING`, `response`, `num_turns`, `usage`).
- `--input-format stream-json` keeps one process: write `{"event":"user","message":{"content":"…"}}` lines; one `result` per turn; wait for the `result` before writing the next prompt; close stdin to end. `content` accepts text blocks only (anything else ends the session with exit 1).
- Resume: `--continue` or `--conversation <id>`; model: `--model <slug>`; `--effort`; `--agent`; `--mode`; `--json-schema`; `--print-timeout`; `--sandbox`; `--dangerously-skip-permissions`; `--disable-slash-commands`.
- **No permission channel.** "There is no interactive prompt in headless mode… Any tool action that requires approval it can't obtain is soft-denied: the run continues, exits 0, and prints a notice to stderr." The only controls are `permissions.allow` in `settings.json` ahead of time, or `--dangerously-skip-permissions`.
- `control_request` / `control_response` events end the session (exit 2). `/model` and other CLI-answered slash commands end the session (exit 2).
- **No cancel message** — only signals (`INTERRUPTED`) or `--print-timeout`.
- No `thought` events are listed in the step types, no `session_info` (title), no list of conversations; `conversation_id` is the only identity.

## 4. Terms §6 (antigravity.google/terms, read in full 2026-12-13)

> **Forbidden:** (a) "using entitlements or credentials (such as OAuth tokens) provided by the Antigravity service directly within third-party software, tools, or services outside the official Antigravity runtime"; (b) "modifying or bypassing the Antigravity runtime, or repurposing the Antigravity harness to act as a raw model proxy for an external agent loop or inference backend"; (c) "sharing, pooling, or reselling individual entitlements across multiple users."
>
> **Permitted:** "running the unmodified Antigravity harness through its supported interfaces — such as wrapping it with a third-party user interface (e.g., via agent client protocol), calling it as a tool or subagent from another harness, using the Antigravity CLI in headless mode, or configuring it through supported customization and extension mechanisms (such as custom agents, MCP servers, skills, rules, hooks, plugins, or supported prompt extensions)."
>
> Consequence: "suspension of your Antigravity access with an appeal path… no impact on your broader Google account."

How the line is used in the map:

| Tag | Meaning |
|---|---|
| **P** | Permitted by name (ACP wrap, headless, MCP/skills/rules/hooks/plugins/custom agents) |
| **P-** | Permitted in spirit — a supported interface, not named word for word |
| **G** | Grey: not forbidden by the text, not named, and I would want Destin's call |
| **X** | Forbidden — listed in `03-the-map.md` §7 so nobody builds it |

Other terms that matter to the UI: Interactions are collected and reviewers "may access, view, review and use" them; opt-out is in settings; "certain advanced third-party models… require logging and retention" (telemetry must be on); using a partner model binds the user to that partner's terms (§5, §8).

## 5. What `agy` does not offer (checked in the pages read)

- No documented machine-readable transcript or event-log contract. The hook doc points at `transcript.jsonl` and `brain/<id>/` but only as a path hooks receive.
- No remote-callable status line. `statusLine` in `settings.json` is a *display* script the TUI runs.
- No documented ACP extension for terminal embedding that matches our xterm view; ACP's `terminal/*` methods are the **client** running the agent's commands, which is an option (see map, "commands in our terminal").
- No documented way to read rate limits during a turn; `agy usage` is a separate call.
- ~~No Android build found~~ **Corrected 2026-12-13:** Google's install script has an `android` (Termux, Bionic, arm64) platform. Whether it runs inside our Android runtime is unverified (`05-answers-and-phase0.md` §2).
- The CLI is **Go** (blog post), distributed by installer script, auto-updates (`agy update`); we have no way to pin a version except by not updating — compare Android's `PINNED_CLAUDE_CODE_VERSION`.

## 6. Questions this part leaves open (answered only by Phase 0)

1. What does `initialize` advertise — `promptCapabilities`, `sessionCapabilities`, `auth.status`, `subagents` handling, elicitation, compaction? 
2. Does `session/prompt` during a turn really steer, and what does it return?
3. What do thought chunks, tool kinds, diff content and `rawInput` look like for each `agy` tool (`run_command`, `write_file`, `edit_file`, `call_mcp_tool`…)?
4. What are the `session/request_permission` option ids and names, and what does cancellation leave behind?
5. Do `/compact`, `/clear`, `/rewind`, `/usage` work as prompt text over ACP, and what do they emit?
6. Is `usage_update` sent, with `used`/`size`?
7. What does `session/load` replay look like for a 500-step conversation (size, time)?
8. What does `agy acp` do when the same conversation is open in a terminal `agy` (the CLI lists `STATUS active`)?
