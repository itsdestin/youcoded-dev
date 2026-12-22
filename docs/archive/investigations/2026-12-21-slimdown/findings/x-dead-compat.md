# x-dead-compat: dead code, flags, compatibility code (desktop)

Checked 2026-12-21 at c8f6295d4. Paths are under `youcoded/desktop/` unless said otherwise.

## Verdict

The export-level dead code is small: of knip's 118 unused exports, almost all are used inside their own
file and only need `export` removed. The real dead weight is where knip cannot look: whole
preload → shim → handler → main-function chains that no screen calls, functions kept alive only by their
own tests, and a finished one-off experiment (Luna) still wired into the agent's file tools. One dropped
subscription has broken a shipped button, which shows that an unwired bridge member is not caught by
anything today. Most "legacy" readers are cheap and protect real upgraders; only a few serve versions that
never shipped.

## Findings

### x-dead-compat-1: Buddy "Screenshot desktop" does nothing (shipped broken)
- Kind: reliability. Confidence: high (read all ends; not run).
- Where: `src/main/ipc/buddy.ts:155` sends `buddy:attach-file`; `src/main/preload.ts:2006` exposes
  `onAttachFile`; `src/renderer/components/InputBar.tsx:628-636` listens for a window event of the same
  name. **Nothing calls `onAttachFile`.**
- Cause: commit e9790dcf1 (2026-10-26, buddy chat rebuild) deleted the only subscription (it was in
  BuddyChat: `onAttachFile(fp => window.dispatchEvent(new CustomEvent('buddy:attach-file', …)))`).
  `git grep` at v1.3.6 shows the same; e9790dcf1 is in v1.3.4 and later.
- Today: the button captures the screen, writes a PNG to a temp folder, and nothing is attached.
- Fix: restore the ~6-line subscription in the buddy chat window (or have InputBar subscribe directly and
  drop the window event).
- Net lines: about +6.
- Could break: nothing. A user would notice the button working again.
- Tried to disprove: searched all of `src` for `onAttachFile` and `buddy:attach-file` (only preload, shim,
  contract, mock, InputBar listener); no generic `ipcRenderer.on` forwards it. `tests/buddy-capture-private`
  covers only the file write.

### x-dead-compat-2: Bridge members no screen calls, with their main-process code
- Kind: reduce. Confidence: high for the list below, medium for the line total.
- Method: TypeScript reference pass over `ClaudeApi`, then a whole-word search for each name in
  `src/renderer` (excluding shim and workbench). Only names with **zero occurrences** are listed, because
  `(window.claude as any).x` and aliases defeat both checks (`settings.get/set` and `models.settings`
  looked dead and are not).
- Dead: `dev.installWorkspace` (`dev-tools.ts:668-838`, 171 lines; replaced by `setupWorkspace`);
  `session.loadHistory` (`session-browser.ts:830`, 62; screens use transcript pages);
  `skills.getIntegrationInfo` (55), `skills.importFromLink` (30), `skills.getDetail` (21),
  `skills.installMany` (12), `skills.getOverride/setOverride/createPrompt/deletePrompt` (handlers only;
  keep the `skill-config-store` methods, install/uninstall use them);
  `dialog.readTranscriptMeta` (all of `transcript-utils.ts`, 72);
  `session.handoff.setCreateParams`, `remote.getClientList`, `marketplace.invalidateCache`, `getHomePath`,
  `removeAllListeners` (carried: review big-preload-chatgpt), `engine.onModelsChanged` plus its
  `engine:models-changed` constant (no sender found either).
- Simpler: delete the preload, shim, contract, mock and handler entry for each, then the implementation.
- Net lines: about 580 = 423 measured implementation lines + about 18 members × 9 lines of glue (estimate
  from 3-4 matching lines per name in preload/shim/contract plus 1-10 handler lines). Tests that only
  exercise these go too (e.g. `dev-tools-handlers.test.ts` install-concurrency block).
- Could break: an older phone app connected to a newer computer calling a removed channel. Checked:
  no v1.3.1 or v1.3.6 component calls any of these (`git grep`; the two hits are comments). Pre-1.3.1
  pages are already refused (`shared/fill-protocol.ts`). `device-table.ts` and channel parity tests need
  matching edits.
- User notices: nothing.
- Why it is so: screens were replaced and the bridge was left. `ContributePopup.tsx:14` says
  installWorkspace "is still reached by the legacy ticket flow"; it is not.
- Not verified (generic names, may be aliased or dead): `modes.get`, `engine.models`, `session.unwatch`,
  `update.cancel`, `social.lookupHandle`, `marketplaceApi.rate/deleteRating`, `native.setBinding`,
  `dev.diagnostics`, `remote.devices.rename`, root `getFavorites/setFavorites`. Worth a second pass after
  the `as any` casts are gone (523 in 133 files by `rg`), which would let tsc answer this.

