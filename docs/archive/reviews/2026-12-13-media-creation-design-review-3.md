# Media creation technical design: adversarial review, round 3

Reviewed: technical-design.md revision 3 against the code under youcoded/desktop/src (paths relative to that folder). Rounds 1 and 2 are in this folder. Q-b-phone-voice, Q-b-paired-phone and the L-b-failure rows are not decided here.

## Round-2 fixes: do they hold?

| R2 | Fix | Holds? |
|---|---|---|
| 1 | aliases + chat key + adopt `source` | Mostly. The `source` is available at ipc-handlers.ts:2018 and `session-id-mapping.ts:40` shows /clear and /resume both adopt, so gating on `clear` is implementable. Two gaps: finding 4. |
| 2 | Full Auto gate via extended `turnUserUuid` | No. Finding 2. |
| 4 | reserve in one mutation, in-memory copy, fail closed | Not as specified. Finding 1 (mechanism cannot detect corruption) and finding 3 (two app instances). |
| 8 | ask as a session-live fact | Holds. `browser-ask` is one slot on the record (session-record.ts:198, :709, :937-939; session-live-types.ts:59); a sibling `media-ask` kind with its own slot and replay line is a small copy. Needs the clear-on-null and clear-on-session-end behaviour the Browser one has (finding 7). |
| 5 | `media:read` from the ledger | Holds in shape; pruning breaks it (finding 6). |

## Blockers

1. **blocker. "Fail closed on corrupt file" cannot be built on `NativeHome.mutateJson`, which the design names.**
   Claim (section 5): writes go through `NativeHome.mutateJson`; a read, parse or lock failure refuses the paid call; `.bak` before each rewrite.
   Evidence: native-home.ts:127-136 catches a JSON parse failure and hands the mutator `null`, the same value as "file absent", then writes whatever the mutator returns. A reserve written as "current ?? empty ledger" therefore silently rebuilds an empty ledger over a corrupt one: every chat's spend, limit and allow flag is lost and the call proceeds. `readJson` (:75-95) also returns null for corrupt. `mutateJson` also offers no hook to copy the old file to `.bak`, and a `.bak` copied outside the lock races with the other app instance. The mutator's return value is the new file, so the reserve verdict (limit passed or not) has to travel out through a closure that is reset on every one of the loop's retry attempts (:124-140).
   Fix: build the ledger on `mutateFileUnderLock` (artifacts/cas-write.ts:198-227) directly. Its mutator gets the raw string (null only when truly absent), may return null to write nothing, and a throw leaves the file untouched. Inside it: raw present but unparseable -> try `.bak`, else throw (call refused); copy raw to `.bak` before writing (still inside the lock); declare the verdict in a variable reset per call. Test: corrupt main file with a good `.bak` recovers; both corrupt refuses and leaves both files byte-identical.
   Triage: accepted — ledger built on mutateFileUnderLock; unparseable → try .bak inside the lock, else refuse; .bak copied inside the lock; verdict reset per attempt; both tests.

2. **blocker. Extending `turnUserUuid` for the Full Auto gate breaks its other readers, and the two new conditions have no source.**
   Claim (section 4): `turnUserUuid` is extended to skip injected and non-human messages; passes only when defined, different, and "seen live in this app run".
   Evidence: `turnUserUuid` is not a "last human message" fact; it is "the user row that opened the current turn". Readers: session-record.ts:903 (`stop-confirmed` ends the turn only if `live.userUuid === facts.turnUserUuid`) and session-live.ts:187 (`confirmStop` refuses unless equal). The Stop target uuid comes from the control plugin's opening row (claude-control-plugin.ts:179). Native `runNotice` (harness-session.ts:2620-2634) opens a REAL model turn from an injected user-message; Claude Code opens real turns from non-human rows too. If those rows stop setting `turnUserUuid`, Stop during such a turn is never confirmed and the working state can stay stuck. Also: (a) for Claude Code nothing says how a "non-human" row is recognised; the fold at session-record.ts:823-829 sees only `d.text`, `slashCommand` and the sub-agent stamp (:821), no injected/meta flag exists on that path; (b) `skill-invoked` (:830-835) also sets it, undecided whether that counts as human; (c) "seen live this run" has no mechanism: Claude Code resume replays the transcript from offset 0 through the same fold (ipc-handlers.ts:2056-2060 comment), and `firstTime` (:824) only dedupes, it does not tell live from replay.
   Fix: do not change `turnUserUuid`. Add a separate fact `humanUserUuid`, set only by a user-message that is not stamped, not slash, has no `data.injected`, and (Claude Code) is not a task-notification or meta row (define the exact test and add a test fixture of each kind); set it only for events arriving after the replay for that record has finished (a `live` flag on the fold, or compare to a per-run sequence number taken when the bounce is stored). Gate: passes only when `humanUserUuid` is defined, differs from the bounce's, and was set after the bounce in this run. Tests as in section 4, plus: Stop confirmation still works for a turn opened by an injected notice.
   Triage: accepted — turnUserUuid untouched; a new humanUserUuid fact with an exact test per row kind (fixtures), set only for events after replay ends (live flag); Stop confirmation test for a notice-opened turn.

