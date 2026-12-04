# Independent review: Mesh "keep recent chats" storage policy

Target: `64-mesh-scratch/storage`, branch `scratch/64-storage`, head `b92a050b0` (read-only; nothing in that checkout was edited).
Tests and rig: `docs/active/prototypes/2026-11-14-mesh-phase0/storage-policy-review/` (`run.sh`, `tests/*.test.ts`; real `MeshService`s over the in-memory relay on virtual time; HOME-under-temp guard enforced by `guard.ts`).

## Verdict: NOT SAFE as built

Two ways to make a device let go of the only good copy of a chat were reproduced, and both end with the chat on no device in readable form.

1. **F1 (high, no attacker needed):** the "anchor" vouches with a signed statement about its chain values, not its bytes. If the anchor's file has silently rotted and its own background check has not found it yet, the phone lets go its good copy, and the anchor cannot give the lines back.
2. **F2 (medium, needs a hostile or badly delaying relay):** the sweep accepts answers that were signed during an EARLIER sweep if they arrive during a later one. A relay that holds an anchor's answers, then releases them after the anchor is gone, makes the phone let go with no live anchor.

Everything else the brief asked about (anchor switching modes, removed/non-anchor/stub anchors, forks, races between proof and let-go, lying holders, partial fetches, damaged chain values, clock jumps) held. Details and the safe results are below, so you can see what was attacked and did not break.

## Findings

### F1. An anchor's answer proves chain values, not readable bytes (LOSS, reproduced 6/6)
- What happens: devices W (writes and hosts), A (keep everything, only received the chat), B (recent). One byte of A's copy rots. A's own scrub (one 4 MiB slice of one chat every 30 s, round robin) has not reached it. B sweeps: A answers "I hold all 15 lines, chain value H", which is true of its index and false of its bytes. B drops its good bytes. W is then lost. B opens the chat: `unreachable`; A reports itself damaged (`repVerify` false) and cannot serve. The chat is gone.
- Why the existing guard does not help: `evictBody` verifies B's own bytes before dropping them, but nothing verifies the anchor's. Design 5.8 says the anchor returns a hash of its own bytes for a random range; that is the "not built" item, and this is exactly what it was for.
- Why it is realistic: the rot window is `number of chats x 30 s` for a full scrub round (hours for a few hundred chats), the sweep runs every 6 h, and after the let-go nobody else holds the lines to heal the anchor (the heal that normally saves a rotten copy needs a peer that still has the lines; I confirmed the anchor heals itself from B within about 30 s when B has not yet let go).
- What the user loses: the whole chat, silently, until they open it months later.
- Smallest fix: when an anchor answers a SOLICIT (round > 0), first verify that version's bytes against its chain (the store's `verify`, or scrub the whole version) and answer `0 lines` / stay silent if any line is bad. Cost: one read of the chat on the anchor, only during a sweep. Stronger and in line with the design: B asks the anchor for the SHA-256 of a random range under a nonce, and does so for a few ranges. Either way a failing check must be a named "kept: anchor-copy-damaged".
- Test: `tests/anchordamage.test.ts` (fails today, as it should).

### F2. Answers from an earlier sweep count in a later one (LOSS with hostile relay, reproduced 6/6)
- What happens: sweep 1: the relay holds the anchor's two answers (its `storage.mode` reply and its signed ack); nothing is let go. The anchor then goes away (destroyed; it must be gone within 10 minutes of its last heads, or the copy shows as stale and the sweep refuses). Sweep 2 starts; the relay releases the old frames after sweep 2 has sent its own solicit. They are accepted: the ack is signed and its round is still in the replicator's list of the last 8 rounds it sent, its arrival time (my clock) is after sweep 2's start, and the mode reply is stamped on arrival too. B lets go. After the anchor is destroyed: `unreachable`, chat lost.
- Root cause: freshness is measured by when the frame ARRIVED, not by which solicit it answers. Neither the `ask` nor its reply carries a nonce.
- What the user loses: the chat, and only if a hostile relay and the death of the anchor line up within about 10 minutes. The relay is explicitly in scope.
- Smallest fix: `solicitAcks` returns the round it sent; the sweep accepts only an ack whose round equals the one it just sent for that version. Put a random nonce in the `ask` and require the reply to echo it (the reply is already signed by the sender).
- Test: `tests/stale.test.ts`. Before I made the release deterministic it reproduced 1 in 6; with the release inside sweep 2's wait it is 6 in 6.

