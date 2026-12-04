# Super-host path review (independent)

Target: `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/superhost`, branch `scratch/64-superhost`, head `681cef139`. Read-only on the checkout (it is still clean). Reviewer wrote only the files in `docs/active/prototypes/2026-11-14-mesh-phase0/superhost-path-review/` (run with `./run.sh <test>`).

## Verdict: NOT SAFE as it stands

Two things in scope fail, both reproduced alone and both product bugs (not harness):

1. **The relay alone can make a keeper "acknowledge" frames it threw away, and the sender then forgets them** (F1). Nothing is stored anywhere, the sender shows nothing waiting, the relay holds nothing. Chat lines, roster and control entries come back by themselves once the interference stops and the writer is still online. **Project-file bundles never come back** (no repair exists for them in a running app).
2. **A single frame addressed to an ordinary device can jam the sender's whole outbox while the keeper is fine** (F2). With no attack at all, A's new messages stopped reaching the keeper for over an hour (until A restarted). The status says "waiting for the super-host" while the super-host is up.

Also in scope but a design consequence rather than a bug (F4): a removal of a stolen device is not learned by a device that was asleep when it happened if the writer and keeper are both away when it wakes, because the relay was told not to keep a copy. Without a keeper it learns at once from the relay.

Confirmed safe (tested): forged acks, acks from the wrong device, replayed acks (other offer, other frame, after a restart), acks from a removed keeper, reflected offers, an offer from a device the receiver does not list, a lying "keeper is here" presence list (frames stay in the outbox with a named state and arrive when the keeper really returns), the gap when the keeper drops after devices turned holding off (named waiting, then holding turns on and the frame arrives), exact line counts across 6-phase kill/restart schedules (see D below, one flake = F2).

## Table: every durable frame kind, and what repairs it if one is dropped

"Durable" = sent with `sendDurable` (outbox, relay hold or keeper offer). Healing always needs **some device that still holds the content to be online together with the device that lacks it**; none of these heal from the relay once the relay was told not to hold.

| Frame kind (group / kind) | Sent how | Healed by (if a durable frame is dropped) | Measured here |
|---|---|---|---|
| Device-list entries: add, hello, rename, keeper marker, remove (`roster` / roster) | broadcast; answers to one device | Roster heads announced every 30 s and at connect, then a request for what is missing; answered by any holder | back in 0-5 s |
| New-secret bundles after a removal (`roster` / removal, "wide") | broadcast; answers to one device | Request for missing secrets (same heads exchange); answered by any holder | removal reached keeper in 0 ms; **not at all for a sleeping device when all holders are away (F4)** |
| Heads / requests (`roster` / heads, need) | broadcast, "optional" | Nothing needed: repeated on the 30 s timer | n/a |
| Chat lines (`chat.<id>` / lines, line:true) | broadcast on new lines; targeted when serving one device | Replicator heads, then "want", served by any holder. Needs a live holder. Note: in the plain relay baseline the relay's copy did NOT by itself catch a returning device up (3 of 9 lines): the replicator needs a live peer either way | 3-20 s once a holder is online |
| Chat control entries: title, host change, delete (`ctl.<set>` / entries) | broadcast when made; targeted answers | `ctl.sum` (live, 30 s), then "have", then the missing entries | back in 0 s |
| **Project-file bundles (`project:<id>` / chunk, to one device, then a live tip)** | targeted to one device | **None while the app keeps running.** The sender re-sends only if its own head moves, the peer reports a different head, or the sender restarts (it remembers "already sent" in memory, `sentHead/sentBase`). | **never within 300 s (F6)** |
| Test notes (`note.test`) | test mode only | none | n/a |
| Not durable, for completeness | live lane only | repeated by their senders | rep.live (heads, want, ack, nak, sum, intro), ctl sum/have, watch frames, project tip, `yc.offer` offers and acks |

The sender's outbox is **in memory** (confirmed in `link.ts` header and `flush`). A kill while frames wait loses them from the outbox; every kind above except project bundles is then rebuilt from the sender's durable store by its heal. Tested (E): fallback switched off, keeper away, A wrote lines, renamed itself and retitled a chat, A was killed while "waiting for the super-host", restarted, keeper returned: lines at the keeper after 5 s, rename and title in 0 s. Project bundles restart from scratch on a restart (the in-memory "already sent" is gone).

## Findings

