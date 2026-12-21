---
status: shipped
date: 2026-12-13
type: investigation
parent: README.md
---

# Destin's answers (2026-12-14 00:53 UTC) and the first Phase 0 probe

> **Read `06-review-2026-12-16.md` first; where this page disagrees, that one is right.** Measured on 1.5.30. The sign-in source is now known (the desktop keyring), and "Always allow" is now YouCoded's.

Source of truth for the answers: `docs/archive/design/2026-12-13-agy-session-provider/agy-session-provider.questions.answers.json`.

## 1. The answers, and what each changed

| # | Answer | Effect on the map |
|---|---|---|
| Q-1 | **Yes** — "u can use my real google account if needed for testing" | Phase 0 is authorised. Install and an unauthenticated handshake are done (§2). **Sign-in is not done**: see §4 |
| Q-2 | **Yes** | Rule recorded: wrap another company's agent only when it is the sole path to capacity the user already pays for. Antigravity passes |
| Q-3 | **Other** — "you're oversimplifying how Claude works. It still sends mid-reply, but just waits for a safe boundary… Antigravity probably works similarly" | **He is right; my table was wrong.** See §3 |
| Q-4 | Antigravity remembers "Always allow" | As recommended |
| Q-5 | Antigravity's own mode words | As recommended |
| Q-6 | Data notice once, then in info | As recommended |
| Q-7 | **No** — Claude Code does not support our syncing either; we copy the transcript. Antigravity chats "should sync and be resumable elsewhere like any other provider" | **Cross-device resume is in scope.** See §3 |
| Q-8 | Connections only first, "but we will need installed skills included before this is shippable" | **Skills are a ship-blocker, not a later phase.** Found a supported route: §2 |
| Q-9 | **No** to the API key; "sign in should work much like Claude Code using the native Antigravity browser flow" | Already the design (ACP `authenticate` → `oauth-personal`, the CLI opens the browser). Wording in the deck read as if I were proposing something else |
| Q-10 | **Yes** — leave Android out | **But one premise was wrong**: §2 |
| Q-11 | Yes — neutral client, one agent | As recommended |
| Q-12 | "Antigravity" | As recommended |

## 2. What the first probe found (all unauthenticated)

Done under a private `HOME=/tmp/agy-phase0/home`; the real home, shell profiles and keyring were not touched (checked: `~/.gemini`, `~/.config/antigravity` still do not exist; shell-profile mtimes unchanged). Binary: `/tmp/agy-phase0/bin/agy`, **version 1.5.30**, **345 MB**, installed by Google's public script (`curl … install.sh | bash`; I read the script first: it downloads a manifest, checks a SHA-512, copies one file and runs `agy install`, which is what edits shell profiles).

### `initialize` reply (recorded; I sent `fs:false, terminal:false, auth.terminal:false`)

| Field | Value | Meaning |
|---|---|---|
| `protocolVersion` | 1 | ACP v1 |
| `agentInfo` | "Antigravity ACP Server" 1.5.30 | |
| `loadSession` | true | history replay |
| `sessionCapabilities` | `resume`, `close`, `load`, `list`, `additionalDirectories`, `fork` | all documented ones confirmed |
| `promptCapabilities` | `image`, `audio`, `embeddedContext` all true | attachments can ride in the prompt |
| `mcpCapabilities` | `http: true` (stdio is baseline) | per-session MCP servers work; **no SSE** |
| `auth` | `logout` only — **no `auth/status`** | signed-out detection = the `-32000` error on `session/new` |
| `_meta.antigravity` | `tier`, `systemPrompt.append`, `autoReview`, `turnUsage` | **`turnUsage` suggests per-turn token usage is reported** (to confirm); `systemPrompt.append` means we can add instructions without touching its files |
| `authMethods` | `oauth-personal`, `gemini-api-key`, `agent-platform` | `terminal-login` was **not** offered because we declared no terminal auth (as documented) |