### F3. A takeover racing the let-go ends with a host that cannot read its chat (rule broken, no copy lost; reproduced 5/5)
- What happens: B has already decided to let go (`hostedHere` was false). Before the queued step runs, the person taps "Continue here" on B. The queued step re-checks "open" and "head changed" but not "hosted here". B evicts, and is now the host of a chat whose bodies it does not have. Anchor A still holds, so nothing is lost; but the owner's rule "a chat hosted on a phone is never cleared from that phone" is broken.
- Smallest fix: in the queued step also re-read the host decision (and `wroteHere`) and answer `hosted-here`.
- Test: `tests/races.test.ts` 3c (logs; the state it shows is `[15, evicted]` and `READ -> evicted` on the host).

### F4. "Continue here" on a chat the device already let go is accepted (no copy lost; reproduced 5/5)
- With the old host offline, `takeOver` on B succeeded; B is host, chat `evicted`, nothing fetched and no refusal. The control log says B hosts, B cannot continue, and nothing named says so. Not a loss but it is a quiet wrong state. Smallest fix: `takeOver` fetches first, and refuses by name (`needs-the-lines-first (A, offline)`) when it cannot.
- Test: `tests/races.test.ts` 3f (fails today).

### F5. Nothing warns when the user removes the only device that holds the chats the phone let go of (user action, reproduced)
- Remove the keep-everything device from the phone: `removeDevice` returns; the phone shows its setting as "keep everything / unavailable" (one device left); every let-go chat answers `unreachable` naming the removed device by a hex id. The design's "N chats exist only on this device" label (5.8) is not built, so neither the removal nor the anchor ever says it.
- Same situation, quieter: the anchor loses its store or is restored from an older backup after it vouched (scenarios 1c, 1d): opening says `unreachable, holders: [A]` where A holds nothing, or fewer lines (10 of 15). Loud, but it names a device that cannot help.
- Smallest fix: before a removal, list chats whose only complete copy is on the device being removed; show "N chats exist only on this device" on any anchor that is the sole holder; name holders by what they last said they hold (lines), not by who ever advertised.
- Tests: `tests/removal.test.ts`, `tests/lastcopy.test.ts` 1b/1c/1d.

