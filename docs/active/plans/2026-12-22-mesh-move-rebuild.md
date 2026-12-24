---
status: active
---
# Moving a chat: the rebuilt design (card #64)

Destin approved rebuilding before the merge (2026-12-22, deck `mesh-sync.simplify` Q-1), after a debate with Gemini Neon.
Three rounds: two blind designs, each attacking both, then both attacking the merged one
(`docs/active/reviews/2026-12-22-mesh-simplicity/move-debate/`; the r3 files hold the full event sequences and code lines).
Both agree **the device running the chat makes a move official**. This version holds round 3's fixes. It replaces the
seal/hold parts of `2026-12-16-mesh-one-writer.md`. "Leaving", "owner" and the rest are code words, never screen words.

## The rules
1. **One owner, named by the chat's log.** Whether its program is up is only the owner's live report.
2. **Only the owner gives a chat away**, only after its program has provably exited, its file is read to the end, and the
   target has said it holds that exact last line. One disk write is the move. Otherwise a person presses Continue here.
3. **One start gate for every start**, and one rule that ends what isn't ours, run whenever the log changes or a session appears.

   | The log says | A start | A session already open |
   |---|---|---|
   | me, or nobody, and not leaving, file placed, last run's program gone | yes | stays |
   | another device | no: open it as a view of that device | ended, with retry |
   | me again, but another device had it since this session began | yes, fresh | ended (a session belongs to the entry it began under) |
   | unsettled | only by Continue here | stays, unless two Continue-heres conflict: takes no new messages |
   | not loaded yet | waits up to 10 s (the ordinary "starting" state), then starts: no popup, no new words; a damaged Mesh never locks anyone out | looked at again once the log loads: ended (and opened as a view) if another device has the chat |
   | Mesh off, or a new chat | yes | stays |

   Device-list news is applied before a chat's log ends anything. A device its own log names may start after 10 s without news
   from the others; it stops when it hears. Until step 7 this rule must not end the giver's session during an old-style move.
4. **No timer ever lets a message through.** Timers cancel, or change what the screen says. Rule 3's 10 s are the only waits
   that let a start go ahead.
5. **Not proven means unknown.** A message handed to the program but not found in its file is never sent again by itself, and
   never stops counting as unconfirmed because time passed (today: after 10 s).
6. **Online but silent is not off.** It is "not answering, try again".
7. **Exit not proven: nothing is reopened and nothing is given away.** Force it to end, say it couldn't stop, keep trying.

## The new log entry
A `takeover` with reason `hand-over`: `{ parent, to, lines, hash, mode }`, signed by the owner its parent names (`version`
travels only in `ready`). It is the move, the last line and the permission mode in one, and replaces the seal,
`sealedMode`, holds and renewals.

**Removed devices (settled 2026-12-22 by the security work, scratch/64-secure 1e05b3f8f):** every entry a member holds counts for
ever, also when its writer is removed later; a removed device can hand over nothing new. So the giver being removed does not
undo a move, and B needs no signed receipt. B still answers with a plain "got it", so A can say when it is safe to close.

## The messages
- `give` (asker to owner): run this chat on B. With `check`, only ask; the answer carries a number the owner made up. The number
  names the request: valid 2 minutes by the owner's own clock, several may be open, a repeat gets the same answer or "in
  progress". A late request does nothing, and no two clocks are compared.
- `ready` (owner to target): can you run this (installed, signed in, project, model, this exact mode), and do you hold THIS
  version to line N with this hash, readable here? No while an old session of the chat is open. A yes covers that one entry for
  2 minutes; a phone says yes only while it holds its wake lock. The fetch reports progress; there is a total cap.
- `answer`: yes, or a named reason.
- The owner's live state (starting, running, stopped and why) goes to the asker and watchers through today's watch traffic.

## A move, A to B, whoever asks
1. A marks the chat *leaving*: sends AND changes of mode, model, effort and fast are refused; a message stays in the sender's box.
   Refuse the move by name if a reply runs, a start is under way, a mode change is settling, or a message is waiting or
   unconfirmed.
2. A brings its store up to its file and asks B `ready`. A's program is still open: a no or silence ends it, nothing changed.
3. A checks step 1 again, notes the mode, closes the program with proof of exit, reads the file to the end, asks `ready` for the
   final line. Watchers are told "moving". A no: A reopens the chat if it was open before, "not moved".
4. **A writes the hand-over to disk.** A stays awake and repeats it until B's "got it", saying to keep the device open.
5. B answers "got it" and starts by itself only if its own `ready` for this entry is under 2 minutes old. Otherwise it reports
   "stopped" at once and starts when opened.
6. Screens say "Moved" only when B reports running. An asker that slept reads the log and B's state first.
7. **Failed start:** B keeps the chat and says why, with Try again and "Send back to A" (an ordinary move). No automatic move
   back [DESTIN: on the deck; both designers recommend this].

A closed chat moves the same way without step 3's closing; its mode is its last one.

**Continue here** (owner silent and not connected): today's flow and `pointToKeep`, with the warning, also while unsettled (it
names every tip, and each unchosen line is kept in full from where it differs).

**Order** (`decide.ts`), for lines that split from the same entry: if exactly one of them has a person's Continue here since the
split, it wins, at any length; otherwise today's rule. Only `continue` counts, never `chip`. This is
deliberately less than "most Continue-heres wins", which could go in circles and flip on removals. It only chooses the main
chat: the other line is kept in full as a second version (r3-gemini 3a and 7b show how today's tail sums lose it).
Hand-overs carry an import's `combine` like claims do, and rank above a claim of the same length.

**A device that was taken over** shows its waiting, stopped and unconfirmed messages as "not sent" or "not known", with Send
here and Discard. Never sent by themselves.

## Kept
Store, replicator, versions, tails, the message queue and send ids, held (stopped) messages, drafts, control-log transport,
relations for imports, `real-prompt.ts`, `watch/`, `open-watch.ts`, `ensureRunning`, feed catch-up.

## Build order (the app works, and the random simulator passes, after each)
1. Simulator: clocks, lost devices, late frames, a kill between any two writes, slow exit, lost answers, removing the giver after a
   move, returning to a device with an old session, a queue left behind, two offline Continue-heres.
2. The start gate and the ending rule (table above).
3. Repairs worth having alone: proof of exit (native chats need their own); online-but-silent is not off; unconfirmed messages
   don't expire; mode and model changes blocked while a chat is leaving. `STALE_MS` stays until step 7: old moves need it.
4. One record per chat for its file: `{file, resume id, entry it began under, process}`.
5. The order rule, full second versions, Continue here while unsettled. Re-run the decide fuzz tests.
6. Readers learn the hand-over; then moves switch to `give` / `ready`. All test devices update together; no Mesh
   build is released before this. Two-computer run.
7. Delete the old path: seals, hold/release/cancel, renewals, limbo, take-back, `STALE_MS`, `handed-*.json`, `#newsPending`.

**Stop and rethink** if the simulator can't pass "remove the giver" or "the losing line is kept in full".

## Must be tested against the real program
Lines written while closing or after exit; helpers that outlive it; a program left behind when the app is killed; file changes
without a report; start time of long chats, and an expired sign-in that hangs instead of failing; how often a start fails after a
good `ready`; Stop pressed just after sending, then a move.

## To try on a real Mac
- A project folder whose path a chat recorded with different capitals than the folder has on disk (a Mac treats them as one
  folder; the app compares them as two): does the chat still find its project on the other computer?
