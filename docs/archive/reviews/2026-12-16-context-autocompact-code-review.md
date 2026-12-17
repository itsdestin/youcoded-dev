# Code review: context chip, auto-compact switch, compaction dividers (session/context-chip-autocompact)

Reviewer: fresh agent, read-only. Diff: `git diff origin/master...HEAD` in `youcoded/` (21 files; the workspace repo holds only the design deck).

## Verify summary
`scripts/verify.sh` was NOT run by me (the implementing session had it running). I ran only the three new test files from `youcoded/desktop`:
`npx vitest run tests/cc-compaction-divider.test.ts tests/claude-auto-compact.test.ts tests/context-popup.test.tsx` -> 3 files, 66 tests, all pass.
Overall: no confirmed correctness bug on the promised paths. Native chats are untouched (all new code is gated on Claude Code stats, `provider !== 'native'`, or Claude-only transcript lines). The findings below are edge cases, most marked PLAUSIBLE.

## Findings (most severe first)
- F1 — desktop/src/main/ipc/session.ts:276-290 and src/main/claude-control-plugin.ts:88 — A Claude Code chat that was already running when the app updated still has the OLD control plugin loaded (it is installed at chat start; its source hash changed in this branch). The popup shows the 200k/400k/1M switch for it, but `autocompact` is not in the old plugin's command list, so every pick comes back as a refusal and the popup says "The size did not change. Try again." forever. — Read the plugin source and the hash logic in claude-control-bridge.ts:127-134; did not run an old plugin. PLAUSIBLE
- F2 — desktop/src/renderer/state/chat-reducer.ts:3412-3414 — The new "end Resume-from-summary's spinner" clause compares `action.timestamp` (the compaction boundary's time, written by Claude Code on the computer's clock) with `compactionPending.startedAt` (the screen's own `Date.now()` when the spinner was raised). On a phone or remote browser whose clock is behind the computer's by more than the gap, the boundary looks older than the spinner, the clause is false, and the spinner is stranded until it claims failure (the exact fault the clause fixes); a clock ahead could end a spinner for an older boundary. Same-machine desktop is unaffected. — Read both timestamp sources (chat-reducer.ts:3377, transcript-watcher.ts:131-180); test only covers one clock. PLAUSIBLE
- F3 — desktop/src/main/ipc/session.ts:279-281 — The "refuses while a reply is running" check reads `records?.facts(sessionId)?.working`. If `ctx.runtime?.records` is absent the check silently passes (fails open, then Claude Code queues the command with nothing on screen). It also does not look at a /compact in progress (`compactsRunning` in session-live.ts), which is not a "reply running" turn, so a size pick during a compaction is sent, not refused. — Read the code path; did not exercise a headless runtime. PLAUSIBLE
- F4 — desktop/src/main/claude-auto-compact.ts:60-68 — A chat's remembered size (`running`) is created the first time the status feed sees it, which for a chat is its first message, not when the chat started. If another chat saved a different size in between, this chat is shown the new size though Claude Code (which read the setting at start) uses the old one, until usage reaches 10% of the size (`READABLE_PERCENT`), when the reading corrects it. Visible only as a wrong ring/limit early in a chat. — Read the state machine; the test "keeps the size it started with" only covers a chat already seen once.
- F5 — desktop/src/main/claude-auto-compact.ts:49-50 — Environment overrides (`DISABLE_AUTO_COMPACT`, `CLAUDE_CODE_AUTO_COMPACT_WINDOW`) are read from the APP's `process.env` (ipc-handlers.ts passes `process.env`) plus settings.json `env`. If a chat's Claude Code is launched with a different environment than the app's, the switch could show when it should be hidden (or the reverse). — Read; did not inspect the launch environment. PLAUSIBLE
- F6 — desktop/src/renderer/App.tsx:1486, state/slash-command-dispatcher.ts:171, state/transcript-batch.ts:100 — `sessionStats.contextTokens` now means "auto-compact size" instead of "model window". Three callers use it as a TOKEN COUNT for the compaction divider (before/after fallback). With the new boundary figures they are no longer reached for a boundary-bearing compaction; on older transcripts/Claude Code without them, before and after are both a size, so the label falls to "Conversation compacted", except when the size changed between the two reads, which would print an invented "freed N tokens". The meaning was already wrong before this branch (it was the window); the branch changes it without fixing it. — Grepped every `contextTokens` reader; the /usage card uses only the percent and is fine. Low.
- F7 — desktop/src/main/transcript-watcher.ts:132-137 vs src/main/transcript-page.ts:189-196 — The boundary line is remembered on the page's tally and paired with the next summary. If a history page starts after the boundary line but before its summary (a page begins at a turn boundary), that compaction gets no boundary data and, for an automatic one, no divider after reopening. Older transcripts without `compactMetadata.trigger` behave as before (typed /compact with the command before its summary still draws via `restoreCompaction`; automatic ones draw nothing). — Read both; did not construct a page split. PLAUSIBLE
- F8 — desktop/hook-scripts/statusline.sh:138-139 — `contextUsedPercent` and `modelId` only reach the app after the new statusline.sh is installed (install-hooks.js). Until then the size comes from settings only (no reading-based correction, no per-model lookup, `modelId` null -> general `autoCompactWindow`). It degrades safely; just noting the rollout dependency. — Read. PLAUSIBLE (install timing not checked)

## Checked and fine
- `contextUsedTokens`/`autoCompact` never mutate the cached last-known stats (`mergeWithLastKnown` stores the raw object; a new object replaces the map entry), so the 10-second push cannot compound.
- `keepOnly(sessionIdMap)` gets a real `Map` (`.has` exists).
- `readSettings()` is async and memoised on mtime/size, so the status push adds no main-process blocking. No sync I/O added in src/main.
- Remote/phone: the control channel is the same handler for every transport (busy refusal and validation apply); the popup is the same component; the stats feed is the same object broadcast to remote browsers. `isClaudeControlRequest` limits `autocompact` args to a 6-7 digit number, so nothing else reaches Claude Code's settings.
- Duplicate dividers: live + page replay dedupe by marker id (test "drawn once"); a host-owned /compact spinner is not ended by an automatic or another operation's boundary (matchingCompaction still requires id equality; the new clause excludes `hostOwned`).
- `/autocompact` echo from the bridge is suppressed; typed in the terminal it still shows.
- No dead code found among the new exports (`AUTO_COMPACT_BUSY`, `CompactBoundary`, `AutoCompactState`, `setAutoCompactSize` all used); `derivedUsedTokens` is still used as the fallback. Did not run knip.

## Claims that depend on Claude Code itself (cannot be checked here)
- `/autocompact <number>` takes a plain token count and saves it for the model and new chats; the `[1m]`-less key in `modelSettings`; `used_percentage` being measured from the same `total_input_tokens` the app uses (the 7% tolerance covers rounding, not output tokens); that Claude Code queues the command during a reply. All PLAUSIBLE.

## Not covered
- verify.sh / knip / full suite (running elsewhere); Android build; the workbench mock-shim and seed-chat dev changes; ContextPopup layout and phone rendering; a real transcript with a boundary at a page edge (F7); the old-plugin behaviour (F1) and clock skew (F2) were read, not run.
- Design disagreement: none.

## Outcome (implementing session)
- F1 rejected — a chat's plugin is started by the running app and ends with it, so an updated app never meets an old one. The related gap (a chat with no direct channel) is fixed: the command is typed, as other controls do.
- F2 accepted — two minutes of clock slack; test added.
- F3 accepted — a size change is refused while a summary is being written; a missing record only occurs on a host with no record.
- F4 rejected — a window of seconds at chat start, and the chat's own reading corrects it.
- F5 rejected — `pty-worker.js` spawns `claude` with a copy of the app's environment.
- F6 accepted — the three callers now read the count the chat holds.
- F7 accepted — a page reads a boundary just above its start; test added.
- F8 rejected — degrades safely, as the finding says; the script is reinstalled at launch.

## Final independent review before merge (2026-12-17)
Fresh reviewer, read-only; five related test files, 109 tests passed. No blocker. Nits: (N1) when the direct channel is unavailable the typed `/autocompact` is not confirmed, so the tab can show the picked size until the chat is 10% full — accepted as is (rare, self-correcting); (N2) with no token count in the status line the chip falls back to percent × window — accepted (only at a chat's first moment or on very old Claude Code); (N3) `docs/cc-dependencies.md` still said no token count was read from the status line — fixed.
