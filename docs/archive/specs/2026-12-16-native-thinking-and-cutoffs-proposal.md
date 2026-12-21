---
title: Native engine — how models think, and how the harness should handle it (proposal)
status: superseded
date: 2026-12-18
reviews: docs/archive/investigations/2026-12-15-native-reasoning-and-truncation.md
code: youcoded @ 1c660e813 (current master, 2026-12-14)
---

# How models think, and what the harness should do about it

Nothing here is built or approved. Anything a person would notice needs Destin's yes.
Labels: **measured** (saved chats on this machine, 7,286 finished turns), **read** (code or
vendor docs), **tested** (offline, fake network), **inferred**.

Out of scope (Destin, 2026-12-18): native chats' synced copies usually miss their ending. Recorded
on card #64 for the sync/mesh rebuild; not fixed here.

## 1. Thinking has five parts

A thinking model writes private working notes, then its answer or tool call. For each provider, the harness
decides:

1. **Whether it thinks, and how hard** (effort).
2. **Whether the person can see it.**
3. **Whether the model gets its own notes back** on the next request, both between tool
   steps in one reply and on the next message.
4. **What happens when thinking uses the whole reply allowance.**
5. **How it is counted** in the context meter and costs.

## 2. What happens today, by provider

| Provider (turns measured) | Thinks? | Person sees it? | Model gets it back? | Person can steer it? |
|---|---|---|---|---|
| ChatGPT sign-in (~5,300) | Yes, at the service's default | **Never**: we do not ask for a summary (0% of turns) | **Yes**: the only one (encrypted notes) | No |
| Claude, own key (~340) | **Always** (Opus 5.5 at medium, Sonnet 5.5 at high, by default) | **Never**: Claude 5.x hides thinking unless asked for a summary, and we don't ask | **No**, though Anthropic designs these models to receive it ("preserved thinking") | No |
| Google, own key | Yes | No: we do not request thoughts | **No**; the SDK then marks the request so Google skips its check, which Google says lowers quality | No |
| OpenRouter (~800) | Usually | Yes: DeepSeek in 91–97% of turns | **No**; DeepSeek's own docs say tool chats must send it back | No |
| This computer (~300) | Usually | Yes | **No**; Qwen 3.8 and 4 templates expect to keep it by default | No |

Sources: `provider-registry.ts:488-562`, `harness-session.ts:3187` and `:4240`, `openai-continuation.ts:98`
(read); AI SDK behaviour tested offline; Anthropic, Google and DeepSeek docs (read); turn counts measured.

**Plain summary.** Every model except ChatGPT starts each step without its own earlier notes. It re-plans,
which costs time and money, and may lose track mid-task. Claude and Google are built to receive those notes;
DeepSeek and the local Qwen models are trained to. On the two providers used most, thinking is invisible:
a long pause with nothing on screen.

## 3. Review of the 2026-12-15 report

### Right
- The 32,000 / 16,000 per-step limit, which thinking counts against.
- Recovery gives up when a cut-off step contains only thinking.
- Thinking is not carried forward on OpenRouter or local models.
- There is no effort control.

### Wrong or incomplete
- **"By design for other providers" is wrong.** Claude and Google own keys drop thinking their models
  are designed to receive.
- **It never noticed invisible thinking.** It does not mention that ChatGPT and Claude never show it.
- **"High effort = 80% of the limit" does not apply here.** DeepSeek used 100%.
- **"bro?" was the turn after the second cut-off**, not its predecessor.
- **Frequency is missing.** Thinking-only cut-offs: 4 of 7,286 turns. Every thinking block above 98,000
  characters on OpenRouter was cut off; all 24 between 50,000 and 98,000 went on to act or answer.
- **It missed the local engine's built-in thinking limit.** The engine can stop thinking and force an
  answer (`thinking_budget_tokens`, read in llama.cpp b13146). We never use it.

## 4. Other thinking-related faults

