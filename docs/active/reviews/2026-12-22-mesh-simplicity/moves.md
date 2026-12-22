---
status: active
---
# Mesh simplicity review: moves (which device runs a chat)

Read at `3104807a6`; movefix2 commits read up to `4c362fbe8`. Nothing was run: findings come from reading code. Paths are under `desktop/src/main/`.

## Verdict
The ownership log is sound, but the move built on it is not: the device giving a chat away only *describes* it (hold + seal) while the device receiving it *commits*, so five request types, about 20 waits and several guesses exist to keep the two in step. A smaller set exists and is the study's own rule 11 ("the owner writes the hand-over entry before it tells the taker"), plus one start gate, checked continuously rather than once. It fixes most of the repeated failures, but not the offline "Continue here" guesses or the chat-to-file bugs movefix2 is fixing now, which have a second root cause (proposal 4).

## Map
| Fact | Owners today | Should be |
|---|---|---|
| Who runs the chat | log; `#hostEntries`, `#leaving` (service.ts:464); `handed-*.json`; window's `r.mesh` | the log, asked through one gate |
| Where a moved chat ends | named head, seal, takeover `atLines`, `pointToKeep` | one hand-over entry |
| "Being moved" | holds keyed by owner, expiring and renewed; `#asking`, `#initiated`, hand-over's own hold | one in-memory state on the holder |
| Which file is this chat here | `#boundFile`, `#boundChat`, `#aliasOf`, `adopted-*.json`, alias journal, `.point`, feed progress note | one per-chat record |

**Counts, move path.** Today: 5 request types + answer; about 20 waits (hold 20 s, renew 5 s, hand-over hold 30 s, stale 120 s, limbo 60/12/3 s, start answer 75 s, news 10 s, ask 6 s×3, cancel 3 s×2, hold answer 4/2 s, check 4 s, final-copy 12 s, start 60 s, end retry 1–10 s, initiated 60 s, watch-open 40 tries to 30 s, busy look 6×0.5 s, moved notice 4 s); about 27 in-memory sets/flags across ChatMover (8), HandOver (3 + 2 files) and service (14). Proposed: 2 requests + answer; about 7 waits (holder's one time budget, asker's longer answer wait, start, end retry, watch-open, two notices); about 12 states.

## Proposals

### 1. One start gate, plus a continuous "stop what isn't ours" rule (Rebuild, small) — do first
**Wrong underneath.** `noteHostRow` (mesh/service.ts:1374-1382) ends a session only at the instant the log changes away (`before && !mine`). The window's resume path asks only about project files (`startPlanFor`, ipc-handlers.ts:675; `windowStartPlan` never looks at the host). **Confirmed by reading:** a later start on a non-holder is never ended. The stale "Try again" (ResumeBrowser.tsx `here`, MoveChat `resumeHere`, `confirm-started.ts`) does exactly that.

**Every path that can start a chat** (all end in `startSession`, ipc-handlers.ts:656):
| Path | Host checked today |
|---|---|
| Resume list row | screen only, from the row as loaded |
| "Try again" after Continue here / move / failed resume | none |
| Continue here, move popup, project-copy switch or swap | engine takeover just before; nothing at start |
| Welcome back reopen | screen only (App.tsx:3780) |
| Chat-search / file preview Resume, deep link, moved entry points (App.tsx:3168, 4290, 4669) | none |
| Native model picker resume (App.tsx:5087) | none; picker can sit open |
| Buddy window list; phone / browser `session:create` | none |
| Engine start (`startChatHere`: after a move, on-demand watch) | `stillMine` before and after |
| Lease hand-off attempt (old sync) | none from Mesh |
New chats, shell and Development sessions resume nothing.

**Design.** In `startSession`, for every resume: `mayRun(chat)` = holder is me (or nobody), not being handed over, file placed. Separately: whenever the log changes **or a session appears**, if the log names another device, end it (HandOver already does the ending safely).

**Replaces:** `stillMine` twice, `#newsPending` at start, the `st.outcome === 'waiting'` check in devices-ui, the welcome-back screen check as a safety (keep its "open as watching" behaviour), most of `#leaving`.

