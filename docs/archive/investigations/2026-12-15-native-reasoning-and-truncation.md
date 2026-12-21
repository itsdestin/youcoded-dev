---
title: Native harness — response truncation at the output cap, lost reasoning across turns, and no reasoning controls
status: shipped
date: 2026-12-15
scope: investigation only (no code changed) — reference for a future fixing session
code: youcoded @ master fa6f5177 (uncommitted local edits unrelated to the harness files cited); workspace @ da7cedcda; app v1.3.5
---

# Native reasoning, truncation and reasoning memory

Destin asked for a full issue walkthrough with his exact words, what is verified,
and what still needs research. Nothing was changed in the app.

## 1. How Destin reported it (verbatim)

From the conversation this investigation ran in
(`youcoded-dev/55e43323-e21b-40cc-b31f-c2e6fbe4dd3b.jsonl`):

> please review my recent conversation titled "south park trump biden fighter". it ran on youcoded native harness, and the assistant twice hit a "response truncated-your assistant hit the token output limit" error. i tried continuing twice, and both times the assistant seemed to not have any memory of its prior reasoning. this seems like a few related bugs we need to investigate and discuss. what is the token limit its hitting, how does it work, and how do other harnesses handle whatever issue our limit is trying to address? should we keep or eliminate the limit, or replace it? separately, do we not keep the reasoning traces? i can view extensive reasoning history in chat, but that reasoning does not seem to be carried on or usable by the turn after the interruption. why?

Follow-ups, in order:

> please pause and report whats up so far

> i'm confused about our reasoning issue. ur saying the model cant see its own reasoning ever? or? why can it not be resumed/continued after the reasoning time?

> what does opencode do about reasoning? claude? hermes?

> are models trained to keep reasoning or?

> ⦃chat_turn-jebhjg-401_"reasoning.max_tokens / reasoning.effort. That is exactly our 32k burn."⦄ this also seems like a core feature our native harness mostly lacks. no reasoning effort setting? how do other harnesses manage this? what do the models support?

> please walk through all of the issues we have discovered/encountered overall. record exactly how i discussed/reported them, things that are verified, things that need more research, etc. put it all into a markdown file for a future session to reference for potential fixes

## 2. The conversation he reported

- Title "South Park Trump Biden Fighter" — session id `5fa0fa7b-6fdb-4d8f-85d7-26f5f24174f8`,
  native harness, model `~deepseek/deepseek-flash-latest` via OpenRouter, context 1,048,576.
- Live transcript: `~/.youcoded/sessions/-home-destin-youcoded-dev/5fa0fa7b-...jsonl`
  (grew during this investigation; 794 lines / 3.17 MB at 2026-12-15T07:42:47Z).
- Conversation-store copy: `~/YouCoded/Personal/Conversations/native/transcripts/youcoded-dev/5fa0fa7b-...jsonl`
- It began as the "cute dinosaur" session, was context-cleared at 06:37:33, then received the
  street-fighter request at 06:38:42.

### Truncations found in the live transcript (all `~deepseek/deepseek-flash-latest`)

| # | Turn started (user text) | End step | `turn-complete.stopReason` | `usage.outputTokens` | Last visible thing in the step |
|---|---|---|---|---|---|
| 1 | 06:38:42 `"i want you to make me a 1v1 street fightter style game. avatars should be donald trump and joe biden in south-park trump style"` | 06:38:58 thinking 107,206 chars (L193) | `max_tokens` @ 06:40:54 | 35,175 | reasoning only — no text, no tool call |
| 2 | 06:42:20 `"continue?"` | 06:42:21 thinking 99,310 chars (L196) | `max_tokens` @ 06:44:07 | 32,000 | reasoning only |
| 3 | 07:40:07 `"this whole thing is janky man, we can do better"` (after a working build, two Read images) | 07:40:51 thinking 100,412 chars (L792) | `max_tokens` @ 07:42:47 | 34,761 | reasoning only (had just read two screenshots) |

Turn 2's predecessor, 06:48:17 `"bro?"`, also reasoned 87,994 chars (L199) but that step
finished with tool calls and the turn completed (`end_turn`).

