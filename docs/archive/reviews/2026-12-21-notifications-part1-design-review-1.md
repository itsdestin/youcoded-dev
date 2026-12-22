# Review 1: notifications part 1 design (card #232)

Design reviewed: docs/archive/plans/2026-12-21-notifications-part1-design.md. Line references checked against the branch; the section 0 references I spot-checked (App.tsx 511, 1098-1128, 2169-2210; useSessionAttention 34-92, 222-250; session-summary-push 62-70; shell-registry 50, 495-501; SessionStrip 262-286; main.ts 571-600) are accurate. Findings are about what is missing or wrong in the design.

## F1 (blocker): "plain turn end immediate" will chime and turn blue, then flip back to green, for Claude Code helpers
Evidence: `RunningWork.settled` (shared/running-work.ts:~25-32) says that while `settled` is false, absence from `items` proves nothing and items may still be arriving. The tracker publishes unsettled lists and a settled one later (main/running-work-tracker.ts:258-264). The turn-end event (session-record.ts:901-916, `endTurn`) can arrive before the `running-work` live fact (session-record.ts:973-975) that lists the helper or command the final turn just started. Design 1c gives the 2 s grace only to "hold release", not to a turn end. Result: blue plus chime at turn end, then the dot goes green when the helper appears. That breaks B-1 ("while helpers still run the light stays green with Working and makes no sound").
Fix: for Claude Code sessions, delay every ready edge until `running-work.settled` is true after the turn end (or a short grace if it never settles), not only after a hold release. Add a test: turn end, then running-work with an agent 300 ms later, must produce no chime.
Triage: accepted — Claude Code ready edges wait for running-work.settled after the turn end (2 s cap if it never settles); test added to task 7.

## F2 (blocker): the 5-minute expiry of a Claude Code command hold has no trigger
Evidence: design 1a `holdingOf(rec, now)` makes a Claude Code command/watcher stop holding when "younger than LONG_RUN_NOTICE_MS[0]" fails. That is a pure clock change; no event arrives at minute 5, and `summaryKeyOf` (session-record.ts:277-286) only re-evaluates on events. The dot stays green and no blue arrives until some unrelated event happens. The native shell case is fine (`stillRunningNoticed` is set by the 'long-running' event, shell-registry.ts:495-501); the Claude Code case has no such event.
Fix: arm a timer per held command at `startedAt + LONG_RUN_NOTICE_MS[0]` that calls `announceIfChanged` and ReplyAttention's re-check; cancel on settle/close. Test with a fake clock.
Triage: accepted — per-command timer at startedAt + LONG_RUN_NOTICE_MS[0] re-checks the record; fake-clock test.

## F3 (major): the host cannot know blue before the summary is built, so a double push (flicker) is likely
Evidence: ReplyAttention is a separate Electron-free object; `ready` is in `summaryKeyOf`/`summary()` (session-record.ts:277-286, 758-767). Order is not specified. If ReplyAttention reacts to the summary listener (`fireSummary`, :270-275) then sets `unseen`, the first push says working=false, ready=false (grey), and a second says blue. On the phone and windows that is a visible grey flash and, with D1/F10, two pushes per reply.
Fix: state that the ready edge is decided inside the record's own fold (injected `ReplyAttention.onTurnState(...)` called before `announceIfChanged` at :~300), or that `summary()` reads `unseen` synchronously and `markUnseen` runs before `announceIfChanged`. Add a test counting pushes per reply (exactly one change from green to blue).
Triage: accepted — the ready decision runs inside the record fold before announceIfChanged; summary() reads unseen synchronously; push-count test.

