---
status: draft
---
# engine-core: desktop/src/main/harness (top level)

Checked 2026-12-21 at youcoded `c8f6295d4`. Paths are under `desktop/src/main/harness/` unless noted. `NSH` = native-session-host.ts, `HS` = harness-session.ts.

## Verdict
The behaviour is careful and mostly defended for real reasons; I found little pointless defensive code. The cost is shape: two files of 5,992 and 5,028 lines, about half comments (NSH 52%, HS 48%), one 946-line turn function (`beginTurn`, HS 3017-3962) and a 624-line stream reader (`runStreamOnce`, HS 4004-4628). One whole compaction stage (prune) is dead but still tested and still described in comments as live. The D4 split is still a sensible seam, but moving code first would carry the dead code, the hand-copied turn start and about 27 parallel per-session maps into the new files.

## Findings

### engine-core-1: a slash-skill turn and a manual Summarise are invisible to takeover and teardown
- **kind:** reliability. **carried:** review-2026-11-18 big-native-turn-loop (slash-skill MED; compact/quiesce MED). Both still open.
- **where:** NSH 5124-5137 (`invokeSkill` sets `inFlight`, never `entry.running`); NSH 5011-5049 (`compact` sets `compacting`, never `running`); NSH 5229-5253 (`quiesce` only awaits `entry.running`).
- **today:** "handed to another device, safe to flush" can resolve while a skill turn or a summary is still appending to the transcript. Root cause: `entry.running = new Promise(setImmediate(runTurns…))` is hand-written four times (1750, 4433, 4448, 4518) and a fifth starter forgot it.
- **simpler:** one `startTurns(sessionId, entry, firstUnit)` that sets `inFlight` + `running`; `invokeSkill` uses it; `compact` assigns its own promise to `running`, and `quiesce` bumps the compaction generation or waits for it.
- **net lines:** about -10 (estimate: four 4-line blocks become one helper plus four calls).
- **could break:** send must still reply to IPC before the first event (keep the `setImmediate`). **User notices:** nothing, except a takeover during a skill or Summarise no longer loses or forks the tail.
- **why it is so:** grew one caller at a time. **Disproof tried:** rg of every `entry.running` / `.running =` in NSH: only those four assignments.
- **confidence:** high.
- **Also carried, same area:** `destroyChildrenOf` (NSH 5700-5730) has no per-child try/catch (deep-native-host MED); `quiesce` empties the queued messages even if the takeover is then aborted (NSH 5241, MED).

### engine-core-2: the "prune old tool output" stage is dead
- **kind:** reduce. **where:** HS 2249-2280 `commitPrune` (no production caller), HS 2063-2076 `compactionConfig` (no caller at all), HS 248 unused imports `planCompaction`, `pruneToolOutputs`; compaction.ts `protectedFrom`/`pruneToolOutputs`/`prunePart`/`countImageOutputs`/`planCompaction`/`CompactionConfig` (about 244-270 and 298-399); accepted-history-capture.ts:146 `markPruned`.
- **today:** near-limit compaction only summarizes (b6e872393, 2026-09-23). The old stage survives because tests call it (two via `(session as any).commitPrune`), so tools never flag it, and HS comments at 936-938, 993-1004 still describe prune as a live path that clears caches.
- **simpler:** delete it and its tests. **Keep** `prunedToolResultText`, `imageCollapsedToolResultText`, the `'pruned'` transformation type and the store's pruned-part restore: old saved checkpoints may contain them.
- **net lines:** about -180 source (measured by line ranges: ~120 compaction.ts, ~50 HS, ~8 capture), about -100 tests (estimate).
- **could break:** `countImageOutputs` is only used inside `commitPrune`; nothing else. PR #865 keeps prune tests in `conversation-summary.test.ts`, delete those there. **User notices:** nothing.
- **why it is so:** compaction.ts/HS 2096 say legacy transforms stay "for decoding old snapshots"; decoding needs only the text builders, not the transform.
- **disproof:** rg over src, tests, scripts for every name; harness eval imports none of them.
- **confidence:** high.

### engine-core-3: comment weight and stale comments
- **kind:** comments. **where:** both big files (5,549 comment lines of 11,021; measured by script).
- **today:** history, review-round labels and repeated explanations bury the real constraints; several comments are now false (section Comments). Some blocks sit above the wrong function (NSH 177-203, 620-625, 2955-2962, 3614-3618, 5264-5272, 5494-5505).
- **simpler:** apply the brief's comment standard, file by file.
- **net lines:** about -2,200 (estimate: reading both files, roughly 1 in 5 comment lines deletable and half of the rest of the long blocks can halve).
- **could break:** losing a real "do not simplify this" note; needs a careful pass, not a script. **User notices:** nothing.
- **confidence:** high that the weight and errors are real, medium on the number.