### What the following turns showed about "memory"

- Turn after #2 (`"bro?"`), thinking L199: *"The user said "continue?" and "bro?" — they want me
  to get on with it. I haven't built anything yet."* — it starts the plan afresh from the
  conversation text; none of the three earlier reasoning blocks are in the prompt.
- Turn #3 ends in reasoning at 100,412 chars and was truncated at the time this doc was written.
- The same failure appears on the local engine in a separate session:
  `42014f41-4540-4cd7-b9a7-8e5d0167077c` ("make me a 3d model of a cat", local
  `Qwen3.8-27B-UD-Q4_K_XL`, 2026-12-14 10:17): a 43,670-char reasoning-only step hit
  `stopReason: max_tokens` with `outputTokens: 16000` (16,000 = the local/default cap).
  "continue?" got the reply's reasoning: *"The user is asking "continue?" — this suggests there was
  previous context where I started working on creating a 3D model of a cat. But I can't see the
  previous conversation history."*

### The "Response truncated" string

`youcoded/desktop/src/renderer/components/AssistantTurnBubble.tsx:51`:
`max_tokens: \`Response truncated — ${name} hit the output token limit.\``
(stop reasons are mapped in `harness-session.ts:448`: `'length' → 'max_tokens'`).

## 3. Issues found — verified in code and/or transcripts

### Issue A — A per-step output cap that reasoning counts against (VERIFIED)

- The cap: `desktop/src/main/providers/output-cap.ts`.
  - OpenRouter: `min(model published max, 32_000)`.
  - Own API keys (anthropic/openai/google): `min(published, 128_000)`, else 16,000.
  - Local engine, custom endpoints, unknown: `DEFAULT_MAX_OUTPUT_TOKENS = 16_000`
    (`desktop/src/shared/harness-manifest.ts:86`, presets `limits.maxTokens` at :97/:109).
  - ChatGPT sign-in: no cap at all (endpoint refuses one).
  - `capability-profile.ts:539-544`: local-engine gets no `outputCap`, so
    `harness-session.ts:986` falls back to `harness.limits.maxTokens` (16,000).
- Sent on every request: `harness-session.ts:3658` passes
  `maxOutputTokens: requestPlan.replyCap` to `streamText`; `compaction.ts`'s
  `planContextBudget` computes `replyCap = max(0, min(input.maxTokens, effective - estimatedInput - margin))`.
  For 1M-window models it therefore equals the per-provider cap (32,000 on OpenRouter).
- **Why the cap existed** (`output-cap.ts` header + `harness-manifest.ts` comment):
  original 16,000 stopped OpenRouter *reserving* the model's advertised max output
  (e.g. 65,536) against account credits upfront on every request. Per-provider
  policy was later added for direct Anthropic keys being cut off at 16,000.
- OpenRouter counts reasoning tokens as output tokens and against the request's output
  limit (OpenRouter docs, "Reasoning tokens and max_output_tokens"; docs quote below).
  Model default for `~deepseek/deepseek-flash-latest` (catalog cache
  `~/.config/youcoded/provider-catalog-cache.json`, fetched 2026-12-15T03:24:28Z):
  `reasoning: { mandatory: false, default_enabled: true, default_effort: "high",
  supported_efforts: ["max","high","low","none"] }` — so at default "high" effort
  reasoning can spend ~80% of the 32k limit (OpenRouter effort table), and in this
  session it spent the whole limit and produced nothing else.
- **Resolved discrepancy:** turn #1 logged 35,175 output tokens despite the 32,000 cap.
  `turn-complete.usage` is the TURN total across all steps; the same turn had two earlier
  steps (thinking 2,562 + 9,357 chars ≈ 3k tokens) before the capped final step. Turn #2
  was a single step and logged exactly 32,000. Turn #3 = earlier steps (6,335 + 672 +
  2,186 chars) + capped step = 34,761. Consistent with the cap being per-step.

### Issue B — Automatic truncation recovery deliberately skips reasoning-only steps (VERIFIED)

