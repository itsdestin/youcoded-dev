---
status: draft
---
# chat-ui findings

Paths are relative to `youcoded/desktop/src/renderer/`. Line numbers checked 2026-12-21.

## Verdict
The area works and its shared pieces (Dialog, Escape stack, placement, seconds tick, memoised timelines) are used consistently. The weak spot is forms and rows that were copied instead of shared: the three copies of the new-session form have already drifted on a safety warning. The files are very large and heavy with history comments (SessionStrip is about a third comment lines), which is the main cost to an agent. Dead options and pass-through layers exist but are small; there is no large easy deletion here.

## Findings

### chat-ui-1: three copies of the new-session form, already drifted
- **Kind:** reliability + reduce
- **Where:** `components/SessionStrip.tsx` (state ~479-531, `handleCreate` 938-983, JSX ~2915-3040), `App.tsx` welcome form (JSX ~4330-4475, gates 3362-3363), `components/buddy/BuddyNewSessionForm.tsx` (all 231 lines; used by `BuddyWelcome` and `pages/PageCreateDialog`).
- **Today:** each copy holds its own state, its own picker-to-create "ModelChoice bridge", folder/model/skip-permissions fields and Create button. The buddy/Pages copy:
  - turns Skip permissions on with **no first-time warning** (`<Toggle onChange={setDangerous}>`; the other two, and ResumeOptions, go through `useFirstTimeGate('skip-permissions')`);
  - **never shows the small-model explainer**. The first-run spec (`docs/archive/specs/2026-09-10-first-run-guide-design.md:125`) says "Create on any new-session form". Line 123 of the same spec lists only three skip-permissions toggles, so the warning was missed by omission, not decided against;
  - has no (i) explainer beside Skip permissions.
- **Simpler:** one `useNewSessionForm` (state, bridge, gates, create args) plus one fields component; each host keeps only its button layout and what happens after Create.
- **Net lines:** about -150. Estimate: each copy is roughly 100 non-comment lines of state+fields; keep one (~110) plus three ~15-line call sites.
- **Could break:** the strip popover sits above every Dialog and must hide itself while a warning is up (`yieldToWarning`, SessionStrip ~486); the welcome form's phone/first-run variants; buddy window has no ArtifactProvider; `shoot` screen names.
- **User notices:** buddy window and Pages "Create a page" would start showing the two warnings and the (i). **Visible, needs Destin's approval.**
- **Why so:** the buddy form (2026-04-20) predates the warnings (2026-09-10). Its own comments record an earlier drift of the same kind (saved ChatGPT/local default silently opened Claude).
- **Disproof tried:** searched every `useFirstTimeGate`/`FirstTimeWarning` caller (App, SessionStrip, ResumeOptions only); no wrapper around the buddy form in BuddyWelcome or PageCreateDialog adds a gate. Not run live.
- **Confidence:** high (drift); medium (line count).

### chat-ui-2: code-block copy buttons fail or claim success on remote (carried)
- **Kind:** reliability — `carried: Nov review renderer-1of9 (copy buttons on remote/phone)`
- **Where:** `components/MarkdownContent.tsx:244-257`, `components/tool-views/ToolBody.tsx:245`; `context-menu/clipboard.ts` already has `copyText()` with a fallback.
- **Today:** code-block Copy calls `navigator.clipboard.writeText` un-awaited and always shows "Copied!". Over plain-http remote access that API is absent, so the click throws.
- **Simpler:** one shared copy button using `copyText`.
- **Net lines:** about -15 (two ~20-line components become one).
- **Could break:** code-copy reveal styling (`data-copy-reveal`), find-ignore attribute. **User notices:** Copy works on phone/remote.
- **Disproof tried:** read both components and the helper today; neither was changed.
- **Confidence:** high.

### chat-ui-3: the two session-row blocks in the session menu are a hand copy
- **Kind:** reduce / agent-friction
- **Where:** `components/SessionStrip.tsx` local row ~2640-2740, "other windows" row ~2790-2880.
- **Today:** name, Danger pill, pin, status, folder, runtime line, tags and the close X are written twice (the comment at ~2765 says it "mirrors" the other). Already differ: runtime cap 55% vs 35%, name truncation, local row has `role=button` keyboard handling.
- **Simpler:** `SessionMenuRowBody` + `RowCloseButton`; each row keeps its own wrapper, drag and click.
- **Net lines:** about -45 (measured roughly 55 duplicated code lines in the range read, less the component shell).
- **Could break:** `SessionStrip.test.tsx` DOM lookups; branch 232-notifications-design edits this file. **User notices:** nothing.
- **Confidence:** medium.

