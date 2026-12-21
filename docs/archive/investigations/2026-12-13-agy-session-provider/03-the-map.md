---
status: shipped
date: 2026-12-13
type: investigation
parent: README.md
---

# Part 3 — The map

> **Read `06-review-2026-12-16.md` first; where this page disagrees, that one is right.** Its phases and open questions are superseded by the build plan; hooks are now used, for reporting only.

Read `02-what-agy-offers.md` §4 for the **P / P- / G / X** tags (Terms §6 side of the line). "Phase" points at §8. File references are to `youcoded` `a43b4c16a` and were checked unless marked *(helper)*.

## 1. Recommendation: ACP, not headless

| | `agy acp` | Headless stream-json |
|---|---|---|
| Streamed text and thoughts | `agent_message_chunk`, `agent_thought_chunk`, with message ids | `text_delta` on `agent_response` steps; no thought events listed |
| Tool cards | `tool_call` / `tool_call_update` with kind, status, diff, locations, raw in/out | `tool` steps with `tool_info`, emitted when the step moves (`ACTIVE`/`DONE`) |
| **Permission asks** | **`session/request_permission` → a card → answer** | **None. Unapprovable tools are soft-denied; `control_request` ends the session** |
| **Stop** | `session/cancel` → stop reason `cancelled` | Signal only (`INTERRUPTED`) |
| Mid-turn message | Documented as *steering* | Must wait for `result` |
| Modes, model, effort | `configOptions`, `set_mode`, `set_config_option` | Fixed at launch (`--model`, `--effort`, `--mode`) |
| Resume, list, fork, close | `session/load`, `resume`, `list`, `fork`, `close` | `--conversation <id>`; no list |
| Titles, usage | `session_info_update`, `usage_update` (if sent) | `result.usage`; no title |
| Slash commands | `available_commands_update` | `/model` etc. refused |
| Sign-in | `authMethods`, `authenticate`, `-32000`, optional `auth/status` | "authentication required" exit |
| Typed schema | Official TypeScript SDK `@agentclientprotocol/sdk` (license not checked) | Hand-written, from prose |
| Terms | **P** (ACP is named) | **P** (headless is named) |

**Recommendation: ACP for every session. Headless/CLI subcommands only for read-only probes** (`agy --version`, `agy models`, `agy usage --json`, `agy conversations list`). Headless fails on the one thing the chat cannot lack — answering a permission ask — and on Stop. Do **not** use `agy -p` as a text generator for our own features (session naming, summaries): that is "an inference backend" under §6(b), so naming takes `agy`'s own title (`session_info_update`).

**Cost of choosing ACP:** ACP is an editor protocol. Where it has no equivalent of what Claude Code leaves on disk (statusline, sidecars, background-task lifecycle, a screen), the feature is absent, not emulated (§6).

## 2. The shape

```
 chat UI (unchanged)  ←  TranscriptEvent union  ←  AgyAcpSession  ←  JSON-RPC over stdio  ←  `agy acp` (unmodified, Google's agent loop + tools + sandbox)
                                 │                       │
                                 ▼                       ▼
                       our event store (native format)   permission card (ask → answer) + our queue + our picker chips
```

- One `agy acp` child per YouCoded session, spawned from the main process (no `pty-worker`, no `ManagedSession.worker`) — the native arm of `createSession` (`session-manager.ts:301-332`) is the template. Reasons: matches the Claude Code lifecycle (`destroySession`, `session-exit`, handoff stop), isolates crashes, lets `cwd` differ per session. Phase 0 must measure memory per process; if heavy, switch to one `agy acp --process-per-session` per app launch (the supervisor shape the Codex spec chose, §5.2).
- Client capabilities declared in `initialize`: **`fs` false, `terminal` false** (the agent runs its own tools in its own sandbox — nothing of ours executes a command on its behalf), `auth.terminal` false (we use the ACP `authenticate` browser method; paste-a-code over SSH is a later screen), `plan` / `compaction` / `notices` **only when the card exists**, `subagents` **off in v1**. **P** (ACP-named).
- Pass `mcpServers` on `session/new/load/resume` for our app-owned MCP servers (SendUserLink, Pages, doc comments, Browser relay): **P** (MCP servers are named). Phase 5.
- **Never** touch `~/.gemini/**` credentials, keyring entries, `mcp_oauth_tokens.json`, or `settings.json` (we read nothing, write nothing; §7).

## 3. The row-per-connection-point map

Columns: what Claude Code does today · what `agy` offers · the gap · **recommended choice** (tag, phase).

### 3.1 Starting, signing in, ending