### Observations (safe, but why F1/F5 matter)
- A let-go device advertises "refilling from 0", so every other device calls that chat `peer-repairing` and refuses to let go: at most ONE recent device holds a stub per chat at a time (1a, 1a2, 1e, 1f). A stub that is off for more than 10 minutes stops blocking, so later devices can follow; the typical end state is "one anchor holds the only copy", which is where F1 and F5 bite.
- Clock back after +10 years: the let-go chat stays evicted although it is recent again (the sweep's refetch returned nothing). Safe, odd, not investigated.

## What was attacked and held (each is a named test)
| Scenario | Result |
|---|---|
| 1a/1a2 anchor switches to recent; chain of anchors | A non-host anchor lets go only while another anchor holds every line; a stub that says "everything" is not counted (its ack says 0 lines); the host never lets go. Anchors cannot leave the chat on zero holders by switching modes. |
| 1b2 anchor removed but still online | Removed anchor not counted (`no-anchor-holds-every-line`). |
| 1e/1f stub anchor; two anchors switching at once | Nothing let go (`peer-repairing`); the data stays on D. |
| 1g recent phone writes and hosts, takeover moves the host | Phone keeps it (`hosted-here` then `written-here`). |
| 3a line arrives between proof and let-go | Kept (`changed`). 3b opened in between: kept (`open`). |
| 3d delete then restore in between | Restore gives identical bytes. 3e two sweeps at once: second says `already-let-go`; bytes identical afterwards. |
| Self-fork: person continues a let-go chat on B | New lines are stored as B's own version (20 lines, here); nothing lost. |
| 4 lying holder: one byte altered, two lines swapped, one dropped, one duplicated, one truncated | All five refused (`unreachable`), B still evicted, `repVerify` true, and the next honest fetch restores identical bytes. |
| 4 partial fetch, holder fails after 3 slices (750-line chat) | Clean: still evicted, then later identical. |
| 4 chat grew on the holder while B was a stub | 20 lines restored, identical, verifies. |
| 4 B's own chain values damaged while let go (checkpoint deleted, index halved, index deleted, summary/meta copy deleted) | Restore identical in all four. |
| 5 clock +29 days / +60 days / +10 years / -400 days | +29: nothing. +60, +10y: let go, and every one was fully held by the live anchor and came back identical. -400: nothing. Active chat right after a +60 jump: kept (written recently). |
| Crash at each file operation | Not re-run at service level. The store's own sweep (`crash.test.ts` "evictBody and restoreBody": cut eviction finished or undone, cut restore leaves it evicted or whole) passes on this head. The policy adds one call (`evictBody`) and a single all-or-nothing `restoreBody`; the in-memory gather loses nothing when killed. |
| Old acks from a device that has since let go | Counted only if signed in answer to THIS sweep (F2 is the hole in that); a stub's answer says 0 lines. |
| Fork/second-version coverage | By reading, not by running: the sweep plans every listed version, any version with no anchor ack keeps the whole chat (`no-anchor-holds-every-line`). Not run end to end (could not keep an anchor ignorant of a second version in the rig). |

## The builder's "not built" list, judged
| Item | Loss risk | Verdict |
|---|---|---|
| Random range re-proof from the anchor | This IS F1 | **Must build before release.** |
| Two agreeing time sources | A +60 day or +10 year jump let go every old chat in one sweep, all anchored and recoverable (tested). Loss risk comes only through F1/F5. But the phone then cannot read any of them offline. | **Build before release, cheap**: skip the sweep when the wall clock moved more than a day between ticks, and when a peer's clock disagrees. Not a last-copy blocker once F1 and F2 are fixed. |
| `storage.mode` is a live frame, anchor list in memory | Signed by a member, rejected from removed devices, correct when an anchor later switches (monotonic: it must find ANOTHER holder to let go) or is removed. Replayable/holdable is F2. | Acceptable once F2's nonce and round binding are in. The anchor "wiped or restored from an old backup after it vouched" cannot be detected after the fact: acceptable only with the F5 label and removal warning. |
| A fetch holds the let-go part in memory | A kill or out-of-memory loses nothing (all-or-nothing, tested partial). Large image-heavy chats could be hundreds of MB in the main process. | Acceptable for loss. Put a cap (refuse by name, or spill to a temp file) before release. |

## Run counts
- My suite: 8 files, 36 tests: 33 pass, 3 fail. The three failures are the findings: F1 (`anchordamage`), F2 (`stale`), F4 (`races` 3f). F3 (3c) is logged not asserted. Whole suite runs in about 15-25 s.
- Reproduction: F1 6/6 runs. F2 6/6 after fixing my release timing (1/6 when the release was by wall-clock guess; that was my harness). F3 5/5. F4 5/5.
- Builder's test (`tests/mesh/storage-policy.test.ts`) run by my config: 9/9 pass. Store crash test for evict/restore: 1/1 pass.
- Load stayed at 4 to 7 on the machine; one worker at a time.
- Harness vs product: in the rig, `removeDevice` stays "pending" (no relay roster support) and the link then goes quiet; I did not read anything into who could serve after a removal in the 3-device case. The product findings above all reproduce with no removal.

## Not covered
Android; the real relay and real sockets; the same-wifi direct path; service-level kill at every file operation (relied on the store's own sweep); the end-to-end second-version case; super-host/keeper roles beyond the flag; a dishonest current member (it can sign any ack, the design trusts members); memory use on very large chats; very many chats (scrub-window timing is computed, not measured); anything shown on screen.