### chat-ui-4: dead Claude path and overloads in `native-send.ts`
- **Kind:** reduce
- **Where:** `components/native-send.ts:31-85`.
- **Today:** `sendChatMessage` has a three-way overload set and a Claude/PTY branch. The only callers are `state/submit-outgoing.ts:216,257`, both literal `'native'`. The Claude branch is reached only by tests; an overload comment still says InputBar calls it.
- **Simpler:** `sendNativeMessage(sessionId, text, paths, sendId)`; keep `nativeQueuedDraft`.
- **Net lines:** about -40 source (counted from the file range), plus `components/native-send.overloads.test.ts` (already deleted on the test-suite-rethink branch) and the Claude cases in `tests/native-send.test.ts`.
- **Could break:** tests only. **User notices:** nothing.
- **Disproof tried:** `rg "sendChatMessage\("` across renderer.
- **Confidence:** high.

### chat-ui-5: `ChatInputBar` is a pure pass-through of `InputBar`
- **Kind:** agent-friction / reduce
- **Where:** `App.tsx:5004` onward, used once at ~4175.
- **Today:** a forwardRef wrapper that re-declares ~25 props in a ~1,500-character line and forwards them unchanged. No memo. A new InputBar prop must be added in three places or it is silently lost.
- **Simpler:** render `<InputBar>` directly.
- **Net lines:** about -9 (long ones). **Could break:** nothing found; no test names it. **User notices:** nothing.
- **Why so:** in the repo since the first commit.
- **Confidence:** high.

### chat-ui-6: error-card buttons are three fixed web links threaded through three files
- **Kind:** reduce
- **Where:** `hooks/use-chatview-handlers.ts` (upgradePlan/manageUsage/addCredit) → `App.tsx:4045-4047,4076-4078` → `ChatView.tsx:109-113,1380-1382` → `AttentionBanner.tsx:48-53`.
- **Today:** each handler is `openExternal(constant)`; the banner already calls `openExternal` itself for billing.
- **Simpler:** the banner opens them.
- **Net lines:** about -30 (estimate from the four ranges).
- **Could break / user notices:** the buttons show only when a handler is passed, and the buddy passes none. Moving them in would add buttons to the buddy (visible; arguably a fix, since its error cards offer no way forward today). Keep a flag if not wanted.
- **Confidence:** medium.

### chat-ui-7: small dead options and demo code
- **Kind:** reduce
- `InputBar` `extraTool` (`InputBar.tsx:97-98,1224`): no caller anywhere, though its comment names the buddy's screenshot button. High.
- `PromptCard` `keyboardShortcuts` (`PromptCard.tsx:38`): only `tests/prompt-card.test.tsx:124` passes it. High.
- `CommandDrawer` `externalFilter` fallback (`CommandDrawer.tsx:21,54`): App uses `filterStore`; only tests pass the prop. High.
- `ChatView` workbench-only `DEMO_INFO`/`modelLoadingDemo` (~129-153), passed from `App.tsx:4052`: could live in `workbench-mode.ts`. Low value.
- **Net:** about -30 total (estimate). Nothing visible.

### chat-ui-8: AskUserQuestion repeats its answer-delivery logic
- **Kind:** reduce
- **Where:** `components/ToolCard.tsx:722` (permission buttons), `1148` (submit), `1208` (deny); the "couldn't confirm your answer" sentence at 754 and 1387.
- **Today:** three copies of respond → `delivered === false` → catch → "unconfirmed".
- **Simpler:** one `useRespond` hook. **Net:** about -30 (estimate). **Could break:** permission tests; the phone's `answerNow` is wired to permission buttons only (not checked whether intended). **User notices:** nothing. **Confidence:** medium.