| Point | Claude Code today | `agy` offers | Gap | Recommendation |
|---|---|---|---|---|
| **Spawn** | `pty-worker.js` forks `claude` on a PTY; command is a literal (`session-manager.ts:699`); flags `--resume/--model/--permission-mode/--mcp-config/--allowedTools` (`:361-460`); strips Claude identity env (`pty-worker.js:512-560`) | `agy acp [--add-dir …] [--agent …] [--sandbox] [--process-per-session] [--log-file …]` over stdio; `initialize` first; logs to `~/.gemini/antigravity-cli/log/acp-*.log` | No PTY. The spawn literal defaults to `claude` for any non-shell provider | `child_process.spawn(agyPath, ['acp'], {cwd})` from a new `AgyAcpSession`; resolve the path with the existing `resolveCommand`; **do not** reuse `pty-worker.js`. Fix `:699` first (a fourth provider must not launch `claude`). **P** · Phase 2–3 |
| **Installed / version / kill switch** | `detectClaude` (PATH + `~/.local/bin`), `claude --version`; floor by feature (`supportsClaudeControlVersion`, `session-manager.ts:158-161`); Android pins `PINNED_CLAUDE_CODE_VERSION` | `agy --version`; `agy update` auto-updates; weekly release cadence | We cannot pin `agy`; schema can drift under us | Detect + version floor (set after Phase 0; fork needs ≥1.5.23 per the third-party probe); `YOUCODED_AGY=0` kill switch (mirror `YOUCODED_NATIVE`); `youcoded/docs/agy-dependencies.md` modelled on `cc-dependencies.md`; recorded-traffic fixtures replayed in tests so drift fails CI. **P** · Phase 0, 3 |
| **Not installed** | First-run installer runs `claude.ai/install.sh` (`prerequisite-installer.ts` `installClaude`) | Official installer script; `agy install` | Installing another vendor's CLI is a permanent support line | **Detect and hand off:** a "not installed" state with the install command *typed* (not run) into a Run-in-terminal session (`prepareRunInTerminal`, `session-manager.ts:116-144`). Matches Codex spec Q5. **P** · Phase 4 |
| **Sign-in state** | `claude auth status` JSON → `ClaudeAccount` (60 s cache), expiry via `loginExpiresAt` | ACP `-32000 Authentication required` on `session/new`; `authMethods` in `initialize`; optional `auth/status` | No documented "status" call unless `auth/status` is advertised (unverified) | If `auth/status` is advertised use it; else treat `-32000` from the first `session/new` as "signed out" (no throwaway conversation). Show account name only if ACP supplies one. Never read the keyring. **P** · Phase 3–4 |
| **Sign-in action** | `claude auth login` via PTY, URL extracted, polled (`prerequisite-installer.ts:1344-1359`, `claude-sign-in.ts`) | `authenticate {methodId:'oauth-personal'}` opens the browser itself; `gemini-api-key`, `agent-platform`, `terminal-login` also advertised | The shared sign-in store only knows claude/chatgpt/openrouter (`provider-sign-in-store.ts:75-140`) | Add a fourth sign-in kind that calls `authenticate('oauth-personal')`, then re-checks. **Not** the API-key method (§7 G). Fall back to "run `agy` once in a terminal" typed into Run-in-terminal. **P** · Phase 4 |
| **End** | `destroySession` → `kill`; handoff stop waits for PTY exit (`session-manager.ts:736-800`) | `session/close` (cancels work, frees resources); process exit | `stopSessionForHandoff` returns `unknown` for non-claude (`:742`) — safe direction | `session/close`, then kill after a bound; `session-exit` emitted like native (`destroySession` already emits for workerless sessions, `:786-790`). **P** · Phase 3 |

### 3.2 Creating, resuming, sending, stopping

