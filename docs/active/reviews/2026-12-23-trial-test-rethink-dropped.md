---
status: active
---
# Checks dropped by the test rethink merge

Copy of the trial's DROPPED.md, corrected after the coverage review. State: app branch `session/test-suite-rethink-restore`, commit 2e4d0a911 (trial ab6c4d2d0 plus 36 changed test files, no app files).

## Corrections (these win over the list below)
- **Restored, no longer dropped:** App.tsx's reconnect clean-up (sync; now a behaviour test in app-chats-and-screens); the queued-message file refusals (each reason tied to its message); the Antigravity Auto and "own rules" notes (permission-settings); the full-screen event name (bridge-surface).
- **Dropped and not declared before:** the personal Home page tests under `desktop/tests/personal-pages/` (about 40 files). The campaign replaced that page with a made-up one (ed5ffdf55). `money-page.test.ts` stays.
- **257 deleted files that the campaign changed and this list does not name:** 1,309 changed assertions compared. 786 are in the trial word for word. The other 523 were traced by reading: 485 covered, 29 not checks or no longer applicable, 1 lost and 8 weak. The lost one and all the weak ones are restored.
- **Accepted as dropped:** the source check that a native model preference uses the shared atomic write (only the helper is tested); the source scans naming what caused a chat switch (diagnostics only).
- **Not confirmed:** five "campaign removed it" claims: the project-rule prune, session store.remove, native-send routing, the 4005 older-page host side, and resolve beside the session folder.

## Original list

## sync
- session-list-sync.test.ts "App wires the late-join pill rules": rethink deleted this source-text read of App.tsx; the campaign had only adapted it to the chat registry. No replacement.
- SyncPanel.test.tsx: style-only pins not carried (guard forbids looks): the "Uploading..." pill's shape and place in the row; settings notices' button at bottom right; other warnings (incl. CONFIG_MISSING) keeping the button beside the words. The behaviour around them is in sync-settings.test.tsx.
- sync-spaces-guards.test.ts findCaseCollisions, sync-error-classifier GitHub patterns and decidePersonalSyncRemoteAction: the campaign removed that product code, so their checks went with it (classifier now expects UNKNOWN for GitHub stderr is covered by the two UNKNOWN rows).

