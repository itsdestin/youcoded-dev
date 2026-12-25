---
status: shipped
date: 2026-12-13
type: investigation
parent: README.md
---

# Part 1 — How Claude Code is wired in, and why that way

> **Read `06-review-2026-12-16.md` first; where this page disagrees, that one is right.** This page is background and still holds.

Evidence tags: **[read]** I read the lines myself; **[helper]** a read-only helper read them and I did not reopen the file; **[git]** commit history; **[doc]** a workspace document. File:line references are to `youcoded` `a43b4c16a`.

## 1. The shape in one paragraph

YouCoded does not talk to Claude Code at all. It runs `claude` inside a terminal it owns, types into that terminal, and **reads what Claude Code leaves behind on disk and over a socket** — a JSONL transcript, hook calls, a statusline script, sidecar files, and the terminal screen itself. The chat view is a rendering of those leftovers. `docs/archive/investigations/2026-05-21-agent-harness-landscape.md:72,194-200` states the design in its own words: *"YouCoded is a shell around a harness… TranscriptWatcher tails the JSONL transcript… Tool execution happens inside CC. YouCoded only sees the results via transcript events… the rest of YouCoded is harness-agnostic because it all reads from transcript events."* **[doc]**

That last sentence is the load-bearing fact for this project: the renderer consumes one event union (`TranscriptEventType`, `shared/types.ts:201-273`), not Claude Code. Anything that can produce that union plugs in. The native runtime already does (`HarnessSession.emitEvent`, `harness-session.ts:1460-1483`). **[helper]**

## 2. Every connection to the CLI