## F4 (major): "computer shares one idle" contradicts "each screen sends its own idle at 180 s"
Evidence: 1c says computer screens share one idle (any app window input counts) and D2 says other apps do not count; 1d says each `usePresenceReport` runs its own listeners and sends `idle:true` after 180 s of no input, with "listeners only while front". Two visible windows (main plus second monitor, or main plus buddy window, both front under D1): input in one never reaches the other's listeners, so the other reports idle after 180 s. If the session is shown only in the idle window, the user at the other window gets blue, which is correct only if aggregation exists; the reverse (user working in window A, session shown in window B) is also undefined. The design never says how the host combines per-window idle.
Fix: define in ReplyAttention: computer idle = the minimum idle age across all main/buddy windows' last-input times (windows send `lastInputAt` or an `active` ping on throttled input, not just edge `idle:true`). Test with two screens.
Triage: accepted — replaced with the simpler design: throttled input ping per window, idle computed on the host (min idle age across computer windows; phone its own).

## F5 (major): the buddy window counts as "in front" while collapsed
Evidence: D1 says any visible window counts. The buddy has a docked/peeking state (main.ts:571-600 uses `buddyManagerRef.watchedSession()`; `setAttentionNeeded` pops it out). A peeking buddy is `visibilityState==='visible'` without the chat showing. A reply would be marked seen and never turn blue.
Fix: buddy presence uses `watchedSession()` / an expanded flag from BuddyManager, not `visibilityState`. Add a test.
Triage: accepted — buddy presence uses the buddy manager's watched/expanded session, not visibilityState; test.

## F6 (major): two idle sources of truth in the idle pill row, and a bare "Idle" remains possible
Evidence: B-4 row "A conversation shows 1m idle from the moment it goes grey ... Never a bare Idle or 0m". StatusPill shows bare `Idle` when `lastMessageAt == null` (SessionStrip.tsx:265-269). `lastMessageAt` is null for a brand-new session with no messages, a transcript with no readable user/assistant line, and during the async seed (1f is async, "once per session at create/resume"). The design gives D6 (fallback to last line time) but nothing for empty sessions or the window before the seed lands. Also note the pill code is already drawn; task 4 is wiring only, fine.
Fix: say what a grey session with no messages shows (suggest session start time, so it reads "1m idle"), and what shows while the seed is pending (nothing grey flash: seed before first draw, or fall back to `created`).
Triage: accepted — no messages yet: lastMessageAt falls back to the session start; until the disk seed lands, the start time is used; never a bare Idle.

## F7 (major): ReplyAttention restore on startup can overwrite or lose edges
Evidence: 1c loads the persisted file "async after the window exists" and the writer is debounced. Edges that occur before the load completes (a resumed-and-live session finishing in the first seconds, or a chat that finished while the app was starting) would write an `unseen` map that then gets replaced by, or lost to, the later load.
Fix: queue edges until the load resolves, or merge (loaded entries first, in-memory wins). Test: edge before load, then load; both present.
Triage: accepted — edges before the load are queued and merged (in-memory wins); test.

## F8 (major): "live" for resumed sessions and replay is left as "confirm"
Evidence: R2 admits "confirm native resume has a replay finished point". `fold()` replays events through the same path (session-record.ts:407-431, 819-926) and a resume re-sends history (`resume()` at :650-664 returns recorded events to reconnecting screens). Neither a Claude Code resume (transcript replay) nor a phone reconnect-with-events is stated to be excluded. `hasHistory` is also set from disk on resume (:628).
Fix: resolve before build. Make `live` flip on the first event that arrives from the running process after resume (a hook event with a post-start timestamp), not on a replay-finished signal that may not exist; and test: resume a session whose transcript ends with a finished turn produces no unseen entry and no chime. Also state that a phone reconnect replaying `RecordedEvent`s on the screen side never triggers anything (the host is the only decider, so this holds; say it).
Triage: accepted — live flips on the first post-resume event from the running process; resume of a finished transcript produces nothing (test); phone replay never decides anything (stated).