- `desktop/src/main/harness/truncation-recovery.ts:28,40-53`:
  `MAX_TRUNCATION_RECOVERIES = 2`; actions exist only for cut-off text
  (`continue-text`) and a half-built tool call (`split-tool-call`). Line 45:
  `if (!opts.wroteText && !cutOffToolNames.length) return { kind: 'stop' };`
  with the comment "a reasoning-only step has no 'where you stopped' to continue from;
  asking would only repeat it."
- Turn loop: `harness-session.ts:3236` calls `recoverTruncation` only when
  `finishReason === 'length'`. A reasoning-only step reaches it, returns false, and the
  turn ends with `max_tokens` → the truncation footer. That is what produced #1, #2, #3
  with no auto-continue.
- Also `isEmptyStep` (`harness-session.ts:3176-3179`) treats a reasoning-only step as
  empty (comment: "StepResult carries no reasoning"), so nothing enters history.

### Issue C — Reasoning does not enter model history (VERIFIED for OpenRouter/local; by design for others)

- Live push: `harness-session.ts:3129-3135` pushes `step.responseMessages` when non-empty,
  else `assistantMessage(text, toolCalls)` (text + tool calls only, :1729-1733).
  Reasoning deltas are streamed to the UI as `assistant-thinking` and persisted
  (`:3973-3981`), but the model's own response message for OpenRouter/local is flattened.
- The one replay path with reasoning: `openai-continuation.ts:89-139`
  `openAIContinuationMessages` copies `type:'reasoning'` parts **only when they carry
  `providerOptions.openai`** (`openAIOptions`, :39-58; line 98 requires a non-undefined
  `options`). It is bound only on the ChatGPT sign-in/provider branch
  (`provider-registry.ts:559`, `bindOpenAIContinuationModel`) and trusted through
  `accepted-history-store.ts` whose `PROVIDER_OPTIONS_ALLOWLIST` only allows `openai`.
  So OpenRouter/DeepSeek and local reasoning are dropped from history.
- Resume path agrees: `history-rebuild.ts:23-24` — *"assistant-thinking / compact-summary /
  session-error never entered model history live either, so they're skipped here too."*
- Consequence: after any truncation, the next user message sends history with **nothing at
  all** from the truncated reasoning-only step. "continue?" / "bro?" are just a new user
  message on the pre-truncation history. Verified in the two transcripts above.
- What the reasoning actually contained is visible in the chat (`assistant-thinking` events
  with `data.text`, e.g. 107k chars) — so the user sees extensive traces that the model
  never receives back.

### Issue D — The native harness has no reasoning effort/budget control (VERIFIED)

Repo-wide search of `youcoded/desktop/src` (excluding tests) for
`reasoningEffort|reasoning_effort|reasoning\.effort|thinkingBudget|budget_tokens`:
- No reasoning parameter of any kind is passed to `streamText` or `providerOptions`
  (`harness-session.ts:3630-3660` `streamArgs` has model/system/messages/maxOutputTokens/
  abortSignal/tools; no reasoning).
- `CatalogModel.supportsReasoning` (`shared/provider-types.ts:88`) is parsed
  (`model-catalog.ts:285` models.dev `reasoning` boolean; `chatgpt-oauth.ts:490`
  from a levels array) and **never read** anywhere else; only tests reference it.
- The OpenRouter mapper (`model-catalog.ts:52-80`) does not parse OpenRouter's
  per-model `reasoning: { supported_efforts, default_effort, default_enabled, mandatory,
  supports_max_tokens }` object, nor `supported_parameters`' `reasoning`/`reasoning_effort`
  entries, nor models.dev `reasoning_options: [{type:'effort', values:[...]}]`.
- Local engine: `engine-pin.ts:131-133` already maps llama.cpp's `reasoning`,
  `reasoning-effort`, `reasoning-preserve` CLI names (b10665 alias table), but nothing
  sets them; `engine-manager.ts`/`engine-config.ts`/`model-presets.ts` have no reasoning
  handling and none are in `RESERVED` (they would just not be set for any model).
- Existing "effort" UI is Claude Code only: `useModelModes.ts` / `ipc/modes.ts` /
  `App.tsx:535` (`~/.claude/youcoded-model-modes.json`, `/effort`, status-bar pill);
  `StatusBar.tsx:1032` comment: "No effort segment: /effort and MAX_EFFORT_MODELS are
  Claude Code ...". It is a PTY command for the CC CLI and never reaches native sessions.

