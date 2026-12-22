# Moving a running AI chat between a person's own devices: the problem

You are asked to design this from scratch. A version exists and works most of the time, but it has needed fix after fix.
We want the simplest design that cannot fail in those ways. Read this first and design before you look at the existing code.

## The setting
- A person has 1 to about 10 of their own devices, paired with each other: computers and phones. Any may be asleep, off or
  offline for minutes or months. There is no trusted server. A relay passes end-to-end encrypted messages between devices and
  holds them for devices that are off. It can delay, drop or reorder them. Devices may later also talk directly over wifi.
- A chat is run by an outside program (Claude Code, which we cannot change) as a child process on ONE device. It appends lines
  to a chat file (JSONL) there. "Resuming" a chat means starting that program on a file that holds the whole chat so far.
  - It can take 1 to 60 seconds to start, and can fail (not signed in, not installed, folder missing, crash).
  - Two programs on one chat, on one or two devices, make two diverging chats. There is no merge.
  - The program writes the file a little after it shows text. It may write some last lines while closing.
    It can start a new file for the same chat, or rewrite the file.
  - While a reply is running, stopping the program loses the rest of that reply.
- Every device keeps an append-only, hash-chained, signed copy of each chat ("the store"), fed from the file on the running
  device and copied to the others. A copy can be behind by seconds or, for a device that was off, by months.
- Every device also keeps a small signed log per chat (who runs it, name, settings). Entries are never deleted. Any two devices
  holding the same entries work out the same answer. A device can be behind on entries too. Clocks can be wrong.
- Any device can watch a chat live and type into it. Its messages are passed to the device that runs the chat.
- Devices can be removed (lost, stolen, sold) and must then have no say.

## What a person does
1. **Move:** from any device, "run this chat on device B" (A runs it now; the asker may be A, B or a third device).
2. **Continue here:** the device running the chat is off or unreachable; the person takes the chat over here. Must be allowed,
   with a warning, even with no other device reachable.
3. Types while a move is going on; stops a message; closes the lid; loses the network; kills the app; moves it straight back.

## Promises (these are fixed)
P1. Nothing a person sent and nothing the AI finished is ever lost or doubled. What cannot fit in the main chat is kept
    as a labelled second version.
P2. Never two devices running one chat while they can reach each other. After a "Continue here" with the other device off, the
    old one stops as soon as it hears.
P3. A chat is never stuck: some reachable device can always run it, and a failed move leaves it where it was or says where it is.
P4. What the screen says about where a chat runs, and whether a message was sent, is true, or it says it does not know.
P5. A reply that is running is never cut off by a move while the running device is on. (The move waits or is refused.)
P6. The chat keeps its settings, including how much it may do without asking, exactly.
P7. A normal move takes a few seconds. Waits have an end.

## Failures the current version had
- Turns lost at the end of a move, because the new device started from a copy that was a little behind.
- A message the person had stopped was lost after a move.
- An old statement of "the chat ends here" was used for a later move, dropping newer turns.
- Two devices ran the chat: a session started from a stale button, or a device that was slow, not off.
- "Moved" was reported, but the chat ran nowhere: the new device failed to start it, or was lost at that moment.
- A chat given to a device that had just disappeared could not be taken back.
- The old device's last lines, written while closing, arrived after the new one had started.
- After a restart, a device followed the wrong file for a chat, or none.
- A pause on sending expired during a slow move and a message slipped in.
- The app was killed at each step of a move.
- Straight back again (A to B to A) used the first move's leftovers.