| Point | Claude Code today | `agy` offers | Gap | Recommendation |
|---|---|---|---|---|
| **Create** | `SessionInfo.provider='claude'`, `awaitingStart` until first hook (`session-manager.ts:503`); renderer waits on first hook to show "started" | `session/new {cwd, mcpServers}` → `sessionId`; returns modes, config options | New-session form, `session-create-args.ts:74`, `ipc-handlers.ts:634-700` branch on `native` vs rest | New value `'agy'` in `SessionProvider`; creation follows the native arm (no worker) and `ipc-handlers.ts:693`'s host start; "started" = `session/new` returned. **P** · Phase 2–3 |
| **Resume** | `claude --resume <id>`; id rotation on `/clear`; boundary snapshot for history (`ipc-handlers.ts`) | `session/resume` (no replay), `session/load` (replays), `session/list`, `session/fork`; only conversations saved by `agy` CLI/ACP (App/IDE ones → `-32002`) | Which source is truth: our store or `agy`'s | **Our store renders history; `session/resume` re-attaches the agent.** If a conversation exists only in `agy` (made in a terminal), `session/load` once and write the replay into our store (import). If `-32002`: show "this conversation is no longer in Antigravity" with our saved history read-only. **P** · Phase 4 |
| **Send** | Queue-first into Claude's own message box, delivery proven by a transcript UUID; PTY fallback; ambiguity never resent (`submit-outgoing.ts:68-193`) *(helper)* | `session/prompt` — returns when the turn ends with a stop reason; `session/update` stream meanwhile | We lose "proof of delivery by transcript row"; need our own send identity and ambiguity rules | Keep the renderer's send identity (`sendId`) and the "uncertain → restore text, do not resend" rule; delivery proof = the `session/prompt` request being accepted (a streamed update or a stop reason); a dropped pipe mid-turn is "uncertain". Follows the native `sendToNative` path (`submit-outgoing.ts:208-237`) with a third arm. **P** · Phase 3 |
| **Queue (busy)** | CC durable host queue + plugin (`claude-queue-*`): the next message is offered at a safe boundary (`PostToolBatch`) and **reaches the running turn**; native has its own FIFO, `ipc/queue.ts:18` | ACP has no queue; Google says a prompt sent mid-turn **steers** the turn; the CLI's `queuedMessages` setting is `queue` or `send-immediately` | **Corrected after Destin's note:** both steer at a boundary; I had described Claude Code as hold-until-done | Send into the running turn, same as Claude Code; the strip shows "waiting" until an update confirms pickup. Phase 0 tests what `session/prompt` mid-turn returns and how safe `agy`'s boundary is (`05` §3). **P** · Phase 3 |
| **Stop** | One Escape byte; `turn.abort` deliberately not used (`claude-control.ts:65-74`, `cc-dependencies.md:64`) | `session/cancel` notification; agent finishes with stop reason `cancelled` | Phone Stop sends the Claude stop for any non-native provider (`phone-actions.ts:10-15`) | `session/cancel`; answer open permission asks `cancelled`; mark unfinished tool cards cancelled (ACP says clients SHOULD). Add the arm to `phone-actions.ts` and `ChatView` stop. **P** · Phase 3 |
| **Slash commands** | `/model /clear /compact` via mods API; `/reload-plugins` as PTY text (`claude-control.ts:50-63`); CC built-in list hand-maintained (`cc-builtin-commands.ts`) | `available_commands_update` (commands + skills); run as prompt text `/name args` | Which of `agy`'s commands are safe/valuable over ACP is unknown (`/compact`, `/clear`, `/rewind`, `/usage`) | Drawer shows exactly what `available_commands_update` says (names + hints, tagged "Antigravity"); our own `/model`, `/compact`, `/clear` controls appear **only if** Phase 0 shows them working. `commandOfferedIn` (`drawer-availability.ts:11`) gets a third case. **P** · Phase 5 |
| **Attachments, @-mentions** | Files typed as `Attached:` lines; `@` mentions → "read this file" text (`claude-queue-input.ts`) *(helper)* | `resource_link` (baseline); `image`, `embeddedContext`, `audio` only if advertised | Unknown which `agy` advertises | Send `resource_link` for files, `image` blocks for pasted pictures when `promptCapabilities.image`; if not advertised, say so on the attach button. **P** · Phase 5 |

### 3.3 What the chat shows

| Point | Claude Code today | `agy` offers | Gap | Recommendation |
|---|---|---|---|---|
| **Streaming text** | JSONL line per message, **no deltas**; dedupe by uuid (`transcript-watcher.ts:342-401`) *(helper)*; batcher at ≤30 redraws/s (`transcript-batch.ts`) | `agent_message_chunk` deltas with `messageId` (step-keyed) | None — native already streams by `partId` | Translate `messageId` → `partId`; emit `assistant-text {text, partId}` (reducer merges, `transcript-event-actions.ts:120-137`). **P** · Phase 3 |
| **Thinking** | `thinking` blocks → heartbeat (`assistant-thinking`) | `agent_thought_chunk` | None | `assistant-thinking {text, partId}`. **P** · Phase 3 |
| **Tool cards** | `tool_use`/`tool_result` in JSONL; card tables keyed by Claude tool names (`ToolCard.tsx:166 friendlyToolDisplay`, `describe-rule.ts:27 VERBS`) | `tool_call{kind,title,rawInput}`, `tool_call_update{status,content,rawOutput}`; tool names like `run_command`, `write_file`, `edit_file`, `read_file`, `search_web`, `call_mcp_tool`, `invoke_subagent`, `ask_question`, `generate_image` | Unknown names fall back to a bare label and blank detail (Codex spec §4.1) | **Translate at the boundary** to our existing tool names by `kind` (`execute`→`Bash` with `rawInput.CommandLine`; `edit`/diff→`Edit`/`Write` with the path; `read`→`Read`; `fetch`/`search`→`WebFetch`/`WebSearch`); `other`/unknown → generic card showing `agy`'s own `title`. No new table entries in v1. Diffs render with the existing patch view. **P** · Phase 3 |
| **Turn end** | `stop_reason` on the last assistant line; `[Request interrupted by user]` → `user-interrupt` | `session/prompt` response `stopReason` | Map: `end_turn`, `max_tokens`, `max_turn_requests`, `refusal`, `cancelled` | `turn-complete {stopReason}`; `cancelled` → `user-interrupt`. **P** · Phase 3 |
| **Errors, limits** | `isApiErrorMessage` assistant lines; native `session-error` | JSON-RPC errors; `-32000` auth; plan quota exhausted (wire shape unknown) | Unknown limit message | Native-style `session-error`; **specific and accurate or general non-committal** (`docs/error-message-standards.md`); never guess a cause. Phase 0 captures a real limit message from `agy usage`. **P** · Phase 4 |
| **Plans** | Plan mode card; `TodoWrite` chip | ACP `plan` / `plan_update` | Different card | v1: show plan updates as a collapsed note; later map to the Tasks chip. **P** · Phase 6 |
| **Questions from the agent** | `AskUserQuestion` hook + card | `ask_question` tool; ACP elicitation forms if we advertise them | Unknown wire shape | v1: render as an ordinary tool card and let `agy` fall back to chat (Google: other clients "show the question in chat"). Elicitation form later. **P** · Phase 6 |