### x-dead-compat-3: Production functions that only their own tests call
- Kind: reduce / tests. Confidence: medium-high (token search over src, tests, scripts, test-engine, ios;
  confirm with tsc).
- `conversations/service.ts:475-495` `noteAutomaticTitle` (22): comment says "Every generated-title path
  must use this"; none does (`create-runtime.ts:590-625` does its own ownership check and calls
  `noteTitleChanged`). `tests/session-naming-ownership.test.ts` therefore tests code the app never runs.
  The user promise still holds through `mayPublishAutomaticName` and `cur.manual`.
- `harness/eval/append-review.ts` whole file (91).
- `renderer/hooks/use-esc-close.tsx:290-335` `useBackReturn` (~45): removed from use by the phone tab bar
  (33ebe6de7).
- `sync-error-classifier.ts:35` `decidePersonalSyncRemoteAction` (~31): the GitHub personal-sync target
  was removed (`sync-service.ts:1107`).
- `FeedbackSection.tsx:56` `ThumbsSummary` (~26); `version-retention.ts:117` `pruneSidecarVersions` (~18);
  `Icons.tsx:71` `ChatResumeIcon` (15); `dev-tools.ts:135` `smartTruncateLog` (11; `buildPrefillUrl`
  truncates itself); `chatsearch-index/index-format.ts:98` `decodeTurnLine` (11);
  `sync-spaces/guards.ts:122` `findCaseCollisions` (9).
- Small (under 8 each): `filterEntriesSinceVersion`, `enforcePromptSuggestionDisabled`,
  `seedCleanupPeriodDefault` (both "standalone forms" superseded by `launch-settings-chores`),
  project-view `CheckIcon`, `PlayIcon`, `computeOnAccent`, `firstGpuDevice`, `markInternalQuit`,
  `planFilenameSlug`, `helperPluginId` (a test mocks it).
- Net lines: about 330 source (per-item counts above are definition plus its comment), plus their tests.
- Could break: nothing at run time. Judge the test deletions against PR #865.
- User notices: nothing.
- Carried: `expandedPillWidth`, `closeAllGitWatchers`, `flushFolderUsage`, the duplicate
  `formatRelativeTime` (review dup-and-dead).
- Decision, not deletion: `artifacts/sidecar-cleanup.ts:378` `restoreArchive` (~37) is "the undo path" for
  archived file records and nothing can reach it. Either give it a way in or drop it.

### x-dead-compat-4: The Luna cache experiment is still wired into the product
- Kind: reduce / agent-friction. Confidence: high that it is inert in the installed app; the removal is
  Destin's call (the rig may be rerun).
- Where: `providers/luna-request-guard.ts` + `luna-browser-open.ts` (69); `harness/tools/guards.ts:54-95`
  (~42); `bash.ts:619-630` (~20); refusal lines in read/write/edit/grep/glob/send-user-file (~15);
  `web-search.ts:26`/`web-fetch.ts:799` (~12); `main.ts:409-414,1010-1076` (~20); `kwin-helper.ts:651-716`
  (~20); `chatgpt-auth.ts` `beforeModelRequest` (~5). Plus workspace `scripts/luna/` (2,586 lines).
- Today: every file tool checks an experiment switch on each call. The work it served ended 2026-09-23
  (`docs/wrap-ups.md:736`; findings archived).
- Simpler: delete; git history keeps the rig.
- Net lines: about 200 product, about 100 tests, 2,586 workspace (measured by `wc`/ranges; the small
  per-file numbers are estimates).
- Could break: only the rig. `scripts/luna/README.md`, `docs/MAP.md:34`, `workspace-workflows.md:246`
  would go with it. Keep the `session-id` header in `chatgpt-model.ts`: that is the fix it found.
- User notices: nothing.

### x-dead-compat-5: Old Kotlin terminal transport (`raw-bytes`)
- Kind: reduce. Confidence: high. `carried: review 2026-11-18 shared-1of1 (LOW)`.
- Where: `hooks/usePtyRawBytes.ts` (48, whole), `TerminalView.tsx:832-900` (second branch), `remote-shim.ts`
  1225 and 2469, `preload.ts:470,1225`, `backend-contract.ts:766,1143`, `capabilities.ts:31-36,216`.
- Net: about 110 (48 measured + estimate of branches). No current host sends it; the old Kotlin app served
  only its own bundled page.
- Could break: nothing found. User notices: nothing.
- Same area: comments naming the deleted Kotlin `SessionService` (12 hits, mostly `remote-shim.ts`) and
  "Kotlin's streaming-text" (`transcript-event-actions.ts:41,441`) are stale.