### engine-core-4: what makes a turn-loop edit unsafe
- **kind:** agent-friction. **where:** HS 3017-3962, 810-876.
- **today:**
  1. `history` and `historyOrigins` are two parallel arrays kept aligned by hand (14 pushes of each, 7 and 6 reassignments). If one site forgets, nothing throws: `firstEventForCut` returns null and compaction silently stops working for that chat.
  2. `capture` (accepted-history) is a third record of the same history, updated separately (`mutated`, `recordEvent`, `acceptAttempt`).
  3. The interrupted exit is repeated 9 times; `maybeCompact` (2138-2181) and `compactNow` (2572-2584) each hand-copy the "adopt summary" sequence.
  4. About 20 mutable locals are shared across the loop, retry ladder and catch.
- **simpler:** a small `ModelHistory` class owning messages + origins (`append(msg, origin)`, `replaceHead(summary, cut)`, `rewrite(fn)`), bumping `capture` itself; one `adoptSummary()`; a `TurnState` object for the turn's accumulators. Then, if wanted, the request-error ladder (3261-3329) and the tool batch (3598-3772) become named methods, because each is a unit with its own invariant, not to shorten the file.
- **net lines:** about -40 (estimate).
- **could break:** ordering is load-bearing (history swap before the emit, `partialAssistantText` clears). Do it as pure refactor, one step at a time, after engine-core-2. PR #865 removes `harness-session-loop.test.ts`; confirm what covers these orderings on that branch first.
- **User notices:** nothing. **disproof:** checked every push site today: aligned, no live bug.
- **confidence:** high on the hazard, medium on the shape.