### F1 (in scope 2 and 3, HIGH): the group name inside an offer is unsigned, and a refused frame is acknowledged as stored
- **What happens.** The ack signs offer id, frame hash, offerer and acker, but not the group the offer named. The relay forwards the offer bytes and can change the group string. The keeper then judges the frame against the wrong group, refuses it (`live-group-mismatch`), and `Link.receiveOffered` still returns true for a refused frame (it only returns false for an unfollowed group). The keeper signs a genuine "stored" for the exact frame bytes. The sender accepts it, forgets the frame, and (because it was for everyone and a keeper "took" it) does not ask the relay.
- **Why it matters.** A non-member (the relay) silently drops everything a device sends to the keeper. Same cause for any other refusal at the keeper (`bad-signature`, `wrong-set`, not addressed to it).
- **Reproduction** (`tests/t1-group-rewrite.test.ts`, alone, deterministic): two devices, holding off; the relay rewrites the group of A's offers. Result: 81 offers rewritten, keeper refused 57 and acknowledged all, **keeper holds 0 of 6 lines**, relay stored 0 frames, A `waitingForSuperHost` false, no "unanswered" or "relay-off" log. Once rewriting stops it heals in 3 s (A online). Unit proof that the same signed ack validates for a different group: `t6-ack-trust.test.ts` b6.
- **Worse kinds.** Dropped project bundles never repair (F6). `t3-heal-by-kind.test.ts`: lines healed in 20 s, rename and title in 0 s, removal in 0 ms (writer online).
- **Smallest fix.** (a) Put the group in the signed ack message and have the sender check it. (b) In `KeeperPath.onOffer`, answer `result 0` unless `peekHeader(wire).group === group`. (c) Hardening: `receiveOffered` should return false for a refused frame and for "not addressed to me", true only for stored, parked, or a true replay; give a frame refused repeatedly a named, bounded fate so it cannot jam.

