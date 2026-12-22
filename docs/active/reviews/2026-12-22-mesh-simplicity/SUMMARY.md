---
status: active
---
# Mesh simplicity review: what we do about it

Five independent reviews of app commit `3104807a6` (`moves`, `store`, `files`, `devices`, `glue`). All from reading; nothing was run. Nothing starts before Destin has seen the summary (promised to him 2026-12-22).

**Overall:** the foundations are sound (append-only signed copies, one log of who owns what, signed device list, a server that isn't trusted). Not a rewrite. One part needs rebuilding: how a chat moves. The rest is unfinished connections, unused machinery and facts kept in several places. Line estimates below are the reviewers' and unproven.

## Work, in order
| # | What | Kind | Source | Needs Destin |
|---|---|---|---|---|
| 1 | One gate every chat start passes, plus ending any session this device doesn't own whenever news or a session arrives | Rebuild, small | moves 1 | no (opens as watching, already approved) |
| 2 | Holder writes one hand-over entry; seal, holds, renewals, limbo go (about -600) | Rebuild, high risk | moves 2 | yes: go-ahead; old chat closes and reopens on a failed start |
| 3 | One durable record per chat for its file here; one "which copy is the chat" function | Simplify | moves 4, store 2 | no |
| 4 | Projects already synced through GitHub recognised as the same project; "Turn on sync" uses the Mesh; Personal folder | Finish | files bug 2 | no (promised in design 2.9); screens shown in the walkthrough |
| 5 | Joining two groups of devices | Finish or drop | devices 1, glue 1 | yes |
| 6 | Connect history repair; flags into records; records and Pages sync right after first pairing | Fix | files 1, 2, bug 4 | no |
| 7 | Stuck syncing said on screen; second copies reachable | Finish | store C, D | second copies: yes |
| 8 | Delete what nothing reaches: parked writes, (NOT extras, and NOT arbiter or local meeting until the home-wifi work says so), old keeper marker, QR pairing mode, continue-in-new-chat, older-build allowances, main-versions writer; move test-only code out | Delete | all | no |
| 9 | Answered 2026-12-22: letting old chats leave a device is DELETED; same-wifi path is FINISHED and ships in release 1; delete everywhere comes right after it; start over still to raise | Delete / build | store 1, 4; devices 2; moves 5 | answered |
| 10 | Permission mode inside the hand-over entry; one membership value; relay attached without a restart; split service.ts by owner | Simplify | files 3; devices 4, 5; glue 2 | no |
| 11 | Catch up with the code cleanup once it lands, then the joins (tab replaced, forwarding, send gate, one status) | Simplify | glue 4, 5 | no |

**After release:** one project repository instead of two; one file transfer; dropping two-way GitHub sync; the high-water file.
**Before release:** an outside review of the pairing and message formats (Destin decides; may cost money).

## Corrections after checking the facts (2026-12-22)
- **Missed by all five reviews:** helpers' working records, long saved results, plans and to-do lists don't travel with a chat, though DECISIONS says helpers' transcripts must. New step **4b: build it**, before step 8. Step 8 must NOT delete the store's "extras" until that is designed: it may be their home.
- `setRelayHolding` stays: Destin chose the server's holding of chats "with a switch"; the switch has no button yet. Raise it with him.
- "Start this chat over": approved, no button. Raise it with him before deleting (step 9).
- The super-host is reached through our server, not by a separate route.
- Changes that apply with the Mesh off (glue 6) could be released separately. His call; ask when the catch-up is planned.
- Questions for Destin: `design/2026-11-07-mesh-sync/mesh-sync.simplify.json`.

## Rules for the work
- Public names used outside `mesh/` stay as they are until step 11.
- The random move simulator (movefix2) is the safety net for 1 to 3 and must exist first. Every past failure in moves.md's table stays a test.
- Afterwards rerun: simulator, fault and crash suites, two-computer run with whole-chat checks, super-host VM run, full check. Earlier passes don't carry over.
