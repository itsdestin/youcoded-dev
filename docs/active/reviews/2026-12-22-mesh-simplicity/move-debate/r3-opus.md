# Round 3 (Opus): attacking FINAL.md

Read, not run. A gives, B receives, C is a third.

## Real holes

**1. Removing the old device undoes its moves. Certain, in ordinary use. P2, P3.**
Move the chats from laptop A to desktop B, sell A, remove A. FINAL relies on the remaining devices' cut-offs, but nothing writes any: `service.ts` calls `makeRemoveEntry` without one, and `host-change.ts` lists witnesses as "NOT built". `decide.ts` then voids everything A signed. Today the *receiver* signs a move, so that is harmless. Now the *giver* signs, so every chat B still holds by A's hand-over loses its owner, and another device may claim its own older copy (`ruleNineClaim`).
*Fix:* "On hearing a hand-over, before starting, B signs a receipt: a `takeover` with reason `received`, the hand-over as parent, at the same line. It keeps the chat B's if A is removed." It reuses today's code and tells A that B has the chat.

**2. A session on the right device but the wrong branch. Unlikely, severe. P1, P2.**
A runs the chat offline. C continues it, works, then moves it back to A, whose old session is still open or slow to end. The log names A, so rule 3 leaves that session running without C's turns.
*Fix:* "A session belongs to the entry it started under. If another device has held the chat since, it is ended even when the log names this device again. `ready` answers no while an old session is open."

**3. The ordering rule can hide the losing line. Likely after a split. P1.**
If the loser is just dropped as a candidate, `decide.ts` makes it a tail, shown only once its *writer* speaks or is removed. If that device is off for months, work other devices already hold is invisible.
*Fix:* "The rule only chooses the main chat, without waiting for a relation. The other line stays a second version unless a relation proves it adds nothing."

**4. "Continue-heres" are miscounted. Certain during steps 4 to 6. P2.**
Today's ordinary moves also write `takeover`, reason `chip`. Counted, a move can tie with or beat a person's Continue here.
*Fix:* "Do not count `chip` or `received`."

**5. Several roots can make the rule circular. Unlikely; imports make it possible.**
A take can name parents from two roots. X beats Y through one, Y beats Z through another, while X and Z share none.
*Fix:* "Lines linked by shared roots, directly or through another line, form one group. A line's count is the highest along any path. Between groups, today's rule."

**6. Rule 3 leaves three cases open. P2, P3.**
- *Unsettled* (occasional): `decide` answers `pending`. Read as "nobody", any device may start.
- *Never loads* (rare): a damaged Mesh blocks every resume for ever.
- *Out of date* (common): a laptop opened offline after C took the chat is still named by its own log. After 10 s it starts C's chat, which rule 4 says cannot happen.

*Fix:* "Unsettled: nothing starts except by Continue here; a running session stays until it settles. Not loaded after 10 s: say so and offer Open anyway, checked once the log loads. Rule 4's second exception: a device its own log names may start after 10 s without news, and stops when it hears."

**7. The lid closes before the entry leaves. Likely. P3, P4.**
A writes the hand-over, but sleeps before sending it. Others see A as an owner that is off. Next morning A sends it. B's app ran all night, so "this same run answered `ready`" still holds, and B starts unprompted.
*Fix:* "A stays awake and repeats the entry until B's receipt; until then it says 'keep this device open'. B's `ready` covers one exact entry and line, for two minutes." If A sleeps anyway, Continue here on B loses nothing.

**8. Messages left on a device that was taken over. Likely when it happens. P1, P4.**
A phone's message enters A's queue; A drops off; C continues. When A returns its session ends, and `ClaudeQueue.close` keeps the message, paused, under A's old conversation. The chat on A is now a view of C, with C's queue. I found nothing that shows A's leftovers.
*Fix:* "Waiting, stopped and unconfirmed messages are shown in that chat on A as 'not sent' or 'not known', with Send here and Discard. They are never sent by themselves, even if the chat returns."

**9. A phone asks and loses the answer. Fairly likely. P4.**
Its screen locks and it asks again. The one-use number is spent, so it hears "no" while the move succeeds.
*Fix:* "The number names the request. A repeat gets the same answer or 'in progress'. On waking, the asker reads the log first."

**10. A phone as target. Fairly likely. P1, P3.**
Phones keep only recent chats by default (`storage-policy.ts`), yet the store still counts lines it let go. A phone could "hold line N" and be unable to write the file. It may also be suspended after `ready`.
*Fix:* "`ready` means every line is readable here, using today's fetch, and kept until the program starts. A phone answers yes only while holding its wake lock."

**11. No proof of exit. Rare. P2, P3.**
`stopSessionForHandoff` can answer "unknown", leaving a session that refuses input. Also, a program may outlive a killed app, and the gate would start a second.
*Fix:* "Unknown: force it to end. Still unproven: not moved, say so, keep trying. The gate checks that the last run's program is gone."

**12. A late failed start gives the chat away. Occasional. P4.**
B opens the chat a week later, signed out, and it jumps back to A.
*Fix:* give back only for the start that hand-over caused, with nothing added since.

## What can still be removed

**The automatic move back.** B keeps the chat, says why, and offers "Send back to A". That removes `start-failed`, the never-bounce rule, hole 12 and most of "the old chat closes and reopens", for one tap. I recommend it; Destin decides. The rest earns its place.

## Is the build order safe?

Yes, with these changes:

- **Step 1** also adds: removing the giver after a move, returning to a device with an old session, a queue left behind, a phone that let old lines go.
- **Step 2** must not end the giver's session while an old-style move is unanswered; today's take-back needs it until step 6.
- **Step 4** needs fixes 3 to 5. **Step 5** needs fix 1.
- **Step 6:** an older build ignores the new entry and still sees A as owner, and `format` only shows a notice. Update all test devices together, and release no Mesh build before this one.
- **Step 8** can move earlier: holes 2 and 11 need the entry and process recorded beside the file.

## Build it?

**Yes.** These are missing sentences, not a wrong shape. Steps 1 to 3 can start once fixes 2, 6 and 11 are in the text; fixes 1 and 3 to 5 before step 4; the rest before step 6. If the simulator cannot pass "remove the giver" and "the losing line stays visible", stop there.