### 3.4 Permissions, models, usage, status

| Point | Claude Code today | `agy` offers | Gap | Recommendation |
|---|---|---|---|---|
| **Permission asks** *(tested: `05` §6 row 4 — only allow-once / deny, **no "always" option**; a workspace file write did not ask in Default mode)* | Blocking hook over a socket, 2h clock, owner gate (`hook-relay.ts`); card from `hook-dispatcher.ts:15-87`; answer via `permission:respond` (`ipc/permissions.ts:20-27`: native broker first, then relay); our auto-approve and "floors" (`permission-auto-approve.ts`, native `rm-target`, `bash-secret-paths`) | `session/request_permission {toolCall, options[allow_once, allow_always, reject_once, reject_always]}` → we answer `selected` or `cancelled`. **`agy` skips the ask when its own `permissions.allow/deny` rule matches** | (1) A third route in `permission:respond`; (2) `agy` owns "always"; (3) our floors do not apply; (4) a user's `command(*)` allow rule silently removes cards | New `AgyPermissionBridge` emitting the same hook-event shape the native broker emits, id prefix `agy-`, routed first in `permission:respond`. **Show `agy`'s option names verbatim** (they state scope). No YouCoded "Always allow" store in v1; no auto-approve in v1 — **every ask `agy` sends is shown**. State plainly on first use: "Antigravity decides when to ask; your Antigravity settings can allow actions silently." Cancel: answer `cancelled`, expire the card. **P** · Phase 3 |
| **Modes** | CC modes (`normal/auto-accept/plan/auto/bypass`) read from the screen footer; native `ask/auto-edit/full-auto` | `mode` config: `Default`, `Accept edits`, `Auto` (only with OS sandbox + personal account), `Plan`; `session/set_mode` | A third vocabulary in the status-bar chip | Chip shows Antigravity's own words; switch via `set_config_option`; never mapped to "bypass" or "full-auto"; `--dangerously-skip-permissions` is **not offered** in v1. **P** · Phase 5 |
| **Model picker** | Aliases `haiku/sonnet/opus[1m]/fable` typed as `/model <alias>`; native: `{providerId, modelId}` bindings (`ModelPicker.tsx`, `ModelPickerPopup.tsx:148-213`, `model-chip.ts:37-60`) | `configOptions.model` (account-dependent list), `thought_level`; `agy models` before a session | Picker is built for aliases or bindings; ids are not Claude's (`isPlaceholderModelId`, `claudeAliasForModelId` must not mislabel them) | A third source in the shared `<ModelPicker>`: list from `agy models` (new-session form) and `configOptions.model` (live); pick → `session/set_config_option`; effort from `thought_level`; no Fast toggle. Never put `agy` models into the provider registry (that is the §6(b) seam). **P** · Phase 5 |
| **Usage / status bar** | Statusline JSON → `rate_limits` 5h/7d chips, context %; token chips from summed transcript usage (`statusline.sh`, `ipc-handlers.ts:1091-1185`) | `usage_update {used,size,cost?}` (if sent); `agy usage --json` (per model group, 5 h + weekly, reset time; not with an API key) | No per-turn token counts in ACP; quota is a separate call; cost may be credits not USD | Context bar from `usage_update`; quota chips from a cached `agy usage --json` (60 s, like `claude-account.ts`); hide input/output/cache chips for this provider; show cost as `agy` states it. **P-** (supported subcommand) · Phase 5 |
| **Session naming** | Namer has an AI lane that calls a `ModelBinding` (`session-namer.ts` `deps.generate(binding, …)`); CC title via hook; ownership sidecar by `{provider, id}` | `session_info_update.title` (auto-generated after the first exchange) | AI-naming lane needs a binding; using `agy -p` would be an inference backend | Auto title = `agy`'s title; Basic lane (first message) works from events; user rename lives in our sidecar (`naming-store.ts`) keyed by provider `'agy'`; **no** `agy -p` for naming (§7). **P** · Phase 4 |