**Costs.** Offline: a local log read; it can be out of date, so the continuous rule must close it when news arrives (lines become a labelled version). Mesh off or device not in a set: allow, zero cost. Chats with no claim: allow. Holder removed: allow only through Continue here (writes the takeover). Unsettled chat: allow if the last known holder is this device or none. Unreadable log: refuse (today's startPlanFor already does). Traps: at app launch `activeMeshUi()` may not be up yet, so "Mesh on, not ready" must wait, not allow; the condition at :675 (needs a folder, skips `meshStart`) must not apply to the gate.
**OWNER:** an ungated door that now refuses needs behaviour. Recommend: open it as watching the holder, or the existing Continue here popup if the holder is off.
Lines: about neutral. Risk: a wrong refusal locks someone out of a chat. Test: each path above, Mesh off, offline, unknown chat.

### 2. The holder commits the hand-over (Rebuild)
**Wrong underneath.** The taker writes the takeover (host-change.ts:147; control-log.ts:261 forbids writing it for another device). So the holder must be held (move-chat.ts:269-280, 418-441), the hold renewed (:304), a seal waited for (host-change.ts:114-128), and silence untangled by cancel, limbo and start-word (:352-379).

**Patches it caused:** 6b01eb1fb, 023681949, 225d32b13, ee63f6ddd, 26128bdda, da8347450, e101de208, fc2b2b4d7, 37f82009e, 3104807a6, b8b73c2bc.

**Design.** Asker tells the holder "give chat to B". Holder: stop sends → no reply running → catch the store up to the file → ask B "ready?" (sign-in, model, project, and the lines up to N have arrived) → end its session → write **one** entry `hand-over {from-lease, to, lines, hash, mode}` → answer. B starts when its log holds that entry. B cannot start: B writes a hand-over back; the holder restarts the chat if it had it open. Holder silent or off: today's Continue here, unchanged.

Gone: seal and `currentSeal`, `sealedMode` and `#carry`, hold/release/cancel roles, renewals, `#busy/#cancelled/#committing`, limbo, `heard`, stale-age check, `handed-*.json`, `#newsPending`, `takeBack`, `#heldClosed`.
**Lines:** about −600 net (move-chat 514→~220; move-follow −90; seal/entry/service −110; devices-ui and host-change −90).
**Risk:** high. Needs a new decide host kind, its removal "backing" rule (decide.ts rule 3) and re-fuzzing. **Visible:** on a failed start the old chat now closes and reopens (today it never closed): OWNER.
**Re-test:** handover-sim I1–I6, movefix2's random simulator, move-safety, move-late-news, phone-send-during-move, seal-late-lines, takeover-point, stopped-turn-moves, mesh-move-draft-flow, decide fuzz.

| Past failure | Under 1+2 |
|---|---|
| Turns lost on a move (53b497aec, f139c6583, 52485ce79) | gone for moves: the whole head is named by the only writer |
| Same, device dropped offline (f61044b36) | **not fixed**; `pointToKeep` stays |
| Stale seals (fc2b2b4d7, 37f82009e) | cannot exist: the entry is the transfer |
| Two devices running (e101de208) | session ends before commit; continuous rule |
| "Moved" but running nowhere (da8347450) | holder never answers for a chat it lacks; B starts from the entry |
| Failed start reported as success (3104807a6) | entry means "yours"; "running" is B's separate report; hand-back |
| Hand-over to a lost device (fc2b2b4d7) | holder's own log knows; Continue here applies |
| Late replies of old holder (5a82b802b, 6251d683b, 242475112) | only offline takeover or crash; tails stay |
| Store behind the file (runs 13/14) | unchanged, still needed |
| Wrong file after restart (45a4b591e, 50b694e95, a06d49617) | **not fixed**; proposal 4 |
| Tab/draft (870c9be4c…75d13d206) | unchanged |

### 3. Short of 2: fix the current protocol's soft spots (Simplify)
If 2 is not done before merge: treat a late `hold` answer as a refusal (bug B), drop the dead `MoveNote` machinery (move-chat.ts:36-39, ~20 lines), make renewal a plain "extend" rather than a full rename-and-reseal every 5 s. Small.

### 4. One record for "this chat's file here" (Simplify)
become-host.ts and service.ts:1327-1365, 2402-2440 keep the binding in seven places (Map above); every movefix2 fix this week is one of them falling behind. Keep one durable per-chat record `{file, resume id, lease}`; derive the rest. Saves perhaps 100 lines; value is in bugs. Coordinate with movefix2.

### 5. Delete what nothing reaches or was never released (Delete; OWNER for the first)
- No caller outside tests: `deleteChat`, `restoreChat`, `releaseChat`, `startChatOver`, `leftovers`, `leftoverLines`, `continueInNewChat` (+ new-chat.ts, 164 lines; only self-resume of its own journal). About −270. So the app never writes `deleted`/`restored` entries, although design 2.1 promises delete-everywhere. **OWNER:** build the screens or delete.
- Older-build allowances: point-0 recovery (become-host.ts:136-170, `dropPoints`), older-frame fields, "holder with no seal". About −60.
- `control/decide-sim.ts` (740 lines, test-only) belongs in tests.

## Leave alone
- `decide.ts`: pure, fuzzed; relations/combine serve real imports from released sync.
- `real-prompt.ts`: offline Continue here still needs it; each clause is a real loss.
- Tails (`released`): the only thing keeping a cut-off holder's work.
- `chat-draft.ts`, `hand-over-follow.ts`: recently rebuilt around one draft per chat.
- `open-watch.ts` retries: slow links are real.
- "Behind" refusal and feed catch-up; `switchover/` (old sync shipped).

## Bugs found (read, not run)
- **A. Confirmed:** two devices running one chat through any ungated start (proposal 1).
- **B. Plausible, serious:** the asker gives the holder 4 s, once (move-chat.ts:283). Any other answer, including none, means "off" (:286). A holder that is on but slow (catching up a long file, finalOf's rebind/restart) is neither held nor checked for a running reply; the target takes over anyway and the reply is cut into a side version. Also via Continue here.
- **C. Plausible:** `keepAlive` (:307) ignores a renewal answered `chat-checking`, though the holder has dropped its hold (:436, :438); a message can get in until the next renewal.
- **D. Plausible:** welcome back resumes a chat taken over here whose file is not yet placed (no `hostStatus` check), from the older file.

## Not checked
`watch/` internals beyond the move's use; `switchover/` beyond its purpose; `control-log`/`fold` internals; Android and phone screens; App.tsx hand-over wiring line by line; whether the gate's doors are all reachable on phones; no tests run.
