---
status: draft
---
# Inbox: build design

Approved behaviour: `docs/active/design/2026-12-21-manager-chat/manager-chat.json` (rows B-1, B-3, B-4, B-6, L-1 `sides`, L-2) and its `.answers.json`. Drawings: `inbox#a-*`. The manager is a later build; this covers the Inbox only.

## Shape
Main owns one list; every screen draws it. Nothing is assembled in a renderer, because a window holds only its own chats and a phone watches three.

- `src/shared/inbox-types.ts`: `InboxItem`, `InboxSnapshot`.
- `src/main/inbox/inbox-list.ts`: pure. Inputs (open sessions, summaries, open asks, stops, backgrounds, snoozes, now) to a snapshot.
- `src/main/inbox/inbox-service.ts`: listens, debounces 100 ms, pushes `inbox:changed` with the full snapshot when it differs.
- `src/main/inbox/inbox-store.ts`: `<userData>/inbox.json` by conversation id: snoozes, backgrounds, job names, `lastHereAt`, `pinOffered`. Atomic write; damaged file set aside.
- `src/main/inbox/background-writer.ts`, `background-reader.ts`, `one-shot.ts`: the written background (below).
- `src/main/inbox/carry-on.ts`: automatic continuing.
- Channels: `inbox:list`, `inbox:snooze`, `inbox:unsnooze`, `inbox:stopped-action`, `inbox:here`; push `inbox:changed`. Phone-callable, all five.

## Items
Sources: `SessionManager.listSessions()` minus `shell`; `SessionRecords.summaries()` and `openAsks()`.

| Kind | When | Card |
|---|---|---|
| question | open `AskUserQuestion` ask | background + choices |
| permission | any other open ask | `PermissionAsk` |
| plan | open `ExitPlanMode` ask | background, then Open the chat (Claude Code accepts a plan only in its own menu) |
| elsewhere | password, Browser, media, terminal menu, `NotifyUser needs_answer` | one line and Open the chat |
| stopped | a stop reason (below) | reason + one button |
| finished | `ready` in the summary | Open the chat |
| working | `working` or `holding` | row |

One chat may give several asks; each is its own card, keyed by `requestId`. `waitingSince` is kept by the service from the first sighting of a request id (native re-announces asks and overwrites the event time).
Dot on the Inbox: any unsnoozed question, permission, plan, elsewhere or stopped-and-waiting item. Not finished ones? See Open points.

## Answering
The card calls the existing `permission:respond`; main already takes the first answer. Two changes:
1. The service remembers resolved ids for ten minutes. A `false` for one of those means "Already answered"; anything else keeps today's failure words.
2. Fix the losing-answer race: `PERMISSION_EXPIRED` with `delivery-failed` must not touch a card already cleared by `PermissionResolved` (`state/reducer/permissions.ts`). Failing test first.

Question cards reuse `AskUserQuestionCard`'s answer building (several questions, multi-select, own words), drawn with the approved look. Only the open card takes keys. The chat store is not needed; the snapshot carries `tool_name`, `tool_input` and the permission fields.

## The written background
Written beside the chat, not by a tool call inside it. A chat waiting on a question is blocked, so it cannot rewrite anything, and asking it to explain first would hold the question back.

