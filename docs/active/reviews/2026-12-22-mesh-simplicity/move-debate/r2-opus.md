# Round 2 (Opus)

I read code; I ran nothing. "Holder" means the device that owns the chat. A runs it, B is the target, C is a third device.

## 1. Attacks

### On r1-gemini

1. **A person's "Continue here" loses to an old ticket (breaks P2, P4).** A sends B a ticket at epoch 5 and dies. B is asleep; the relay holds the ticket. On C the person presses Continue here: `TAKEOVER(6)`. C gets +1, not +2, because only a device itself in UNCERTAIN gets +2. Hours later B wakes, starts, and writes `CLAIM(6)`. The winner rule is `(epoch, kind == CLAIM, hash)`, so the claim wins. C is stopped, perhaps mid-reply, by a move the person had given up on.
2. **Nobody can name the owner during the slowest step (P4).** From ticket to claim, B fetches, writes the file and starts a program: up to 65 s. A may not run the chat, and B does not yet own it. If the claim is delayed, A reaches UNCERTAIN and offers Continue here on a chat that is running well on B. Pressing it cuts B's reply.
3. **A program runs before anyone owns it (P1).** B starts the program, then claims. Lines written in between belong to no ownership entry, though every store entry must name one. If B declines, their place is undefined. Continue here has the same order.
4. **The lid closes (P3).** The commonest move is "to the desktop", then the laptop shuts. If B's start fails, B declines to a sleeping A. The owner is now asleep and bound by its ticket, while B, which is on and holds everything, owns nothing.
5. **A late request moves the chat (P4).** `MoveRequest` is checked only against the epoch, which may not change for weeks. One delayed overnight still counts.

"A failed start never changes the owner" is also only partly true: if B claims, dies and then cannot restart, B owns a chat it cannot run.

### On r1-opus

1. **It can repeat a message (P1).** I said that after the program is dead, a message missing from its file was never recorded, so it is safe to type again. That is wrong. The program can run a tool and die before writing. Today's queue is right: missing proof means *unknown*, never permission to resend (`claude-queue-evidence.ts`).
2. **A stale pass can start B (P2, briefly).** A passes to a B that has just vanished, then takes the chat back. B wakes, receives only the pass, waits its 10 s and starts. It stops on hearing the take.
3. **A failed start can strand the chat on B (P3, partly).** If A is asleep, B cannot give it back. The screen says so and any device can take it, but it needs a person.
4. **Two takes can tie**, and the worse one may win.
5. **A slow holder is treated as off (P5).** Ten seconds of silence and one tap can cut a reply.
6. **It rebuilds too much.** New sections, record types and an outbox replace a store and queue that already do those jobs.

## 2. Who is right

**The owner should make the move official.** I tried to change my mind and could not.

Without a trusted server, some moment always exists when one side does not know what the other did. The only choice is what falls inside it. With the owner deciding, it is the delivery of one small entry. With the target deciding, it is that plus fetching, placing and starting: the slowest and most failure-prone step. A target that owns the chat can also report its own failed start truthfully, retry, or pass the chat on, without needing a sleeping laptop.

Gemini's real gain, that a failed start leaves the old chat untouched, can mostly be had by asking B hard questions *before* A stops. A start that fails after those checks costs a move back.

I did change my mind on resending (attack 1) and on building a new store.

## 3. The reduced design

**One new log entry, written only by the holder:**
`hand-over {parent, to, lines, hash, mode, reason: moved | start-failed}`

It is the move, the final line and the permission level in one. It replaces the seal and the separately saved mode. Continue here keeps today's `takeover` entry.

**Two requests and one answer** (today: five request types and an answer):

- `give`: asker → holder, "run this chat on B". With `check`, it only asks.
- `ready`: holder → target, "can you run this, and do you hold it up to this line?"
- `answer`: yes, or a named refusal.

**The move:**