## Should-fix

3. **should-fix. Two app instances (dev + built) share ~/.youcoded; the in-memory copy and "pending" classification are not safe between them.**
   Evidence: both read the same `media-spend.json` and the same lock (native-home.ts / cas-write.ts), but each keeps its own in-memory copy, its own `desktopId -> chatKey` map and, per the design, its own startup sweep and video poller. (a) A startup rule "a pending charge left by a crash becomes unconfirmed" run by instance B turns instance A's live in-flight charge into "may have been charged", and releases or double-counts it. (b) Both instances load `jobs:[…]` and both poll the same video job, both download and both write a file. (c) A reserve that checks the limit against the in-memory copy instead of the `current` the lock hands the mutator lets two instances overshoot the limit; allow-chat and limit changed in one instance are stale in the other.
   Fix: every charge and job carries an `owner` (app instance id + pid, liveness-checked); the sweep only touches charges whose owner is dead; a job is polled only by its owner, adopted by another only after the owner is dead; the limit check and allow-chat read use the `current` inside the mutation, with the in-memory copy refreshed from each mutation's result and used only for display. Test with two ledger objects on one file: parallel reserves near the limit, one sweeps while the other has a pending charge.
   Triage: accepted — owner (instance id + pid) on charges and jobs; sweep only dead owners; jobs polled by owner, adopted after its death; limit and allow read from the locked current; two-ledger test.

4. **should-fix. Alias scheme: unknown or missing `source`, and the no-key window after a restart.**
   Evidence: `resolveMappingAction` fails open on purpose (session-id-mapping.ts:36-40): a missing or renamed `source` adopts. With "alias only when source is `clear`", a CC version that changes the word silently stops writing aliases, and after the next resume the chat starts at $5 again with no sign. Separately, the alias write is async after the synchronous adopt (ipc-handlers.ts:2055-2057); an app quit in that window loses the link.
   Fix: for an adopt with no recognised `source`, decide by the new transcript being empty (the /clear invariant stated at ipc-handlers.ts:2049-2052) rather than skipping; log a WARN when neither holds; add to cc-dependencies.md that `source` values are load-bearing. Accept and state the quit-window gap.
   Triage: accepted — missing/unknown source: alias when the new transcript is empty, warn otherwise; source recorded as load-bearing in cc-dependencies; the quit-window gap is stated.

5. **should-fix. A pending charge that never reached the provider is reported as "may have been charged".**
   Evidence: section 1 reserves at step 3, before the card (step 4). A card waiting when the app quits, or a card timeout, decline or Stop leaves a pending row; the section 6 table sends every crash to "unconfirmed ... may have been charged" and keeps it in the total, though nothing was sent. The user sees a false money warning and loses budget.
   Fix: states `reserved -> sent -> settled|released|unconfirmed`; write `sent` in a mutation immediately before the request goes out; crash/startup sweep releases `reserved` (owned by a dead instance) and marks only `sent` as unconfirmed; decline, timeout, cancel and abort-before-send release. Tests per transition.
   Triage: accepted — reserved → sent → settled|released|unconfirmed; sweep releases dead reserved, marks dead sent unconfirmed; decline/timeout/cancel/abort-before-send release; tests per transition.

