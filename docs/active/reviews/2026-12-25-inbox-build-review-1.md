---
status: active
---
# Review 1: Inbox build design

Of `docs/active/specs/2026-12-25-inbox-build.md`. Paths are under `youcoded/desktop/src/`. "Verified" = read in code (or probed); "suspected" = inferred, check before relying on it. Most serious first; 1–8 block the build.

## Blockers

### 1. Claude Code asks are auto-denied after 2 hours (verified)
`main/hook-relay.ts:68` (`APP_HOLD_MS = 7_200_000`), `:115-134`; every held ask, AskUserQuestion included.
**User:** back after five weeks, or one evening, there are no Claude Code question cards. The app said No for them. Contradicts B-1 "cold"/"away" and B-6 "off". The design never mentions it.
**Fix:** owner decision. (a) Keep the limit and say on the card when it closes; an expired one becomes a "closed unanswered" item. (b) Lengthen all three margins (app, relay, hook timeout), tested by `permission-timeout-margins.test.ts`; still finite.

### 2. Questions do not survive quitting (verified: native asks are memory only, `main/harness/permission-broker.ts`; Claude Code's die with the socket)
**User:** "A chat closed by quitting is listed again once it is reopened" is true of the chat, not its question. A snoozed card does not come back (B-6 "off": "Nothing is lost").
**Fix:** save open items in `inbox.json` and show them as "Open the chat to ask again", or tell the owner the promise cannot be kept.

### 3. `openAsks()` includes dead asks; answering in the chat may not clear the card (verified)
`session-record.ts:851` returns all asks, including `expired` ones (`:1332-1338`, hook closed). Such an ask stays until the turn ends; `tool-result` does not remove it. `respond` returns false for it (no socket). Only the renderer settles kept cards (menu gone / result / Dismiss).
**User:** answers in the chat's terminal menu; the Inbox card and dot stay; pressing it gives a failure. Breaks "clears itself if you deal with it somewhere else".
**Fix:** expose the `expired` flag; an expired ask is "elsewhere" (Open the chat), and is dropped when the matching tool result arrives. Tests for both.

### 4. Snooze keyed by conversation hides later asks (verified as written)
Store is "by conversation id: snoozes".
**User:** snoozes one question until next week; the same chat then asks to delete files; hidden, no dot.
**Fix:** key a snooze by item (request id or stop id). A new item in that chat is never snoozed. See 2 for restarts.

### 5. "Already answered" is wrong for asks nobody answered (verified)
Both relays emit `PermissionResolved` and then `PermissionExpired` for app timeout and cancel (`hook-relay.ts:121-132`; `permission-broker.ts:325-345`).
**User:** presses an auto-denied or cancelled card and is told it was already answered; believes their choice went through or someone else chose.
**Fix:** a later `PermissionExpired` removes the id from the answered set; say "This question closed" instead. Record answered ids only from a successful `permission:respond` or a Resolved with no following expiry.

### 6. A phone answering from the Inbox leaves its own chat card live (verified)
`renderer/remote-shim.ts:994` drops `PermissionResolved` for answers this page sent, because the chat card updates itself. The Inbox card does not use the chat store.
**User:** opens the chat and sees the question still waiting with buttons.
**Fix:** after a successful Inbox answer, dispatch `PERMISSION_RESPONDED` for that session and request. Test on the remote path.

### 7. Automatic continuing can run what the person did not want (verified in `main/limit-resume.ts`, except last bullet)
- "arms itself" removes the only consent. Cancel sets the phase back to `offer` (`:189-190`), and `restore()` re-offers after a restart (`:253-263`): self-arming re-arms both, overriding a Cancel and contradicting "closing the app cancelled the wait".
- Limit continues have no two-try cap (only offline does). Approved: "After two failed tries… it waits for you".
- A count "saved by conversation" with no reset rule permanently disables continuing after two tries ever.
- Stop (interrupt) and Cancel are not in the never-list.
- Offline continue after a mid-tool failure lets the model repeat a command that already ran; in Full auto nothing asks.
- Suspected: at reset, Claude Code's own limit menu is up, `continueClaude` refuses, and the chat ends on a button rather than carrying on.
**Fix:** remember "cancelled" per stop; never auto-arm a restored wait; one attempt counter for both causes, reset on a successful turn or a person's message; interrupt cancels; do not auto-continue when a changing tool call was cut off.

### 8. Crashed, cut-off and offline stops cannot work as described (verified unless noted)
- Crashed: the manager removes the session before `session-exit`, so `listSessions()` never has it. Keeping the record (`ipc-handlers.ts:783`) keeps its asks and `working: true`, and name/folder are gone.
- Cut-off: the marker is native only (`harness/chat-history.ts:238`). Claude Code chats get nothing.
- Stop reasons: the record keeps only `attention`, not `errorCode` (`session-record.ts`, `session-error` case). `stalled`, `awaiting-input`, `session-died`, failed startup have no mapping.
- Offline: nothing in main reports "connection returned"; `checkInternet()` is a one-shot probe of GitHub and Cloudflare. Claude Code has no structured offline signal (suspected).
**Fix:** a small stop record (reason, id, name, folder) captured at the event; clear asks/working on crash; poll only while an offline stop exists; `offline` only after the app's own check fails (never guessed from words); state that Claude Code has no cut-off card, or build one.

## Privacy, cost, the background call

