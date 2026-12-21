---
title: Native harness — reasoning, limits, recovery and metrics, built from opencode / pi / Hermes (plan)
status: shipped
date: 2026-12-18
supersedes: docs/archive/specs/2026-12-16-native-thinking-and-cutoffs-proposal.md
research: docs/archive/specs/2026-12-18-reasoning-research/ (opencode.md, pi.md, hermes.md, youcoded.md)
code: youcoded @ 1c660e813; opencode b6dcf93f, pi-mono fae6210, hermes-agent a16b96b1 (all 2026-12-18, all MIT)
---

# Native harness: reasoning, limits, recovery and metrics

Approved by Destin 2026-12-18 (deck `docs/archive/design/2026-12-18-native-reasoning/`). Decisions below override the body.
Sources are cited by file in the research notes. "Agree" means two or more of the three harnesses do the
same thing.

## Decisions (Destin, 2026-12-18)
- Build all pieces together, parallelised.
- Thinking summaries shown for ChatGPT and Claude (folded bubble, like others).
- Default effort = Auto (send nothing). Per-chat effort control = the Claude Code picker's Effort row reused for every chat; only supported levels; "Off" only where the model can turn thinking off; remembered per chat; new chats Auto.
- Helpers (titles, compaction summaries) run at the lowest level the model allows.
- OpenRouter cap = model maximum + Hermes 402 "can only afford N" retry (no 32k ceiling).
- Local: thinking budget = half the cap, cap up to 32k when the window allows.
- Status bar shows provider-reported cost when present.
- **Thinking-only cut-off: continue WITH the earlier thinking** where it is plain text (DeepSeek, OpenRouter text reasoning, local, custom). Claude/ChatGPT (signed/encrypted, cut-off blocks unreplayable) use Hermes's thinking-off + boosted-cap retry. If that also fails: plain message + Keep going.
- Keep going after max_tokens and empty_response too.
- Doom loops: steer note at 3rd repeat; cycles up to 4 caught. Retry cost guard as Hermes.
- Keep thinking in history: build with a setting (Settings → Assistant), default on once tests show no harm; drop on model switch.
- Tests: up to $1 OpenRouter; ask before each local-GPU test.

## 0. Decision: port, don't depend
- **pi-ai** replaces the AI SDK rather than plugging into it, and brings the AWS and Google SDKs plus heavy churn.
- **opencode** is a rewrite on Effect with its own provider client; its AI SDK pieces are three major versions behind ours.
- **Hermes** is Python.

So we keep the AI SDK and port their *policies*: mostly tables and short pure functions. One exception is a real
dependency: **`@openrouter/ai-sdk-provider` 3.1.0** (Apache-2.0, peer `ai ^7`, matches ours). It reads and
replays OpenRouter `reasoning_details` with signatures. Our generic `createOpenAICompatible` client cannot, so
Claude and Gemini thinking through OpenRouter are lost today.

## 1. The reasoning layer (new, one place)
One module (`harness/reasoning/`) answers four questions per request, from model facts plus one small exceptions
table: **what to send**, **what to show**, **what to keep**, **how to count**. Today these answers are spread
across `harness-session.ts`, `openai-continuation.ts` and `accepted-history-store.ts`, and they are
ChatGPT-only. Request options go in the existing `wrapLanguageModel` middleware slot, which `prompt-cache.ts`
and `chatgpt-model.ts` already use.

### 1a. Model facts: keep what we already download
| Fact | Source | Copied from |
|---|---|---|
| Levels the model supports, default level, whether thinking can be off | OpenRouter `reasoning.supported_efforts/default_effort/mandatory`; models.dev `reasoning_options`; ChatGPT `supported_reasoning_levels` | pi `thinkingLevelMap` (level → wire value, `null` = unsupported); opencode `variant.ts` |
| Which history field the model reads (`reasoning_content` / `reasoning` / `reasoning_details`) | models.dev `interleaved` | opencode `reasoningField`, Hermes carrier table |
| Tiered prices | models.dev, OpenRouter | pi `calculateCost`, opencode `usage.ts` |
| Custom/local quirks: thinking format, budget field name | URL detection plus a user override | pi `compat.thinkingFormat`, `thinkingTokenBudgetField` (`thinking_budget_tokens` for llama.cpp) |

Today we keep a single "reasons: yes/no" flag, and nothing reads it.