### Issue E — Reasoning echo-back may be a protocol requirement for some models (NOT VERIFIED in YouCoded; research)

- Web search results (GitHub issues in opencode, litellm, langchain, openclaw, vercel/ai,
  Roo-Code; 2026) repeatedly quote DeepSeek's API returning HTTP 400
  `"The reasoning_content in the thinking mode must be passed back to the API."` when an
  assistant message with tool calls is replayed without its `reasoning_content`.
  DeepSeek's docs also state prior-turn CoT is not accumulated into the next turn's
  context (one issue quotes a `clear_reasoning_content()` helper for V3.2).
- Our DeepSeek session here (`~deepseek/deepseek-flash-latest` via OpenRouter) made many
  tool-call rounds without a 400, so OpenRouter or this endpoint did not enforce it in
  this transcript. Whether direct DeepSeek or a thinking-mode model behind our
  OpenRouter client would reject a replay lacking reasoning has **not been tested**.
- Anthropic docs: thinking blocks must be passed back complete/unmodified within a
  tool-use turn; recommended across turns; whether prior-turn blocks are kept in context
  is per-model (Opus 4.5 / 4.6+ keep; Sonnet 4.5 / Haiku 4.5 / earlier strip).
  Blocks carry an encrypted `signature`.
- OpenRouter docs: `message.reasoning` (string) or `message.reasoning_details` (array)
  or Responses `reasoning` items can be passed back; `reasoning.context`
  `all_turns`/`current_turn` controls whether older reasoning is visible; preserving is
  "useful specifically for tool calling".

### Verified from the other harnesses installed on this machine

