# opencode research notes (read-only; repo at /tmp/claude-1000/s/341013668293/scratchpad/ref/opencode)

Paths below are relative to `packages/`. "READ" = I read the lines. "INFERRED" = my reading of intent.

## Architecture finding
Current master is a rewrite: `packages/ai` (`@opencode/ai`) is a bespoke Effect-based provider client
(protocols/*.ts), NOT Vercel AI SDK. `core/src/aisdk*.ts` is only a bridge for third-party AI SDK providers.
There is no `provider/transform.ts` any more; the equivalent is `core/src/variant.ts` (request-side) and
`core/src/session/runner/to-llm-message.ts` + `ai/src/protocols/*` (replay side). Effect is pervasive.

## 1. Effort / variants
- Vocabulary: `ai/src/schema/options.ts:321` `["none","minimal","low","medium","high","xhigh","max"]` (open string).
- A "variant" = `{id, settings?, body?, headers?}` overlay merged onto the model request (`core/src/model-resolver.ts:178-205`).
  Variants are computed per model at catalog load from models.dev `capabilities.reasoning`
  (`core/src/models-dev.ts:871-878`, `variant.ts:15-42`). Support kinds: `effort{values}`, `toggle`, `budget_tokens{min,max}`.
- Dispatch table by (provider:api) in `variant.ts:593-635`; one small function per dialect:
  - Anthropic (`variant.ts:334-357`): adaptive `{type:"adaptive",display:"summarized"}` (line 46) + `effort` setting;
    efforts default low/medium/high/xhigh/max (4.6 lacks xhigh); Claude 3.7 / <4.6 (except Opus 4.5) -> manual budget
    (`manualThinking`: min(16000, output-1), >=1024); `none` -> `thinking:{type:"disabled"}`; Fable/Mythos families can't be disabled.
  - OpenAI Responses (`:119-126`): `reasoningEffort`, `reasoningSummary:"auto"`, `include:["reasoning.encrypted_content"]`;
    default values none/minimal/low/medium/high/xhigh. OpenAI Chat (`:107`): `reasoningEffort` only.
  - Gemini (`:406-422`): `thinkingConfig:{includeThoughts:true, thinkingLevel}`; toggle = budget 0 / -1; budget models = `thinkingBudget`.
  - OpenRouter (`:424-433`): `reasoning:{effort}` / `{enabled}` / `{max_tokens}`.
  - DeepSeek (`:165-176`): `reasoning_effort` + body `thinking:{type}`; values low/high/max.
  - openai-compatible (`:268`): plain `reasoningEffort`; NVIDIA etc. use `chat_template_kwargs` (`:178-213`) - the closest to a local llama.cpp pattern (`enable_thinking`/`thinking` template flags, `templateToggle` `:69`).
- Budget variants: `budgets()` `:71-81` makes only `high` (= max(min, half of max)) and `max`.
- Default: models.dev `reasoning.default` -> `experimental.defaultVariant` only if that variant exists (`models-dev.ts:796-801`). Otherwise provider default (no variant = "default").
- UI/config: variant addressed as `provider/model#variant` (`core/src/model.ts:108-133`); TUI keybind `variant.cycle` ctrl+t (`tui/src/config/keybind.ts:180`); config accepts custom variants per model (`core/src/config/integration.ts:171`).
- Cache-aware effort change: mid-conversation effort changes lower to a `Message.effort` marker on protocols that support per-message updates, else stripped, so the top-level setting does not change and bust the prompt cache (`ai/src/effort-updates.ts:1-30`, `to-llm-message.ts:341-350`).
- Cheap tasks (titles) pick the lowest of none/minimal/low (`core/src/session/context.ts:334-346`).

## 2. Reasoning replay
- Reasoning is stored as parts with a provider-keyed `native` blob (signature, redactedData, reasoningField, reasoningDetails, encrypted).
- `to-llm-message.ts:243-331` (READ):
  - `canReplay = sameModel && sameCredential` (:249-252). Signatures/encrypted items replay only to the producing model+account.
  - After a model/provider switch: reasoning text kept WITHOUT native metadata (:302-303); empty ones dropped. Destination adapter decides what to do with plain text.
  - Cut-off message (error or no finish): reasoning is dropped unless something real (tool call or non-blank text) follows it (:263-294); last block's native state not replayed (:282); unrun tool calls dropped.
  - Meaningful filter (:319-323): reasoning kept only if non-empty text or non-empty native.
  - Compaction: completed checkpoint becomes a user message `<conversation-checkpoint>` (:401-438); older reasoning is gone with the history before it. Native (provider-side) windows replay only if target can.
- Anthropic (`ai/src/protocols/anthropic-messages.ts:833-848`): signed thinking -> `thinking{signature}`; redacted -> `redacted_thinking{data}`; unsigned text sent with `signature:""` only if the route accepts it (`requireThinkingSignature` :658-663). Always sends beta `interleaved-thinking-2025-05-14` (:1543-1546). Signatures streamed via signature_delta, concatenated (:1254-1265). Adds `block_binding: drop_block` where supported (:918-928).
- Self-healing: server error text matching a thinking-signature pattern -> `AIError.InvalidReasoning` (`provider-error.ts:290`); step returns `RequireSignature` outcome (`runner/step.ts:285-296`), `ThinkingSignature` service remembers per route/baseURL (`session/thinking-signature.ts`, whole file 41 lines), retry drops unsigned thinking.
- OpenAI-compatible Chat (`ai/src/protocols/openai-chat.ts:504-600`): per-model `compatibility.reasoningField` (`reasoning_content` for Moonshot, Alibaba, DeepInfra, Cohere; `reasoning` for Cerebras: `ai/src/providers/*.ts`). Replays `reasoning_details` (OpenRouter shape with id/format/signature) unmodified except Kimi's stream-only `index`; Kimi always gets `reasoning_content` too; `reasoning_opaque` re-sent per tool call. Models.dev `interleaved` (bool | string | {field}) -> compatibility (`core/src/models-dev/v1.ts:48,125`, `core/src/modal/models.ts:106`).
- Bedrock: reasoningText+signature or redactedContent; unsigned skipped (`bedrock-converse.ts:361-367`).
- Restart: all of this is built from the persisted message store each request (`model-request.ts:122-134`), so restart = same path.

## 3. Visibility
- READ: Responses variants request `reasoningSummary:"auto"` (`variant.ts:119-121`); Gemini `includeThoughts:true`; Gemini interactions `thinkingSummaries:"auto"`; Anthropic adaptive `display:"summarized"` (`variant.ts:46`). Summaries are therefore requested whenever any effort variant is selected.
- TUI: `tui/src/routes/session/message-parts.tsx:51-110` ReasoningPart; `thinking` show/hide mode (`tui/src/context/thinking.ts`, `tui/src/config/index.tsx:165,213`); parses OpenAI's leading `**Title**` block into a header (`thinking.ts:6-14`); encrypted-only shows "Encrypted thinking" (`core/src/session/context-usage.ts:528`).

## 4. Output limit
- `core/src/session/model-request.ts:61-72,106-114` (READ): `OUTPUT_TOKEN_FALLBACK=32_000` (catalog has none), `OUTPUT_TOKEN_MAX=256_000`; request = min(catalog output limit, 256k); then clamped to remaining window: `floor(context*(1-0.01)) - measured - ceil(estimated*1.15)`, floor 1024. Applied only to primary (:506) and compaction (:508) requests; titles keep provider default "because their reasoning is hard to budget" (:496).
- No separate reasoning allowance: reasoning shares max_tokens. Budget variants are capped below output (budgets() uses output-1), and Anthropic/OpenRouter budgets are shrunk to <= maxTokens/2 (`ai/src/protocols/shared.ts:241-242` `fitThinkingBudget`; anthropic `fitThinking` :930-936; OpenRouter `providers/openrouter.ts:136-140`). Anthropic default max 32_000 (`anthropic-messages.ts:40`).
- Effect: default cap is the model's full output limit, so reasoning rarely exhausts it; the safety net is the length-recovery below.

## 5. Stop handling
- Finish "length": no tool calls are executed (`ai/src/loop.ts:27`), step outcome `OutputLimit` (`runner/step.ts:432`). Runner (`session/runner/llm.ts:480-510`): injects a synthetic user message (:51-52) "Your last response hit the output token limit (stop reason: length). Do not apologize, recap, or repeat yourself. Break the remaining work into smaller pieces." and continues; if the last 3 messages are all assistant finish=length -> fail "Response still truncated after two output token limit continuations".
- Reasoning-only cut-off: not special-cased; handled by the above (length) + the replay filter dropping a cut reasoning block with nothing after it (INFERRED that the nudge covers it).
- Stream failure mid-turn: retried from the ran-tool prefix (`to-llm-message.ts:253-262`); `recoverContinuation`/`RecoverFull` outcomes.
- ContentFilter is its own error class, never retried (`model-retry.ts:120`).
- Doom-loop: NOT found in current core. Only a `doom_loop` permission key survives in legacy config (`core/src/v1/config/permission.ts:27`). Do not assume a detector exists.

## 6. Errors/retries
- `ai/src/provider-error.ts` (339 lines, READ 80-125, 255-300): classifies by status, codes and text into MediaLimit, PayloadTooLarge, ContextOverflow, InvalidReasoning, ContentFilter, QuotaExceeded, RateLimit, Auth, Server...; large regex list of overflow phrases per provider with exclusions for rate-limit lookalikes ("too many tokens, please wait", Cerebras 429, Cohere max_tokens). 429 is never overflow.
- `core/src/model-retry.ts` (145 lines): exponential 2s, cap 10s per gap, 10 retries, jittered; honors retry-after up to 15 min; separate unreachable-network schedule (ENOTFOUND, EAI_AGAIN, ENETUNREACH...) up to 1 hour, cap 30s; timeouts max 3; certificate failures never retried; one-shot calls retry only if provider clearly did not run them (429, 503/529, not-sent), honoring `x-should-retry`.
- Overflow: step returns, runner calls `compaction.compact({reason:"overflow"})` once (`llm.ts:426-432`, flag `recoverOverflow` reset on Compacted :512); retries shrink target 0.85/0.7/0.5/0.35 of rejected size (`compaction.ts:154`). Media-limit and signature rejections have their own one-shot recoveries (`llm.ts:433-449`).

## 7. Metrics
- `core/src/session/usage.ts` (98 lines, READ): `tokens()` = {input: nonCachedInput, output: outputTokens - reasoningTokens ("visible"), reasoning, cache:{read,write}} (`ai/src/schema/events.ts:129`). Cost: tier by context size; `(input*in + (output+reasoning)*out + cacheRead*r + cacheWrite*w)/1e6`; provider-reported cost beats catalog (even zero). `contextSizedTokens` rescales when provider reports a context size differing from billed prompt. `add()` sums for session totals.
- Context used (decision figure) `compaction.ts:1349`: last assistant step's input + cache.read + cache.write + output + reasoning, plus estimated tokens for later messages. So reasoning IS counted, on the assumption it is replayed; comment at `compaction.ts:650` and `context-usage.ts:596` admits some providers drop old reasoning server-side and this overstates. User-facing breakdown: `context-usage.ts` (1033 lines) buckets with per-part reasoning attribution (:502-532).

## 8. Context management
- Trigger (`compaction.ts:156-162, 1359-1367`): ceiling = window - max(15% of window, 16k when window >= 32k) (or user `buffer` tokens/percent); `due()` :596-605 compares measured+estimated to ceiling; never when window unknown. Background precompute starts 60k tokens before ceiling if prompt cache still warm (:177-185, 5 min lifetime) so swap-in is instant. Max 2 failed background attempts.
- Pruning: no separate prune pass. Tool output is truncated at write time to line/byte limits with full text saved to a file (`core/src/tool-output.ts:101-140`); summary transcripts clip tool outputs/inputs to 2000 chars head+tail in 4 escalating levels (`compaction.ts:165-170`). Reasoning is not pruned separately; it vanishes when history before the checkpoint is summarized, and compaction transcript estimate leaves out reasoning (`compaction.ts:879` comment).
- Summary prompt: structured Markdown template (Objective, Requirements, Decisions, Work State Completed/Active/Blocked, Next Move, Relevant Files max 15, Important Context) + rules (`compaction.ts:216-278`); update variant merges new history into existing checkpoint; re-prompts once (NUDGE :257) if template headings missing. Result is wrapped in `<conversation-checkpoint>` user message.

## 9. Model capability source
- models.dev v2: `capabilities.reasoning {supported, toggle, effort[], budget{min,max}, default{type,value}}`, `limit{context,input,output}`, `cost[]` with context tiers and cache read/write, `modalities`, `capabilities.tools/temperature`, `interleaved` (v1) (`schema/src/config/provider.ts:61-72`, `core/src/models-dev.ts:796-880`, `core/src/models-dev/v1.ts`). Overrides: per-provider/model config including custom `variants`, `limit`, `cost`, `reasoning` (`config/integration.ts`, `normalize.ts`). Discovery formats openai/openrouter/litellm.
- Input limit: `inputWindow = min(limit.input, limit.context)` (`compaction.ts:1381`).

## 10. Reuse
- Not drop-in: `@opencode/ai` is Effect-based, own HTTP protocols, no AI SDK. `core` depends on Effect, drizzle/sqlite, plugin hooks. AI SDK packages appear only as `@ai-sdk/provider 3.0.19`, `@ai-sdk/openai-compatible 2.0.41` (core/package.json) - our v7 is newer, no direct compatibility.
- Port as pure logic (no Effect inside): `variant.ts` mapping (659 lines, mostly data; swap Overlay for AI SDK `providerOptions`), `usage.ts` (98), `fitThinkingBudget` (2 lines), `outputLimit` (9 lines), `isContextOverflowMessage` + exclusion regexes (`provider-error.ts:~20-125`), retry schedule numbers (`model-retry.ts`), replay rules (`to-llm-message.ts:243-331`) as the spec for a reasoning-replay filter, summary template/prompt (`compaction.ts:216-278`), thinking summary title parser (`tui/src/context/thinking.ts`).
- Heavy/skip: compaction.ts (1475 lines, DB/background/native-window coupled), context-usage.ts (1033), media-limit, model-request.ts hooks plumbing.

## Copy these 5 (ranked)
1. Replay rules in `to-llm-message.ts:243-331` plus provider-keyed `native` blob: same model+credential gets signatures/encrypted verbatim; other model gets plain text; cut-off reasoning with nothing after it is dropped; empty parts dropped. Fixes "reasoning dropped for all but ChatGPT".
2. Variant table (`variant.ts`): level vocabulary, per-dialect spellings (Anthropic adaptive+effort/budget, OpenAI effort+summary auto+encrypted include, Gemini thinkingConfig, OpenRouter reasoning object, chat_template_kwargs for local), driven by models.dev capabilities. Gives effort control AND summaries (visibility) in one place.
3. Length recovery (`llm.ts:480-510`, `loop.ts:27`): do not run calls on truncated step, inject nudge message, cap 2 continuations; combine with `outputLimit` clamp to remaining window and `fitThinkingBudget` (<= half of max_tokens).
4. `usage.ts`: output = total - reasoning, cost uses output+reasoning rate, provider cost wins; session totals via `add`. (Decide ourselves whether reasoning counts in context meter; see below.)
5. Error classification + retry policy (`provider-error.ts` overflow patterns/exclusions, `model-retry.ts` schedule, InvalidReasoning -> retry without unsigned thinking, overflow -> compact once).

## Don't copy
- The Effect runtime/layers/plugin-hook scaffolding: wrong dependency model for us.
- Context meter that adds reasoning unconditionally (`compaction.ts:1349`): their own comments admit it overcounts when providers drop old reasoning; count reasoning only for what we actually replay.
- Whole compaction engine (background precompute, native windows, DB state): too coupled; copy only trigger formula, shrink steps, prompt template.
- Doom-loop: nothing real to copy.
- Their default of using the model's full output limit (up to 256k) with no reasoning allowance: fine for them because of recovery; keep our own caps but add the clamp + recovery.
- Budget variants limited to high/max only; fine to be richer.