### 1b. Effort (agree: all three)
- **Levels:** off, minimal, low, medium, high, xhigh, max.
- **Clamp an unsupported level:** to the nearest *weaker* level, never to "off" (Hermes: a clamp never raises cost).
- **Auto** = send nothing and let the provider default apply. Today's behaviour, so no surprise cost.
- **Wire mapping per provider** (pi, opencode and Hermes agree):

| Provider | What we send |
|---|---|
| Anthropic 4.6+ | `thinking:{type:"adaptive", display:"summarized"}` + `output_config.effort`. "Off" is omitted on Opus 5.5 and Fable, and is `between_tools` on Sonnet 5.5 (Hermes table) |
| OpenAI / ChatGPT | `reasoningEffort` + `reasoningSummary:"auto"` (+ encrypted content, already sent for ChatGPT) |
| Google | `thinkingConfig{includeThoughts:true, thinkingLevel \| thinkingBudget}` |
| OpenRouter | `reasoning:{effort}`; "off" = `effort:"none"` where allowed. No `reasoning` field for mandatory-thinking Claude, which returns 400 on tool turns (Hermes) |
| DeepSeek / custom | `reasoning_effort` + `thinking:{type}` (pi, opencode) |
| Local llama.cpp | `thinking_budget_tokens` + `reasoning_budget_message`, or `chat_template_kwargs.enable_thinking` (pi, opencode; budget verified in b13146) |

- **Rejected level:** read the supported levels from the error and retry once at the nearest one (Hermes).
- **Effort change mid-chat:** later. opencode sends a marker message so the prompt cache survives.

### 1c. Show thinking that already happens (agree: all three)
Request summaries: Anthropic `display:"summarized"`, OpenAI `summary:"auto"`, Google `includeThoughts`.
Today ChatGPT and Claude chats (about 5,600 of 7,286 measured turns) never show any thinking.
- Only-encrypted reasoning shows as a "thinking" placeholder with no text (pi, opencode).
- **Visible change:** a thinking bubble appears in these chats.

### 1d. Keep thinking in history (agree; the largest agent-quality fix)
Rules, ported from pi `transform-messages.ts` and opencode `to-llm-message.ts`:
1. Keep each step's own reasoning, signatures and encrypted content when the next request goes to the **same
   provider + model + account**. This generalises the ChatGPT path that already exists.
2. On a switch, drop the provider-private data; drop the text too (pi, Hermes). opencode keeps the text, but
   another model reading foreign notes as its own is a risk, and dropping matches our ChatGPT strip.
3. Drop empty unsigned blocks. Keep signed or redacted ones even when empty (pi).
4. Drop reasoning from a cut-off or failed step unless a complete tool call or real text follows it (opencode, pi).
5. Use the field each model reads; DeepSeek and Kimi get `" "` when empty (Hermes).
6. **Self-heal:** a "bad signature" or "field not allowed" refusal retries once without the offending blocks, and
   the app remembers that for the route (opencode `thinking-signature.ts`, Hermes fingerprints).
7. **Restart:** plain-text reasoning rebuilds from the saved chat. Signatures need the private store's
   allowlist widened from `openai` only to `anthropic`, `google` and `openrouter`.
8. **Summaries** leave thinking out of the summariser's input (pi).

The SDK already serialises each provider's reasoning correctly (tested offline). The missing parts are keeping
it and routing OpenRouter through the official plug-in.

## 2. Output limits that leave room to answer
- **Today:** a fixed 32k on OpenRouter and 16k locally, plus a fixed 16k reply reserve that can shrink a
  128k cap to about 16k late in a chat.
- **Port:**
  - **Cap** = catalog maximum, clamped to the room left in the window (opencode `outputLimit`; pi
    `clampMaxTokensToContext`).
  - **Reasoning room:** an explicit thinking budget never takes more than half the cap (opencode), and always
    leaves at least 1,024 for the answer (pi). Local models send that budget, so the engine stops thinking and
    answers.
  - **OpenRouter credit hold:** replace the fixed 32k with Hermes's "402: can only afford N" retry. Retry once at
    N; a second 402 is a real out-of-credit error. Optionally keep a ceiling for expensive models; decide after
    measuring.
  - **"max_tokens too large":** retry with the available amount (Hermes).
  - **Reply reserve** in `planContextBudget` = the cap actually planned, not a fixed 16k.

