---
status: draft
---
# Moving a chat: the rebuilt design (card #64)

Destin approved rebuilding before the merge (2026-12-22, deck `mesh-sync.simplify` Q-1), after a debate with Gemini Neon.
Two blind designs, then each attacked both (`docs/active/reviews/2026-12-22-mesh-simplicity/move-debate/`). They started
opposed on who makes a move official and both ended at the same answer: **the device running the chat**. This is the merged
result. It replaces the seal/hold parts of `2026-12-16-mesh-one-writer.md`.

## The rules
1. **One owner, named by the chat's log.** Whether its program is up is only the owner's live report.
2. **Only the owner gives a chat away**, and only after its program has provably exited, its file is read to the end, and the
   target has said it holds that last line. One disk write is the move. Otherwise a person presses Continue here.
3. **One start gate.** Every start asks: does the log name me (or nobody), is the chat not leaving, is its file placed? Mesh on
   but not ready yet: wait. Mesh off: allow. Whenever the log changes or a session appears, a session the log gives to another
   device is ended, with retry.
4. **No timer ever lets a message or a start of someone else's chat through.** A timer may only cancel, or change what the
   screen says. The one exception: Continue here after the other device stayed silent, by a person's choice.
5. **Not proven means unknown.** A message handed to the program but not found in its file is never sent again by itself.
6. **Online but silent is not off.** It is "not answering, try again".

## The one new log entry, written only by the owner
`hand-over { parent, to, version, lines, hash, mode, reason: moved | start-failed }`. It is the move, the last line and the
permission mode in one. It replaces the seal, `sealedMode`, holds and renewals. `takeover` stays, for Continue here only.

## The messages: two questions and an answer
- `give` (asker to owner): run this chat on B. With `check`, only ask. Quotes a one-use number from the owner's latest `check`
  answer, forgotten at restart or when the owner changes, so a late request does nothing and no clocks are compared.
- `ready` (owner to target): can you run this (installed, signed in, project, model, this exact mode), and do you hold it to
  line N?
- `answer`: yes, or a named reason.

## A move, A to B, whoever asks
1. A marks the chat *leaving*: sends are refused and stay in the sender's box. A reply running, or a message waiting or
   unconfirmed: clear the mark and refuse by name.
2. A brings its store up to its file and asks B `ready`. A's program is still open; no answer or a no ends it, nothing changed.
3. A checks again that nothing is running, closes the program with proof of exit, reads the file to the end, asks `ready` for
   the final line and mode. No answer: A reopens the chat, "not moved".
4. **A writes the hand-over to disk.** A is no longer the owner.
5. B starts by itself only if this same run of its app answered `ready`. Heard days later, it starts nothing until opened.
6. Screens say "Moved" only when B reports it is running; until then that it was handed to B and is starting, or is not known.
7. Failed start on B: B makes the same move back with `start-failed`. That is never bounced again. If A does not answer, B
   keeps it and says why; Try again and Move work.

**Continue here** (owner silent and not connected): today's flow and `pointToKeep`, with the warning. Allowed while two entries
are unsettled. The old owner stops when it hears; what it wrote after the cut is a second version.

**Order** (`decide.ts`): among entries from the same root, the line with more Continue-heres wins, counted from the entries. So
a person's Continue here beats a hand-over it did not know of. Ties keep today's rule. Removals keep today's rules (union of
the remaining devices' cut-offs, plus backing): both debaters' own removal rules were broken by the other.

## Size
States 5 (today about 27 sets and flags), move messages 3 (6), timers 5 (about 20): news before a start or take 10 s, `ready`
without progress 20 s with a total cap, closing 15 s, starting 60 s, the asker's wait 90 s.

## Kept
Store, replicator, versions, tails, the message queue and send ids, held (stopped) messages, drafts, control-log transport,
removals, relations for imports, `real-prompt.ts`, `watch/`, `open-watch.ts`, `ensureRunning`, feed catch-up.

## Build order (the app works, and the random simulator passes, after each)
1. Simulator: wrong clocks, a device lost for good, late frames, a kill between any two writes, slow exit, a lost `ready`.
2. The start gate and the continuous rule.
3. Repairs worth having alone: proof of exit (`stopSessionForHandoff`; native chats need their own), no clock comparison
   (`STALE_MS`), online-but-silent is not off.
4. The ordering rule, and Continue here while unsettled. Re-run the decide fuzz tests.
5. Every reader learns the hand-over entry; nobody writes it yet.
6. Moves switch to `give` / `ready`. Two-computer run.
7. Delete the old path: seals, hold/release/cancel, renewals, limbo, take-back, `handed-*.json`, `#newsPending`.
8. One record per chat for its file here: `{file, resume id, entry}`.

## Must be tested against the real program
Lines written while closing or after exit; helpers that outlive it; a program left behind when the app is killed; file changes
without a report; start time of long chats; how often a start fails after a good `ready` (if often, reconsider who commits);
messages unconfirmed past 10 s (today they stop counting as "running").

## Destin sees (asked on the deck)
After a rare failed start the old chat closes and reopens; a stale Resume or Try again opens the chat as a view of the device
that has it; a move is refused while a message is unconfirmed.