## F9 (minor): D4 and the "assistantNotified" hook are out of the approved B-rows; the stale-hold risk is not handled
Evidence: Approved B-1 "helpers always hold the app's blue back" with only the shells/commands 5-minute rule. A Claude Code `agent`/`workflow` item that the tracker never settles (a crashed helper, `waiting` forever) keeps the dot green indefinitely, with no escape. Also `item.waiting` (helper ended its turn, waits for its own sub-task) is treated as holding; fine by B-1, but there is no ceiling.
Fix: either state the approved behaviour is deliberate (and the tracker's `settled` reading is the only clear), or add a long ceiling (e.g. hold ignored once `settled` list omits it, which the tracker already does) and say so. Cheap: one sentence plus a test with a settled reading dropping the item.
Triage: accepted — a helper stops holding once a settled running-work list omits it; sentence + test.

## F10 (minor, performance): summary pushes to windows now fire per summary change and carry `lastMessageAt`
Evidence: session-summary-push.ts:44-52 compares the whole serialized payload; the 10 s interval (:62) runs whenever any window exists. `lastMessageAt` changes on every non-injected user message and assistant-text, so while streaming, the interval pushes a new payload to all windows every 10 s, and each push replaces the store. The design says "copying only changed rows" for the store (1e) but does not say the push avoids waking every window. Rules: performance.md (selector store, `useSyncExternalStore`, no whole-map consumers).
Fix: keep `lastMessageAt` out of the dedupe string (compare without it, send it with the next real change) or round it to the minute; per-row selectors in the store (`useSessionSummary(id)`), never a `useSessionSummaries()` map in App render. Add a render-budget test (the plan names it in task 10 only as "stay green"; add an explicit one: a summary change for session B does not render session A's row).
Triage: accepted — lastMessageAt kept out of the push dedupe key (rides with the next real change, plus the 10 s timer at minute granularity); per-row selector hook; explicit render-budget test.

## F11 (minor): the replay of the old chime bug class, desktop `playSound('ready')` removal
Evidence: App.tsx:1098-1128 comment records adversarial finding #1 (intra-batch toggles chimed K times). Moving to a host edge fixes that class, but the host edge must also be coalesced per reply: `endTurn` can run twice for one turn (:901-916, plus `sessionIdle` :916 and live :936). Edge detection by `working||holding -> neither` is naturally once, so say so and test double `endTurn`.
Triage: accepted — stated (edge is once by construction) and double endTurn test.

## F12 (minor): touch and scroll should count as presence on phones
Evidence: 1d lists "passive input listeners" without naming them. A phone user reading a long reply scrolls and taps and never moves a mouse; `pointermove/keydown` only would leave the phone "idle" after 180 s, producing blue and a chime for a reply they are reading.
Fix: name pointerdown, pointermove, keydown, wheel, touchstart/touchmove, scroll.
Triage: accepted — pointerdown, pointermove, keydown, wheel, touchstart, touchmove, scroll.

## F13 (minor): undefined and unparity-checked items
Evidence: (a) presence entry has a field `door` that is never defined; (b) the new channels need `session-channels.test.ts` and the contract parity test (desktop/tests/session-channels.test.ts) listed in task 8, but the Android side has no separate Kotlin handler for `session:summary` (no .kt matches), so state that Android relies on the same node backend and `remote-shim.ts` only, otherwise reviewers will look for a Kotlin half; (c) the new on-disk file `~/.claude/youcoded-unseen-replies.json` should be added to the MAP "On-disk state" table, task 12 omits it; (d) `background-status.ts` done-count (R5) is flagged as a risk but not a task, though it is visible on the phone; make it a task or confirm it is intentionally left.
Triage: accepted — door removed; Android relies on the node backend + remote-shim (stated); MAP on-disk row in task 12; background-status done-count is task 13.

## Simpler design worth considering
Instead of per-window idle reporting (F4), main can read the last input time per window with a single throttled `input-ping` from each renderer (one number, no 180 s self-rearming timer), and compute `idle` host-side with the injected clock. That removes the self-re-arming timeout, makes the aggregation trivial, and makes the fake-clock tests cover idle too.

## Test gaps (summary)
Turn end followed by late running-work (F1); command-hold expiry by clock (F2); push count per reply (F3); two-window idle (F4); buddy collapsed (F5); resume with finished transcript, no chime (F8); edge before persisted load (F7); double `endTurn` single chime (F11); render budget for per-row summary store (F10).