1. The asker sends `give`. It quotes a one-use number from the holder's latest `check` answer, forgotten at restart or when the holder changes. A late request fails without comparing clocks.
2. A marks the chat *leaving*: new messages are refused and stay in the sender's box, as today. If a reply is running, or any message is waiting or unconfirmed, A clears the mark and refuses by name.
3. A brings its store up to its file, then asks B `ready`. Nothing has closed yet.
4. A stops the program **with proof of exit**, reads the file to the end, and asks `ready` again for the final line. No answer: A opens the chat again and says "not moved".
5. **A writes the hand-over entry to disk. That is the move.**
6. B hears the entry and starts the chat. B starts by itself only if this same run of its app answered `ready`; otherwise it waits until someone opens the chat. An entry delivered days late therefore starts nothing.
7. The asker opens the chat on B by today's watch path, which starts a closed chat on demand. "Moved" is shown when that view is live. Until then: "Handed to B; not known yet whether it has started".

**Failed start:** B makes the same move back with reason `start-failed`. A chat received with that reason is never given back automatically. If A does not answer, B keeps it and says why.

**One start gate:** every start asks "does the log name me, and is the chat not leaving?" Whenever the log changes *or a session appears*, a session the log gives to another device is ended.

**One ordering rule, added to `decide.ts`:** among entries that grew from the same root, the line with more Continue-heres wins, counted from the entries, not stored. So a take beats a hand-over it did not know of. When only one device is on, pressing Continue here again beats an unsettled tie, and the losing line stays as a second version. This fixes my attack 4 and a gap in today's code: `takeOver` refuses with "checking" while two entries are unsettled, and only the author of the longer copy may settle them (`host-change.ts`, `relations`). If that device is lost, the chat appears stuck until it is removed.

