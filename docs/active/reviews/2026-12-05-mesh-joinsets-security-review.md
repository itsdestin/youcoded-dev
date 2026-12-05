# Mesh: joining two device sets, independent security review

Reviewer: independent (did not write the code). Target: `scratch/64-joinsets` at `3f642f91a` (read-only; nothing edited, committed or pushed there).
Tests: `docs/active/prototypes/2026-11-14-mesh-phase0/joinsets-review/` (run with `./run.sh tests`; refuses to run unless HOME is a temp sandbox; real `MeshService`s over the builder's stand-in relay, plus in-memory roster tests; no network, no real accounts).

## Verdict

**Not safe to ship as it stands.** The pairing conversation itself is solid (both people must say yes, a spliced third set is caught, a wrong matching number is caught, nothing is deleted on a cancelled join). The weak part is what happens AFTER the two people say yes: the `moved` entry that tells the other devices to leave their set. Six attacks or failures succeeded:

| # | Rank | What | Who needs to be compromised / what goes wrong |
|---|---|---|---|
| 1 | Critical | Any ONE compromised ordinary device moves all the other devices of its set into an attacker's set, silently, and removing it afterwards does not bring them back | one paired device |
| 2 | High | A device added to the joining set AFTER both people looked at the lists is still carried into the host's set | a second device of the joining set (or an honest race) |
| 3 | High | Remove the joining laptop later (retire it) and every chat written by its former companions disappears from the other devices' lists after a restart, and their new chats stop syncing | nobody; ordinary use |
| 4 | High | A companion that says NO in "ask" mode is still listed in the host's set and still holds a working copy of that set's secret | none; by design of the entry |
| 5 | Medium | Two devices that each host the other's join at the same moment end up permanently unable to ever join | user error, no attacker |
| 6 | Medium | A kill in one gap leaves the joiner merged but its companions locked out of the new relay room for good | crash |
| 7 | Low | A device removed in the old set by an entry the joiner has not heard of gets the new set's secret (narrow window) | race |

Held up: who may sign `merge` is harmless (see 5 below), man-in-the-middle, downgrade, replay, spliced-set, the 4-companion and 16-device limits, removed-device re-entry by the same keys, nothing deleted by cancelled or completed joins.

## Successful attacks, ranked

### 1. Kidnap by `moved` entry (Critical)
`readMoved` (join-sets.ts) accepts a `moved` entry when: the signer is a current, non-removed member of the companion's set; the companion is listed in the entry's roster and has a sealed secret in it. It never asks what the target set IS. A compromised member M builds its own set Z (attacker's genesis, M and the victims added with their public keys), seals Z's secret to each victim, signs one `moved` entry in Y and publishes it. Nothing from the victims, nothing from any person.
- Reproduction: `tests/t1-kidnap-moved.test.ts` (roster level) and `tests/t5-service-kidnap.test.ts` (real services). Result with the default `moveConsent: 'auto'`: **C and A both left the owner's set for the attacker's set within seconds** (`T5 consent=auto: C set changed=true (now ATTACKER SET Z), A set changed=true`). With `'ask'`: C stays and shows a prompt naming "B" (a real device) with a device list the attacker wrote.
- What the person loses: every kidnapped device keeps working and looking normal while all its chats from then on go to the attacker's set. The owner then removes the bad device M from the old set: the victims are already gone and stay gone (a removal after the fact only protects devices that read the removal before the entry; test `T1c` shows that order refuses the entry). Getting them back means re-pairing each by hand.
- Smallest fix: a companion must not follow on the strength of one member's say. Either default to `ask` and make the prompt show the fingerprints of devices it has never seen, or (better) require the entry to carry evidence the companion can check by itself: the completed-join proof from the host's set cannot be checked by a stranger, so the practical rule is "a person on the companion says yes". If auto must stay, restrict it to a `moved` entry whose signer ALSO has a pending join this companion was told about by that same signer earlier (still forgeable by a member, so ask is the real fix).

### 2. A companion added after approval is carried across (High)
The host's person approves the list read from the roster J sent in its hello. `adoptWelcome` plans from J's CURRENT roster (`this.h.roster.entries`), not the one it declared, and `movedBody` seals the secret to the CURRENT active list.
- Reproduction: `tests/t6-late-companion.test.ts`. A's person is shown "B, C"; meanwhile C admits a new device D into the old set; both people approve; afterwards **D is in A's set and A lists 4 devices**. J's own screen showed "B, C, D" (it reads live), A's never did.
- Consequence: a compromised member of the joining set (not necessarily J) can put its own device into the host's set at the moment of its choosing, past the host person's approval. The 4-companion and 16-device limits still hold (re-checked at plan time), so it is one slot at a time.
- Smallest fix: at hello J sends its declared roster; in `planJoin` refuse (named, before anything is written) if J's active companion list differs from the one H's person approved, and let the person start again.

### 3. Removing the joiner later hides other devices' chats (High)
`legacySetIds` ignores a `merge` entry whose SIGNER is now removed (`v.removed.has(e.device)`), even though it was signed long before. After a join, every chat first copied under the old set's id keeps its old-set-derived version id (by design). The moment J is removed from the merged set, those ids stop passing `bad-root-id`.
- Reproduction: `tests/t3-merge-binding.test.ts` (`T3b` function level; `T3e` real services, run alone twice). A host, B joins with companion C (still a member, never removed). A removes B. Before: A holds C's chat. After A restarts: **C's chat is listed with zero versions; a chat C starts afterwards never reaches A (and does not show on C itself)**. The control (an ordinary pairing) loses only the removed device's own chat, which is existing behaviour (`T3d`).
- What the person loses: not bytes (the store files are still on disk, `T3c` counted them) but visibility and syncing of every former companion's chats, triggered by retiring one laptop.
- Smallest fix: judge a `merge` only by "signed by a device that was a member when signed" (ignore later removal), or have each device write the absorbed set ids into its own durable state at the switch.

### 4. A companion that declines still holds the secret (High)
In `ask` mode J seals the host set's secrets to every companion inside the `moved` entry before anyone answers, and J has already signed an `add` for it in the host set.
- Reproduction: `tests/t8-ask-and-stranded.test.ts` (`T8a`, real services). C says no; afterwards **A lists C as an active member, C is still in the old set, and C's own log holds a copy of the host set's secret that opens with C's own key**. No new generation is minted, so this one secret covers all of that set's history and future.
- What the person loses: "may refuse" is not a refusal of access. A declined device (lost, sold, later stolen) can read that set. It also takes a place in the host set's 16-device count for good.
- Smallest fix: seal on consent. J puts only the roster in the entry; the companion's yes causes a member of the host set to seal and send the secret (the ordinary add). A decline then signs a removal in the host set.

### 5. Crossing joins deadlock for good (Medium)
A hosts B's join and B hosts A's join at the same time, everyone says yes. Each host durably adds the other's device before the other side's plan runs; both plans then fail `device-known` (the other device is in "my" roster as a companion).
- Reproduction: `tests/t10-loop.test.ts`: both devices stay in their own sets, each set lists the other's device, both joins report `join-refused:device-known`, and **retrying in either direction is refused at once** (`refused:device-known`, 2 vs 2). The only way out is removing the phantom and starting from a new device identity.
- Smallest fix: when a device is hosting an invite, refuse to start joining another (or the reverse), and let `device-known` skip a companion that is already a member of the SAME pair.

### 6. A kill between `keys.bin` and `plan.json` strands the companions (Medium)
`SetSwitch.prepare` renames `keys.bin` into `next/` (this is what makes the folder "prepared") and only afterwards writes `plan.json` (who the relay must be told about, role, removals). The builder's kill point `next-keys-written` is after plan.json, so it misses this gap.
- Reproduction: `tests/t9-crash-plan-json.test.ts` (reproduced by taking the builder's own kill point and deleting plan.json before the restart, which is exactly the state a kill in the gap leaves). Joiner case: J merges, but **C stays in relay `backoff` and the three never converge** (45 s observed; not waited longer; the relay was never told C was admitted). Companion case converges.
- Smallest fix: write `plan.json` before the `keys.bin` rename, or recompute `tellRelay` and `reissue` from `next/roster.log` when `plan.json` is missing.

### 7. Removed in the old set but not yet heard (Low, narrow)
Tests `T2` and `T11` (roster level). J seals and signs from its roster at delivery time; the builder's own test shows the race closes if J hears the removal first. If it has NOT, a device removed in the old set by another member, or removed in the host set by a member that slept through the join, gets the host set's secret and an `add` in the host set. Q's removal is only re-signed by Q itself and only if Q follows. `T11`: the late removal does void the add, and removal triggers the ordinary new generation, so the exposure ends then; the window is the risk. Fix: same as 4 (seal on consent).

## What one compromised paired device can do now that it could not before

Before this feature a compromised member of a set could read what the set shared, send things, add devices and remove others. After it, it can also, with no person asked on any of the other devices (default `auto`): **take every other device of its set out of the owner's set and into a set the attacker controls, and the owner removing the compromised device does not bring them back**. When its set joins another, it can additionally put a device of its own into the other set past the host person's approval (attack 2). It can read the host set's device names and set id from any `moved` entry it holds, as every member of the old set can.

## Judgement

- **No new generation minted:** acceptable only if the secret is handed out to exactly the devices both people approved. Today it is not (attacks 2, 4, 7), so the join leaks the one secret that covers all history and the future. Fixing those by sealing on consent keeps no-new-generation sound; minting a generation after each join would only help if the roster were clean first.
- **`auto` companion consent:** not consistent with "both devices ask", and the cause is not the consent mode but that `moved` can be forged by any member (attack 1). Recommendation: default `ask`, and have the prompt show the fingerprints of devices the companion has never seen; `auto` only with a check a single member cannot forge.

## Table of attempts

| Attempt | Result |
|---|---|
| Forged `moved` to attacker set, roster level | SUCCEEDED (t1) |
| Same, real services, `auto` | SUCCEEDED (t5) |
| Same, `ask` | stopped loudly (prompt shown; the prompt's list is attacker-written) |
| `moved` from a member removed before it was read | stopped silently (ignored) |
| `moved` then member removed, victim reads both | stopped silently |
| Two `moved` entries to different sets | first valid one in log order wins (not exploitable beyond 1) |
| Late device added to joining set after approval | SUCCEEDED (t6) |
| Companion removed in old set, joiner unaware | SUCCEEDED, narrow (t2a) |
| Companion removed after the entry, opens sealed secret | SUCCEEDED (t2d) |
| Removed-in-X device that H never heard of | SUCCEEDED for the secret, add voided later (t11) |
| Known/removed device by same keys | stopped loudly (builder test, read) |
| Declined companion keeps the secret | SUCCEEDED (t8a) |
| Device admitted after the entry | left behind silently, no message (t8b) |
| Member-forged `merge` naming any set ids | accepted, harmless: ids are bound to chat, writer and nonce, and the writer signs every announcement, so no new id can be claimed for someone else |
| Joiner removed later | SUCCEEDED, chats hidden (t3) |
| Relay with the typed code between the two people | stopped loudly if the numbers are compared: the two legs show different numbers (t4a); the offer is not in the number but a relay cannot be in both legs unseen |
| Downgrade (joiner with set answered by a plain welcome) | stopped silently (joiner ignores it); ordinary joiner never sees the offer step (t4b) |
| Replay of old hello/offer/agree/welcome | stopped silently (builder test, read; fresh keys per invite) |
| Spliced third set in the offer | stopped loudly (builder test) |
| Crossing joins | SUCCEEDED, permanent deadlock (t10) |
| Kill between keys.bin and plan.json | SUCCEEDED, companions stuck (t9) |
| Kill at each builder step | not re-run; the builder's matrix covers them |
| Cancelled join (either person says no): files before/after | no file removed or changed on either device (t7) |
| Completed join: store files | none removed or changed; only new files and the `LOCK` file (t7) |

## Not covered

Android; the screens (nothing built to look at); relay-side behaviour with real accounts; a companion that is itself mid-pairing when a `moved` entry lands; X joining Y later after a completed join; concurrent removal races beyond those listed; whether stranded device D (t8b) is ever told; whether the stuck companion in attack 6 recovers after minutes; project registrations (not present on this branch). Fresh tests were run one at a time on a busy machine.