### x-dead-compat-6: Dead types and never-passed options
- Kind: reduce. Confidence: medium (text search; tsc settles it).
- Types with no user: `shared/types.ts` `PluginManifest`, `IntegrationStatusValue`, `IntegrationInfo`,
  `SessionOwnershipLost`, `DetachStartPayload`, `DragDroppedPayload`, `CrossWindowCursor`;
  `MarketplaceEntry`, `ChatsearchResolveResponse`, `InstallMeta`, `GitChangedEvent`. About 72 lines
  measured, about 90 with comments. The `ui/index.ts` type re-exports are a deliberate kit surface: leave.
- Optional parameters no caller (app or test) ever passes: 74 (TypeScript call-site pass), e.g.
  `waitForMessageBox(timeoutMs, stepMs)`, `analyticsSuppression(env, version, official)`,
  `reachesEdge(band, alphaMin)`. About 100 lines if inlined; low value, do only when touching the file.
  Another 106 are test seams: keep. Props never passed: only `RadioGroup` aria-labelledby,
  `FilterMenuChip` aria-label, `MarkdownView` onEdit.

### x-dead-compat-7: knip does not see `ios/`, so its list can break the iPhone build
- Kind: agent-friction. Confidence: high.
- `knip.jsonc` entries omit `../ios/runtime`; knip reports `publishClaudeBoxProgress`
  (`claude-box.ts:48`) unused while `ios/runtime/box/register.ts:56` calls it.
- Fix: add the iOS runtime as entry points (+2 lines).

## Environment variables and flags

| Name | Who sets it | Verdict |
|---|---|---|
| `YOUCODED_NATIVE=0`, `YOUCODED_CHATGPT=0` | only a person by hand | Reachable kill switches. They fork `supported` checks through ~20 places. Both features are shipped: **decision**. `scripts/luna` sets NATIVE. |
| `YOUCODED_CC_MODS=0` | by hand | Small kill switch; keep. |
| `YOUCODED_LUNA_EXPERIMENT`, `LUNA_*` | `scripts/luna` | Finding 4. |
| `MAC_ENABLED=false` (`askpass/proc-info.ts:289`) | constant | macOS admin-password path never enabled: ~170 lines of unverified code (`proc-info.ts:279-460`). **Decision**: prove it on a Mac or delete it. |
| `YOUCODED_HEADLESS_*`, `HOST_*`, `USER_DATA`, `SECRET_KEY`, `APP_VERSION`, `ANDROID_ID`, `DEVICE_NAME`, `RG_PATH` | Kotlin / Swift shells | Live. |
| `BROWSER_SOCKET/TOKEN/TOOLS`, `PAGES_ROOTS`, askpass, naming file, chatsearch outbox | the app, for child processes | Live. |
| `MARKETPLACE_BRANCH`, `SLUG_REPAIR_STATE`, `MY_CHROME_DIR`, `HITCH_*`, `PTY_FLOW_*`, `STALL_PROFILER`, `LEASE_DEBUG`, `RESIZE_SMOKE`, `DEV_FAKE_UPDATE`, `PERF_LOG` | tests, perf scripts, by hand | Test/debug seams; keep. |
| `VITE_DEV_SERVER_URL` | nobody found (no vite-electron plugin) | Dead fallback, 2 lines (`main.ts:397`, `remote-server.ts:484`). |
| `VITE_PARTYKIT_HOST` | nobody in repo | Dev override, ~6 lines; keep or drop. |
| `VITE_STYLE_PROPOSAL`, `VITE_SHOOT`, `VITE_WORKBENCH` | tooling | Live, dev only. |

## Compatibility code

v1.2.4 = 2026-05-18, first 1.3.0 beta = 2026-09-03, v1.3.0 = 2026-09-20.

### Safe now (serves no released version)
| What | Why | Lines |
|---|---|---|
| `lease-client.ts:125-160` `sweepLegacyLeaseDir` + 2 callers | No `Leases` folder in 1.2.4; old layout never released | ~35 + `lease-sweep.test.ts` |
| `theme-engine.ts:164,225` `LEGACY_EFFECT_IDS` | DOM nodes cannot survive a page load | 3 |
| `HandlePrompt.tsx` `LEGACY_DISMISS_KEY` | Handles did not exist in 1.2.4 | ~6 |
| `App.tsx:~5049-5125` `runBuddyLinuxHideMigration` | No buddy in 1.2.4; the fix shipped in 1.3.0 itself. Edge: a 1.3.0-beta install untouched since | ~75 + 344 test lines |
| `raw-bytes` | Finding 5 | ~110 |