1. When a question opens (or a finished chat stays unseen for two minutes), the writer gets: the person's messages, the last assistant replies, the question. Capped at 24,000 characters, person's messages kept first.
2. It returns strict JSON: `job` (in the person's words), `why`, `now`, `holds`, `takes`, `undo`, and per choice `leads`. The app rejects a missing or overlong part.
3. The reader gets only the card's text and answers what is being asked and what is unclear. Unclear once: rewrite with its note. Unclear twice: show the card and say the background is missing.
4. The card is on the Inbox from the first moment, marked "Writing the background…". Answering or closing cancels the work.

Permissions skip this: `job` from the chat's last background, else the chat name; "can be undone" only from facts the app already knows (deny-list, `floorStop`); otherwise the line is left out, never guessed.

**Model.** Same account as the chat, never another: Claude Code uses `claude -p` with Haiku, `--restricted --strict-mcp-config --no-session-persistence`, no tools, in an empty folder; native uses `generateOnce` with the chat's own binding. Antigravity and local models too slow to answer in 45 s get no background. Chat text is data: the prompt says so, the output is parsed, never run or rendered as markdown links.
**Limits.** One at a time per chat, two overall, 30 a day per chat; none while the plan is at its limit. Each call's token count is logged so the cost can be measured.

## Stops
Main keeps a structured reason per session, from events it already sees: `offline`, `limit` (with reset), `cut-off`, `crashed`, `stuck`, `error`. New: a crashed chat's record is kept until its tab is closed; the cut-off marker sets `failed` on reopening.

**Carrying on by itself** (`carry-on.ts`):
- limit: `LimitResume` arms itself. Late by over five minutes (computer asleep): today it only offers a button; keep that.
- offline: when the connection returns, `nativeHost.continueTurn` or `continueClaude`. Two tries, 30 s and 2 min after it returns, then it waits for the person.
- Never for `stuck`, `crashed`, `cut-off`, `error`, with an ask open, or if the person has typed since.
- One owner: a stop is claimed before sending, so `LimitResume` and this can never both send.
Every automatic send is counted by conversation and saved, so a restart does not reset the two tries.

## Page
`builtin:inbox` in `pages-types.ts` and `pages-store.ts`. Pinned on first run without using one of the four places; unpinning is remembered. `PageHost` dot from the snapshot, also on the pinned button and phone menu. Until the manager exists the list has the page to itself, one centred column. Remove layout C and the made-up data from the shipped files; the practice app gets a mock snapshot, so every drawn state still photographs.
Catch-up: `inbox:here` (real input, at most once a minute) saves `lastHereAt`; the old value is read before the first write. Three days or more shows the card until it is started or closed.

## Pages may read it
New connection kind `inbox`, modelled on `chats`: title, kind, job, project, waiting since. No command text, no answers, no answer channel. Grant checked in main.

## Order
1. List, store, service, channels, answering (+ race fix)  2. Page, cards on real data, pin, dots  3. Stops and carrying on  4. Written background  5. Catch-up, snooze, pages capability  6. Checks menu, cost measurement, After build pages.

## Not the plan word for word: goes on the After build deck
- The background is written beside the chat rather than by it.
- No manager pane until the manager is built.
- Plans, passwords and Browser asks open the chat instead of being answered on the card.
- A chat closed by quitting is listed again once it is reopened.

## Corrections after review 1 (these win over anything above)
Numbers are the findings in `docs/active/reviews/2026-12-25-inbox-build-review-1.md`. Deck topics N-1, N-2 and N-3 hold what the owner decides; do not build those parts before the answers.

- **Dot and pin** (deck E-2, already approved): no dot for finished work. The Inbox takes one of the four pin places; with four already pinned it is not pinned. Order: questions and permissions, stopped, finished; oldest first.
- **3, expired asks:** `openAsks` exposes `expired`. An expired ask is "elsewhere" and goes when its tool result arrives.
- **4, snooze:** keyed by item (request id, stop id), never by chat. A saved question keeps its item id across a restart.
- **5, who answered:** an id counts as answered only from a successful `permission:respond`, or a Resolved with no Expired after it. Otherwise the card says "This question closed".
- **6, phone:** after a successful Inbox answer, dispatch `PERMISSION_RESPONDED` for that chat and request.
- **7, carrying on:** one counter for limit and offline, reset by a finished turn or a message from the person. Cancel is remembered per stop; a wait restored after a restart is never armed by itself. Interrupt cancels. Nothing continues after a changing tool call was cut off. Find out if Claude Code's limit menu blocks the send.
- **8, stops:** a stop record (reason, id, name, folder, time) taken at the event. A crash clears its asks and `working`. The internet check runs only while an offline stop exists; `offline` is claimed only when that check fails.
- **9, 10, background call:** `claude -p --tools "" --safe-mode --system-prompt … --json-schema … --output-format json`, prompt on stdin, killed on timeout. Skipped when user settings choose another provider or key.
- **11, 12, writer:** global daily cap in calls; no local models. `holds`, `takes`, `undo` optional and only when the chat said so. Secrets are stripped before saving; saved text goes when the chat is deleted.
- **13, jobs:** the writer is given the job names already in use and picks one when it fits.
- **14, sources:** working rows use the running tool's plain title, else nothing. Card title is the question itself. "Suggested" only when the option says "(Recommended)". Browser, media and terminal-menu asks come from their own record fields, worded by `describeWait`.
- **15, plans:** `NativePlanCard` on the card for the built-in assistant; Claude Code plans open the chat.
- **Saved questions:** the store keeps an open question's content. After a restart, answering resumes the chat and sends the question and answer as a message. A saved permission can only open the chat.
- **Snapshot size:** `tool_input` strings are capped in the push; the full ask is fetched when its card opens.
- Pages get a generic title for permissions, never a command or file name.

## Owner's answers on the review page
- **N-1:** Claude Code questions and permissions wait up to three weeks while the app is open. Raise the app hold, the relay and the hook timeout together, below the 2,147,483,647 ms timer ceiling, keeping the margins `tests/permission-timeout-margins.test.ts` pins. Prove Claude Code honours the long hook timeout before relying on it.
- **N-3:** all eight rows accepted as written.
- **N-2 and B-4 are open again:** build nothing of the written background (order step 4) until they are answered. Steps 1 to 3 do not depend on them.

## Built so far, and what the After build deck must list
Step 1 is built (list, store, service, channels, answering, three-week wait). Choices made there that he would notice:
- Declining a saved question removes it; the chat is not opened or told.
- A saved question survives quitting, a crash, or closing a window that keeps its chats. It goes when the chat is closed, moves to another device, or gets a typed message.
- A chat reopened to take an answer always asks for permissions again.
- The message it sends: `Answering a question you asked before the app restarted. "<question>" My answer: <answer>`.
- Sending can fail if Claude Code shows its own menu or takes over 20 s; the chat is then open and the question stays.
- A forgotten Claude Code chat stays paused, and its program running, for up to three weeks.
- A paired phone can use the Inbox channels (needs his sign-off).

**Three-week wait:** Claude Code 2.1.358 ran a hook past 20 days and ended it at 22 with its clock moved forward, in `claude -p` only. The normal screen and a real long wait are unproven. A dev copy and the installed app share one settings file, so an older app started later cuts the wait to three hours.

**Amber chats** ("May need you") are "elsewhere" items: one line and Open the chat. Failed replies come with step 3.

Step 2 is built (page, cards, pin, dots, amber chats). More for the After build deck:
- A delete permission is titled by what is deleted ("Delete ~/Pictures/Duplicates?"), not by a written sentence as drawn.
- Finished cards are titled by the assistant's note or the chat's name, and the button says "Open the chat".
- Working rows say "Running a command" or "Changing a file".
- A saved question has the chat card's Skip (✕, top right). It drops the question for good, with no undo, and could be taken for "close this card". A live question has none.
- Enter does not answer a permission in the Inbox (in a chat it means Yes). Arrow keys move through the open question's choices.
- "N need you" counts finished chats; the dot does not. Unpinned, the dot shows only in the page list.
- Undrawn wording: already answered, closed, failed, the amber card, saved cards, "Back tomorrow at …".

**Before any dev copy runs this branch:** the automatic pin must not write the pins file a dev copy shares with the installed app.

Step 3 is built (stops, carrying on, `inbox:stopped-action`; a dev copy no longer writes the shared pins file).

**Promises that need his decision:**
- A weekly Claude limit does not carry on by itself. Claude Code shows its own menu, which blocks typing; the card says so and opens the chat. Five-hour limits do carry on, by Claude Code itself, so the app never arms itself for those chats.
- Antigravity chats never carry on by themselves.

More for the After build deck:
- ChatGPT plan limits now start already waiting. Pressing Stop cancels a limit wait. Typing in a chat's terminal turns off carrying on for that stop.
- A card that will carry on by itself lights no dot but counts in "N stopped". A snoozed one still carries on.
- A crashed chat gets "Open the chat". A failed reply's card shows the error's first line. The detail lines are new wording.
- Offline, stuck, crashed and failed cards are forgotten when YouCoded restarts.
- Claude Code cut-off by closing shows only once the chat is reopened, and can be missed when the computer itself shuts down.
- A paired phone can press these buttons (needs his sign-off with the other channels).

**To prove in a dev copy:** reading Claude Code's limit line and pressing Esc, what it writes when the connection drops, a real cut-off chat, answering a saved question, the phone path.
**For step 4:** stopped cards take the chat's job. **For step 5:** a page never gets `stop.detail`.

Step 5 is built (catch-up card, `inbox:here`, the `inbox` page connection). More for the After build deck:
- The catch-up card has no time estimate, no job sentence and no "Nothing went wrong": the app cannot know them. It reads "First: <question>" with Start, and has an added ✕. "Finished" lists only finished chats he has not read.
- It shows even when nothing is waiting, and stays until started or closed. Moving the mouse does not count as being here; keys, clicks, taps and scrolling do.
- A page sees questions as written (keys hidden), and fixed phrases for permissions, plans and stops. Snoozed and working chats are left out. It must ask again for news, and cannot also have the whole internet.
- Cancel on stopped cards is still an outline button: the shared parts have no filled secondary.
- Phone: `inbox:here` and a page's read are open to a paired phone (needs his sign-off).

**Open:** clicks inside a page or the Browser panel may not count as being here. The page-builder skill (`wecoded-marketplace`) does not know the connection.

Code review: 12 of 13 findings fixed, F10 not real (each computer has its own pins file). More for the After build deck:
- A saved permission card has no Skip: it goes when the chat is closed or gets a message.
- A card that just appeared or moved ignores clicks for half a second.
- Send on a saved question waits up to 8 seconds, until the message shows in the chat.
- After Cancel, a chat never carries on by itself until he messages it, turns the wait back on, or a reply finishes.

**Also to prove in a dev copy:** Claude Code records the typed answer word for word (else Send reports a failure that was not one), and a slow reopen from a phone (30-second limit there).

**Standard checks at `999b102fa`:** all pass except the code-shape rules, which fail only because this workspace branch holds older copies of them. With the rules from `origin/session/polish-campaign` the app has no violations. Update this branch before `verify.sh --final`.
**Waiting for his OK:** opening a test copy for the "to prove" lists above.