**What I removed from r1:** sections, `got`/`seen`/`stopped` records, outbox, SYNC, STATE, SEND and GOT as new messages (existing traffic does these), term and step fields, the separate `return` kind, automatic resending, the beat window, and the 10-minute wait (today's refusal stays; the screen may ask again).

| | Today (move path) | r1-gemini | r1-opus | Now |
|---|---|---|---|---|
| States | about 27 sets and flags | 6 | 5 | 5 |
| Move messages | 6 | 5 of 11 | 3 of 7 | 3 |
| Timers | about 20 | 6 | 6 | 5 |
| New log entries | seal, saved mode | 3 kinds | 3 kinds | 1 kind |

Today's figures are from existing-review.md. The five states are elsewhere, closed, starting, open, leaving. Only "mine or not" is durable, and the log holds it. I could not remove another truthfully.

The five timers: wait for news before a start or take, 10 s; `ready` without progress, 20 s; program closing, 15 s (today's value); program starting, 60 s; the asker's wait, 90 s, after which it reads the log or says "not known". None lets a message through. Only the first can let a start go ahead, after a device stayed silent; r1 wrongly said no timer could.

**Promises:** P1: the final line is confirmed before the entry, and unknown messages are never resent. P2: gate, ordering rule and proof of exit. P3: a take needs no one's agreement. P4: "moved" needs B's live view. P5: checked while messages are refused. P6: the mode is in the entry. P7: every wait ends.

## 4. Fitting it to today's code

**Kept as it is**

- `store/`, `replicator/`, versions, takeover children and tails (`released`). They already are my "sections".
- `claude-queue*.ts`, send ids, receipts, held (stopped) messages and drafts.
- `control-log.ts` transport, removals and their cut-offs, relations for imported copies.
- `real-prompt.ts` for offline Continue here; `watch/`; `open-watch.ts`; feed catch-up and the "behind" refusal.
- `ensureRunning` (one start per chat) and on-demand start.

**Replaced**

- `move-chat.ts`: the holder runs the move, not the asker.
- `host-change.ts` `takeOver`: only for Continue here; the waits for a named or sealed copy go.
- `move-follow.ts` `HandOver`: becomes the "end what is not mine" rule, with its retry.
- `endSession` (`mesh-move-host.ts`): it uses ordinary `destroySession`, whose result does not prove the program ended; `session-manager.ts` says so itself. Use `stopSessionForHandoff`, which waits for the exit message. If the answer is "unknown", no entry is written. That call covers Claude chats only; native chats need their own proof.
- The file binding: one record per chat, `{file, resume id, host entry}`, instead of about seven places.

**Deleted**

- `control/seal.ts`, `sealHead`, `sealedMode`.
- The hold, release and cancel roles, renewals, limbo, `startWord`, `heard`, `takeBack`, `#heldClosed`, `#cancelled`, `#committing`.
- `handed-*.json`, `#newsPending`.
- `STALE_MS`. It compares two devices' clocks, so if they differ by over two minutes every real move is refused as "stale". That breaks "clocks can be wrong" today.

**Build order.** The app works after each step, and the random-moves simulator already in the integrate tree must pass each time.

1. **Extend the simulator:** wrong clocks, a device lost for good, late frames, a kill between any two writes, a program slow to exit.
2. **Start gate and continuous rule.** Fixes two devices running from a stale button. Independent of everything else.
3. **Three repairs to today's move:** proof of exit; replace the clock check; treat a holder that is *online but silent* as "not answering, try again", never as off. Today one 4-second silence counts as off.
4. **Ordering rule in `decide.ts`**, and Continue here allowed while unsettled. Re-run its fuzz tests.
5. **Teach every reader the hand-over entry**: `entries.ts`, `decide.ts` (including removal rules), `become-host.ts`, tails, chat list. Nobody writes it yet.
6. **Switch moves to `give` / `ready`.** Keep the old path in the code, unused, for one round of two-computer tests.
7. **Delete the old path.**
8. **One file record.** Separate cause, separate change; it can go earlier if file bugs continue.

Steps 2 and 3 are worth having even if the rest is never built. Steps 4 and 5 carry the most risk, because they touch the rules every device must agree on.

A build that does not know the new entry ignores it and would still name A as the holder. Before step 6, every device in the set must be new enough; the log's existing `format` entry looks like the place to require that. I did not check whether any released build has the Mesh on.

**The simulator should add:** no hand-over is written without proof of exit; its line was confirmed by the target; no program starts on a device the log does not name; a take is never beaten by a hand-over that did not know of it; changing clocks changes nothing.

## 5. Still disputed, or needing a real test

**Decisions for Destin (people will notice)**

- After a rare failed start, the old chat closes and reopens. Today it stays open.
- What an old "Try again" or Resume row does when the chat now runs elsewhere. I suggest opening it as a view of that device, or the Continue here question if that device is off.
- A move is refused while a message is unconfirmed; the person must first resolve or dismiss it.

**Disputed with r1-gemini**

- Owner or target commits. Section 2 is my case. The test that would change my mind: if starts often fail *after* a good `ready`, moves back will be common and Gemini's order looks better. Measure this on two real computers.
- Its wish to keep an untouched chat on A until B runs. This cannot be had without a time when nobody knows who owns the chat.

**Unproven parts of my own design**

- The ordering rule for chats with several roots (imported copies). I limit it to entries with a common root; only fuzzing can show that this is safe.
- When a take meets a longer unseen line, every line must land in the main chat or a second version, with no gap between the two cut points.
- An unconfirmed or stopped message left in the queue of a device that was taken over must be shown when it returns. I did not trace this.

**Tests against real Claude Code**

- Which lines it writes while closing, and whether any appear after the exit message.
- Whether a helper process can outlive it and still write to the file.
- Whether it ever changes files without the session-start report.
- How long a long chat takes to start, against the 60 s limit.
- How often a message is handed over but not recorded for over 10 s. Today it then stops counting as "reply running" (`SEND_IN_FLIGHT_MS`, `session-record.ts`), so a move can go ahead over it. My "unconfirmed" check must not expire.

**Not solved by either design**

- "Unreachable" is a guess. A take from a device that is behind can use an older permission level or cut a reply. The warning must show the level and how old the copy is.
- What never left a device that never returns is lost.