Flags confirmed by `agy acp --help`: `--add-dir`, `--agent`, `--app-data-dir` and `--gemini-dir` (**where it keeps its files is overridable per process** — see §4), `--log-file`, `--login`, `--process-per-session`, `--sandbox`, `--dangerously-skip-permissions`, `--disable-telemetry`, `--ide-mcp-port`.

### Two corrections to what I told you

1. **Android build exists.** The installer has an `android` platform ("Termux needs the Bionic build: Android's linker rejects glibc/musl ones"), arm64. I wrote "no Android build found" in `02` §5 and the deck's Q-10. That was wrong. Whether a Bionic binary can run inside our Android app's runtime (we bundle a musl Claude Code with its own loader) is **unverified**; Q-10 ("leave Android out of the first version") still stands as your answer but now rests on effort, not impossibility.
2. **A supported route for skills exists.** Google documents `agy plugin import claude` ("Import all enabled user-scope Claude Code plugins"; also `agy plugin import /path`, `--force`), which reads `~/.claude/plugins/installed_plugins.json`, converts `.claude-plugin/plugin.json`, copies `skills/`, turns `commands/*.md` into skills, migrates `.mcp.json` resolving `${CLAUDE_PLUGIN_ROOT}`, and translates supported hooks into `hooks.json`, writing to `~/.gemini/config/plugins/<name>/`. Skills in `~/.claude/skills`, `~/.claude/agents`, `CLAUDE.md` and `~/.claude.json` MCP servers come in through the App's built-in migration skill. So **we would run Google's own importer, not write into Google's folders ourselves** — a named supported interface (plugins, skills, CLI), which makes it **P** rather than the **G** I gave "write skills". Costs and limits in §3.

## 3. Rethinking the three answers that changed the plan

### Q-3 — messages while it works

What I wrote: "Claude Code holds messages until the reply ends." What the code does (`claude-queue-plugin.ts:78-91`, `cc-dependencies.md`): the queue offers the next message at **`PostToolBatch`** — a safe boundary inside the running turn — and Claude Code records it as a `queued_command` attachment that reaches **the running turn** ("often alongside the next tool result… Address the message above as you continue this turn", the wrapper text at `claude-queue-plugin.ts:333`). So Claude Code **steers at a boundary**, not after the turn. Google's page says the same for `agy` ("sending a prompt while a turn runs steers that turn") and the CLI has a setting for it: **`queuedMessages`: `"queue"` (held until the turn ends) or `"send-immediately"` (read after its current step)**.

Revised design: **the same behaviour as Claude Code is "send into the running turn"**; our queue strip stays for the *visual* contract (a message shown as waiting until the agent picks it up). Whether `agy`'s boundary is as safe as Claude's, and what ACP `session/prompt` during a turn returns, is a **Phase 0 test** — it decides if the strip shows "waiting" until an update confirms pickup. I withdraw the "wait vs steer" framing and the "Send now" button as a default.

### Q-7 — cross-device resume

What I wrote: "cannot be continued on another computer." What is true: Claude Code is the same shape — its live state is also in `~/.claude`, and we move it by **copying the transcript file** (`handoff-transcript.ts`: fingerprint, receipt, prefix-only import) and then `claude --resume` reads the copy. The honest difference for `agy`:

| | Claude Code | `agy` |
|---|---|---|
| What we copy | The JSONL file Claude itself reads on resume | **Our** event copy (renders history) — but `agy`'s own resume reads **its** store, which is not a documented file format |
| Resume on the other computer | `--resume <id>` finds the copy | `session/load <id>` → `-32002` unless `agy` has that conversation |

Ways to make it work, all to be tested in Phase 0:

1. **Re-seed**: on the other computer start a new `agy` session and give it the history as context (the `_meta.antigravity.systemPrompt.append` the probe just showed, or the first prompt). The chat looks continuous and carries on; the agent's private state (its own summaries, tool trajectories) is rebuilt from our text, not identical. Fully inside the supported interface. **Recommended first try.**
2. **Copy `agy`'s own conversation**: its store is undocumented (SQLite under the app data dir, `agy conversations compact` backs it up). It would match Claude Code's approach best but means **reading and writing Google's undocumented files** (the grey area in `03` §7, and can break on any update). Only with your say.
3. **Remote Control**: Google ships its own (`agy remote-control`, "Remote Control connects to any local Antigravity App or CLI session"). Not a fit — it is Google's relay.