6. **should-fix. Pruning at 180 days deletes the file records that `media:read` depends on, and the renderer's `chatKey`.**
   Evidence: section 5 prunes entries with nothing pending after 180 days, and `files:{mediaId:{path}}` lives in the entry (section 8 resolves reads from it). Reopening an old chat then shows "not on this computer" for pictures that are on disk. Also `media:read {chatKey, mediaId}` takes a chatKey from the renderer, but a Claude Code renderer only knows the desktop/claude conversation id, not the alias-resolved key.
   Fix: prune spend/limit/allow but keep `files` and jobs in a separate small index (or never prune files; they are tiny), keyed by mediaId; `media:read` and `media:info` take the session/conversation id the renderer already has and main resolves the key through the same resolver (alias lookup), never trusting a renderer-supplied key.
   Triage: accepted — file records live in a separate never-pruned index by media id; media:info/read take the session id and main resolves the key.

7. **should-fix. The `media-ask` fact must clear itself; a stale card on a late-attaching window is a money prompt for nothing.**
   Evidence: the Browser fact is replayed to late windows (session-record.ts:709). The design says "cancelled by Stop or the call's abort" and has a timeout, but not that each of those publishes `media-ask` with a null prompt, nor that `startNewTranscript` (/clear, ipc-handlers.ts:2047) and session exit clear it. An answer for a gone ask id must return "no such ask" without effect (state it so a double click or two windows cannot approve twice).
   Fix: list every clearing path; answers are idempotent by ask id; test: two windows answer the same ask, one effect.
   Triage: accepted — every clearing path listed (answer, Stop, abort, timeout, startNewTranscript, exit); answers idempotent by ask id; two-window test.

## Nits

8. **nit.** Loading the in-memory copy is async at start; say a media call before it finishes refuses ("fail closed until loaded"), not reads zero.
   Triage: accepted — media calls refuse until the in-memory copy has loaded.

9. **nit.** In-session `/resume` onto another conversation: the design says it does not inherit the key, but does not say which key the live desktop chat then spends under (it should stay on the old chat key for the rest of that process; a later resume of that other conversation starts under its own).
   Triage: accepted — after an in-session /resume the live chat keeps its old key for the rest of that process; a later resume of the other conversation uses its own.

## Money safety, end to end (updated)

| Path | Gate | Ledger | Verdict |
|---|---|---|---|
| Native, normal | Card | reserve then settle | OK once 1, 3, 5 are done |
| Native, allow-chat | Card once, limit check in reserve | yes | OK if the check uses on-disk `current` (3) |
| Native, Full Auto | Bounce, then a new human message | yes | Gate source and breakage of Stop (2) |
| Native specialist child, small-model profile | No tools | n/a | OK |
| Claude Code, normal | Card | yes | OK; key survives /clear and resume if 4 holds |
| Claude Code, bypass | Bounce + hook mode agree | yes | as native; human-message test for CC rows undefined (2) |
| Claude Code script with the app token | Per-chat gates + notice + entry (accepted gap) | yes | Accepted |
| Cloud read-aloud click | Click is the approval; limit check | yes | OK |
| Video job, one instance | job record, poller | yes | OK |
| Video job, dev + built open | Both poll | double handling | Owner field needed (3) |
| Card waiting, app quits / declined | none sent | reserved row | Must release, not "may have been charged" (5) |
| Ledger corrupt | none | rebuilt empty by mutateJson | Spend reset; must refuse (1) |
| Lock failure | n/a | throws | Refuse; OK |
| Renderer `media:answer` | validated against main's ask | n/a | OK |
| Chat idle 180 days | none | spend reset, files lost | Files must stay (6) |

## Verdict

Revision 3 closes the round-2 shape well, and the alias scheme, the ask-as-session-live-fact and the relay fallback hold against the code. The build should not start on the money paths yet: two items would make it wrong. The ledger as specified (on `mutateJson`) silently resets all spend when the file is corrupt, so "fail closed" is not achievable without building on `mutateFileUnderLock` (1); and the Full Auto gate changes a fact that Stop confirmation relies on and names no way to tell human rows from injected ones or live from replayed (2). Findings 3 to 7 are design text plus tests (two-instance ownership, pending-state split, alias fallback, file index outliving pruning, ask clearing) and can be written in one short revision without reopening the deck. Tasks 2, 3 and 8 (labels, providers, sound) do not depend on any of this and could start now; tasks 1 and 4 wait for the revision. This is the last round; after these are written in, build can start.
