---
status: shipped
card: 232
branch: session/232-notifications-design
deck: docs/archive/design/2026-11-11-notifications/notifications.json
---
# Notifications: red, amber and the assistant's own notifications — technical design

One build, one review, one merge (owner, 2026-12-21). Builds on `docs/archive/plans/2026-12-21-notifications-part1-design.md`. Paths relative to `youcoded/desktop/src/`. Reference only: app branch `origin/session/user-notify` (25 conflicts with master: copy pieces, never merge).

## 1. One rule for every screen
The computer decides the colour, label and sound; screens draw the summary. Today red is worked out by each window from its own chat state, and by the phone from the summary.
- As built: no `light` field. `SessionSummary` gains the facts (`haltedCount`, `alerts`, `mayNeedYou`, `failed`, `note`); `useSessionAttention.ts` `lightOf` is the one order, used by windows and phones. A window keeps its own reading of approvals, which it sees first.
- Order: red, amber, an assistant's unseen notification (blue), green, blue, gray. A checkpoint therefore shows over green until seen.

## 2. Red: halted until the person acts
Record facts that count (`main/session-record.ts:901`): asks, password asks, `browserAsk`, `prompts` (Claude Code notices), a failed `native-startup`, and the assistant's "Needs your answer". The media price card counts if #871 lands first.
- `endTurn` (:951) clears every ask; a helper's ask must outlive the parent's turn (the window's reducer already keeps it, `chat-reducer.ts:448`).
- `background-status.ts` and the buddy's `anyNeedsAttention` (`main.ts:564`) read the same light.
- Alert sound: `useAttentionSound` counts `alerts`, one per card, instead of the colour changing.

## 3. Amber: "May need you", no sound
- A prompt on Claude Code's screen that the app cannot read: `inputBlock` = popup with no card or ask open, held 2 s (a card takes 0.35-1 s to appear). `other-view` (history search, agents view) is something the person opened: no amber.
- Unseen failures: A failed REPLY joins the saved unseen record: every screen agrees, seeing clears it. A failed skill or a message that was not sent stays with the window it happened in (`withFailureDots`, now amber): the notice it points at exists only there.
- `stalled` stays red: the reply is parked on Retry or Stop. `stuck` stays amber.

## 4. The assistant's notifications
- Tool `NotifyUser { label, needs_answer? }`. Main assistant, cloud models only. Cloud = not `local-engine` and not a custom endpoint `onThisComputer`; worked out again when the model changes.
- Native: beside `syncBrowserTools` (`harness-session.ts:1842`); instruction in `sharedDoctrine`. Claude Code: second tool on the `youcoded` server (`claude-code-mcp.ts:136,185`) with `alwaysLoad`, allowed by name; instruction through `attachAppTools`, only when the tool is attached. Antigravity: same server list (`agy/app-tools.ts:48,80`), instruction via `agy/host.ts:231`; a helper's call is ignored by the record and the chat.
- Record: `tool-use` case (:1076) sets `note { label, message, colour, at, replyId }`; a newer one replaces it; cleared when the person sends a message. Calls older than 5 minutes (replay) set nothing.
- Judge: a note raised while watched is seen at once, no sound. Unseen notes are saved with label and colour. At the reply's real end the app adds "Response ready" only when the assistant did not notify after its last piece of work; a mid-job checkpoint never silences the end (owner, S-2: "if its the last message and there's no background work, i should always get a notification").
- `needs_answer` turns red only once the assistant has stopped and nothing is held; until then it shows blue. Red clears when the person answers, not by looking.
- Chat look: none. Dropped 2026-12-21 (Destin: "we should just drop the outline and words on the message bubble altogether"): the call is not drawn in the chat, and `message` left the tool with it.

## 5. Instruction wording
Rewritten: the app announces the end of the work, so call the tool only to say something more specific, to flag a checkpoint, or because no progress is possible without an answer. October's measured wording encoded a rejected rule, so its scores do not carry over. A new measurement costs money: ask first.

## 6. Tests
Each rule in §2-4 gets a test in `session-record`, `reply-attention`, `session-summary-dots`; the tool and look tests come from the old branch without "who decides ready".

## 7. Not checked
Claude Code helpers calling the tool; whether Antigravity keeps an instruction after resume; Claude Code pointed at a local model.