### 3.5 Where conversations live

| Point | Claude Code today | `agy` offers | Gap | Recommendation |
|---|---|---|---|---|
| **Conversation store and sync** | `ConversationRecord.provider` is a free string (`store-core.ts:24-26`) but `asSessionProvider` collapses everything not `native` to `claude` (`service.ts:394-396, 708-709, 825-826`), local path defaults to Claude's (`:369-375`), `materialize` enumerates two buckets (`:663-667`) | Conversations live in `agy`'s own store (SQLite under `~/.gemini/antigravity-cli`, undocumented contract) | Two sources of truth; our sync only syncs our file | Record `provider:'agy'`, own transcript lane `agy/transcripts/…` mirrored like native; **do not read `agy`'s database** (§7 G). Fix the three coercions first. Synced history is read-only on another computer. **P** · Phase 2, 4 |
| **Chat search** | Index worker has two lanes (`index-worker.ts:14-22`); `ChatsearchProvider = 'claude' \| 'native'` (`shared/chatsearch-refs.ts:12`); reader branches (`transcript-reader.ts:131,146`); `meta-builder` needs a lane-matching `transcriptRef` | Nothing (and we do not read its store) | A third lane and type widening | Reuse the **native lane's reader** over our own store file (same header + events format); add `'agy'` to the type and the worker's lane list. Only conversations that went through YouCoded are searchable — state that. **P** · Phase 4 |
| **History pages, scroll-back** | `transcript-page.ts` takes a path + format (`'claude'`/`'native'`) (`:26-42,123-125`) | `session/load` replay | Needs a format value | Format `'native'` over our file (events are the same union). **P** · Phase 4 |
| **Handoff between computers** | Admission accepts only `claude`/`native` (`handoff-transport.ts:18,48`, `handoff-attempt.ts:198`, `handoff-receipt.ts:34`); fingerprint over the JSONL bytes (`handoff-transcript.ts`); Claude then reads the copied file on `--resume` | `session/load` on the other computer → `-32002` unless `agy` has that conversation | **Revised after Destin's answer (Q-7: no, it should sync like Claude Code):** copy our event file as today, then **re-seed** a new `agy` session from the transcript (system-prompt append or first prompt). Copying `agy`'s own undocumented store is the grey alternative | Cross-device resume **in scope**: new admission case, writer evidence for `agy`, an honest line "continues from the transcript". Fidelity tested in Phase 0 (`05` §3). **P** (re-seed) · Phase 4–5 |
| **Resume Browser** | `listPastSessions` from Claude scan + native list (`ipc/session.ts:333-376`); model chip per row | `session/list` (cwd-filtered, paged) for conversations saved by `agy` | A third list source; rows need title, time, model, project | Rows come from **our** store (so offline, searchable); a "found in Antigravity" tail from `session/list` for conversations made in a terminal (import on open). **P** · Phase 4 |

### 3.6 Extensions and helpers

| Point | Claude Code today | `agy` offers | Gap | Recommendation |
|---|---|---|---|---|
| **Skills** | Marketplace installs write four Claude registries (`claude-code-registry.ts`); `SKILL.md` under `~/.claude/plugins/...` | `SKILL.md` (open standard) from `~/.gemini/config/skills/`, `<ws>/.agents/skills/`, plugins; 20k-token budget; **Google's own importer `agy plugin import claude`** converts enabled Claude plugins (skills, commands→skills, `.mcp.json`, supported hooks) into `~/.gemini/config/plugins/<name>/` | No export adapter exists in our code; a hand-written one would write into Google's folders | **Ship-blocker (Destin, Q-8): skills must be included before shipping.** Run Google's importer after each marketplace change instead of writing files ourselves; mark skills that do not convert; re-run on drift. **P** (plugins/skills/CLI named) · **moved into the first shippable phase** (see `05` §3) |
| **MCP** | `mcp-reconciler.ts` writes `~/.claude.json`; session adds app MCP servers with `--mcp-config` | `mcpServers` on `session/new/load/resume` (stdio always, HTTP/SSE optional); `agy mcp add` for persistent | Nothing to write in Google's files | Pass our app-owned MCP servers per session (SendUserLink so files/links become cards; Pages; Browser relay; doc comments) — nothing persisted to `agy` config. User's own MCP servers stay in `agy`'s config; we do not copy them. **P** · Phase 5 |
| **Hooks, plugins, marketplace items** | Plugins with hooks run inside CC | `agy` hooks / plugins from its own dirs | Our marketplace is shaped for Claude | Not carried: say so in a "what's different" line. We never write `hooks.json`. **P** · — |
| **Specialists (subagents)** | Native: `SpecialistsChip` with Send-note/Stop (`SpecialistsChip.tsx:239`); CC subagents shown as a read-only status pill via `SubagentWatcher` | Subagents as ACP **child sessions** (`subagent_update`, `session_message`) if we advertise `subagents`; cancel if the child advertises it; the client cannot prompt a child | Not advertised → `agy` reports subagent work through the parent only | v1: do not advertise; the work shows as tool cards. Phase 6: advertise, map to the chip's **CC-style read-only** path (+ cancel). **P** · Phase 6 |
| **Background commands** | `<task-notification>` parsing, `cc-background.ts`, `BackgroundCommandsChip` (`:141,162` native branches) | `manage_task` is a tool the agent calls; no lifecycle events in the docs read | No completion signal | Not shown beyond the tool card; chip hidden for this provider. **P** · — |
| **Workflows, cross-session messages** | `workflow-watcher.ts`, `peer-sessions.ts` | `/swarm`, `/teamwork` are TUI commands | None to read | Absent; say so. **P** · — |