| What a person experiences | Evidence | Cause |
|---|---|---|
| Minutes of thinking, then no answer; "continue" repeats it | measured, 4 | `truncation-recovery.ts` returns `stop` for thinking-only cut-offs |
| No button after a cut-off or blank reply | read | Keep going is shown only for `max_steps` |
| A helper's cut-off report is passed on as finished | read | The parent ignores the child's stop reason (`native-session-host.ts:2072`) |
| Summarising a long chat can fail on a heavy thinker | read, not seen | The 13,107-token summary limit includes thinking |
| Context meter too high after thinking | measured | It adds thinking that was never kept |
| "Empty response twice" after a "still running" notice | measured, 23 | Silence after a notice is treated as a failure |

## 5. Proposed design

### A. Carry thinking forward (largest effect on agent capability)
- Keep each model's own thinking in the conversation while the chat stays on the same model and account.
  Drop it on a model switch; the existing ChatGPT strip already handles switches.
- Generalise the existing ChatGPT path rather than building a second one.
- Order: Claude own key, then local models, OpenRouter plain-text thinking, Google own key.
- The SDK already formats each provider's thinking correctly (tested offline).
- Restore it after a restart: plain-text thinking from the saved chat; signed thinking from the private
  store, whose allowlist must be extended.
- If a connection refuses the field, remove it, retry once, and remember that for the connection.
- Not at first: Claude and Gemini through OpenRouter (our client discards their signed thinking).
- Cost: chats fill faster and need summarising sooner. Prompt caching keeps resending cheap.

### B. Never end on thinking alone
- **First cut-off:** retry once with the model's own cut-off notes as plain text, telling it to act now,
  with thinking off or at the lowest level the model allows.
- **Second failure:** keep the notes in the chat so "continue" has something to work from, and show Keep going.
- **Keep going** appears after any cut-off or blank reply.
- The parent hears when a helper was cut off.
- The context meter counts only what was kept.
- Silence after a "still running" notice is a normal quiet ending.

### C. Limits that leave room to answer
- **OpenRouter:** at least today's 32,000; up to 128,000 when the temporary credit hold stays under
  about $0.25. That is about 2 cents on DeepSeek Flash and $3.20 on Opus, so Opus stays at 32,000.
- **Local:** up to 32,000 when the window allows, and thinking stops at half so the answer always has room.
- **Summaries:** the lowest thinking level the model allows.

### D. Show the thinking that already happens
- Ask Claude for its readable summary and ChatGPT for its reasoning summary, so the long pause shows progress.
- Visible change: these chats start showing a thinking bubble they never had. Needs Destin's yes.

### E. A Thinking choice per chat
- Auto (today's behaviour), plus only the levels the model supports; hidden when there are none.
- In OpenRouter's model list, 366 models describe thinking; 153 cannot turn it off.
- Stored like the per-chat context size. Needs a drawn design, including the phone.

## 6. Rejected
- **Removing the limit:** OpenRouter holds credit up front and may refuse low balances; local runaways.
- **Only raising the limit:** a longer think can still end in nothing.
- **Only saying "be brief":** thinking stays on and burns the limit again.
- **A pure money limit:** cuts Opus from 32,000 to about 10,000.
- **Separate code per model:** use the model list's facts and one small exceptions table.

## 7. Prove before shipping
1. **A, free:** the same multi-step task on a local model with and without carried-forward thinking.
   Compare success, steps, time and re-planning. Needs an isolated engine; ask before using the GPU while
   the live app's engine is loaded.
2. **A, paid (pennies):** the same on DeepSeek via OpenRouter and on Claude.
3. **B:** replay the actual South Park request. Does the notes-plus-thinking-off retry produce working code?
4. **C:** confirm "low" and "none" really shorten DeepSeek's thinking through OpenRouter.
5. Stop and Retry still behave at every new branch.

## 8. Not checked
- Real provider acceptance of replayed thinking.
- Android.
- ChatGPT's default level.
- Whether Claude rejects history from which thinking was dropped. It works today because we send none.