## 3. When a reply goes wrong
Hermes is the only harness that handles thinking-only cut-offs. Port its order (`turn_truncation.py`):
1. **Thinking-only cut-off:** retry once with thinking **off** and a **boosted cap**
   (`boosted_output_cap = min(max(base·2ⁿ, cap), max(32768, 2·cap))`, never above the model maximum). If that
   fails, end with a plain message: "the model spent its whole allowance thinking; try a lower thinking level".
   Show Keep going.
2. **Text cut-off:** "continue" nudges, at most 2 (today's), keeping the notes.
3. **Cut-off tool call:** run no calls from that step (opencode, pi). Tell the model and boost the cap once.
4. **Empty reply:** use the reminder "you thought but didn't answer — answer now" before a plain retry. Two
   zero-output empties in a row stop at once (Hermes cost guard).
5. **Repeated tool calls:** at the 3rd identical call add a steering note inside the tool result instead of
   ending the turn. Also catch cycles of up to 4 alternating calls (Hermes `tool_guardrails.py`). Today an
   identical call kills the turn and alternating loops pass unnoticed.

My earlier idea of feeding cut-off notes back as text is dropped: no harness does it. Rule 4 in §1d covers the
honest version.

Also, independent of the harness logic:
- Show Keep going after `max_tokens` and `empty_response`, not only `max_steps`.
- Tell the parent when a helper was cut off.
- Treat silence after a "still running" notice as a normal quiet ending.

## 4. Errors and retries
- **Overflow detection:** port pi `overflow.ts`. It is pure: about 28 provider-labelled patterns, rate-limit
  text excluded, and silent overflow detected from usage. Ours matches a few patterns only.
- **Retries:** use the status code first and patterns second (pi's own caveat). Honour `Retry-After`. Turn off the
  SDK's hidden 2 retries so our ladder is the only one (Hermes; we currently stack both). Count failed attempts'
  usage in the turn total.

## 5. Honest numbers
- **Usage:** add `reasoning` as a subset of output (pi, opencode, Hermes).
- **Context meter:** the last request's real prompt tokens plus an estimate for anything added since (all
  three). Count reasoning only when it will be replayed (Hermes; opencode's own comments admit their meter
  overcounts).
- **Cost:** show the provider-reported cost when present (opencode). We already capture OpenRouter's and only
  log it. Add tiered prices.
- **Speed:** measure output speed separately from thinking, or label it.

## 6. Context management (small ports only)
- **Trigger:** window − max(15% of window, 16k) (opencode, pi). Replaces 16k plus the summary allowance.
- **Summary prompt:** opencode's structured template (Objective, Requirements, Decisions, Work state, Next move,
  Relevant files, Important context), re-asked once if the headings are missing.
- **Summaries run at the lowest thinking level the model allows**, so thinking cannot empty them.

## 7. Build order
| # | Piece | Visible? | Size (inferred) |
|---|---|---|---|
| 1 | Model facts kept (§1a) + usage `reasoning` + honest meter and cost (§5) | Meter and cost change | small |
| 2 | Recovery order (§3) + Keep going + helper cause | Yes: new endings and button | small–medium |
| 3 | Limits (§2) + 402/too-large retries | Longer replies possible | small |
| 4 | Reasoning layer: send + show (§1b default Auto, §1c) | Yes: thinking bubbles | medium |
| 5 | Keep thinking in history (§1d) + OpenRouter plug-in | Better multi-step work (to be measured) | medium–large |
| 6 | Thinking choice per chat (UI) | Yes: needs drawn designs | medium |
| 7 | Overflow patterns, retry cleanup, summary prompt (§4, §6) | Mostly invisible | small |

## 8. Prove before shipping
1. **§1d, free:** a local model doing the same multi-step task with and without kept thinking. Compare success,
   steps, time and re-planning. Needs an isolated engine; ask before using the GPU while the live app's engine is
   loaded.
2. **§1d, paid (pennies):** the same on DeepSeek via OpenRouter and on Claude.
3. **§3:** replay the South Park request. Does the thinking-off boosted retry produce working code?
4. **§2:** confirm the OpenRouter 402 wording and the "can only afford N" retry on a low-balance key.
5. **Each piece:** Stop and Retry behave at every new branch, plus a pinning test per rule.

## 9. Not checked
- Live provider acceptance of replayed reasoning.
- Android parity.
- ChatGPT's default level.
- The exact OpenRouter plug-in migration cost (our cost, cache-write and served-by extractors must move to it).