### 3.7 Where it is shown

| Point | Claude Code today | `agy` offers | Gap | Recommendation |
|---|---|---|---|---|
| **Terminal view** | xterm shows the real PTY; typing goes to `session:input` | No PTY. ACP `terminal/*` is the client running the agent's commands (we declined) | Nothing to show | **Tab absent, not empty** (`SessionTerminal.tsx:28` mounts only for native when asked; give agy the same rule plus hide the toggle). Optional "Open in terminal agy" action later. · Phase 4 |
| **Remote door / phone** | Channel table served to both doors (`channel-table.ts`); `remote-server.ts` has no provider branch; phone Stop and menu infer provider by model id (`phone-actions.ts:10`, `phone-screen-menu.tsx:464`) | n/a — `agy` runs on the desktop, the phone only draws | Two phone sites default to Claude | New channels go through `backend-contract.ts` → `preload.ts` → `remote-shim.ts` → table (IPC-parity rule); fix the two phone defaults; permission cards arrive on the phone like native's. **P** · Phase 2, 4 |
| **Android (standalone backend)** | Android runs the desktop backend (`headless-main.ts`); Kotlin shell has **no** provider branches (grep of `app/src/main/kotlin`: 0 hits) | **Corrected:** the installer has an `android` (Termux, Bionic arm64) build; whether it runs in our bundled-musl runtime is unverified | Out of scope by Destin's answer (Q-10), now an effort call, not an impossibility | Provider list built from a capability probe. **P** · — |
| **Detach / multi-window** | `window-registry.ts`, `pending-acquire.ts`, `ipc/detach.ts` contain **no provider strings** (rg: 0); a detached window re-hydrates from the transcript replay | n/a | Needs the same re-hydration source | Provider-neutral in main. `session:open` takes a native-live adapter (`nativeLiveFor`, `ipc/session.ts:461`); add the agy equivalent so a moved window can replay from our store. **P** · Phase 4 |
| **Buddy windows** | Buddy chat is the main chat component in a small window (`BuddyChat.tsx`, `useBuddyFeed.ts`); new-session form and resume list branch on runtime (`BuddyNewSessionForm.tsx` 6 sites, `BuddyResumeList.tsx` 5, `BuddyChat.tsx:113`) | n/a | Form offers two runtimes | v1: an existing agy session may be viewed in buddy (shared feed — **unverified**), but the buddy **new-session form does not offer Antigravity**. · Phase 4 |
| **Session strip / header / status bar labels** | `session-runtime-label.ts`, `provider-brand.ts:247`, `SessionStrip.tsx` (10 sites), `StatusBar.tsx` (7) | `agentInfo` (name/version) | Brand, icon, label | Third brand entry; label "Antigravity"; model name from `configOptions`. Design on the deck. · Phase 1, 5 |

## 4. The seam: a capability descriptor instead of `=== 'native'`

Today `provider === 'native'` means four different things: *no PTY*, *the app owns the loop*, *conversations live in our store*, *model comes from a binding*. A fourth provider forces each to be asked separately. Recommendation (Phase 2, behaviour-neutral, ships first, benefits any later provider):

```ts
// shared/session-capabilities.ts (name provisional)
interface ProviderCaps {
  hasPty: boolean;            // terminal tab, PTY writes, screen reading, stray-Enter gates
  ownsStore: boolean;         // our event store is the transcript (native, agy) vs the CLI's file (claude)
  modelFrom: 'alias' | 'binding' | 'agent' | 'none';
  permissionVia: 'hook-relay' | 'native-broker' | 'acp' | 'none';
  stopVia: 'escape' | 'native-interrupt' | 'acp-cancel';
  queueOwner: 'claude-host' | 'native-host' | 'agy-host';
  resumeVia: 'claude-resume' | 'store-rebuild' | 'acp-resume';
  crossDeviceHandoff: boolean;
}
export const CAPS: Record<SessionProvider, ProviderCaps>;
```

