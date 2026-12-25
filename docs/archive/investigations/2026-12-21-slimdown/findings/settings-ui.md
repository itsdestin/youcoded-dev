---
status: active
date: 2026-12-21
---
# settings-ui findings

Paths are under `youcoded/desktop/src/renderer/` unless stated. "SP" = `components/SettingsPanel.tsx`.

## Verdict
The shared ui kit is well adopted and few of its options are unused. The weight is in SP (3,217 lines): a mock-only design harness for a feature never built, remote-access state held one component too high, and two settings bodies (D8 is still true). There is also one dead screen kept alive only by its own test. File names mislead (`ModelProvidersPopup.tsx` has no popup; the Remote access screen is inside SP).

## Findings (biggest first)

### settings-ui-1: ReportReviewButton is dead, kept alive by its test
- kind: reduce
- where: `components/marketplace/ReportReviewButton.tsx` (311), `tests/report-review-button.test.tsx` (249), `state/marketplace-constants.ts` (7, only importer is the button).
- today: no production file imports it. `CommentList.tsx:6-7` says there is deliberately no Report button on comments. knip stays quiet only because `tests/**` is a knip entry. The test file still exists on the rethink branch.
- simpler: delete the three files. Then `marketplaceApi.report` / `marketplace:report` has no caller (preload.ts:516, remote-shim.ts:2667, backend-contract.ts:812, marketplace-channel-types.ts:57, handler). Keep the Worker's `POST /reports` for old installs.
- net: ~567 measured (`wc -l`), plus ~20 channel lines (estimate).
- break: `tests/ui-primitives.test.tsx:330` only mentions it in a comment. IPC parity lists need the channel removed together.
- user notices: nothing.
- disprove: rg of the name across src, tests, scripts; a script resolving every relative import found no importer; `git log -S'<ReportReviewButton'` shows use ended with the comments rewrite (6830a4df3).
- confidence: high.

### settings-ui-2: The Remote access panel ships a mock-only preview harness
- kind: reduce / agent-friction
- where: SP:1332-1392 (`renderPreviewSetup`), 1564-1565, 1632-1636, 1682-1745, 1772-1779, 1822-1872 (Browser encryption screen), 2151-2165 (Advanced), 2247-2251 (`RemoteAccessMockPanel`); `components/remote/preview-types.ts` (35); `dev/workbench/fixtures/remote-access.ts` (67); `dev/workbench/mockups/RemoteSetup.tsx` (11).
- today: `window.claude.remote.preview` exists only in the workbench mock (`mock-shim.ts:2954`, listed in `mock-only.ts:110`). Neither preload nor remote-shim has it, so every `previewView` branch, the Browser encryption screen and the Advanced section cannot be reached in the app. The harness even reassigns the component's own props (`let {config, ...} = props; if (previewView) config = {...}`), so an agent reading real behaviour must untangle mock behaviour.
- simpler: delete it; render the real panel in the workbench through the ordinary mock `remote.*` answers.
- net: ~210 in SP (summed from the ranges above), ~113 in the three other files (measured), plus tests.
- break: `tests/SettingsPanel.test.tsx` mounts the real panel body through `RemoteAccessMockPanel` (lines 56-190), so those cases must be re-pointed. `scripts/ui-review/plans/states-remote-access.json` uses `?remotePreview=`.
- user notices: nothing. But card #115 (browser encryption, approved design, not built; docs/shipped.md:707) loses its live mockup; it stays in git (aca707e55). Destin should know.
- why it is so: the design was drawn inside the real component; setup shipped, encryption did not.
- confidence: high that it is unreachable; medium that it should go now.

### settings-ui-3: Desktop Settings holds all remote-access state and passes it through 28 props; defaults are tied to it
- kind: reliability / reduce
- where: SP:2822-2933, 2864-2905, 2935-3051 (state and handlers), 1563-1603 (`RemoteButtonProps`), 3094-3123 (pass-through).
- today: (a) `DesktopSettings` loads and owns state only `RemoteButton` uses. (b) `loadRemotePanel` (2887-2903) reads the new-session **defaults** in the same `Promise.all` as four remote calls, 350 ms late. Until Tailscale detection answers, or for good if any one call fails, Assistant settings shows the initial defaults (`model: 'sonnet'`, skip-permissions **off**) whatever is saved (`SkipPermissionsSection.tsx:52-55` renders from this).
- simpler: `RemoteButton` becomes its own file owning its state (it is always mounted, so the row subtitle still works); defaults come from one small hook shared with the phone path (`android-settings-data.ts` already does it right). The duplicated QR block (SP:1905-1919 vs 2127-2149) becomes one.
- net: ~-110 (estimate: 41-line interface + ~30 lines of passing + 7-line destructure + mock-panel noop list + ~25 duplicated QR lines). The move itself is neutral.
- break: the source-text assertion at `tests/SettingsPanel.test.tsx:317`; open/reconnect timing.
- user notices: defaults show correctly over a slow connection.
- disprove: read the load path and `useDefaultsSaver`; saves send only the changed key, so the saved file is not overwritten with the wrong values. The harm is a wrong display. Phone reads are all allowed (`main/ipc/remote-admin.ts` header), so failure is rare; the delay is not.
- confidence: high on the coupling, medium on how often it is seen.