### 9. The listed flags give the writer tools, a large prompt and thinking (verified by probe, CC 2.1.358, fake local server, no model call)
With `--restricted --strict-mcp-config --no-session-persistence` the request still offered Edit, Write, Read, Agent, Skill and more, ~60 KB, adaptive thinking, 128k max output. With `--tools ""`: no tools, 9.6 KB. Adding `--safe-mode --system-prompt`: 2.2 KB.
**User:** the chat-text injection surface includes file writing inside the folder, and allowance use is far above "one short extra reply".
**Fix:** `--tools "" --safe-mode --system-prompt <writer rules> --json-schema … --output-format json` (gives token counts too), thinking off/low, prompt on stdin, kill on timeout.

### 10. `--restricted` drops the settings that choose the account (suspected, from the docs: "loads only managed settings and `--settings`")
`env` / `apiKeyHelper` in user settings (Bedrock, Vertex, gateway, key helper) are ignored.
**User:** chat text goes to a different provider or account than the chat uses, or every background fails. Breaks "Same account… never another".
**Fix:** skip the background when user settings carry provider/auth keys, or pass only those keys through `--settings`.

### 11. The cost approval covers the Claude allowance only (verified as written)
Native chats use the chat's own model, possibly a paid API-key one, automatically; up to 30 a day per chat, no overall cap; reader and rewrite may multiply it. A local model may queue behind or evict the chat (suspected).
**Fix:** owner decision on paid-per-use models. Define the cap as calls, add a global cap, skip local models.

### 12. Model text can mislead the answer (verified as written)
`undo`, `takes`, `holds` and `leads` are written from text that includes assistant replies quoting web pages or files. The permission path refuses to guess "can be undone", the question path lets the model assert it.
**Fix:** treat them as claims: omit when unknown; never model-written undo on anything risky; delimit chat text; run output through `SECRET_SHAPES` (`main/secret-shapes.ts`) before saving to `inbox.json`; delete saved text with the chat.

## Approved behaviour missed or changed

### 13. Grouping by job has no mechanism (verified as written)
Each chat's `job` is written separately, so two chats on one job never match word for word. B-1 "jobs" approved grouping.
**Fix:** give the writer the existing job names to choose from; order and group rule in `inbox-list.ts`, tested.

### 14. No source for several drawn parts
- Working rows' "what it is doing" (B-3 "snoozed"): no input provides it. (verified as written)
- Card title, "Suggested" label (L-2 "none"): not in the writer's JSON.
- "elsewhere": password, media, Browser, terminal menu are not in `openAsks`; passwords are ids only (`session-record.ts:1327`), the others need `openPrompts`/`browserAskOf`/`mediaAskOf`. "May need you" (unreadable terminal) and failed start are missing entirely. (verified)
**Fix:** name a source for each, or omit and tell the owner. `describeAsk`/`describeWait` (`main/background-status.ts`) already write the one-line text.

### 15. Plans: native plans can be answered on a card (verified)
The Claude Code menu limit does not apply to them (`ToolAskCard.tsx`, `NativePlanCard`). Reuse it, or list the change truthfully.

### Smaller
- Phone-callable list and headless wiring (`main/headless/`) unmentioned (suspected gap).
- `ready` can be true while working (a checkpoint note): define precedence.
- Permission cards need `risk`/`floorStop`, `cwd`, `permissionMode`, suggestions from the event, not just "the permission fields"; send them unchanged and cap large `tool_input` in full-snapshot pushes.
- "Only the open card takes keys": check the chat behind the page does not also hear Enter (`card-keys-context`) (suspected).
- Pages `inbox` kind: a permission title may contain a command or file name; give pages a generic one. `pages-store.ts:264` treats `chats` as not reaching the network; do the same deliberately, not by copy.
- Pin "without using one of four places": `setPinned` counts the set (`pages-store.ts`); exclude the Inbox id there and in the UI.

## The admitted differences

| Difference | List after build, or ask first |
|---|---|
| Background written beside the chat | List after. Same result to the user; say the chat does not rewrite it. |
| No manager pane yet | List after, but hide the "ask the manager" icon and the manager's phone button. |
| Plans, passwords, Browser open the chat | Passwords and Browser: list after. Plans: list after only for Claude Code (15). |
| Quit chats listed again | **Ask first**: the question itself is lost (2). |

**Also ask first:** 1 (2-hour denial), 7 (what stops carrying on, and Claude Code limit menu if confirmed), 8 (Claude Code gets no cut-off card), 11 (paid models), no dot for finished (below), omitted background lines (below), and the new "Writing the background…" state, which was never drawn.

## Open points

- **Finished lights the dot?** Recommend no: it would be nearly always on, and chats already show blue. But B-4 s1+s4 reads as yes (finishes is in the list; "the dot turns on"), so ask the owner.
- **Is `--restricted` enough for hooks and settings?** For hooks, yes: a user `SessionStart`/`UserPromptSubmit` hook ran without it and did not run with it (plugin hooks follow from settings not loading; not probed). Managed hooks still run. It is not enough overall (9, 10). CLAUDE.md is unconfirmed: the probe did not load it even without flags, so it proves nothing; docs do not say restricted skips it. `--safe-mode` documents that it does.
- **Can `holds` and `takes` be honest?** `holds` only when the transcript states it. `takes` (the person's minutes) has no basis: invention. Make both, and `undo`, optional and omitted when unknown. The approved drawings show them on every card, so ask the owner.

## Over-built
Little. Reuse `describeAsk`, the `summarizeIssue` spawn pattern (`main/dev-tools.ts:253`, Windows handling), and `NativePlanCard`. The reader pass is approved (B-4 s3), keep it.