Revised recommendation: **support cross-device resume via option 1**, say in the UI that the agent continues from the transcript. This takes `handoff-*.ts` admission from "refuse" to "provider `agy` with its own writer evidence", adding roughly a week (Phase 4 → 5 weeks to 6–8 total). Not promised until Phase 0 shows re-seeding keeps the thread usable.

### Q-8 — skills are required before shipping

Revised: **skills move into the first shippable version.** Plan: after install/enable/disable/uninstall of a skill, run `agy plugin import claude --force` (Google's importer, a supported subcommand) for the youcoded-marketplace plugins, and remove with `agy plugin uninstall <name>`. Open problems to settle on the deck and in Phase 0:

1. **Which skills**: the importer imports *enabled user-scope* Claude plugins. It takes what is enabled in `~/.claude/settings.json` (we maintain that file). Good: enabled-only, as the Codex spec wanted (its description-matching degrades with volume; `agy` has a **20,000-token shared budget** for skill descriptions and evicts the largest first).
2. **Staleness**: it makes a copy. Must re-run on every marketplace change; a drift test.
3. **Not converted**: Claude-only hooks and permissions in `settings.json`, SSE MCP servers, `CLAUDE.md` over 24 KB, skills that name Claude tools (our earlier measure: ~12 of 61 marketplace skills mention Claude Code, the Task tool, sub-agents or `.claude/`). These need a visible "not available here" mark per skill.
4. **Plan-name collisions**: imported MCP servers/agents that clash get a `claude-` prefix.
5. **Where it writes**: `~/.gemini/config/plugins/<name>/` — Google's folder, but by Google's own tool. **I count this as P**; Phase 0 should confirm that it does not need the real account and that `--app-data-dir/--gemini-dir` or a project-level `.agents/plugins/` can scope it.

## 4. (Superseded) The sign-in question

I asked how to sign in without touching the keyring. Destin: just use the real account. Done 2026-12-14; results in §6. Original text kept below for the record.

### Original text

You said I can use your real account. Sign-in (`oauth-personal`) opens a browser and stores a token. **Where the CLI stores it matters**: the docs say the OS keyring (Secret Service on Linux). A private `HOME` does **not** isolate the system keyring over D-Bus, so signing in could put an Antigravity entry in **your real desktop keyring** — a credential store that is not YouCoded's and that I am told never to read. I will not run the sign-in until you pick:

| Option | What happens | Cost |
|---|---|---|
| **A. You sign in yourself** in a terminal I start for you (`agy acp --login` flow under a private HOME) | You do the browser step; I never see it; the token lands wherever `agy` puts it | One manual step; the keyring entry may land in your real keyring |
| **B. Throwaway account** | Same, with an account whose keyring entry does not matter | You create one (1 minute) |
| **C. Gemini API key** from AI Studio via `GEMINI_API_KEY`, `modelProvider: gemini` in a private config | No keyring, no Google account at all; **but** that is a different quota path (API billing) and not the plan path we are building for; `agy usage` is unavailable with a key; fine for protocol shape tests, not for plan-quota behaviour | Slightly different behaviour; free tier exists |

My recommendation: **C first** (a protocol-shape test needs no account), **A for a short second run** to see plan-only behaviour (quota message, `usage`). C needs a free API key from you.

## 5. What Phase 0 still has to answer

From `02` §6, now with the probe: (3) shape of thought/tool/diff updates; (4) permission option ids; (5) `/compact`, `/clear`, `/rewind` over ACP; (7) replay size; (8) conflict with a terminal `agy` on the same conversation; plus the new ones: **mid-turn prompt behaviour (Q-3)**, **re-seed fidelity (Q-7)**, **import effect on skills (Q-8)**, **where the credential lands**, **memory per `agy acp` process** (binary is 345 MB), **whether a Bionic build runs in our Android runtime**.


## 6. Phase 0 results — real runs against `agy` 1.5.30 (2026-12-14)

Signed in with Destin's account (plan: **Google AI Pro**, `g1-pro-tier`) through ACP `authenticate` → `oauth-personal`; he finished the browser step. Everything ran under a private `HOME`; `~/.gemini` and `~/.config/antigravity` in the real home still do not exist. No credential file was opened. Quota used: about 1% of the 5-hour Gemini limit. Recordings (message traffic only, no logs, no tokens): `phase0-recordings/`, with the scripts that made them.

| # | Question | Result |
|---|---|---|
| 1 | Does sign-in work the way Claude Code's does? | **Yes.** `session/new` → `-32000 Authentication required`; `authenticate {methodId:"oauth-personal"}` makes `agy` open the browser itself on a local page; the call returns the plan tier in `_meta.antigravity.tier`; the next `session/new` succeeds. Exactly the flow Destin asked for in Q-9 |
| 2 | Streaming text | **`agent_message_chunk` with `messageId:"step-N"`**, then `usage_update` and a `session_info_update` carrying a generated **title** ("Replying With The Word Pong") |
| 3 | Tool calls | `tool_call` / `tool_call_update` carry `name` (`write_file`, `run_command`…), `args`, `kind` (`edit`, `execute`), `status` (`pending`, `in_progress`, `completed`, `failed`), `title`, `locations`, `rawInput`, `rawOutput`. **File edits arrive as `{type:"diff", path, newText}`**; command output as text with the exit code. Real files were written (`hello.txt` = "hi") |
| 4 | **Permission asks** | `session/request_permission {toolCall, options}`. **Every ask I saw (three, all shell commands: `cat`, `sleep`, `curl`) offered exactly two options: `allow` (`allow_once`) and `deny` (`reject_once`)** — no "always" option. Not tested: MCP tool asks, web reads, a write outside the workspace and temp folders, or other modes, which may offer more. In Default mode a command asked; a **workspace file write did not ask**. We answered `selected` and the tool ran. This closes the headless-vs-ACP question: **ACP works, headless could not do this** |
| 5 | **Mid-turn message (Q-3)** | **Destin was right.** A second `session/prompt` sent 3.5 s into a 12-second command was accepted; both calls returned `end_turn`; the agent finished the command, then answered **"FIRST SECOND"** — it picked the message up **at the next step boundary** and folded it into the same reply. Same behaviour as Claude Code's queue |
| 6 | **Cancel** | `session/cancel` → the pending `session/prompt` returned `stopReason:"cancelled"` **3 ms later** with usage; the running tool call ended `failed`; **the next prompt worked** ("alive") |
| 7 | Usage | `session/prompt` result carries per-turn `usage` {`inputTokens`, `outputTokens`, `cachedReadTokens`, `cachedWriteTokens`, `thoughtTokens`, `totalTokens`}; `usage_update {used, size:1048576}` gives context fill. **`size` is 1,048,576 tokens** |
| 8 | Quota | `agy usage --json` returns text rows plus structured `groups[].buckets[]` with `window` (`weekly`, `5h`), `remaining_fraction`, `reset_time`. Gemini group and "Claude and GPT" group tracked separately |
| 9 | Modes, models, effort | `session/new` returns `modes` (default / accept-edits / auto / plan) **and** `configOptions` (`model`, `thought_level`, `mode`) **and** a 20-entry `models.availableModels` (e.g. `gemini-4-hydrogen-low`). `session/set_model` works. Model list includes **Claude Opus 5.5 and Sonnet 5.5** on this plan |
| 10 | List / resume / load | `session/list` returned the three test conversations with titles and times. `session/resume` in a **fresh process** re-attached with no replay, and the agent **remembered** the earlier turns. `session/load` replayed the whole conversation as `user_message_chunk`, `agent_message_chunk`, `tool_call` (1.6 s for 5 turns) |
| 11 | **Re-seed for moving a chat (Q-7)** | The spec's `systemPrompt` parameter on `session/new` is **accepted but silently ignored** (the agent said it had been asked nothing). **Two forms work**: `_meta.antigravity.systemPrompt.append`, and **putting the transcript at the top of the first prompt**. Both recalled the earlier command correctly. So **moving a chat is feasible** the way Destin described (copy our transcript, start a new session on the other computer from it); tested here only with a 3-line summary, **not yet with a long real chat** |
| 12 | **Skills (Q-8)** | I built a fake Claude plugin in the private home and ran **`agy plugin import claude`**. It reported `[ok] demo-tools — 1 skill`, wrote `~/.gemini/config/plugins/demo-tools/`, and a new ACP session **read the skill file and obeyed it** (replied `HELLO-FROM-SKILL` to a trigger word). So the importer route works end to end. Not yet tested: real marketplace skills, ones that name Claude tools, commands, hooks, or removal/updating |
| 13 | Memory | One idle `agy acp` process: **about 146 MB resident**. Per-session processes (`--process-per-session`) multiply that; ten open chats could be well over a gigabyte |
| 14 | Android | Not tested here (needs a phone) |

### What this changes in the map

1. **ACP is confirmed as the door.** Every step the chat needs (stream, tools with diffs, ask → answer, cancel, resume, load, title, usage, quota) worked on the first real run. Nothing was needed from headless.
2. **Permissions (Q-4):** "Antigravity remembers" was the answer, but **ACP offers no "always" button at all**, only allow once or deny. So there is nothing for Antigravity to remember through our card. A user who wants "always" must add a rule in Antigravity's own settings. The card should say so, or we add our own "allow this kind for this chat" later. A decision for Destin.
3. **Queue strip:** keep it as a visual for "sent, not yet picked up" and clear it when the next tool call or message chunk arrives (§6 row 5).
4. **Title:** use `session_info_update.title` for the Auto naming lane. No extra call.
5. **Usage:** per-turn token counts **are** available (`turnUsage`), so the token chips need not be hidden; context bar from `usage_update`. Cost is not reported.
6. **Command list:** my probe read the commands event before it arrived (0 captured here); the earlier real run showed `/goal`, `/compact`, `/plan`, `/schedule`, `/browser`, `/teamwork`, `/learn`… Which of them work as prompt text is still untested.
7. **Skills route:** supported (§6 row 12). Open items: staleness and removal, 20,000-token description budget, per-skill "not available here" marks.
8. **Process model:** at ~146 MB each, **one process per app launch with several sessions** is worth trying before one per chat; Phase 3 should measure `session/new` twice on one process.

### Still open
Long-chat re-seed fidelity; real marketplace skills through the importer; `/compact` and `/clear` as prompt text; two sessions on one process; what happens when the same conversation is open in a terminal `agy`; the quota-exhausted message; Android.


## 7. Terminal view, hooks and "Always allow" (2026-12-14, second round)

**Permissions.** The ACP spec has `allow_always` / `reject_always` option kinds, and Google's page says the agent owns remembered decisions, but the three command asks I saw carried only allow-once and deny. A write inside the workspace did not ask in Default mode, and neither did a write to `/tmp` outside the workspace (Google's presets say "workspace + temp dirs", so that may just be the temp rule; a non-temp outside path was not tried). Each ask carries `kind` (`execute`) and `rawInput.CommandLine`, so **a client-side "Always allow" is possible**: ACP says clients may auto-answer asks by their own settings, and our existing rule matcher could decide. That would also let our deletion and secret-file protections apply. This **reverses the "no auto-approve in v1" line in `03`**; it is Destin's call.