### engine-core-5: per-session state is spread over LiveEntry and about 27 maps; why NSH grew
- **kind:** agent-friction. **where:** NSH 299-392, 427-618, 1426, 2335, 2352, 5756; cleanup NSH 5756-5915.
- **growth:** 4,825 (2026-09-16) to 5,992 lines over 108 commits: +828 code lines, +286 comment lines (measured). About 15 features (near-limit compaction, mid-turn reports #148, per-chat context size #342, thinking level, admin password, specialist status, shell restart recovery, handoff), each adding a map or `LiveEntry` field plus its own cleanup line. HS grew the same way (+900 code, +317 comments).
- **today:** a new per-chat fact needs a map, a set site, and a hand-written delete in `destroyEntry`; parent/child linkage is held in `entry.parentSessionId`, `childrenOf`, `specialistMetaByChildId`, `entry.handoffParentEntry` and the ledger.
- **simpler:** one `SessionSlot` record per id, created at startup (before `LiveEntry`, because mode/size/effort are set before wiring) and dropped in one place; explicit "survives destroy" fields (`modeFor` is deliberately kept).
- **D4:** still the right seam (specialist code is roughly NSH 626-2330 plus 3811-4224). Order: engine-core-2, -1, the slot record, then the move. Otherwise the orchestrator takes a dozen maps by reference.
- **net lines:** about -60 (estimate from delete lines and repeated get-or-create blocks). **could break:** teardown order. **User notices:** nothing.
- **confidence:** medium.

### engine-core-6: the cost self-check is ~270 lines that only write a log line
- **kind:** reduce (see Features). **where:** HS 835-860, 3810-3879; pricing.ts 335-511.
- **net lines:** about -270 (measured ranges, keeping `providerCostFromMetadata`). **could break:** nothing on screen. **User notices:** nothing.
- **why it is so:** catches our price arithmetic drifting from OpenRouter's bill; but since the shown cost now prefers the provider's figure (HS 3121-3125) drift matters only for other providers, where there is nothing to compare.
- **disproof:** rg: results used only in `log('WARN')`. **confidence:** high it is log-only; medium that it should go.

### engine-core-7: three copies of "one value per chat in a JSON file"
- **kind:** reduce. **where:** context-size-store.ts (56), permission-mode-store.ts (56), reasoning/store.ts (44).
- **simpler:** one `PerChatValueStore(file, key, isValid, fallback)` with three instances. **net lines:** about -70 (estimate). **could break:** on-disk shapes must stay byte-compatible (`sizes`, `modes`, `efforts`). **User notices:** nothing. **why:** each copied the previous one and says so. **confidence:** high.

### engine-core-8: duplicated session construction and wiring
- **kind:** reduce. **where:** NSH `createInner` 3765-3776 vs `resumeInner` ~4312-4324 (same option block); `wire` 3587-3606 vs `wireChildLive` 4089-4112 (append chain + publish).
- **simpler:** `buildRootSession(opts)` and `persistOnChain(entry, cwd, event)`. A new session option is otherwise easy to add to create and forget on resume. Child differences (parent latch, display filter) stay.
- **net lines:** about -30 (estimate). **User notices:** nothing. **confidence:** high.

### engine-core-9: test-only synchronous history forms
- **kind:** reduce. **where:** NSH `getHistory` 5558, `getHistoryPage` 5520, `list` 5673; session-store.ts `list` 495.
- **today:** production uses only the `Async` forms; two forms invite an edit to the wrong one (or a blocking call coming back). Note NSH 5603 and comments still name `getHistory()` as the replay path.
- **net lines:** about -40 (estimate). **could break:** about 30 test calls on the #865 branch need `await`; do after it merges. **User notices:** nothing.
- **disproof:** rg `\.(getHistory|getHistoryPage|list)\(` in src/main: only internal and other classes' methods. **confidence:** high.

### engine-core-10: small leftovers
- **kind:** reduce. `runDelegation`'s unused `reservation` parameter (NSH 1271-1274, "kept for future resume callers"; resume already exists). `seedResumedHistory` (NSH 3485) builds the full `rebuilt` history even when the exact checkpoint wins: compute it only on fallback (small freeze saver on long chats). `PromptVariant` has four values, three of them empty text (prompts/variants.ts); kept on purpose as a hook, could be a boolean.
- **net lines:** about -15. **confidence:** high.

## Checked and dropped
- `modeFor` never deleted on destroy: deliberate (NSH 5886).
- `fitToContext` / `legacyReopenFit` / `truncateToolMessage`: rare but reachable (rebuilt reopen whose summary cannot fit).
- `reasoning/index.ts helperReasoning`: used by create-runtime.ts.
- `AcceptedHistoryStore.currentRevision` sync read: small bounded file, once per session.
- Incremental transcript reader in the history store: justified by a measured per-reply freeze.
- `rememberedRulesFor`, `describeProviderError`, permission floor order in `runOneTool`: intricate for reasons that still hold.
- Optional constructor params for tests (NSH 2366-2530, 16 positional): awkward, not dead; an options object would be churn across many tests.
- `destroyAll` / dispose-failure cleanup from the November review: fixed.

## Comments
Read every comment in both big files. Shares are judgement, by block: keep about 35%, shorten about 45%, delete about 18%, wrong about 2%.

- **Keep:** HS 1092-1095 (why not `usage.inputTokens`); HS 4055-4059 (why `maxRetries: 0`); HS 4364-4373 (synthetic `start` parts ended the prefill budget).
- **Shorten:** HS 988-1043 `shownImages` (56 lines, needs about 6); HS 4215-4265 park guard (about 50 lines, needs about 10); HS 93-101 / 103-118.
- **Delete:** HS 1143-1144 ("moved up here"); HS 1605-1610 (ROADMAP history); NSH and HS "Task N / plan 1b / fix round" labels.
- **Wrong:**
  - HS 4939-4940 `withRetry` "layers on top of the SDK's own retry": the SDK's is off (`maxRetries: 0`).
  - HS 328 retry delays "[1000, 2000, 4000]": they are [1, 2, 4, 8, 15, 30] s (provider-failure.ts:55).
  - HS 1935-1940 says compaction keeps `fitToContext` trimming nothing "in steady state", but it now runs only on legacy reopen (1927).
  - Also: HS 2046 "see I3 note in maybeCompact" (no such note); HS 1111 "near :1528, in send()"; NSH 4737-4738 cites an `inFlight = false` that 4958 says is gone.

## Features that may cost more than they are worth
- Cost self-check (engine-core-6). A user would lose nothing visible; we would lose a log warning about price drift.

## Coverage
- **Fully:** NSH, HS.
- **Partly:** accepted-history-store.ts (first ~420 lines in full, rest without comments), compaction.ts, history-rebuild.ts, shell-registry.ts and shell-sidecar.ts (headers and types), capability-profile.ts, injection/ (rule delivery files), reasoning/ (index, store), the small per-chat stores, permission-broker.ts and `../session-record.ts` (header and method list only).
- **Not read:** reasoning/wire, facts, session-policy; injection/path-triggers, injection-budget, project-instructions; prompts/ except variants; session-store.ts, permission-engine, pricing, known-models, wire-adapter, image-*, truncation-recovery, openai-continuation, admin-*, pdf-text, permission-store, preset-registry, session-tools-startup and the other small files. No tests or builds were run.