### settings-ui-4: carried D8: two settings bodies (still true, smaller than described)
- kind: reduce / agent-friction
- where: `AndroidSettings` SP:2655-2795, `DesktopSettings` SP:2799-3212.
- today: eight rows appear in both (Account, Assistant, Appearance, Performance, Sync, Help & feedback, Donate, About), with the same popup state, three help popups and identical SVGs. Android-only: Connect to Desktop. Desktop-only: Buddy, Sound, Remote access, Shortcuts. The copies have drifted: the phone body ignores `specialistsAutoOpen` and `onSpecialistsAutoOpenHandled`, passes no `cwd` to Assistant settings, and does not use `workbenchReportContext`.
- simpler: one body with the four desktop-only rows and one phone-only row behind capability/platform checks. The phone already hides Sync by capability.
- net: ~-110 (estimate: phone body 141 lines, minus ~30 lines of conditions).
- break: phone row order and the About `platform` prop. Android and iPhone both use this body (SP:2716 comment).
- user notices: nothing if order is kept; a screenshot pass is needed. Whether phones should get a Sound row is Destin's call; do not add it silently.
- confidence: high.

### settings-ui-5: Dead locals and dead modes
- kind: reduce
- where (from `tsgo --noUnusedLocals`, then read): SP:206-213 `timeAgo`; SP:2658 + 2669-2683 (phone `remoteConnected` and its whole subscription effect); SP:47 `announceFailed`; `ModelPickerPopup.tsx:146-147, 202-208` (`providerLabels` is fetched and never read, `nativeSearch` too) and line 44 `MODELS`; `ResumeBrowser.tsx:443` `previewSheetOpen`. Modes no production caller uses: `LocalModelsSection` `embedded=false` (only `ModelProvidersPopup.tsx:1042`), `ProvidersSection` `embedded=false` (only :884 and :1046), `LocalModelsBlock withHeader=true` (only `pages.tsx:395` passes false), `SearchProvidersBlock` non-`card` shape (only a test renders it).
- net: ~-70 (estimate from the ranges).
- break: `search-providers-load-failure.test.tsx` renders the non-card shape. `providers.list` in ModelPickerPopup could then be dropped; check no test counts it.
- user notices: nothing.
- confidence: high for the locals, medium for the modes.

### settings-ui-6: carried r6 (HIGH): Disconnect failure stores a string where an object is expected
- kind: reliability
- where: SP:2401-2402 `setConnectError(err?.message || 'Disconnect failed')`; state type SP:2276; render 2503-2506.
- today: `err: any` hides the type error. The box shows no message, and Try again calls `doConnect(undefined)`.
- simpler: `setConnectError` with the same `{message, device}` shape, or a separate message with its own retry.
- net: 0. Trigger is rare (`disconnectFromHost` throwing). Confidence: high.

Also still open, from r6: `first-run/LocalModelSetup.tsx:49` swallows the check failure and spins forever (the comment still says "build stage: an ErrorState with Retry belongs here"); SP:2903 `.catch(() => setLoading(false))` shows the Remote access panel as unconfigured when a read failed.

### settings-ui-7: Four hand-made click-outside handlers on popups that already close themselves
- kind: reduce / reliability
- where: SP:649-656, 790-797, 1007-1014, 1673-1680 (Sound, Appearance, Buddy, Remote).
- today: each adds a `document` mousedown listener although `Dialog`'s scrim calls `onClose` (`ui/Dialog.tsx:298`). Anything portaled above the popup counts as "outside": e.g. pressing inside the bug report opened from Remote access closes Remote underneath, and a future dropdown in one of these popups would close it.
- net: -36 (measured ranges).
- user notices: nothing, or the popup underneath stays open.
- disprove: searched ThemeScreen, appearance/, Sound and Buddy ranges for Select/Dialog: none today, so no live bug there.
- confidence: medium (check each scrim click in the workbench).

### settings-ui-8: Names that send an agent to the wrong place
- kind: agent-friction
- `components/ModelProvidersPopup.tsx` (1,255 lines) exports only blocks for Assistant settings pages; the popup is gone. Comments across SP, ProvidersSection and ModelPicker still say "Model Providers popup".
- `development/BugReportPopup.tsx` (40) and `ContributePopup.tsx` (26) only pass props to `ReportDesign` / `ContributionDesign`, the real shipping screens with mock-sounding names. Rename the real ones and delete the wrappers: ~-60.
- `SyncPanel.tsx:1919-1954`: `createPortal` and a fragment around `Dialog`, which already portals: ~-8.
- confidence: high.