**Hooks fire under ACP.** A `hooks.json` in the private `~/.gemini/config` (shape: `Stop` takes the handler directly, not a nested `hooks` list; a wrong shape is rejected with a log line) ran for `PreToolUse` and `Stop` inside `agy acp`. Payload: `conversationId`, `rootConversationId`, `cwd`, `modelName`, `lastUserInput`, `stepIdx`, `toolCall {id,name,args}`, `transcriptPath`, `artifactDirectoryPath`; `Stop` adds `terminationReason`, `fullyIdle`. `transcriptPath` points at `<app data>/brain/<id>/.system_generated/logs/transcript_full.jsonl`, which exists. Its lines are typed `USER_INPUT`, `PLANNER_RESPONSE` (with `model`, `input_tokens`, `output_tokens`, `cache_read_tokens`), `GENERIC` (tool steps, with `exit_code`), each with `step_index`, `status`, `created_at`. **That is the same shape of integration YouCoded has with Claude Code** (hooks plus a transcript tail), but the file format is undocumented and writing the hooks file is a grey area in `03` §7. The hook file was removed after the test.

**The real TUI runs in our PTY stack.** `agy` started under `node-pty` (the library `pty-worker.js` uses) and an `@xterm/headless` copy of its screen read cleanly: first-run theme picker, then a "Terms of Service & Data Use" screen with a telemetry checkbox, status line `auto · Gemini 4 Hydrogen · low`. I pressed Enter blind and typed a message, which toggled that checkbox; onboarding was **never completed** (`onboarding.json` still all `false`), so nothing was saved. Lesson: this CLI shows its own first-run menus, which our terminal view would have to let the user answer, as it does for Claude Code's startup dialogs (each needs its own parser).

