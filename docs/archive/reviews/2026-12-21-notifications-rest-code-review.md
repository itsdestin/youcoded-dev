# Code review: notifications, the rest (card #232)

Reviewed: `youcoded` `origin/master...bb9fca854` (includes the "born seen" and `describeWait` changes).
Verify: no `verify.sh` result was given to the reviewer (the builder's run was in progress), so none is quoted.
Run by the reviewer: a throwaway probe outside the repo driving `SessionRecords` + `ReplyAttention` + `resolveProfile` (marked "probe" below). No source changed.

## Findings

- F1 accepted — desktop/src/main/harness/capability-profile.ts:555-590 — The return for a KNOWN local-engine model omits `runsHere`, so recognised models on this computer (e.g. Qwen 3.6 35B) get NotifyUser and the instruction to use it, against promise 4 — probe: `runsHere` is `undefined` for `qwen3.6-35b-a3b`, `true` for an unknown id; `harness-session.ts:1844` and `native-session-host.ts:3107` test only `!runsHere`.
  - fixed, with a test that fails without the fix
- F2 accepted — desktop/src/renderer/hooks/useAttentionSound.ts:35-37 — A reply parked on Retry/Stop (`stalled`) turns red but no longer plays the alert: with `alerts` present only a counted card sounds, and nothing raises `alerts` for `stalled` (it played before, on the colour change) — read `session-record.ts` `assistant-thinking` case and the hook; no `alerts++` there.
  - fixed, with a test that fails without the fix
- F3 accepted — desktop/src/main/session-record.ts:`announceIfChanged` (`rec.reply.failed = false`) — A reply that fails while a helper or command still runs is never shown amber: `failed` is cleared while the judge is still holding (the `fresh` line above checks `!isHolding`, this one does not) — probe: error with helper running, then helper done → no `failed`, not ready; the light goes gray.
  - fixed, with a test that fails without the fix
- F4 accepted — desktop/src/main/session-record.ts:`settleAnswer` / `endTurn` — After `needs_answer:true`, pressing Stop (or the process dying) still raises red "Needs your answer" with the alert sound, and it stays until another message is sent; `answer` stays `'asked'` through `user-interrupt` and `session-error` — probe (Stop): `aw:1, alerts:1, note:"Needs your answer"`; `session-error` path read.
  - fixed, with a test that fails without the fix
- F5 accepted — desktop/src/renderer/hooks/useSessionAttention.ts:16-19 — `attentionState 'error'` now maps to no colour, and amber comes only from `failed`, which `ReplyAttention.settle` sets only for a conversation that was busy; an error arriving while idle (e.g. Antigravity's process dying between turns, `agy/acp-translator.ts:357`) goes from red to plain gray. The same applies on a new phone against an older computer, which sends no `failed` (promise 8) — read `settle` (`if (!st?.busy) return`) and `lightOf`.
  - fixed, with a test that fails without the fix
- F6 accepted — desktop/src/renderer/hooks/useAttentionSound.ts:36-37 — A computer that sends no summaries at all now gets no alert sound: both branches need `summaries`, although the comment says the colour turning red is used for an older computer (that only works when summaries exist without `alerts`) — read; `App.tsx:1135` passes `useSessionSummaries()`, which is null for such a host.
  - fixed, with a test that fails without the fix
- F7 rejected — desktop/src/renderer/state/notify-seen.ts — "Seen anywhere is seen everywhere" holds for the list light only: the reply's glow and "Jump to notification" are kept in each screen's localStorage, so a notification read on the computer still glows, with the jump button, on the phone or another device — read `markNotifySeen`/`useNotifyActive`; nothing consults the summary (promises 4 and 8).
  - the outline on the reply is remembered per device, as approved in October; sharing it needs a new thing a phone may tell the computer, which is Destin's call. Listed for him.
- F8 accepted — desktop/src/renderer/components/SessionStrip.tsx:`noteFor` — A stalled reply with an unseen notification shows a RED pill carrying the assistant's blue words ("Draft ready") instead of "Needs input": the computer sends `note` whenever `awaitingCount` is 0 — probe: `att:"stalled", note:"Draft ready"`; `lightOf` returns red and `noteFor` passes red through.
  - fixed: a red light only ever shows "Needs your answer" (SessionStrip noteFor)
- F9 accepted — desktop/src/main/agy/host.ts:301-314 — A resumed Antigravity chat is sent no instruction: only `session/new` carries it, `resume`/`load` do not, so chats created before this change are never told (the tool itself is attached). Claude Code resume does get `--append-system-prompt`. — read. Whether agy keeps the original `session/new` append across resume is PLAUSIBLE only.
  - nothing to fix in code: only a NEW Antigravity conversation can be told (session/new). The tool is attached either way. Listed for him.
- F10 accepted — desktop/src/main/session-record.ts:`endTurn` — A helper's open ask now survives the turn, and nothing removes it when that helper ends without an answer/expiry event, or when its hook merely closed (`hook-closed` marks it kept), so red can stay until the next turn ends — probe: helper `stopped` with no expiry → still `aw:1`. Whether every real stop path sends `PermissionExpired` was not traced [PLAUSIBLE].
  - fixed, with a test that fails without the fix
- F11 rejected — desktop/src/main/session-record.ts:`case 'input-block'` — Any `popup` counts as unreadable, including ones the person opened in the terminal themselves (/config, /help, /model), so amber "May need you" appears after 2 s and does not clear by looking — read `cc-input-focus.ts` (a popup is "the message box is gone") [PLAUSIBLE].
  - a menu left open does block the chat; amber "May need you" is the signed wording for exactly that. Listed for him.
- F12 accepted — desktop/src/main/session-record.ts:`noteNotify` — A call with an empty label still lights blue "Ready for you" and draws the card, while the tool answers "nothing was shown" (MCP copy) or fails validation (native) — read: `notifyFieldsOf` fallback; the record never looks at the result.
  - fixed, with a test that fails without the fix
- F13 accepted — desktop/src/main/session-record.ts:`noteNotify` — The "delivered twice" guard is `runningTools`, emptied by the result, so a re-emitted tool-use line (the transcript watcher re-emits tool-use for a repeated uuid) within 5 minutes brings a seen notification back and chimes — probe confirms the record's half; that Claude Code really rewrites a finished call is unproven [PLAUSIBLE].
  - fixed, with a test that fails without the fix
- F14 rejected — desktop/src/renderer/hooks/useSessionAttention.ts:19 — `session-died` is now amber "May need you", and unlike other unseen failures, seeing it does not clear it (promise 2) — read `attentionDotColor`; reachability for a session that stays listed not checked [PLAUSIBLE].
  - unreachable for the light: a chat whose process ends leaves the list (App.tsx session:destroyed).

## Checked, nothing found
- `--append-system-prompt`: the only place the app passes it (`rg` over `src/main`); the text has no quotes or braces; skipped for shell and boxed sessions, together with the MCP config.
- Helpers' NotifyUser calls are ignored (stamped events) for the light and the chat fact.
- Android: no separate Kotlin summary handling is needed for these fields (same desktop backend and renderer).

## Not covered
- `notify.css`, workbench fixtures/mock shim, the branch's tests (not audited for whether they pin the promises), render measurements.
- Android build and on-device behaviour.

## Second review, before the merge (2026-12-21, two fresh reviewers over the whole change)

Merged as youcoded#883 (`efcfe3d96`). Fixed in `c1e1b4482`, which one of the reviewers read again with nothing new found:

- An unseen "Needs your answer" was lost on a restart: fixed (it comes back blue).
- Red and its alert fired before the assistant had picked up its helpers' work: fixed (two seconds' grace).
- Red stayed after a question card had answered it: fixed.
- With the windows minimised, the buddy could keep a red that was answered: fixed (every light change is delivered).
- A helper's notification showed in its card and counted as a step: fixed.
- An Antigravity helper's call could light the chat before anybody said whose it was: guarded.
- A chat whose process died stays amber: cannot be seen, the chat leaves the list.
- Switching a chat between a cloud and a local model does not update its starting instruction: left, filed as a work item.

The deck's own finishing check was not re-run to green: Destin approved the last change (no outline or label in the chat) in conversation, not on the deck.