### settings-ui-9: Source-text tests of SettingsPanel
- kind: tests
- where: `tests/SettingsPanel.test.tsx:283-330` on master; the same regexes remain on `origin/session/test-suite-rethink`.
- today: regexes over the source (`const auth = await ...authTailscale`, the ternary order). They fail on any refactor (settings-ui-3 would trip them) and prove spelling, not behaviour.
- confidence: medium (not every assertion read).

## Questions asked in the brief

**Hand-made load/error/save/confirm patterns** (rg over `components/`, no tests):
- Looks: shared. `ErrorState` 118 uses in 67 files; `LoadingState` in 36 files; no raw checkbox/switch copies found in the settings screens.
- Load: no data-loading hook exists. 85 `let live/alive/cancelled` effects in 63 files.
- Save: two shared hooks (`useSaveNotice`, `useDefaultsSaver`) beside hand-made ones (`SyncPanel` `failAction`, `actionFeedback`, `uploadFailure`; `usePasswordFailed`). About 34 `saving/busy/pending` states in 30 files.
- Confirm: the kit has none. About 25 components keep their own confirm state, in three looks: a dialog (`SyncPanel ConfirmDialog`), inline Cancel/Confirm (devices, rules), and the system `window.confirm` (`MarketplaceDetailOverlay.tsx:567`, `ActiveArtifactView.tsx:476`). Merging these changes what people see, so it is Destin's decision; I do not propose a generic hook.
- Relative time: five formatters (`utils/format-time.ts:88`, `SessionCardDetails.tsx:17` near-identical, `sync-additional-summary.ts:16`, `BuddyResumeList.tsx:316`, dead SP:206). Only the first pair and the dead one merge without changing text (~-20).

**Same rows on several screens:** settings rows (settings-ui-4); past conversations are listed separately by ResumeBrowser, BuddyResumeList, the phone screen menu, page-chats and SyncPanel's count tab, each calling `session.browse` (Resume and Projects share card classes). The model list is properly one `ModelPicker`.

**Unused kit options:** Button size `xl` (no literal call site), `Menu align`, `TypeableSelect aria-label`; `Badge` has one user beside `Chip` and `Pill`. All Button variants are used. Not worth a change on its own.

**Screens nothing opens:** ReportReviewButton (1); Browser encryption and Advanced (2); `tags/NoteEditor.tsx` is used only by the workbench compare registry.

## Checked and dropped
- `window.confirm` silently failing on phones: Android sets a `WebChromeClient` (default dialog) and iOS implements the confirm panel.
- Appearance popup's click-outside closing the theme publish sheet: the sheet is drawn from App after the popup closes.
- SyncPanel reading every conversation "just for a count": the same tab lists them.
- Credentials of paired devices or remote admin over the phone: refusals are declared in `ipc/remote-admin.ts`.
- `RowMemo` in ResumeBrowser looking over-clever: measured reason given, matches renderer-lists rule.
- A failed defaults save overwriting other defaults from the stale display: only the changed key is sent.

## Comments
About 60 read (random sample of 10 big files plus what I read in SP). SP, SyncPanel, ResumeBrowser and LocalModelsSection hold ~2,190 comment lines. Rough share: keep 40%, shorten 40% (the reason is good, wrapped in date, deck id and quote), delete 15%, wrong or stale 5%.
- Keep: `LocalModelsSection.tsx:1164` (a read started before a save is dropped); `ResumeBrowser.tsx:331` (what `deps` must list); `ModelPicker.tsx:611` (cancelled fetch must be redone).
- Shorten: SP:363-380 (18 lines to "the header stays; do not remove without asking"); SP:1419-1429; `ui/Dialog.tsx:80`.
- Delete: SP:744 (narrates SectionLabel); `ModelProvidersPopup.tsx:598` banner; `SyncPanel.tsx:43`.
- Wrong: `hooks/useRemoteSaves.tsx:8` ("to keep that file inside its line budget", also `SyncPanel.tsx:38`, `guide/guide-state.ts:84`); SP:770 and 2245 (headers for a tier popup that no longer exists); SP:2797 ("Desktop Settings (existing, unchanged)"); `ModelProvidersPopup.tsx:~1152` ("Everywhere else... the Model Providers popup").

## Features that may cost more than they are worth
None to remove. The browser-encryption mockup (settings-ui-2) is a design kept as code.

## Coverage
- Fully: SP ranges 275-433, 625-660, 785-853, 1330-2251, 2259-3217; `useSaveNotice`, `useRemoteSaves`, `useSessionDefaults`, `android-settings-data`, BugReportPopup, ContributePopup, ContributionWalkthrough, `ui/index.ts`.
- Partly: SyncPanel, ResumeBrowser, LocalModelsSection, ModelProvidersPopup, SkipPermissionsSection, assistant-settings/pages, ui/ (by script, not by reading).
- Not read: SyncSetupWizard, PermissionsSection, model/ModelPicker (comments only), permissions/, first-run/ (except one effect), marketplace/, library/, appearance/, guide/, HelpPopup, SP:435-1329 mostly (Sound, Appearance, Buddy bodies).
- Not run: no tests, no app, no screenshots.