## 8. Steer timing, measured (2026-12-14; real agy 1.5.30, gemini-4-hydrogen-low, one run per scenario)

Probe `phase0-recordings/s9.mjs` (recordings `s9-tool.jsonl`, `s9-text.jsonl`). Prompt 1 starts a long turn; a second `session/prompt` (the steer) is sent mid-turn; every message is timestamped.

| Scenario | Steer sent | Prompt 1 answered | Output streamed | Steer answered |
|---|---|---|---|---|
| Tool turn (`sleep 14`) | 5001 ms | **5005 ms** (`end_turn`) | 13.7 s and 17.6 s | **17704 ms**, about 100 ms after the last output |
| Text turn (40-line list) | 2500 ms | **2505 ms** (`end_turn`) | 2.6 s to 8.6 s (the list ran on) | **8697 ms**, about 55 ms after the last output |

- The steer's own answer arrives at the end of all output, not at pickup. It is a "finished" signal, so it cannot show when agy took the message in.
- Prompt 1's answer arrives 4–5 ms after the steer is written, in both runs. That looks like a real receipt signal. It is two runs on one model, so it is not yet established.
- The steer took effect late: the list was not cut short, and the tool kept running. "PINEAPPLE" appeared only in the final text.
- There is no echo of the user's message live, so the bubble position is our send time; receipt follows within milliseconds.