### F2 (in scope 1, HIGH): one targeted frame to an ordinary device jams the whole outbox while the relay is not holding
- **What happens.** With holding OFF, the relay refuses holds. A frame for one device that is neither a keeper nor reachable directly (for example the answer to a returning device's "want") can only go to the relay, which refuses; `Link.flush` keeps it at the head and retries every 15 s forever, so every frame behind it (including all frames for the keeper) waits. The status then reads `waitingForSuperHost = true` although the super-host is up.
- **Reproduction** (`tests/t5-head-of-line.test.ts`, deterministic, 2 of 2): three devices, holding off, B restarts and asks A for what it missed, A writes a third exchange. After 120 s the keeper has 6 of 9 lines, A waiting, 315 relay-off log lines. Variant: B leaves for good and one virtual hour passes: keeper still 6 of 9; restarting A clears it (9 of 9). Also seen once in the path-switch schedule (D below): 1 failure in 4 runs of schedule 1, log tail all `relay-off`.
- **Smallest fix.** In `Link.flush`, when the carrier says the relay is off and the frame is addressed to one device, move it behind the others (keep order per recipient) instead of blocking, and give such a frame an age limit with a named log (the replicator re-asks, so a dropped answer is safe). Name the waiting state after the actual frame (waiting for device X), not always "super-host".

### F3 (wording, in scope 1): "waiting for the super-host" is shown when the super-host is reachable (see F2). Same fix as F2.

### F4 (in scope 1 and 3, MEDIUM, design consequence): once one keeper acknowledges a frame for everyone, no copy is left at the relay
- Tested (`t10-removal-while-asleep.test.ts`, 4 devices): A removes stolen device X while B sleeps, then A and the keeper both go away, B wakes. **Keeper set-up: B still trusts X after 180 s. No keeper: B learns the removal from the relay.** Until B hears, it still accepts a listed X (over same-wifi direct, since the relay already bans X for everyone else).
- Same shape for rename, chat title and lines: `t2-keeper-only-copy.test.ts` shows B gets none of them while writer and keeper are away (B shows the old device name and no title); with no super-host B gets name and title from the relay. Lines were not recovered from the relay either way (replicator needs a live peer), so lines are not worse than before; roster and control entries are.
- This is a deliberate trade ("relay stores nothing while a keeper is reachable") but it makes the keeper plus writer the only copies. Nothing is lost for good unless both are destroyed; the exposure is availability, and for a removal it is a security delay.
- **Smallest fixes.** Never apply the "keeper has it, skip the relay" shortcut to removal and secret bundles (`wide` frames): the remover turns holding ON until every active device has acknowledged the removal. For other kinds the shortcut `keeperHasIt` could simply go (during the 20 s grace window the relay still gets a copy; afterwards the switch is off anyway), at the price of a few relay-held frames.

### F5 (not loss, FYI): opposite flips never settle
- The holding switch is one switch for the whole set, but each device decides from its own view, and the view includes "reachable directly". A device that sees the keeper and one that does not flip it in opposite directions forever (`t9-flip.test.ts`: 241 flips in 600 s with the test's 2 s grace; about one per 20 s each with the real grace). Frames still arrive (delivered in that run). The comment in `holding-policy.ts` says opposite flips cannot last longer than one grace period; that is only true when everyone sees the same presence. Fix: decide from the relay's presence only, or let one deterministic device (lowest id) run the automation.

### F6 (in scope 1, MEDIUM): project-file bundles have no repair for an acknowledged-but-lost send
- `t8-project-files-heal.test.ts`: control (no dropping) arrives in 0 ms; with offers dropped (F1) the file never reaches the keeper within 300 s after the interference stops. Cause is in `files/project.ts` `sendRound`: "already sent this head" is kept in memory and a timer re-send was deliberately removed. Smallest fix: forget `sentHead` when the peer's next tip still shows it lacks the bundle (tip with the same old head after the bundle was reported sent), or re-send on a slow timer (minutes).

### Checked, no in-scope problem
- b: ack from a keeper removed between offer and ack (ignored), offers from an unlisted device (never reach the acceptor), reflected offer and reflected ack (ignored: ack must come from the device the offer went to), replay after a restart and a replay for a new offer of the same bytes (ignored: random offer id plus frame hash), a non-keeper acking honestly (accepted, correct: only the offered-to device counts). Keeper marker: the roster entry has no target field and only applies to its own signer (code reading; the builder's test covers a removed keeper dropping out). Two keepers: either ack suffices, the other heals.
- c: keeper drops inside the grace window (`t4` c1): frame stays in the outbox with named waiting, holding turns on 3 s (virtual, test grace 2 s) later, delivered. Lying presence list (`t4` c2): 12 unanswered offers, frame stays, relay holds 5 (earlier frames), delivered 8 s after the keeper really returns; status named. A lying relay can already refuse service; the new thing is only F1.
- d (`t7-path-switch.test.ts`, direct on, real sockets): two 6-phase schedules (direct cut, keeper killed mid-write and restarted, sender killed after writing and restarted, receiver killed and restarted while sender writes, keeper and receiver both away while the sender restarts). When it converged: byte-identical, exact line counts (33 of 33, none doubled) on all alive devices after every phase. One failure in 4 runs of schedule 1 (Bkill phase, log tail all relay-off: F2); schedule 2 failed once in about 8 runs at the Akill phase (log not captured; presumed F2, not separately proven).
- Offer path reveals nothing new to the relay beyond who talks to whom (the frame is sealed and the group name was already visible).

## Run counts
Reviewer tests: 23 test cases across t1 to t10 (t1 1, t2 2, t3 2, t4 3, t5 2, t6 6, t7 2, t8 2, t9 1, t10 2). Reruns: t1 4x, t5 3x, t7 about 10 schedule runs. Builder's own `keeper-path.test.ts` and `superhost-away.test.ts`: 7 of 7 pass. Load average 4 to 11 during runs; virtual clock, in-memory relay, 1 worker.

## Not covered
Real relay (its own presence, ban and rate behavior; the in-memory relay does not ban a removed device, so how the removed device itself learns it is removed was not tested); Android; the 65,536-range replay-window effect on frames kept waiting for hours (reasoned unlikely: gaps stay small); waiting-slot exhaustion by a relay forging the offerer's id with unjudgeable frames (existing per-sender cap, not re-tested for this path); a direct copy and an offered copy of the same frame in flight at once (the receiver answers a repeat before the first copy's handler finishes; handler failure then parks the frame, not tested); control-log host-change entries beyond the chat title; real-timer holding grace of 20 s (tests used 2 s); UI strings.

## Files
- Tests and runner: `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/superhost-path-review/` (`run.sh`, `vitest.config.ts` keeps the project's temp-HOME redirect and refuses to run unless HOME is a `sh-review-home-*` dir under the temp dir, `guard.ts`, `tests/t1` to `t10`, `tests/kit.ts`).
- This report: `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/reviews/2026-12-05-mesh-superhost-path-review.md`.