- **Claude Code** `2.1.347` (`~/.local/share/claude/versions/2.1.347`): effort control
  exists — `--effort`, `/effort`, `effortLevel` setting, `CLAUDE_CODE_EFFORT_LEVEL` env
  (strings in binary: clamp to model's offered levels / `maxEffort`, org cap can lower).
  Transcripts in `~/.claude/projects/` contain `thinking` blocks grouped per `requestId`,
  with `signature` handling (`thinking.signature`, `redacted_thinking` strings).
- **opencode** `2.5.1` (`/usr/bin/opencode`): binary carries a normalized per-model
  reasoning option schema (`effort`, `budgetTokens`, `enableThinking`,
  `reasoningSummary`, `thinkingLevel`, `thinkingSummaries`), `reasoningEffort`
  passthrough, per-model `supported_efforts`/`default_effort`/`supports adaptive_thinking /
  max_thinking_budget / reasoning_effort`, "pro" reasoning mode maps to max and drops a
  `reasoning` body field for some SDKs, and `interleaved: {field: reasoning|reasoning_content|reasoning_details}`
  with auto-enable for reasoning models. GitHub PR/issues (via web search) show it
  round-trips `reasoning_content` for DeepSeek V4 multi-turn tool calls and strips it
  for strict providers.
- **Hermes** (`~/.hermes/hermes-agent/agent/`):
  - `reasoning_effort.py`: canonical ladder `none, minimal, low, medium, high, xhigh, max, ultra`
    with per-provider clamp sets (`OPENAI_COMPAT_WIRE_EFFORTS`, `CODEX_GPT56_EFFORTS`,
    `KIMI_K3_EFFORTS`, `GLM53_EFFORTS`, `DEEPSEEK_V4_EFFORTS`, ...) and overrides.
  - `agent_init.py:2250`: `reasoning_config: None → {"enabled": True, "effort": "medium"}`
    on OpenRouter.
  - `anthropic_adapter.py:61-65`: `THINKING_BUDGET = {xhigh: 32000, high: 16000,
    medium: 8000, low: 4000}`; 4.6+ adaptive → `thinking:{type:adaptive, display:summarized}`
    + `output_config.effort`; older → `budget_tokens`.
  - `message_sanitization.py:513-577`: `apply_reasoning_content_policy` echoes
    `reasoning_content` verbatim for providers that require it (DeepSeek/Kimi/MiMo),
    injects a `" "` pad when missing (DeepSeek V4 rejects `""`), and strips the field for
    strict providers that 400/422 on it. `context_compressor.py` prunes reasoning to the
    newest assistant turn on compaction.

### Provider capability facts (from docs and local caches)

- **OpenRouter** (`openrouter.ai/docs/.../reasoning-tokens`, fetched):
  - `reasoning: { effort | max_tokens | enabled | exclude | summary | context | mode }`.
  - Effort is a percentage of the request's output limit: max/xhigh ≈95%, high ≈80%,
    medium ≈50%, low ≈20%, minimal ≈10%, none disables.
  - "Reasoning tokens are considered output tokens ... count against the request's
    `max_output_tokens`"; if all is spent reasoning, Chat Completions returns
    `finish_reason: "length"` with empty content.
  - Model rows in `GET /api/v1/models` advertise `reasoning.supported_efforts`,
    `default_effort`, `default_enabled`, `mandatory`, `supports_max_tokens`.
  - Our cached row for `~deepseek/deepseek-flash-latest`: `supported_parameters` includes
    `reasoning`, `reasoning_effort`, `include_reasoning`; `reasoning` object as quoted
    in Issue A. `top_provider.max_completion_tokens: 943718`, `context_length: 1048576`.
- **Anthropic** (platform docs, fetched): adaptive thinking + `output_config.effort` on
  4.6+; manual `thinking:{type:"enabled", budget_tokens}` on older families (min 1024,
  must be < `max_tokens`; exception under interleaved thinking); thinking tokens count
  toward `max_tokens`; `display: "summarized"|"omitted"`, never raw CoT; signatures carry
  encrypted reasoning; 5.x defaults thinking on; on some 5.x models `display` defaults
  to `omitted`. Max output 128K on current models (64K on 4.5/Haiku 4.5).
- **OpenAI** (guides fetched): per-request reasoning effort (Responses `reasoning.effort`);
  Responses API can replay encrypted reasoning items; there is a `reasoning.context`
  style control (OpenRouter's equivalent `all_turns`/`current_turn`) and a separate
  "persistent reasoning" feature (GPT-6.3 Astra, 24h deadline) — not available to us.
- **DeepSeek** (web search only, no docs page fetched successfully): thinking mode;
  previous turns' CoT not concatenated into next-turn context; tool-call turns require
  `reasoning_content` back (400 otherwise); V4 thinking modes listed as
  `low/medium/high/max` in a Hermes table.
- **Local llama.cpp** b10665: alias table has `reasoning`, `reasoning-effort`,
  `reasoning-preserve` (`engine-pin.ts:131-133`). No per-model behavior verified.

## 4. What Destin was told in-session (summary of the running explanation)

- Verified: 32,000 is our OpenRouter per-step cap; 16,000 for local/unknown; reasoning
  counts in it; DeepSeek defaults to high effort; recovery skips reasoning-only cuts;
  history never includes non-OpenAI reasoning; no effort/budget control exists.
- Clarified: the model is not trained to "remember" — each request is stateless; it sees
  only what the client sends. Anthropic: within a tool loop thinking blocks must be sent
  back; across turns, keeping is per-model. DeepSeek: drops old CoT by design, requires
  it back inside tool-call turns. OpenAI/OpenRouter: replay is opt-in.
- Open decisions put to Destin (not answered yet): keep, eliminate or replace the cap;
  and what a reasoning-only truncation should do.

## 5. Needs research / verification before fixing

1. **SDK wire shape for reasoning controls.** Our OpenRouter client is
   `createOpenAICompatible` (`@ai-sdk/openai-compatible` 3.0.40, `provider-registry.ts:427-432`).
   Determine whether `providerOptions.openrouter.reasoning` (and/or
   `providerOptions.openrouter.reasoningEffort`) is forwarded to OpenRouter's wire body,
   or whether `extraBody` is required. Same question for direct providers (anthropic/
   google/openai) wrapped through the AI SDK and for the local-engine compat client.
   Also: does `@ai-sdk/openai-compatible` 3.0.40 emit `max_tokens` or
   `max_completion_tokens`? (Model row lists both; not checked in the SDK dist.)
2. **Live probe of the DeepSeek 400 risk.** A minimal multi-turn tool-call request to a
   thinking-mode model (direct DeepSeek or via OpenRouter) without reasoning replay —
   does it 400? Do not run against the live app; use a separate script.
3. **Replaying reasoning through OpenRouter** for non-OpenAI models: can
   `reasoning_details`/`reasoning` be sent back with the AI SDK message shape
   (`providerOptions.openrouter`), and what does the provider do with an unsigned text
   block? For Anthropic-via-OpenRouter, are `signature` fields preserved/needed?
4. **Local engine:** how b10665 consumes `--reasoning-effort`/`--reasoning-preserve`
   per request vs per spawn; whether a chat-template kwarg is needed; whether
   `--reasoning-preserve` affects multi-turn template rendering.
5. **Cap policy maths.** If reasoning is budgeted separately or raised per model, check
   how it interacts with `planContextBudget`'s reply reserve (`R = min(16_000, C/4)`),
   `requestPlan.replyCap`, and the compaction trigger — and with OpenRouter's upfront
   credit reservation (the original reason for the cap).
6. **Conversation Store mirror anomaly (incidental, observed, unexplained).** Store
   copies lag the live transcript by the last events in all three sessions checked:
   - `42014f41` store file is 414 bytes (header + first user message only); its mtime
     (10:36:21, turn-complete time) is before the last events in the live file
     (10:37:20) — 5 events missing, including the 43,670-char reasoning.
   - `5fa0fa7b` store copy (2,804,239 bytes, mtime 07:42:47) has 792 lines vs 794 live,
     missing the final 100,412-char thinking and the `turn-complete`.
   - `b210a0a5` store copy is missing its last `turn-complete`.
   Mirror code is `desktop/src/main/conversations/transcript-mirror.ts` (grow-only, run
   on `turn-complete` in `conversations/service.ts`). In every case the store copy is an
   exact byte prefix of the live file, cut just before the final reasoning block and
   `turn-complete`. Likely cause (not test-verified): the native host emits
   `transcript-event` to listeners synchronously (`native-session-host.ts:3517-3540`,
   step 1 "Forward NOW") and persists on an async `appendChain` (step 2), and the
   conversations service starts its `mirrorIn` copy when it sees `turn-complete`;
   the copy can read the file before the chain has flushed the open reasoning part and
   the `turn-complete` line. Store mtime vs the last `turn-complete` timestamp fits this
   (`42014f41`: store mtime 10:36:21.426, turn-complete 10:36:21.368). No later
   `turn-complete` happens to re-trigger the mirror for those sessions. Separate from
   the reasoning issue; confirm with a test before treating as a bug.
7. **Whether reasoning-only steps should also be detected for `empty_response`** — currently
   treated as empty and re-run once on orderly finish, but a `max_tokens` reasoning-only
   ends the turn (Issue B). Decide the intended behavior together with Destin.

## 6. Candidate fix directions (NOT decided — visible behavior needs Destin's approval)

- **Reasoning controls**: store per-model reasoning capability (OpenRouter's `reasoning`
  object, models.dev `reasoning_options`, direct-provider tables), expose a simple
  effort choice with a provider default, clamp to the model's offered levels, map to
  each wire (`reasoning.effort`, `reasoning.max_tokens`, Anthropic `output_config.effort`
  or `budget_tokens`, local flag), and avoid sending unsupported levels
  (Hermes/opencode pattern).
- **Cap vs reasoning**: keep the cap as a credit-reservation guard but stop it from
  acting as an accidental reasoning budget — e.g. provider/model-aware cap, an explicit
  reasoning budget that guarantees visible-output room, or removing/raising the cap for
  providers that bill produced tokens only. The "should we keep/eliminate/replace it"
  question is Destin's.
- **Reasoning memory**: persist reasoning as part of the assistant message (per
  provider policy: replay for models that accept/require it, strip for those that reject
  it), and on a reasoning-only truncation either carry the partial reasoning into a
  continuation request or summarize it into history. Note Anthropic's "must pass back in
  a tool loop" requirement and DeepSeek's echo-back requirement.
