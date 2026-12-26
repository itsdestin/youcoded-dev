---
status: active
---
# Inbox — code review

**No `verify.sh --final` has been run on this branch.** No builder `verify.sh` summary was given to the reviewer, and it was not run here.

Reviewed: `youcoded` `session/workflow-review`, diff `5c6771514..8e0d8bf3b` (HEAD = `8e0d8bf3b` at review time). Run by the reviewer: `vitest` on `inbox-*`, `limit-resume`, `permission-timeout`, `pages-store`: 13 files, 184 tests passed. F2 and F3 were reproduced with a throwaway test, since deleted. Paths are under `youcoded/desktop/src/`.

## Findings, most severe first

- F1 — main/close-request-manager.ts:75 + main/ipc-handlers.ts:864 — Closing the window with "Resume on Next Launch?" left off (its default, QuitSessionsPrompt.tsx:18) calls `chatClosed` for every chat, which deletes its saved questions and snoozes, against N-3 "Questions are still there after you close YouCoded"; they survive only with the switch on, or on a quit from the menu / a restart. — Call chain read: applyCloseAnswer → untrack → setUntrackClosedChat → InboxService.chatClosed → forget.
- F2 — main/inbox/inbox-service.ts:160 and :290 — Closing the window (either switch position) destroys the sessions before the app quits, so `stop()` → `collect()` rebuilds `working` from no chats and erases every Claude Code cut-off mark: the "YouCoded closed while it was working" card never appears after the usual way of closing. — Reproduced: `working` held the chat while open, `{}` after sessions() emptied and stop() ran; order read in main.ts (endSessions, then window-all-closed → before-quit → cleanup).
- F3 — main/inbox/stops.ts:100 — Each new failure makes a fresh stop record, so a second failed line for the same stopped chat drops `held: 'cancelled'` and the chat will carry on by itself after the person pressed Cancel ("If you cancel, it stays cancelled"). `limit()` keeps a cancel; `failed()` does not. — Reproduced on StopBook (two apiError lines, hold lost). How often Claude Code writes a second one with no message from the person between: not measured. [PLAUSIBLE trigger]
- F4 — renderer/components/inbox/InboxCards.tsx:104 — A saved question cannot be dismissed: the Inbox removes Skip, and the card offers only answer, snooze and open. With its chat closed, an unwanted question stays (and keeps the dot) until the person answers it or opens the chat and types something. — Read AskUserQuestionCard's host branch, CardTools use, and the only paths to `forget()`.
- F5 — renderer/components/PlanApprovalCard.tsx:172 — A plan card's Yes on the Inbox has no half-second press guard: when the open card is answered elsewhere and a built-in assistant plan opens in its place, a click already on its way can approve it. PermissionAsk checks `place.readyAt`; NativePlanCard never does, and the Inbox opens cards by itself. — Read; no click test run. [PLAUSIBLE]
- F6 — main/inbox/inbox-wiring.ts:109 — A late answer counts as delivered when the send queue says `queued`/`unknown`, or (no queue) as soon as the text is handed to the terminal; the saved question is then forgotten. If the queue later drops it, or the terminal withholds Enter after no echo (pty-worker.js), the answer is lost with no card left. — Read continueClaude and handleInput; not reproduced. [PLAUSIBLE]
- F7 — main/inbox/inbox-service.ts:494 — While a late answer is being delivered (up to 20 s plus reopening), a different answer to the same question from a second screen returns the first one's `true`: that screen reports its own choice as sent although it was thrown away. — Read `answerSaved`.
- F8 — main/inbox/inbox-service.ts:250 — A second press of a stopped card's button (other screen, or double press) finds the stop already taken and returns false, so the card says "That did not go through. The chat is as it was." when it did. Nothing is sent twice. — Read `stoppedAction` / `continueNow`.
- F9 — renderer/components/inbox/InboxView.tsx:56 — Stopped cards are whole, with live buttons, and can vanish by themselves; the cards below then jump up under the pointer with no new press delay (it is set only when the open card's id changes), so a permission's Yes can move under a click. — Read. [PLAUSIBLE]
- F10 — main/pages/pages-store.ts:602 — The "pin offered" marker is per computer but the pins file syncs: a second computer (no marker) pins the Inbox again after it was unpinned on the first. — Read `pinInboxOnce`. [PLAUSIBLE]
- F11 — main/ipc/pages.ts:201 — Every `pages:inbox` request calls `listPickerFolders()`, which reads (and on first use writes) a file synchronously on the main process; a page can ask as often as it likes (performance rule: main never blocks). — Read folders-service.ts.
- F12 — main/inbox/stops.ts:75, main/inbox/inbox-store.ts:34 — Dead or wrong: `StopBook.byId` and `InboxFile.jobNames` have no user; "Not written yet" sits above `lastHereAt` and `away`, which are written. — `rg` over `src` and `tests`; knip not run.
- F13 — renderer/remote-pages-bridge.ts:46, main/session-record.ts:862 — Comments moved onto the wrong code: "Desktop only: a program runs with full access" now heads `inbox` (which works on phones), and `openAsks`'s comment is stacked over `askEntries`. — Read.

## Checked, nothing found

- Three timeouts: 21 d < 21 d 30 m < 21 d 1 h, all below the 2^31 ms timer limit, pinned by test.
- A dev copy: hooks are not installed under a dev profile, and the Inbox pin is never written to the shared pins file.
- Saved permissions and plans cannot be granted late; a chat the Inbox reopens does not skip permissions; Inbox permission cards take no Enter.
- `pages:inbox` re-reads the approval in the main process and gives a page titles only, no commands or file names.
- Claude Code's own limit wait: Esc is sent only while its footer is on screen.

## Not covered

- No app, workbench or screenshots run; `tsc`, lint, knip and the full suite not run.
- The new tests were run but not read against each promise (B-1, B-3, B-6, L-1, L-2); layout and wording of the screens not compared with the drawings.
- InboxParts, inbox-words, inbox-extras, pages connection wording, page-theme's message script, inbox.css and the workbench mocks: unread or skimmed.
- Antigravity late answers and reopening; lease-denied / other-device takeover paths; phone and Android behaviour (no device).
- Render cost with many open chats (cards are not capped; no stress pin looked for).

## Decision
F1 to F13: accepted. F1: the approved promise wins, so questions and snoozes stay whichever way the window is closed; only closing a chat itself removes its card. F4: a saved question gets the same Skip as the chat's own card, listed for the owner on the After build pages.
Fixed in `8e0d8bf3b..2c23ede98`, all but F10, which is not real: pins are stored per device.