### chat-ui-9: composer says "Waiting for approval..." when nothing awaits approval
- **Kind:** reliability (wrong message)
- **Where:** `components/InputBar.tsx:1450`; `disabled` comes from `composerDisabled` (`state/startup-dialog-store.ts:88`) = conversation moved to another device, or session not started yet.
- **Fix:** truthful wording, or none. Wording is Destin's. Both states usually have a cover over the chat, so it may rarely be seen (not verified on screen).
- **Confidence:** high on the logic, medium that anyone sees it.

### Carried, not re-investigated
- Several `basename` helpers with slightly different results (ToolCard:53, ToolBody:49, DeliverablesCard:104, SpecialistsSection:35, BuddyResumeList:306) — `carried: dup-and-dead.md`.
- Hand-rolled outside-click closers (SettingsPanel x4, SessionDrawer, FolderSwitcher, ResumeBrowser x2, ModelPickerPopup, SessionStrip and more) — `carried: renderer-1of9 LOW`.

## Checked and dropped
- Four phone swipe gestures (menu open, menu close, place close, tab-bar raise): they share `trailPush`/`releaseSpeed` already; each has tuned, documented differences. A common hook would be a risky abstraction.
- `formatTokens`/`formatDuration` twice (StatusBar, UsageCard): deliberately different precision (comment at UsageCard ~53).
- `DeferredChatView`/`MountedChatView` double memo, `SessionTerminal` wrapper: deliberate.
- `ui/anchor-position.ts`: the single placement module; no second copy seen.
- `useDiffJob` identity gate and worker queue: needed.
- StatusBar's chip class repeated 18 times: a `StatusChip` would help agents a little but saves few lines; theme CSS targets these shapes.
- `AttachmentChip.imageSrc`: used by workbench mock-ups on purpose.

## Comments
Sample: 45 comment blocks drawn at random from nine large files (5 each), read beside the code, plus those met while reading. Rough shares: **keep 55%, shorten 30%, delete 13%, wrong 2%** (judgement, not a count).

Keep: `TerminalView.tsx:134` (why the backing is read through a ref — but shorter); `ChatView.tsx:661` (re-pin on shrink too); `InputBar.tsx:852` (a draft is not queued while offline).
Shorten: `ChatView.tsx:865` and `TerminalView.tsx:457` (phone-log retellings; the rule is two lines); `SessionStrip.tsx:2648` (quotes and round numbers).
Delete: `ChatView.tsx:259` ("Task 12 review fix: refs for…"); `SessionStrip.tsx:268` (empty section banner); the ~12 "Fix: non-string X rendered [object Object]" notes in ToolCard's `friendlyToolDisplay`; "line budget" notes (the limit no longer exists; ~14 in components, e.g. `HistoryTopMarker.tsx:7`, `header/control-states.ts:35`, `AttentionBanner.tsx:313`).
Wrong or stale:
1. `StatusBar.tsx:1602` says output speed "deliberately stays LAST-TURN for both runtimes"; the code (and the comment above it) uses session totals for Claude Code.
2. `native-send.ts` overload comment: "InputBar's native branch awaits the result" — the caller is `submit-outgoing.ts`.
3. `tool-views/ToolBody.tsx:43-45`: splitting "only becomes worthwhile if a single view grows past ~80 lines" — several have.
Also: `ToolCard.tsx:1097` "see normalizeQuestions above" (it is imported); `InputBar.tsx:97` names a caller that does not exist.

## Features that may cost more than they are worth
None I can argue from what I read.

## Coverage
- **Read fully or nearly:** ToolCard, BuddyNewSessionForm, use-chatview-handlers, native-send (most), the main StatusBar component.
- **Partly:** ToolBody, ChatView, AttentionBanner, InputBar, SessionStrip, StatusBar (widget definitions and popup not read), TerminalView, SessionDrawer, MarkdownContent, HeaderBar, header/ swipe code, ModelPicker callers, diff/use-diff-job.
- **Not read (or only names/grep):** markdown-blocks.ts body (comments sampled only), specialists/, tags/, thumbnails/, overlays/, diff/UnifiedDiff, CommandDrawer body, QuickChips, the popups (Preferences, Context, Performance, OpenTasks, ModelPicker, Copy, Help), header/pack-sessions and drag-order, terminal helpers. No tests were run and nothing was checked on screen.
