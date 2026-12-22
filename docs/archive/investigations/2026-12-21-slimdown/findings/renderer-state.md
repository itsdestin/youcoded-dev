---
status: draft
---
# renderer-state: App.tsx, hooks, state, bootstrap, top-level renderer files

App at `c8f6295d4`. Paths are under `youcoded/desktop/src/renderer/` unless they start with `src/`. Nothing was run; this is from reading and searching.

## 1. Verdict

`App.tsx` (5,213 lines) is about twenty jobs in one component, and its biggest real cost is that one conversation's state lives in seven separate Maps/Sets that are each filled and cleared by hand in many places. One registry reducer is the only large split step that removes code; most of the older 9-step plan moves it. There is one confirmed, still-open bug (a stale value in the big subscription effect) and some dead code (a fallback "is Claude stuck?" check that no current host switches on, and a listener that does nothing). The reducer is in better shape than its size suggests: every one of its 66 actions has a producer, and the duplication found is local. Line figures below are estimates from the cited ranges, not measured diffs.

## 2. Findings (biggest first)

### renderer-state-1: One registry for per-conversation state
- **Kind:** reduce / reliability
- **Where:** `App.tsx:324-401, 510-540, 686-697` (state). Fill copies: `1317-1369, 1948-1987, 2154-2171, 2041-2062, 2655-2668, 2720-2725, 2824-2847, 3004-3008`. Cleanup copies: `1379-1388, 1408-1442, 2097-2106, 2136-2144, 2913-2932`.
- **Today:** `sessions` (`any[]`) plus viewModes, permissionModes, nativePermissionModes, sessionModels, initializedSessions, viewedSessions, movedSessions. There are 22 `setSessions` mentions and 76 calls to the six other setters. The cleanup copies differ: ownership-lost omits model and viewed; removeSessionLocally omits confirmPending; the connection-mode reset does not clear `movedSessions`, `pendingTab` or `pastTab`. Model, permission mode and "started" are also held a second time on the session object (`rememberSessionModel` 2303-2306 writes both).
- **Simpler:** `useSessionRegistry`: `Map<id, {info, view, permission, nativeMode, model, started, viewed, moved}>` plus order, with actions `upsert / patch / remove / reset`. Pure, so it can be tested without mounting App.
- **Net:** about -150 (estimate: cited fill ranges ≈180 and cleanup ≈85, state ≈90; replaced by ≈80 lines of reducer and ≈125 of call sites).
- **Could break:** which tab gets focus after create/destroy; the busy-app render budget if the registry is exposed as one object (keep the field identities stable). Tests that read App.tsx as text need updating (on PR #865's branch: closed-session-state, command-drawer-slash-filter, desktop-place, model-switch, remote-place, session-selected-channel).
- **User notices:** nothing.
- **Why it is so:** features each added a Map. **Disproof tried:** looked for a shared cleanup helper; `removeSessionLocally` exists but the other paths do not use it. `movedSessions` is kept on purpose on destroy (1376-1378), so the reducer needs that case.
- **Confidence:** high on the duplication, medium on the number.

### renderer-state-2: The "may be stuck" classifier in the page is inactive everywhere
- **Kind:** reduce / agent-friction
- **Where:** `hooks/useAttentionClassifier.ts` (145 lines), its call at `components/ChatView.tsx:351`, channel `terminal:get-screen-text` (`src/shared/backend-contract.ts:896,1233`, `app-channel-types.ts:79`, `device-table.ts:116`, `src/main/ipc/ui.ts:50-61`, preload and remote-shim entries, the `terminalScreenRead` capability).
- **Today:** it runs only when `terminalScreenRead && !sessionRecord`. All four capability sets pair these so that is false: desktop and Android-local have both true; iPhone and remote have `terminalScreenRead:false`; the handshake also forces `sessionRecord:true` (`src/main/remote-server.ts:~208`). The computer's process does this job now (`src/main/session-screens.ts`, shared `stuck-tracker.ts`). The hook's header says it is kept for the Android runtime "until the Android rebuild", which shipped 2026-10-14. `desktop/CLAUDE.md` already calls it inactive.
- **Simpler:** delete the hook, its call, the channel and the capability key. Keep `bootstrap/terminal-bridge.ts` (the perf lab and `TerminalView.test.tsx` use `window.__terminalRegistry` directly), and fix its header comment.
- **Net:** about -200 production lines (145 measured with `wc`, the rest estimated), plus test lines.
- **Could break:** an old host that sends `terminalScreenRead:true` without `sessionRecord`. Only the deleted Kotlin runtime did that, and it shipped with its own page. `old-remote-shim` compatibility tests may mention the channel.
- **User notices:** nothing.
- **Disproof tried:** searched every `terminalScreenRead` and `getScreenText` use in src, tests and scripts. `usePromptDetector` imports the registry function directly, not the channel. One test pins the hook's gate line (`tests/remote-phone-findings.test.ts:51`); one pins a `raw-bytes` old-Android handshake. `app/` was not searched for the channel.
- **Confidence:** high that it is inactive; medium that the channel can go with it (check PR #865 and `HostJsBridge`).

### renderer-state-3: Six-plus copies of the "read one field of one conversation" hook
- **Kind:** reduce
- **Where:** `hooks/useNativeSessionUsage.ts` (158 lines, six hooks), `useNativeSessionTotals.ts`, `useActiveSessionModel.ts`; same shape in `state/chat-context.ts` (`useSessionIsThinking` etc.).
- **Today:** each repeats ref + getSnapshot + subscribe + `useSyncExternalStore`, and several use `subscribeAll`, so they are woken by every conversation.
- **Simpler:** `useSessionSelector(id, selector, fallback)` in chat-context, on `subscribeSession`.
- **Net:** about -80 (estimate: ~8 boilerplate lines × ~11 hooks, minus the helper).
- **Could break:** a selector that builds a new object each call would loop; the current cached ones must keep their cache.
- **User notices:** nothing. **Disproof tried:** the `sidRef` pattern is not needed when the callbacks depend on the id. **Confidence:** medium-high.

### renderer-state-4: Slash-command wiring written five times, and three smaller copies in App
- **Kind:** reduce
- **Where:** dispatcher callbacks object at `App.tsx:2558, 2618, 3784, 4175, 4622`; the dispatch-then-`runSlashResult` block at `2546-2566, 2606-2626, 4615-4631`; `ModelPickerPopup.onSelectModel` `4767-4777` repeats `switchSessionModel` `2312-2333`; `ChatInputBar` `5002-5008` only forwards 22 props to `InputBar`, which is already `forwardRef`; duplicated ChatView prop block `4043-4050` / `4074-4081`; duplicated start-failed `ErrorState` `4272-4280` / `4324-4332`.
- **Simpler:** pass the memoised `slashCallbacks` everywhere, add `runSlash(sid, raw)`, call `switchSessionModel`, delete the wrapper.
- **Net:** about -80 (estimate from the ranges).
- **Could break:** a ChatView prop made inline (guarded by ast-grep `app-chatview-props-are-stable`); confirm the popup should pass the same alias gate as `switchSessionModel`.
- **User notices:** nothing. **Confidence:** high for wrapper and callbacks, medium for the popup.

### renderer-state-5: Stale value in the subscription effect (carried: REPORT.md item 5 / big-app-tsx HIGH)
- **Kind:** reliability
- **Where:** `App.tsx:1508, 1530` inside an effect closing at `1806` with deps `[dispatch]`.
- **Today:** both read `statusData.sessionStatsMap` as it was at mount (empty), so the fallback token count is always null. Consumers: `state/transcript-event-actions.ts:426`, `state/transcript-batch.ts:61,100`.
- **Simpler:** read through a `statusDataRef`. **Net:** +1.
- **User notices:** the compaction line can show the freed-token figure where it is blank today. **Disproof tried:** `git log -S` shows it unchanged since the initial import; no ref exists. **Confidence:** high.
- **Also carried, still open** (big-app-tsx.md): failed first session-list load is swallowed, so "list loaded" never turns true (`1990`); "Welcome back" list can be dropped by a re-render (`3602-3612`); mode-change re-list ignores the epoch (`2147-2172`); side effects inside state updaters (`1317-1325, 1393-1406, 1477-1483, 2915-2919`). Finding 1 is the natural place to fix the first, third and fourth. Its HIGH "switch to an empty computer" item is fixed (`2148-2152`). Its LOW items were not rechecked.

### renderer-state-6: Refs and effects that only copy state
- **Kind:** reduce / agent-friction
- **Where:** about 25 "latest value" refs. Clearest: `chatStateMapRef` `821-825` (a subscription that only copies `chatStore.getState()`), `artifactStateRef` `814-815` (one render behind a store that has `getState`), `sessionId` mirrored twice (`357-358`, `692`), `sessionsRef` `329/354`, `initializedRef` `728-729`.
- **Simpler:** ask the stores directly; `useEffectEvent` (React 19.2, unused in the renderer) for handlers that must see current values; refs for App state largely disappear with finding 1.
- **Net:** about -40 (estimate, ~2-4 lines each for the replaceable ones).
- **Could break:** timing: a ref updated in an effect is one render behind, and some code may rely on that.
- **User notices:** nothing. **Confidence:** medium.

### renderer-state-7: "Which screen is on top" has no single owner
- **Kind:** agent-friction / reliability
- **Where:** `activeView`, `settingsOpen` + three auto-open flags, artifact store `projectViewOpen/pageViewOpen/pagesViewOpen`, `gameState.panelOpen`. Close-everything written at `3503-3522`, `3707-3715`, exit-tour, `3505/4594/4597`; two exclusivity effects `959-970` with lint disabled; `activeView` type allows `'terminal'`, which nothing sets.
- **Simpler:** one `closeAllScreens()` first, then one screen field. **Net:** about -30 (estimate). **Could break:** back-button and Esc order. **User notices:** nothing if order is kept. **Confidence:** medium.

### renderer-state-8: Hand-written external stores share one shape
- **Kind:** reduce
- **Where:** at least 27 renderer files (outside dev) keep their own listener set for `useSyncExternalStore` (script count of files with `useSyncExternalStore` + a `new Set()` + listeners; some, e.g. `office-store.ts`, hold several). Two variants: one global value (`drawer-filter-store`, `hidden-makers`, `screens-ready`) and keyed by id (`startup-dialog-store`, chat-notice, native-startup).
- **Simpler:** ~20-line `createStore` / `createKeyedStore`; convert only stores with no extra behaviour.
- **Net:** about -100 to -200 (estimate: 5-8 lines per store; only a handful were read, so not verified per store).
- **Could break:** lazy load and cross-window sync in some stores. **User notices:** nothing. **Confidence:** low-medium. Worth it mainly so agents copy one pattern.

### renderer-state-9: Reducer repeats in the consent path
- **Kind:** reduce / reliability
- **Where:** `state/chat-reducer.ts`: "find the ask by requestId, top level or nested, patch" at `PERMISSION_RESPONDED` ~2895, `PERMISSION_EXPIRED` ~2947, resolved-elsewhere/replay ~3039, `PASSWORD_RESOLVED` ~2856 (hand-walks although `patchNestedAsk` exists at 912); the five ask fields listed three times in `PERMISSION_REQUEST`; `applyParkedSpecialistRuns` 991 / `applyParkedShellRuns` 1010 are twins.
- **Simpler:** one `patchAsk(session, requestId, fn)`. **Net:** about -50 (estimate). **Could break:** permission cards; only with tests first. **User notices:** nothing. **Confidence:** medium-low.

### renderer-state-10: A listener that does nothing
- **Kind:** reduce / tests
- **Where:** `state/transcript-batch.ts:32-34` `routeTranscriptShrink` has an empty body; wired at `App.tsx:1520-1523`; `transcriptShrink` in preload/shim/contract; three tests at `tests/transcript-routing.test.ts:~137-163`.
- **Simpler:** delete listener, function, bridge entry and tests. The main-process `transcript:shrink` event stays (the session record uses it).
- **Net:** about -20 production, -25 test. **Could break:** IPC parity lists. **User notices:** nothing. **Why it is so:** deliberately emptied so a file shrink cannot fake a finished compaction; the WHY can live in one line in the record. **Confidence:** high.

### Split order for App.tsx (removes code, not just moves it)
1. Fix finding 5 and the failed-list-load item.
2. Pure deletions: findings 4 and 10, the stale comments (finding 2 is outside App).
3. Store reads instead of copy refs (6).
4. Session registry (1). Biggest.
5. `closeAllScreens` (7).
6. Only then move the ~500-line subscription effect (`1301-1806`) into per-domain hooks, for findability. It removes nothing.

Against `big-app-tsx.md`'s 9 steps: step 1 (registry) is the only one that removes code; steps 2-9 are mostly moves. Since that review App grew 4,760 → 5,213 lines.

### App.tsx jobs and line ranges
| # | Job | Lines |
|---|---|---|
|1|Session registry state|324-401, 510-540, 686-697|
|2|Window identity and ownership|371-378, 1993-2115|
|3|Past-chat tab|330-353, 2670-2819|
|4|Pending hand-off tab|421-444, 2821-2847, 2941-3024|
|5|Screen/popup flags, deep links|445-509, 563-638, 787-835|
|6|First run, welcome form|639-720, 3580-3695, 4218-4515|
|7|Artifact store, right-pane exclusivity|775-793, 948-1025|
|8|Status dots, sounds, attention|1026-1226|
|9|Back button / Esc stack|1228-1253|
|10|Host-event subscriptions|1301-1806|
|11|Phone fill/refill, list load, mode reset|1821-1991, 2124-2175|
|12|Viewed marks, badges|2177-2285|
|13|Model switch, verify, drift|2300-2500, 4753-4807|
|14|Slash commands and skills|2502-2652, 4603-4631|
|15|Create/adopt/remove/resume/takeover|2654-2668, 2857-3131|
|16|View mode, keyboard shortcuts|3146-3284, 3448-3461|
|17|Status bar props, permission cycling|3286-3446|
|18|Phone navigation, welcome-back, quit prompt, tour|3463-3776|
|19|Header/status callbacks|3778-3846|
|20|Screen markup and dialogs|3848-4996|

Belong together: 1+11+15 (registry), 2 alone, 3+4 (temporary tabs), 5+7+9 (screens), 6+18.

## 3. Checked and dropped
- Dead reducer actions: none; all 66 cases have a producer outside reducer and types.
- Transferred/taken-over native session showing the wrong permission mode: the host pushes `native:permission-mode` in every fresh fill (`src/main/session-open.ts:148-153`). Whether that makes `seedNativeMode` redundant was not proven.
- `useRemoteAttentionSync` as duplicate of the host's stuck check: it also relays error/died states the host check does not set.
- `terminal-bridge.ts` as dead: the perf lab and a test use it.
- `use-chatview-handlers.ts` as a pass-through: it keeps ChatView props stable.
- The ~50 `next.get(id)` guards in the reducer: a helper would not make it clearer.
- Viewed-set never cleaned: fixed for destroy/remove.

## 4. Comments
Well over 40 read beside code, mostly App.tsx and the reducer. Shares are judgement, not a count: **keep ~35%, shorten ~45%, delete ~17%, wrong or stale ~3%.**
- **Keep:** `App.tsx:1376-1378` (why the ref, not state); `2075-2082` (Electron drops a send before claim); `2398-2418` (`<synthetic>` is not a model).
- **Shorten:** `512-523` (moved gate, 12 lines to 3); `2445-2472` (drift reconciliation, 28 lines); `1101-1119` (sound effect history).
- **Delete:** `748-751` ("Removed: … effect"); `2117-2119` ("(Removed) A mount effect used to…"); `4861-4865` (history of 14 timeouts).
- **Wrong:** `594-595` says state is lifted "here" but none follows; `1810-1820` page-load comment sits above `decideRemotePlace`; `useAttentionClassifier.ts` header "until the Android rebuild".
- Also: `496-497` repeats `493-495`; `62` and `use-chatview-handlers.ts:14` cite the deleted line budget; `3101-3107` cites "~:397".

## 5. Features that may cost more than they are worth
None identified with enough evidence.

## 6. Coverage
- **Fully:** `App.tsx`; `android-page.ts`, `android-local-bridge.ts`, `remote-unsupported.ts`, `remote-pages-bridge.ts`, `ticket-practice.ts`, `bootstrap/terminal-bridge.ts`; `hooks/use-chatview-handlers.ts`, `useStatusBarProps.ts`, `useSessionSummaries.ts`; `state/session-list-sync.ts`.
- **Partly:** `chat-reducer.ts` (about half; case list in full), `chat-context.ts`, `transcript-batch.ts`, `remote-gate.tsx` (most), `index.tsx` (top only), `useAttentionClassifier.ts` (most), `useRemoteAttentionSync.ts`, `useStaleSends.ts`, several small stores.
- **Not:** `chat-types.ts`, most other files in `hooks/` and `state/` (including the theme, marketplace and doc-comment contexts and `submit-outgoing.ts`), other top-level renderer files. No tests or builds were run.
