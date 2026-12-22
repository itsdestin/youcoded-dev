# Moving a chat: a design from scratch (Opus, round 1)

## 1. The idea

**Owning a chat and running its program are different facts.** Devices agree on one durable thing: the *baton*, which names the owner. Whether the owner's program is up is only reported by the owner. Four rules:

1. **Only the owner gives a chat away, and only after its program has exited and its file has been read to the end.** Otherwise a person presses "Continue here".
2. **The baton itself says where the chat continues from.**
3. **Each ownership has its own section of the store, written only by that owner.** Whatever the next baton did not continue from becomes a second version.
4. **Nothing expires into permission.** A timer may cancel something or change the screen's words, never let a message through.

## 2. What is stored

**Baton** (an entry in the chat's signed log):
`{chat, term, step, owner, from, base, kind: pass | take | return, previous baton, signer}`

- `base` = (section, line count, hash): the exact last line continued from.
- **Pass / return:** same term, step + 1. Valid only if signed by the owner of the previous baton.
- **Take:** term = highest known + 1, step 0. The signer always names itself.
- **The current baton is the highest (term, step).** Two takes can tie on both; the longer `base` wins, then the lower hash. A take therefore beats everything the old owner did without knowing of it, even moving the chat elsewhere.

**Section** (the store, one per baton): append-only, signed by that baton's owner, starting at `base`. It holds these records:

- `line`: a line from the program's file.
- `rewrite`: the program rewrote its file; the new content follows. Older lines stay; resuming uses the latest rewrite onward.
- `got(id, text)`: the owner accepted a message.
- `seen(id)`: it appeared in the program's file.
- `stopped(id)`: the person stopped it.
- `settings`: the full settings, including permission level.

**The main chat** is the current baton's section, preceded by its base, and so on back. Everything else is a labelled second version. Settings are the last `settings` record in the main chat.

**Run note** (local, one per chat): `{baton, file path, process id and its start time, how much of the file is stored}`.

**Outbox** (local, on every device): messages typed there and not yet seen in this device's copy of the chat.

## 3. States: five, per chat, per device

| State | Meaning |
|---|---|
| **Not mine** | The current baton names another device |
| **Stopped** | Mine; no program. May carry a reason ("not signed in") |
| **Starting** | Mine; program launching |
| **Running** | Mine; program up; the only state that accepts messages |
| **Stopping** | Mine; program closing for a move |

Only "mine / not mine" is durable; an app restart puts the owner in Stopped. A requested move is a note in the owner's memory; a restart forgets it, which safely means "not moved".

**One start routine**, called by every button and event:

1. Sync with every connected device, for at most 10 s.
2. Is the current baton mine? If not, show where the chat is and stop.
3. If the run note's old process is still alive, kill it and wait for its exit. Read the rest of its file into the section that note names.
4. Same baton as the note, and the file still matches what was stored: use that file. Otherwise **write a new file from the main chat**. Save the run note, launch, then add the process id.
5. Program up: check the baton again. Running.

A lock per chat covers steps 3 to 5.

**Whenever a higher baton naming another device arrives:** kill the program at once, read its file to the end into my old section, become Not mine.

## 4. Messages: seven

| Message | From → to | Meaning |
|---|---|---|
| **SYNC** | any ↔ any | "My highest baton and how far I have each section"; missing entries and lines follow. Sent on connection and at every change |
| **STATE** | owner → all | Baton, state, reason, move progress or refusal, beat number |
| **MOVE** | asker → owner | "Run it on B"; quotes the latest beat |
| **PREP** | owner → target | "Can you run this, and do you hold it up to position P?" |
| **READY** | target → owner | "Yes, up to P", or "No, because…" |
| **SEND** | any → owner | A text, a stop, or a settings change, each with an id |
| **GOT** | owner → sender | "Stored", or "not me; here is the baton" |

Every message carries the sender's highest baton and may be repeated, late or reordered. PREP and READY carry a move id, so an old READY matches nothing. MOVE must quote a beat from the owner's live window, so one that sat in the relay overnight is refused.

## 5. Timers: six

| Timer | When it ends |
|---|---|
| Sync before start / before a take: 10 s | Go on without the silent devices |
| PREP without progress: 20 s | Move cancelled; the owner carries on |
| Program closing: 10 s | Force-kill, still wait for exit |
| Program starting: 90 s | Kill it; counts as a failed start |
| Move waiting for a reply to finish: 10 min | Move refused: "still replying" |
| Live window: 30 s without STATE | Screen says "not heard from since…"; older MOVEs refused |

All are elapsed time on one device; network resends are not counted.

## 6. A normal move, A to B

1. The asker sends MOVE to A. If the asker is A, this is a local call; for B or C nothing else differs.
2. A checks that it owns the chat. If a reply is running, the move waits visibly, cancellable.
3. A sends PREP with its current position. B checks: program installed, signed in, folder present, these exact settings supported. It fetches what it lacks and answers READY. **A is still running normally.** "No" ends the move.
4. If a reply has begun, wait again. Otherwise Stopping: A accepts no messages, closes the program, waits for exit, reads the file to the end.
5. A sends PREP again with the final position. B answers READY. If B is silent, A restarts and says "not moved".
6. **A writes the pass to disk. This is the move.** A is now Not mine. It sends the baton through SYNC.
7. B sees that it is the owner, runs the start routine, and sends STATE: starting, then running.
8. Only then do screens say "Moved"; before that, "Handed to B, starting".

**Failed start.** B is Stopped with a reason. If its baton is a `pass`, B makes one ordinary move back to `from`, written as `return`. A failed `return` is never bounced. If A does not answer, B keeps it: "On B, could not start: reason", with Try again and Move.

## 7. Continue here

On C, with owner A silent:

1. C syncs for up to 10 s. If A answers, this becomes a normal move to C.
2. Otherwise C warns: "A has not answered since 14:02. This copy ends at … A may have more. It will run with: *asks before edits*." If the baton changes meanwhile, the warning is redrawn.
3. On confirmation, C writes a take with `base` = the furthest point of the main chat it holds, then starts.

A device that cannot run the program can take the chat and at once move it on.

**A returns.** The start routine syncs first, so A normally learns before starting. If running, it stops. Its lines past C's base appear everywhere as "Second version, from A".

**Straight back, A to B to A.** Three batons, three sections, a fresh file for the last.

## 8. Messages a person types

Any device saves it in the outbox, then SENDs to the owner, one at a time. The owner, only in Running, writes `got`, answers GOT, then types it into the program. When the line appears in the file it writes `seen`. An id already in the main chat gets GOT and is not typed again.

An outbox entry goes only once this device's own copy contains it.

**What happens to an unfinished message depends only on how the baton changed:**

- **Pass, return, or restart of the same owner:** the old program is dead and its file fully read, so "`got`, not `seen`" means the program never recorded it. The owner types it in. Outbox entries go to the new owner.
- **Take:** the old owner may have acted on it, so nothing is resent automatically. The screen says "Sent to A; not known whether it was read" with **Send here** and **Leave it**.

**Stopped:** the owner writes `stopped(id)` before interrupting. A stopped message is never typed again. If the program never wrote it, it stays visible from its `got` record, marked "stopped", with Send again.

**Typed during a move:** it waits in the outbox, shown as "waiting".

Screen words: *waiting* (in the outbox), *with A* (GOT), *in the chat* (`seen`), *not known*.

## 9. Which file

The run note is the only answer. If the program announces a new file, or one appears that names the noted session as its origin, the note is updated before any line is read from it. If the note is missing or the file does not match, the app never guesses: it writes a new file from the store.

## 10. Removed devices and wrong clocks

A removal entry names the last log entry and section position accepted from the removed device. Later ones are ignored; if several removals differ, the earliest cut applies. A removed owner's chat reads "Not running anywhere", with Continue here. If an ignored pass had given the chat to B, B stops; B may take, continuing from its kept section. Takes by remaining devices stand.

Clocks decide nothing; shown times are labels.

## 11. Death at every step

| Dies | A | B |
|---|---|---|
| Before stopping (1–3) | A still owns it; restart runs it | Move cancelled |
| While stopping (4) | Restart kills leftovers, reads the file, runs | Noticed at step 5; A restarts |
| Before the pass is on disk (5) | Same | Same |
| Pass written, not sent (6) | Others say "A, not heard from". On return A sends it and B starts. A take made meanwhile wins | – |
| Pass sent, B not up (7) | No effect; B starts | A says "Handed to B, no answer", offers Continue here. B returns, syncs, sees any take, does not start |
| Running on B (8) | No effect | Continue here anywhere |

If the asker dies, nothing changes.

## 12. The listed failures

- **Turns lost, copy behind.** Cannot in a move: B confirms the final line before the pass exists. In a take the copy may be behind; the rest returns as a second version. If A never returns, what never left A is gone.
- **Stopped message lost.** Cannot: `got` precedes typing, and the section moves whole.
- **Old "ends here" reused.** Cannot: the end is inside the one baton that uses it.
- **Two devices running, stale button.** Cannot while they are connected: buttons only ask, and the start routine checks. Gap: a disconnection longer than the 10 s sync, closed on first contact.
- **Two devices running, slow device.** Still possible briefly after a warned take; its work is kept.
- **"Moved" but nowhere.** Cannot: "Moved" needs B's own "running". The chat can be stopped on B; the screen says so.
- **Cannot be taken back.** Cannot: a take needs nobody's agreement.
- **Late last lines.** Cannot in a move: exit comes before the final read. After a take they join the second version.
- **Wrong file after restart.** A wrong file is refused and rebuilt from the store. Gap: a new file the program neither announces nor links.
- **Pause expired.** Cannot: there is no pause.
- **App killed at each step.** Before the pass is on disk A owns it; after, B does.
- **Straight back.** Cannot: everything is new each time.

## 13. Count

5 states, 7 messages, 6 timers, 1 agreed entry (3 kinds), 6 store record types, 2 local records.

## 14. What a random simulator should check

Randomly delay, drop, repeat and reorder messages; kill, suspend or disconnect devices between any two disk writes; vary clocks and starts; fire old buttons.

1. No device's program starts unless its own highest baton names it.
2. Never two live programs for one chat on one device.
3. Two connected devices both run a chat only until their next exchange.
4. Same entries give the same owner, main chat and second versions.
5. Every pass's `base` equals the end of the giver's section, and the target held it when the pass was written.
6. No section contains a record not written by its owner.
7. Once all devices reconnect, every finished line and typed message is in the main chat, a second version, or an outbox.
8. No message id is `seen` twice in one main chat, or typed again after a take unless the person pressed Send here.
9. No stopped message is typed again.
10. Without a take, no second versions exist.
11. No reply is cut off except by a take, a stop, or its device dying.
12. Settings at start equal the last ones before `base`.
13. "Moved to B" is shown only after B was running under that baton.
14. If a device able to run the chat is on, a person can always get it running in bounded time.
15. Changing clocks never changes the outcome.

## 15. The three weakest points

1. **Two takes that did not know of each other.** The tie-break is consistent, not wise. A laptop back after a month with its own offline take could win over the device holding the month's work. Nothing is lost, and Continue here on the better one fixes it, but it will surprise.
2. **The edge with the outside program.** `seen` depends on recognising our message in a file we do not control, probably by text and position. A wrong match could lose or double a message. If the program acts, then dies before writing, a restart repeats the action. New-file detection is equally weak. This needs tests against the real program, not a simulator.
3. **"Unreachable" is a guess, and the person carries it.** If B vanishes just after the pass, someone must press Continue here; doing it automatically is unsafe, because B may be starting. A take from a slow device can cut off a reply, repeat a real-world action through Send here, or use older settings than the owner's latest, possibly more permissive. The warning shows the level, but a copy that is behind cannot guarantee P6.
