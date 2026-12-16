---
status: active
---
# One writer per chat (card #64)

Approved by Destin 2026-12-13 ("okay yeah build the proper fix"). Phases A-C are built: 0a23e5cac, 33830f471, bff514593. Phase D remains.

## Invariant
At most one device appends to a chat's main lineage: the holder named by the newest settled host entry. Anything another
device writes is the next holder's continuation of the sealed head, or a labelled side version. A chat with control entries
never gets a new root or lane. Nothing is deleted.

## How a handover works
- Holder: sends held, refused while a reply runs, feed catches up to the file, writes a signed `seal`
  { lease, lines, hash, replyEndLines }, then answers the move. Only the holder's newest seal for that lease counts.
- The holder's session is NOT ended before the seal: the window needs the old tab until the new view opens (draft carry, failed move).
- Taker: waits for the sealed head (12 s, then the existing "still checking" refusal and retries). Its point comes only from that head.
- After the seal: exit bookkeeping never makes a side version; a real message becomes one labelled side version on every device.
- Holder offline or vanished: the existing Continue here flow, no wait, never a hard block. First claim heard wins.
- No new screens or sentences.

## Phase D (about 1.5 days)
1. Races and restarts: two takers, three devices, phone-sourced sends delivered once, sleep mid-move, restart mid-move,
   holder vanishing before and after the seal.
2. Deterministic simulation (serviceWorld, virtual clock) over every causal ordering of: holder appends, holder feed looks,
   seal written, seal replicates, takeover written, taker's file placed, taker's Claude appends, holder's late append, holder
   feed looks again, replication to a third device. Full set behind an env flag; a seeded 60-order sample in the normal suite.
   At quiescence: (I1) every line is in the main lineage or exactly one side version, on all devices; (I2) no new root or lane;
   (I3) one list row, same main head and host everywhere; (I4) taker's resumed file = sealed head + its own lines;
   (I5) after the seal only the taker appended to the main lineage; (I6) nothing deleted.
3. Remove interim pieces the simulation proves unreachable for leased chats (feed twin/lane logic, restartFromFile);
   keep them for chats with no control entries, plus SessionStart adoption, the stamped-copy fold and the message audit.

Then: full check, fresh review, a two-computer run.
