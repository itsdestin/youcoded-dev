---
title: Native engine — every reply ends in something usable (proposal)
status: draft
date: 2026-12-16
reviews: docs/active/investigations/2026-12-15-native-reasoning-and-truncation.md
code: youcoded @ 1c660e813 (current master, 2026-12-14)
---

# Every reply ends in something usable

Nothing here is built or approved. Anything a person would notice needs Destin's yes.
Labels: **measured** (saved chats on this machine), **read** (code or vendor docs),
**tested** (offline, fake network), **inferred**.

## 1. Review of the 2026-12-15 report

### Right
- The per-step limit is 32,000 tokens on OpenRouter and 16,000 locally, and thinking counts against it.
- Recovery deliberately gives up when a cut-off step contains only thinking.
- That thinking never goes back to the model, so "continue?" starts over.
- The native engine has no thinking control.
- The cited files are essentially unchanged on current master, though the report read a checkout 583 commits old, so many line numbers are off.

### Wrong or misleading
- **The saved-copy problem is not incidental.** It reported 3 chats. **Measured:** 411 of 442 native
  chats have a synced copy missing their ending, usually the final answer. Claude Code: 3 of 1,454.
- **Lost thinking is not "by design for others".** It is also dropped on personal Anthropic, Google and OpenAI
  keys. Only ChatGPT sign-in keeps it (read: `provider-registry.ts:562`, `harness-session.ts:4240`).
- **"High effort = 80% of the limit" does not hold here.** This DeepSeek model used 100% of it.
- **"bro?" was the turn after the second cut-off**, not its predecessor.

### Missing
- **Frequency (measured).** 4 of 7,286 finished turns ended as thinking only. All 3 thinking blocks above
  98,000 characters were cut off on OpenRouter; the other 24 above 50,000 went on to act, answer or be stopped.
- No Keep going button after a cut-off; blank replies after background notices; helpers hiding cut-offs;
  the context meter overcounting; summaries sharing the same weakness.
- The local engine already has a built-in thinking limit that forces an answer. We never use it.

## 2. Faults, by harm

| # | What a person experiences | Evidence | Cause |
|---|---|---|---|
| 1 | Open a chat on another device and the last answer is missing | measured, 411/442 | Copy starts at `turn-complete` (`conversations/service.ts:436`), before the host writes the last lines (`native-session-host.ts:3537-3543`). The catch-up sweep covers Claude Code only. A live handoff waits and copies again |
| 2 | Minutes of thinking, then no answer; "continue" repeats it | measured, 4 | `truncation-recovery.ts` returns `stop` |
| 3 | No button after a cut-off or blank reply | read | Keep going is shown only for `max_steps` |
| 4 | "Empty response twice" when the assistant had nothing to add to a "still running" notice | measured, 23 | `native-session-host.ts` `deliverNotice` runs a turn; silence counts as failure and is retried |
| 5 | A helper's cut-off report is passed on as finished | read | Parent ignores the child's `stopReason` (`native-session-host.ts:2072`) |
| 6 | The model re-plans between tool steps; possibly slower and weaker work | drop tested, effect inferred | Thinking omitted from history |
| 7 | Summarizing a long chat can fail on a heavy thinker | read, not seen | Summary limit of 13,107 tokens includes thinking |
| 8 | Context meter too high after thinking | measured | Meter counts input + output, including discarded thinking |
| 9 | A custom DeepSeek connection may be refused during tool use | vendor docs, untested | DeepSeek says tool chats must send thinking back |

## 3. The best version

One rule: **a reply ends with an answer, an action, or a plain explanation with a working button.**

### Step 0 — Save the whole chat (separate bug, do first)
- Start the copy after the engine confirms its last line is written.
- Extend the catch-up sweep to native chats, repairing existing short copies once.
- Side effect: one larger sync the first time. Grow-only copying stays, so nothing is shortened.

### Step 1 — Never end on thinking alone
- On a thinking-only cut-off, retry **once** automatically. Give the model its own cut-off notes as ordinary
  text, tell it to act now, and turn thinking off (or to the lowest level the model allows).
- If that also fails, keep the notes in the chat so "continue" has something to continue, and show Keep going.
- Show Keep going after any cut-off or blank reply.
- Treat silence after a "still running" notice as a normal quiet ending, with no retry.
  Do not make these notices silent: 239 of 303 led to a normal completed turn with a useful reply or action.
- Tell the parent when a helper was cut off. Count only kept output in the meter.

### Step 2 — Sensible limits
- **OpenRouter:** keep at least today's 32,000; allow up to 128,000 when the temporary credit hold stays under
  about $0.25. At catalog prices, 128,000 holds about 2 cents on DeepSeek Flash and $3.20 on Opus, so
  Opus stays at 32,000.
- **Local:** up to 32,000 when the window has room, with thinking stopped halfway so an answer always has
  space. Uses `thinking_budget_tokens` (read in pinned llama.cpp b13146). Needs a template with thinking tags.
- **Own keys, ChatGPT, custom connections:** unchanged.
- **Summaries:** lowest thinking level the model allows.

### Step 3 — Carry thinking forward
- Keep the model's own thinking while the chat stays on the same model and account; drop it on a switch.
- Generalize the existing ChatGPT path rather than adding a second system.
- Start with personal Anthropic/Google/OpenAI keys, OpenRouter plain-text thinking, and local models.
- If a connection refuses the extra field, remove it, retry, and remember that for the connection.
- After restart, plain-text thinking can be restored from the saved chat. Signed thinking needs the private store extended.
- Not covered at first: Claude and Gemini through OpenRouter. Our client discards their signed thinking.
- Cost: chats fill faster and need summarizing sooner. Measure before shipping.

### Step 4 — A Thinking choice per chat
- Auto (today's behavior), plus only the levels the model supports. Hidden when there are none.
- In OpenRouter's list, 366 models describe thinking; 153 cannot turn it off.
- Store it like the per-chat context size. Needs a drawn design, including phone, before building.

## 4. Rejected
- **Remove the limit:** OpenRouter may hold a large sum and refuse low-balance accounts; a looping local model could run for hours.
- **Only raise the limit:** helps this chat, but a longer think still ends in nothing.
- **Only say "be brief":** thinking stays on and can burn the limit again.
- **A pure money-based limit:** would cut Opus from 32,000 to about 10,000.
- **Separate code per model:** use the model list's facts and one small exceptions table.

## 5. Prove before shipping
1. Replay the failed request with and without the cut-off notes. No other app we read feeds notes back, so this is our least proven idea.
2. Confirm "off" and "low" really shorten thinking for DeepSeek through OpenRouter.
3. Confirm the local thinking limit on Qwen and Gemma in an isolated engine.
4. Compare step 3 on and off: success, time, cost, and context used.
5. Check that a failed retry stops after one attempt, and that Stop works throughout.

Items 1, 2 and 4 make paid calls and need Destin's OK.

## 6. Not checked
Real provider acceptance, Android behavior, the local slowdown from dropped thinking, and ChatGPT's default level.