**Replay order (probe `s10.mjs`, `session/load` of the two s9 chats).** agy's own history places the steer: tool turn = user, tool call, **steer**, agent text; text turn = user, **the whole 40-line list**, steer, "Understood. PINEAPPLE". In the text turn our live stream drew the steer at 2.5 s, in the middle of a list that kept streaming until 8.6 s, so a bubble placed at send time can sit earlier than agy's own record. Prompt 1's answer (end_turn) came 4–5 ms after the steer in both runs: that is a usable receipt signal (one model, two runs). Not yet tested: a steer sent while a permission card is pending (known to be refused with -32603), several steers in one turn.

## 9. Skills importer layout (2026-12-14, slice 4 step 1; real agy 1.5.30, private empty HOME, `agy plugin ...` only)

**Finding.** `agy plugin import claude` only sees a plugin whose root has `.claude-plugin/plugin.json`. YouCoded's own installed plugins mostly do not: of the six plugins installed on this machine under `~/.claude/plugins/marketplaces/youcoded/plugins/` (read-only listing), only `superpowers` has `.claude-plugin/plugin.json`; the other five (`wecoded-themes-plugin`, `wecoded-marketplace-publisher`, `wecoded-pages-plugin`, `youcoded-chatsearch`, `youcoded-encyclopedia`) carry a root `plugin.json` only. `plugin-installer.ts` `ensurePluginJson` writes `.claude-plugin/plugin.json` only when NEITHER layout exists, and the marketplace entries ship the root layout, so this is the normal shape of an install.