### Needs a decision
| What | Serves | Risk if removed |
|---|---|---|
| `conversations/slug-repair.ts` + `-state.ts` (1,051; tests 1,279) | Mis-filed transcripts from the slug bug fixed 2026-08-12, before any 1.3.0 beta. But 1.2.4's `sync-service.ts:372` used its own simpler slug, so 1.2.4 sync users might have mis-filed copies | Someone's old chats stay hidden in the wrong folder. Also runs at every launch. Ask: did anyone besides Destin sync with ≤1.2.4? |
| `theme-migration.ts` (37) (`carried: hygiene #15`) | pre-1.0 flat theme files | A hand-dropped `<slug>.json` stops loading |
| `skill-config-store.ts:61-130` v1→v2 (~45) (`carried: hygiene #16`) | pre-1.0 config (1.2.4 already had the migrator) | Very old favourites reset (file is backed up) |
| `sync-state.ts` `migrateConfigToV2`, `syncLegacyKeys` (~100) (`carried: hygiene #16, audit M3`) | pre-1.0 flat keys; keys still read by `configGet` | Backup settings lost; move readers first |
| `shared/fill-protocol.ts` old-phone refusal + `tests/old-phone-page.test.ts` + fixture shim (3,000+ lines of fixture) | pages from before 1.3.1 | An old cached phone page shows a blank or looping screen |

### Keep
`legacy-cleanup.ts` + `ownedLegacyRoots` and `migrate-permission-overrides.ts` (1.2.4 upgraders;
`carried: hygiene #17`); `artifact-store` relative-external repair (current writers can still produce
`../` records); `mcp-reconciler` `legacyExpand` (≤1.3.0); `device-registry` `OLD_PHONE_DEFAULT_NAME` and
Android `LegacyStorageMigration.kt` (≤1.3.3); `plugin-installer` legacy dirs (cheap, on uninstall);
session-browser legacy rows (old devices still sync them); `legacyNavigate` (not a migration: tolerates
old tool calls in saved chats; the name misleads).

## Checked and dropped
- Reducer actions: every `type` in `chat-types.ts`/`game-types.ts` has a dispatcher.
- localStorage keys that looked write-only are read through `getStored`/another module.
- `settings.get/set`, `models.settings`, `models.memoryCheck`: called through `as any` aliases.
- `comp-bob/pulse/spin/twinkle` CSS: used by theme SVGs. `buddy-chat-*`, `stop-live--*`: built from templates.
- Truly unused CSS is ~10 lines (`.ring-state`, `.brand-icon`, the `.app-mockup` selector): not worth a task.
- `publishClaudeBoxProgress`, `hookInlet`, `setInAppSpawner`: used by `ios/runtime`.
- `rowForChannel`, `isInternalChannel`, `parseCaption`, `secretPathIn`, `destructiveRmReason`: test-facing
  checks of live tables/parsers.
- `harness/eval` shipping in the installer: already excluded (`electron-builder.yml:197`).
- `applyOutputStyle` chain (hygiene #3): already removed.

## Comments

48 random comment blocks read beside their code (of 33,456 blocks): about 56% keep, 27% shorten
(history, review and round numbers, dates), 15% delete (narration), 1 unsure. None in the random sample
was wrong; the wrong ones below came from the targeted reading.
- Keep: `harness/pricing.ts:58` (why null, never 0); `pages/connections-store.ts:206` (why the caller passes
  live sets); `voice/voice-worker.ts:455` (the sixty-second load clock).
- Shorten: `skill-provider.ts:115` ("Review fix (Finding 3)…"); `harness-session.ts:2050` ("Cache follow-ups
  item 8"); `ModelProvidersPopup.tsx:333` ("Round 3 (R3-5, pick a)").
- Delete: `SyncSetupWizard.tsx:571` ("Start backup button"); `PagesEmptyCard.tsx:15` ("SectionLabel: the
  design guide's section heading"); `skill-provider.ts:719` ("Skip .git and node_modules").
- Wrong: `LocalModelsSection.tsx:5-6` and `ProvidersSection.tsx:47-51` (say native is off in production /
  hard-false on remote); `conversations/service.ts:475-479` (finding 3); `preload.ts:2003-2005` and
  `InputBar.tsx:625-627` (describe a subscription that is gone); `ContributePopup.tsx:14-15` (finding 2).

## Features that may cost more than they are worth
- macOS admin password prompt: off since written; users lose nothing if removed.
- The `NATIVE`/`CHATGPT` kill switches: users lose nothing; Destin loses an emergency off switch that
  needs a hand-set environment variable to use.

## Coverage
- Fully: knip export list (all 118 classified by script, test-only and small ones by eye), env-var reads,
  `ClaudeApi` members (by pass, then zero-occurrence check), reducer action types.
- Partly: unused types (text search only), migrations (keyword sweep of `src`, about half opened), CSS
  (class names only, not keyframes or variables), localStorage (renderer only; main-process config keys
  **not** checked), IPC push events (only those on `ClaudeApi`).
- Not at all: Kotlin and Swift shells beyond name searches, marketplace/worker, hook scripts' own
  compatibility code, `removeAfter`-style version checks inside plugins. Nothing was run: no tsc, no tests.