## pages-market-themes
Campaign wording changes whose exact-sentence checks were not carried (rethink bans wording pins):
- trust-badges-scan: badge labels "Scanned" / "Not reviewed" (SCAN_LABEL export removed again).
- command-drawer-add-skills: "Only works in Claude Code chats." (kept: the row carries a reason).
- page-start-session-preview: note "waits in the message box until you send it" (kept: a note follows the preview).
- library-load-state: headline "Couldn't check for updates." (kept: Report bug, Details hides then shows the reason).
- BrowserPanel: exact status words (rethink's distinct-words check).
- PageApproval (campaign's new tests): several sentences shortened to key phrases; behaviour checks unchanged.
Looks checks the rethink dropped that the campaign had only re-commented or left alone: default mascot rim by size (ThemeMascot),
fact chips share one box (trust-badges-scan), field error uses the shared FieldError class (PageApproval).

## window-terminal-updates
- animation-frame-budget: the "isBeingDragged appears exactly twice" source count (the rethink removed it; the campaign had only updated its path). No replacement.
- use-prompt-detector: promptShowMeansStarted unit check (the campaign removed the function).
- TerminalView raw-bytes (Android app terminal) checks and the terminal-pane raw-bytes table row: the campaign removed that feature.
- kwin-helper Luna keep-above experiment checks: the campaign removed that feature.
- ipc-handlers: transcript:read-meta path containment (the campaign removed the channel); phantom-record prune assertion (the campaign removed the function); generateShareLink / importFromLink mocks (removed product).
- Kept, not dropped: terminal-touch-bottom-chrome.test.ts stays (the campaign's computer-layout CSS check has no replacement; it is a source/style pin).

## remote-phone-bridge
- transcript:read-meta / session:history "a phone asking by path or id" (rethink's describe in remote-access-server) and loadHistory argument order (remote-browser-bridge): the campaign removed the feature and its tests.
- remote-phone-findings: "names the terminal" and "does not poll the host for terminal text": the campaign removed terminal text over remote access.
- files-from-a-phone: the rethink's phone-options check on resolve beside the session folder was replaced by the campaign's Antigravity rules-file check (the campaign removed the old one).
- remote-access-connections: the older-page "degraded snapshot / 4005 refusal" check, replaced by the campaign's ordinary-hello test.
- download-file / remote-gate / remote-config etc.: campaign exact sentences are checked as key words only (no-sentence-pins).
- native-channels "model preference uses the one shared atomic write" (source read): rethink's deletion, accepted; campaign had only reworded its comment.
- ipc-channels (deleted): campaign's per-family source scans (preload literals, native/provider parity, antigravity preload/shim, pages video declarations) are covered by bridge-surface built-object checks; its antigravity phone policy moved to channel-table-rules. Its openrouter/chatgpt "supported: false" workbench/shim text checks were already dropped by the rethink.
- [chat-screen-games] tests/chat-log-watcher.test.ts: the `transcript-shrink` event assertion (rethink test) removed; the campaign deleted that event (7487a8183, nothing listened). Re-reading from the start after a rewrite is still checked.
- [chat-screen-games] tests/prompt-card.test.tsx: "keyboard shortcuts can be disabled for multi-card feeds" gone; the campaign removed the `keyboardShortcuts` prop (b2837fcbe).
- [chat-screen-games] tests/voice-worker.test.ts (deleted with the rethink): its direct unit checks of the pause/cut helpers are not ported again (the helpers are private; voice-transcription scenarios cover them).
- bridge-arguments: the terminal.getScreenText payload row (channel removed by the campaign).
- assistant-fetches-a-web-page: the experiment-run refusal check removed; the campaign removed that switch from the product.
## local-models
- Trained-maximum context cap cases (clampContextWindow, third argument of resolveEffectiveContext): the campaign removed the code (4b30fc494).
- firstGpuDevice assertions: function removed by the campaign (e76116e54); the isGpu flags are still asserted.
- Direct sumLoadedModelBytes unit cases (engine-supervisor.test.ts): covered through loadedModelsBytes in engine-process.test.ts; the export was removed.
- engine-manager.test.ts's 64k-vs-32k budget arithmetic case ("the failure this unblocks"): arithmetic only, no product code, not carried.
- Exact-sentence assertions carried over as short patterns (no-wording-pins rule): download and engine error messages, "close other apps" fit label and reason.

## providers-accounts
- Luna experiment checks in chatgpt-sign-in.test.ts (request guard, beforeModelRequest wiring): the campaign removed that feature.
- The cost self-check (costDisagreement, session and per-model sums, the two log lines, re-log escalation, /clear keeping sums) in what-a-chat-costs.test.ts and provider-cost-check.test.ts: the campaign removed that product code (3015c0ac3). The provider-figure checks are kept.
- report-and-contribute.test.ts: smartTruncateLog and "installing the legacy workspace": the campaign removed those features.
- development-popup.test.tsx "renders every row Development had" and the header title / close test: the rethink's own deletion; the campaign had not changed them.
- account-section / chatgpt-auth / chatgpt-oauth / subagent-usage-event / usage-snapshot / github-auth: deleted by the rethink; campaign's new behaviour carried into the replacements. dev-tools, dev-tools-handlers, managed-workspace-setup, github-connect, provider-cost-check, statusline-rate-limits: campaign changes were comments only or for removed features.
- Exact sentences shortened to key words (guard bans wording pins): integration-notices subtitle and lines; chatgpt-first-run "You pay for what you use" billing line; ai-providers provider error messages; the unplugged-drive message.

## chat-list-history
- filter-chip.test.tsx: the literal class recipe of the chip, incl. the see-through border of a lit chip (card #135, "lit chip 2px shorter"). Now compares against the rendered FilterChip, so a change inside FilterChip itself is not caught.
- SessionDetails.test.tsx: the two switch-hint sentences (wording pins).
- close-prompt-meta-unreadable.test.tsx: "the notice sits inside the session-name card" (class pin).
- conversation-preview.test.tsx: the date inside the action card (class pin).
- search-filter-pill.test.tsx: the caller-supplied idle label.
- chatsearch-outbox.test.ts: "a request for another store is left untouched" is covered only as far as the rethink's recent-mtime test covers it.
- session-summary-dots / fill-reconnect replacements: removed checks of store.remove and phantom cleanup (campaign removed both features); transcript:shrink is no longer asserted in the fill tail.

## tools-permissions
- Luna experiment checks (file-tool fence in assistant-file-tools; shell routing in bash-background): the campaign removed the feature.
- dialog-shell: the campaign's removal of the PopupTaperDemo stylesheet test stands (file gone).
- send-note-discard-dismiss: the older button-order and bubble-colour checks stay removed (looks pins); campaign's files-only and `paths` checks carried.
- Exact sentences loosened to key words or to the app's own copy function: Antigravity Auto / look-only / "No longer used" notes (permission-settings), the wildcard "Still used, except..." note (describe-rule), NotifyUser replies, the browser's "Not allowed." (now: the tool did not run), "Stopped..." heading past the reading limit.
- Campaign wording-only changes not carried: "specialist" card labels, "characters" / "Still getting this step ready", stopped-workflow sentence.
- compare-lookup.test.ts is KEPT (campaign version): no rethink test covers findCandidate.

## workbench-screens
- workbench-live-esc.test.ts (source-text read of index.tsx): rethink deletion accepted; the campaign had only moved the marker comment it splits on. No replacement.
- mock-shim-window.test.ts "site pages": the campaign's made-up-house and no-private-data checks are carried ("the public demo pages"). Not carried (rethink deletions of fake-behaviour checks): public-only conversation shortcuts, Finance edits kept in memory/reset, default fixtures' Money/Home names and pinned order.
- mock-shim.test.ts: only the campaign's agySkillsStatus shape check carried; its other changes were removals.
- mock-shim-doc-comments / workbench-clock / fake-party / fixture-actions / paint-page-seed / reply-script: rethink deletions accepted (campaign changed comments only).

## settings-ui-guards
Deleted files (rethink deleted them; campaign added no new behaviour unless said):
- choice-group-authority, field-error-adoption, no-bare-disclosure, primitive-adoption (macOS clearance kept in settings-drawer-mac-clearance), section-label-authority, try-again-wording, unselectable-chrome, toast-layout, prompt-git-snapshot-precomputed
- hover-press-ladder: includes one campaign addition, the new 'ghost-remove' button variant having a pressed fill. Styling; not replaced.
- remote-status-channel: server source pins (replacement: remote-server-bind.test.ts)
- git/git-service: campaign's new cases carried into git/git-actions.test.ts
Checks removed inside kept files:
- SettingsPanel: "Set" button is filled; "Add device" is full width; project drawer source/CSS pins (campaign had already removed them)
- ContextEditorOverlay: project file hides its size/metadata row
- callout-authority: tinted-block exemption counts (campaign had moved SettingsPanel's entry to ConnectToDesktop), body/title colour
- switch-marks: source scans that SessionStrip/App/TerminalView name the switch cause (campaign's new switchKindOf test kept)
- status-strip-authority: no centred coloured status line (count check)
- ui-primitives, error-state, float-chrome-pops, NarrowViewToggle, Slider, setting-row-authority, statusbar-widget-menu, report-screen-shape: rethink's own style/wording/source-pin removals (no new campaign behaviour among them)

## office-documents-files
- "a prune that drops / retains the rule leaves exactly one copy after the next touch" (was in rule-injection, now project-rules-for-the-assistant): the campaign removed the prune step and its own tests.
- office-theme-see-through: the rethink's removal of the stylesheet check "frame behind a page or Office is solid while the switch is off" was kept (old check, a looks pin).
- project-detail-overlay: the rethink's removal of the header divider / title weight / no-private-fade stylesheet checks was kept (looks pins); the workbench "Today" demo check was deleted by the campaign.
- Exact sentences not carried (the rethink's no-wording rule): campaign's new Office "already open in another window" and "doesn't include Office" wording, and the import warning text, are checked by which case happened, not word for word.

## assistant-turns-context
- planCompaction (conversation-summary): 3 checks; the campaign removed the function.
- pruneToolOutputs, the "legacy prune transform" checks (from compaction / prune-gate): the campaign removed the function.
- frameSkillInvocation "person's own words last" and "no user block without args": the function no longer takes args. The order is still checked through a skill started by name (harness-session-tools).
- session-context-banner and closed-service card: the campaign's exact sentences are checked by behaviour or a short key word, not word for word.
- docs/native-runtime.md: `remote-snapshot-cut-line.test.tsx` taken off a guard list (the rethink deleted it; native-host-reopen stays listed).

## native-host-helpers-queue
- OpenTasksChip.test.tsx: "no coloured words, one green status dot" (styling check the rethink removed; campaign changed only its comment).
- specialists-section.test.tsx: exact footer sentence about files being re-read on send (wording check).
- specialist-ask-block.test.tsx: exact sentence of the outside-the-folder explainer (wording check; "no Always allow button" stays).
- native-send.test.tsx: "Claude routes to the terminal" and "any provider routes by value" (the campaign removed that routing; sendNativeMessage is the only path).
- queued-message-submit.test.ts: the three file-refusal sentences are no longer compared word for word (checked: all differ, none is the general one, the two limits say 32).
- native-host-session.test.ts: the cut-off reply's sentence is not compared (error code and kind are).
- Test plumbing not carried (no behaviour): specialist-run.test.ts real-clock bound on the three staleness waits and the extra hasWaiting wait.

## lead (wording and looks pins in campaign-added tests)
- 282 pins in 126 test files were shortened to key phrases of four words or fewer by a script (scratchpad unpin.py); behaviour
  asserted is unchanged, the rest of each sentence is no longer compared.
- Looks checks removed: MediaSound bar is rounded; chat-notice-bubbles reply width class (the shared reply classes are still
  compared); settings header has no bottom line (the header classes the test supplies are still compared); report-contribute
  log box height.
- Looks checks kept with a `styling-hook` reason (jsdom has no layout): wrap/clip, drawer on screen, keyboard focus mark,
  touch reveal, phone show/hide.

# Second join: with the polish campaign (app 1af006be2, then a5c9d78d9)

Product changed, so the old check no longer applies:
- The "Long command. Scroll to…" notice tests: replaced by a check that a long command can be scrolled and reached by keyboard.
- The "Using a website" / "Sending a form" headings: the site's name is checked instead.
- "Helpers are listed with no folder", and the old hire-card layout checks.

Looks only: two report-window sizing classes, the admin card's compact width, one max-height rule.

Possibly weaker: one Antigravity check no longer requires the word "File" right before the path.

Shortened to key facts: exact wording in about 20 new polish test files. Two `styling-hook` notes were added (long-command scrolling, large-file banner wrapping).

Not carried: a teardown tweak in the old engine test; polish's "stays calm when the skill list was withheld but there are no skills" (session-context-banner already has "claims nothing was left out for a small model with no skills to leave out").

Not separately proven: per-name parity formerly in `ipc-channels` and `remote-shim-refusals` relies on existing tests.

Workspace: the status-bar time-format code rule went with master's deliberate retirement; nothing now guards that one fact.