**Measured on a fixture** (fresh HOME `/tmp/agy-phase0/skills/home-b`, three real installed copies + the four registry files): `import claude` printed ONLY `[ok] superpowers` — the two root-layout plugins were skipped with no line at all. `agy plugin import <dir-with-only-root-plugin.json>` fails with "could not detect extension type". A staged COPY with `.claude-plugin/plugin.json` added imports fine by path (`[ok] name`, correct skills and commands, manifest `source: claude-code`, same as `import claude`); plain re-run `[skip]`, `--force` re-copies. A staged dir containing a symlink that points outside it is refused ("points outside"), so staging must be a real copy. `agy plugin import <path>` and `import claude` write only under `~/.gemini/config/` (`config/plugins/<name>/`, `config/import_manifest.json`).

**Decision.** Do NOT write `.claude-plugin/plugin.json` into the user's Claude plugin dirs (those belong to Claude Code, are covered by pin markers and the upgrade swap, and would change files for people who never use Antigravity). Instead, when syncing, run `import claude` for standard-layout plugins and, for each enabled plugin that has only a root `plugin.json`, copy it into a scratch dir under YouCoded's own folder, add `.claude-plugin/plugin.json` there, and `agy plugin import <scratch> [--force]`, then delete the scratch copy. Stale agy copies are removed with `agy plugin uninstall <name>` (importer never removes; `uninstall` works on both kinds).

## 10. Effort and model are separate config options (2026-12-14, slice 3b; real agy, supervisor probe `/tmp/agy-phase0/probe/s12.mjs`)

**Finding.** The twenty "models" in `models.availableModels` (`gemini-4-neon-high`, `claude-opus-5-5-low`, …) are a legacy flat view of TWO independent ACP config options. `session/new` also returns `configOptions`:
- `model` (category `model`): exactly **8 families**: `gemini-4-neon` "Gemini 4 Neon" (default), `gemini-4-carbon`, `gemini-4-hydrogen`, `gemini-pro-orchestrator-neon` "Orchestrator (Neon)", `gemini-pro-orchestrator` "Orchestrator (Carbon)", `gemini-pro-orchestrator-argon`, `claude-opus-5-5` "Claude Opus 5.5", `claude-sonnet-5-5` "Claude Sonnet 5.5".
- `thought_level` (name "Thinking Level"): `low`, `medium`, `high`, `xhigh` (agy's names: Low, Medium, High, **Extra**); current `high`. Its option list belongs to the CURRENT family: neon and hydrogen offer all four; carbon offers low, medium, high (the current level resets to high); the three Orchestrators have **no** `thought_level` option at all.
- `mode` as before.

**Setting them.** `session/set_config_option {sessionId, configId, value}` works for `model` (a family id) and `thought_level`, and RETURNS the full updated `configOptions`; a `config_option_update` notification carries the same. After switching family a prompt ran normally. Switching family never sends a level: agy keeps or resets it itself. The default pair, `currentModelId: gemini-4-neon-high`, is family neon + level high and stays agy's default unless the user chooses.

**Decision (Destin, 2026-12-14).** Keep agy's defaults; list only the 8 real models in the new-session picker (one row per family, agy's own name and order, no level in the row); show effort as a segmented control under the model list in the status-bar chip popup, built from the current family's levels in agy's own words (no Auto, no Fast: agy has neither); the chip reads `<family> | <Level> effort`. The legacy composite ids are no longer listed or used; an old saved chat whose header still holds one falls back to the legacy `session/set_model`.