| Concern | Mechanism | Where | Tag |
|---|---|---|---|
| Spawn | `SessionManager.createSession` forks a system-Node `pty-worker.js` (node-pty cannot load in Electron), which spawns `claude` on a PTY. The command is a hard-coded literal: `command: isShell ? shellCommand : 'claude'` | `session-manager.ts:468-480, 699`; `pty-worker.js:508-560` | read |
| Launch flags | `--resume <id>`, `--model`, `--permission-mode` (start mode), `--messaging-socket-path` (phone), `--mcp-config` / `--allowedTools` carrying four app-owned MCP servers (SendUserLink, doc comments, Pages, Browser) | `session-manager.ts:361-460` | read |
| Environment | Strips Claude Code's own identity variables (nested sessions write no transcript); sets `CLAUDE_DESKTOP_SESSION_ID`, `CLAUDE_DESKTOP_PIPE`, `CLAUDE_CODE_SUBAGENT_MODEL=sonnet`, and the control-bridge URL and token | `pty-worker.js:512-560` | read |
| Sign-in and install | `claude --version`, `claude auth status` (JSON), `claude auth login` via a PTY that yields a URL; cached 60 s | `providers/claude-account.ts`, `prerequisite-installer.ts:715-758, 1344-1359`, `claude-sign-in.ts` | helper + partly read |
| Messages in (default) | Queue-first: the host's durable queue stages text into Claude Code's own message box through a plugin loaded with `--plugin-dir`, presses Enter through a worker lease, and proves delivery by finding the exact user row (by UUID) in the transcript | `renderer/state/submit-outgoing.ts:68-193`; `claude-queue-runtime.ts`, `claude-queue-transport.ts`, `claude-queue-plugin.ts` | helper |
| Messages in (fallback) | PTY bytes: ≤56 bytes atomically with `\r`; longer bodies chunked, wait for the echo, then a lone `\r`; echo timeout **suppresses** the Enter | `pty-worker.js:440-502` | read |
| Control | Claude Code's 2.1.300+ "mods" plugin API: `prompt.submit`, `command.run` (`/model`, `/compact`, `/clear`), `turn.abort`; user Stop is still a single raw Escape | `claude-control-bridge.ts`, `claude-control-plugin.ts`; `cc-dependencies.md:62-72` | read (doc) + helper |
| Events out: content | `TranscriptWatcher` tails `~/.claude/projects/<slug>/<id>.jsonl` (path from the SessionStart hook; slug mirrored from Claude's encoder as fallback). One event per JSONL line — no token streaming | `transcript-watcher.ts:68-455, 779-841, 1057-1199` | helper |
| Events out: permissions | A `PermissionRequest` hook script holds a socket open up to 2h30; the app answers on that socket; Claude Code kills the hook at 3h; an ownership gate ignores nested `claude` processes | `hook-relay.ts:11-282, 428-460`; `hook-scripts/relay-blocking.js`; `scripts/install-hooks.js:160-174` | helper |
| Events out: status | Statusline script writes `.context-<sid>` and `.session-stats-<sid>.json`; 5h/7d rate limits come only from `rate_limits` in that payload | `hook-scripts/statusline.sh`; `ipc-handlers.ts:1091-1094, 1180-1185` | helper |
| Events out: "is it waiting for me" | A headless xterm copy of the screen is read for menus, the message-box shape, spinner glyphs and the permission-mode footer | `session-screens.ts`, `session-live.ts`, `shared/cc-input-focus.ts`, `shared/attention-classifier.ts` | helper + doc |
| Events out: sidecars | `subagents/agent-*.jsonl` + `.meta.json`, `workflows/…/journal.jsonl`, `~/.claude/sessions/<pid>.json`, `<task-notification>` text for background work | `subagent-watcher.ts`, `workflow-watcher.ts`, `peer-sessions.ts` | helper |
| Resume | `claude --resume <id>`; `/clear` rotates the id mid-process (hook `source:"clear"`), `--resume` and `/compact` do not | `session-id-mapping.ts`; `cc-dependencies.md:391-395` | read (doc) |
| Naming, search, store | The conversation record carries `provider` (a free string) and a path under `~/.claude/projects/<slug>`; Chat Search reads the same JSONL; handoff fingerprints the same file | `conversations/service.ts:369-396`; `chatsearch-index/*`; `handoff-transcript.ts` | helper |
| Marketplace | Plugin installs write four Claude-owned registries and `~/.claude.json` MCP entries | `claude-code-registry.ts:8-18, 300-334`; `mcp-reconciler.ts` | helper |

`docs/cc-dependencies.md` already lists **75 touchpoints** (`rg -c '^### '`), each with "depends on" and "break symptom". That file is the best single index of how much of the app is shaped by one vendor's private behaviour.

## 3. Why this way and not a protocol

Reconstructed; there is no decision record. The evidence, in order of weight:

1. **A protocol did not exist for the thing being built.** ACP (public 2025-08-27) is an *editor* protocol: it assumes the client owns a buffer, the agent edits it and asks permission. Claude Code has no ACP mode of its own — Zed's adapter drives the **Claude Agent SDK**, not the CLI (`@zed-industries/claude-code-acp`, created 2025-08-28; renamed `claude-agent-acp`; a third-party compatibility page says it "bundles Claude Code 2.1.296"). The request to give the `claude` binary an ACP server (`anthropics/claude-code#6686`, opened 2025-08-27) shows as closed, last updated 2026-02-19, labelled "external"; I did not read how it was closed. So even today ACP would mean a different program (the SDK adapter), not the one users run in a terminal.
2. **The terminal is a product feature, not an implementation detail.** The app shows Claude Code's real screen, answers its real menus, and lets people type into it. A protocol removes the terminal. (`cc-dependencies.md` spends ~15 entries on Ink menus and pop-ups for this reason.)
3. **The on-disk registries are the ecosystem.** Plugins, skills, hooks, `CLAUDE.md`, memory, `settings.json` and `~/.claude/projects` are what Claude Code reads on every launch and what users already have. A protocol session through the SDK adapter reads some of it, but the marketplace writes the four registry files directly (`claude-code-registry.ts`). Leaving the CLI would orphan that.
4. **Files and hooks give what a stream cannot.** A transcript is durable and replayable (history pages, scroll-back, search, handoff, resume across crashes — all of `conversations/` and `chatsearch-index/` are file readers). A blocking hook with a 3-hour clock outlives a dropped connection. A stream gives neither unless the client builds both.
5. **Speed of first build.** The first working version was a PTY and a JSONL tail; Gemini was added in one 99-line commit (`a101ba4a3`, 2026-04-10) by changing one literal and skipping the rest. **[git]**
6. **Cost, acknowledged later.** The Codex spec records the price: *"39 undocumented Claude Code behaviours we already maintain by hand… doing that twice is indefensible"* (`2026-08-31-codex-session-provider-design.md:54`). Today it is 75. **[doc]**

What a protocol would have to replace: the transcript (history, search, handoff, naming), the hook pipe (permissions with a long clock and ownership gate), the statusline (usage, context %), the sidecars (subagents, background work), the screen reader (stuck and waiting states), and the registries (skills, plugins, MCP). Several of those are **not** needed for `agy` — it has no equivalent artefacts, and ACP supplies replacements for most (§6 of `03-the-map.md`). The ones it does not supply are the real costs.

## 4. Prior art: the old Gemini provider

| | `a101ba4a3` (2026-04-10) | `561d7ceba` (2026-07-10) |
|---|---|---|
| What | `SessionProvider = 'claude' \| 'gemini'`; spawn `gemini` instead of `claude` | removed; "Google discontinued the Gemini CLI (June 2026)" |
| Size | 8 files, +99 −30 | 8 files, +48 −91 |
| Chat view | none — "terminal-only output (no chat view, hooks, or transcript watcher)" | — |
| What it proves | adding a provider *as a terminal* is trivial | a terminal-only provider gets none of the app's features, and the vendor can switch the product off |

Gemini CLI spoke ACP (it was the launch reference implementation) and the app did not use it. Google's own migration notice (2026-05-19) says Gemini CLI would stop serving consumer requests on 2026-06-18 and Antigravity CLI replaces it; `agy` shares the Antigravity 2.0 harness (`developers.googleblog.com`, 2026-05-19). The lesson that transfers: **a thin provider is cheap to add and cheap to lose; a rich one costs a map like this.**

## 5. Compared with the native runtime and the ChatGPT path

| | Claude Code | Native runtime | ChatGPT plan | `agy` (proposed) |
|---|---|---|---|---|
| Who runs the agent loop | the CLI | **YouCoded** (`HarnessSession`, `streamText` + own tool loop) | **YouCoded** (same loop) | the CLI |
| Who executes tools | the CLI | YouCoded | YouCoded | the CLI |
| What we reach | an agent | a *model* via `ProviderRegistry.languageModel(binding)` | a model (provider row "ChatGPT Plan", OAuth of our own, tokens in our secret store) | an agent |
| How events reach the chat | transcript tail + hooks + screen | `emitEvent` directly, persisted by `SessionStore` | same as native | **new**: ACP updates → same `TranscriptEvent`, persisted to our store |
| Permissions | hook socket → card | `PermissionBroker` → card, our rules, `native-` ids | same as native | ACP `session/request_permission` → same card shape, its own id prefix |
| Persistence | Claude's JSONL | our JSONL (header + events) | same | our JSONL (header + events), plus `agy`'s own store for its state |
| Terminal | yes | no (tab hidden until opened) | no | no |
| Resume | `claude --resume` | rebuild from our store | same | `session/resume` or `session/load` with the id in our header |

Three consequences:

1. **The ChatGPT path is a model provider behind our loop** (`provider-registry.ts:318-337`, `chatgpt-model.ts`). That is exactly the seam Terms §6(b) forbids for `agy` ("repurposing the Antigravity harness to act as a raw model proxy for an external agent loop"). It also means there is **no reusable "external agent" sign-in UI** — the Cloud-providers card is built for OAuth we run, not for a CLI-owned cache.
2. **"Reach the model, don't wrap the harness"** (`2026-08-31-codex-session-provider-design.md` §1) was a decision about *models that are reachable some other way*. Its own table says the exception is capacity with no API surface. Antigravity plan quota is that case, and Terms §6 additionally forbids the model route, so the rule's test passes (question 2 in README).
3. **What is really "an external agent" versus Claude-Code-specific.** Of the 75 touchpoints and the 61-file census, roughly: spawn, hooks, transcript parsing, statusline, screen reading, Ink menus, mods API, queue-into-composer, slash-command bytes and the registries are **Claude-Code-specific and must not be generalised**. Provider identity, event contract, permission card shape, session record, queue strip contract, model chip, usage chip, resume list and search lane are **really "an external agent"** — the native runtime already proves they work without a PTY. The work is moving the second group from `=== 'native'` to a capability the provider declares (see `03-the-map.md` §5).

## 6. The shared seam, as the code has it today

- `SessionProvider = 'claude' | 'native' | 'shell'` (`shared/types.ts:50`); `ConversationRecord.provider` is `SessionProvider | string`, commented "string-open for future providers" (`conversations/store-core.ts:24-26`). **[helper]**
- `createSession` has three arms: native (no worker, `:301-332`), shell (worker, validated command), claude (worker, the long flag list). `ManagedSession.worker` is already optional (`:184`). A fourth provider follows the native arm — no worker — and `ipc-handlers.ts:693` starts the host after `createSession` returns.
- Permission answers route by id prefix: `permission:respond` tries `nativeHost.respondPermission` then `hookRelay.respond` (`ipc/permissions.ts:17-27`). **[read]**
- The Codex spec's §4.5 warning has aged exactly as predicted: it counted 54 occurrences in 23 files; today the same command finds **138 in 48 files** and the wider census finds **229 sites in 61 files**. See `04-provider-branch-census.md`.