Rule: every `=== 'native'`/`!== 'claude'` in the census that means one of these asks `CAPS[provider]`. The 23 silent-default groups in `04-…` become exhaustive `switch`es so the compiler stops the next provider. An ast-grep rule (per `docs/code-intelligence.md`) forbids a new `provider === 'native'` outside the capability table. This is also the one piece that must precede UI design: the deck's "does this control exist for this provider" answers are rows of `CAPS`.

## 5. ACP → `TranscriptEvent` translation (Phase 3)

| ACP | Event | Notes |
|---|---|---|
| `user_message_chunk` (replay only) | `user-message` | Live user messages are emitted by us at send time (optimistic bubble confirmed by our own event, as native does) |
| `agent_message_chunk` | `assistant-text {text, partId}` | `partId` = `messageId`; coalesced on persist (`session-store.ts:254-314`) *(helper)* |
| `agent_thought_chunk` | `assistant-thinking {text, partId}` | |
| `tool_call` | `tool-use {toolUseId, toolName, toolInput}` | Name/args translated by `kind`; `rawInput` kept in `toolInput` |
| `tool_call_update` completed/failed | `tool-result {toolUseId, result, isError}` | diff content → patch fields |
| `session/prompt` result | `turn-complete {stopReason, model}`; `cancelled` → `user-interrupt` | usage from `usage_update` when present |
| `usage_update` | live usage progress (context %) | no per-turn token counts |
| `session_info_update.title` | naming sidecar (auto lane) | |
| `current_mode_update`, `config_option_update` | status chip push (like `native:permission-mode`) | |
| `available_commands_update` | command drawer list | |
| `plan`, `notice`, `compaction_*`, `subagent_update` | ignored in v1 (capability not advertised) | |
| JSON-RPC error / process exit | `session-error` (live only, never persisted) | |

## 6. What does NOT carry over — must be stated in the UI, not discovered

Each line is a state to design on the deck (README Phase 1), worded plainly.

1. **No terminal view.** The tab is absent.
2. **Antigravity decides when to ask.** Its own settings can allow or deny actions without a card; YouCoded's "Always allow" list and its protections for deleting the project folder or reading secret files **do not apply** (they live in the native harness, not in `agy`). Antigravity has its own sandbox and four modes.
3. **Conversations stay on this computer.** They can be read, but not continued, on another computer; and only chats that were created in `agy` (CLI or editor extensions) — not the Antigravity App or IDE — can be resumed.
4. **Two copies.** YouCoded keeps a copy for history and search; Antigravity keeps the live one. Continuing the chat in a terminal `agy` makes YouCoded's copy stale until it is opened again.
5. **Your installed skills, plugins and hooks are not available in Antigravity** (v1); your connections (MCP) that YouCoded attaches are.
6. **Different usage numbers.** Context bar yes; per-reply token chips no; plan quota from Antigravity's own report; cost may be in credits.
7. **Your messages go to Google**, who collect interactions, may let reviewers read them, and require telemetry on for some partner models (Terms §5, §8). Opt-out is in Antigravity's settings, not ours.
8. **Messages sent while it is working** hold (or steer, per Destin) — differs from Claude Code's queue.
9. **Slash commands are Antigravity's**, not Claude Code's.
10. **No background-command, workflow or helper-agent cards** beyond tool calls (v1).
11. **Which models** depends on the Google plan (free = Gemini 4 Hydrogen only).
12. **Not available on the phone-hosted app** (Android standalone); the phone can still *view* a desktop's Antigravity chat.
13. **No edit or rewind of earlier messages.**
14. **Needs the `agy` program installed and signed in**; YouCoded detects, never installs it.

## 7. Terms §6 — the line, as it applies

**Forbidden (X) — do not build, list for reviewers:**

| X | Why | How someone might drift into it |
|---|---|---|
| Read, copy, move or log anything under `~/.gemini/**` auth state, the OS keyring entry, `mcp_oauth_tokens.json`, ADC files | §6(a) credentials/OAuth tokens "directly within third-party software" | "Faster usage check", "show the account email" — use `agy`'s own output only |
| Call Google's model endpoints with `agy`'s entitlements; sign in ourselves with the Antigravity OAuth client | §6(a) | Copying the ChatGPT-plan pattern (own OAuth, own requests) — that pattern is **only** acceptable where the vendor allows it |
| Register `agy` (or its models) as a `ModelBinding` / `languageModel` for the native loop, or use `agy -p` / ACP as our inference | §6(b) "raw model proxy for an external agent loop or inference backend" | Putting `agy` models in `ProviderRegistry`; AI session naming through `agy -p`; "Antigravity as a specialist model" |
| Patch, wrap-and-modify, or replace the `agy` binary or its harness; run it under a changed runtime | §6(b) "modifying or bypassing the Antigravity runtime" | Pinning a patched build |
| One account shared across people (a hosted YouCoded relaying one Google login to many) | §6(c) | Any future shared-device or hosted feature; a user's own phone viewing their own desktop is the same person |

**Grey (G) — Destin's call before building:**

| G | Why grey | Default |
|---|---|---|
| Hooks that feed events to YouCoded (`hooks.json`) | Hooks are a named extension point, but writing into Google's config directory for our own telemetry is unusual | Not built |
| Writing skills or MCP config into `~/.gemini/config/**` | Named (skills, MCP, plugins) but it is Google's folder; project-scoped `.agents/skills` is safer | Not built (v1) |
| Reading `agy`'s on-disk conversation store (`brain/<id>/…/transcript.jsonl`, SQLite) | Not forbidden, not supported, format undocumented | Not read |
| Passing a user's Gemini API key to `agy` (`gemini-api-key`, `GEMINI_API_KEY`) | Their own key, not an Antigravity entitlement, but we would hold a credential | Not built |
| Declaring ACP client `fs` / `terminal` so *we* execute the agent's commands | ACP-named, but we would then be the executor with our own safety floors | Declared false |
| `agy -p` for anything we generate ourselves | Headless is named, but using it as our text generator is §6(b)-adjacent | Not used |

**Permitted (P/P-) as built:** ACP client wrap; our own queue, cards and chips around it; headless/CLI subcommands for read-only facts (`--version`, `models`, `usage --json`, `conversations list`); per-session MCP servers; skills/plugins/hooks **if** a later phase is approved.

## 8. Phased estimate

My judgment (one developer, includes tests and `verify.sh`, excludes Destin's review turnaround). The Codex spec's own estimate for a similar-scope provider was ~4 weeks across five phases; this has a larger branch census, a smaller protocol-risk (ACP is typed), and no marketplace bridge in v1.

| Phase | Work | Done when | Size |
|---|---|---|---|
| **0 — Spike** *(needs Destin's yes, README Q1)* | Install `agy` on a throwaway account; record `initialize`, one turn with tool call + diff + permission, cancel, steer, `/compact`, load/resume/fork, a quota-exhausted message, `agy usage --json`; measure memory per process; check `session/prompt` during a turn; TypeScript SDK in a scratch script. Fixtures go to the spike folder, not master | The 8 open questions in `02` §6 each have a recorded answer | 2–3 days |
| **1 — Design deck** | Walkthrough deck per `feature-flow`: new-session and picker label, permission card + "Antigravity remembers" wording, the 14 "different" lines as real states, not-installed / signed-out / limit states, mode chip, steer-vs-queue, data notice, phone layout first | Destin has gone through it and changed nothing | 3–4 days + review |
| **2 — The seam** | `ProviderCaps`; widen `SessionProvider`; fix the 23 silent-default groups; exhaustive switches; ast-grep rule; no behaviour change for Claude/native/shell | `verify.sh` green; a test that creates a fake provider value and finds every site | ~1 week |
| **3 — ACP session** | `AgyAcpSession` (spawn, `initialize`, `session/new`, `prompt`, `cancel`, `close`), translation (§5), permission bridge, app-owned queue, error states, kill switch, version floor; SDK types | A real prompt streams into a dev instance; a permission card answers `agy`; Stop works; `verify.sh` green | 1.5–2 weeks |
| **4 — Persistence and surfaces** | Our store for `agy` sessions, resume/import, history pages, naming, search lane, Resume Browser rows, handoff refusal, detach re-hydrate, phone/Remote wiring, install + sign-in screens, terminal tab rule | Restart → conversation back; searchable; phone Stop works; every row of §6 has a screen | ~1.5 weeks |
| **5 — Picker, usage, modes, MCP, attachments** | Third source in `<ModelPicker>`, `agy usage` chips, mode chip, command drawer from `available_commands_update`, per-session MCP servers, attachments by capability | Pick a model; quota chip; SendUserLink produces a card | ~1 week |
| **6 — Later, optional** | Subagent child sessions, plans, elicitation forms, skills export, history-only handoff, buddy new-session | each separately approved | 1–2 weeks |

**Total for 0–5: about 5–7 weeks as first estimated; after Destin's answers (cross-device resume, skills before shipping) about 7–9 weeks** — see `05-answers-and-phase0.md` §3. Phase 2 can start now and stands alone as hardening: it removes today's risk that any future provider takes the Claude path silently.

**Risks that move the estimate:** `agy` advertises less than its docs suggest (steering, usage, `auth/status`); weekly CLI changes break fixtures (mitigated by the version floor and drift test); `session/load` replay of very long conversations is slow; an `agy` build for Android appears (would reopen scope); Google changes §6.

## 9. A note on not building this as "ACP, generically, for every agent"

ACP lets one client drive Codex, Claude (SDK adapter), Cursor, OpenCode and others; the 2026-09-04 comparison rejected that as a goal ("one first-party harness, every model"). Recommendation 11 in the README is the compromise: write the client layer agent-neutral (it costs almost nothing), ship exactly one agent, expose no "custom command" setting. Each additional agent would need its own terms, sign-in and honest-limits review before it appears.
