# x-change-traces — six everyday changes, traced but not made

Paths are under `youcoded/desktop/` unless stated. `src/r` = `src/renderer`, `src/m` = `src/main`.

## 1. Verdict

The dangerous part of a change is not the reading (about 1,200–2,500 lines each). It is the places that
**fail silently** when one is missed: a second apply block, a tool-name table with a generic fallback, a
second timeline renderer, a saved-record field list. Where the compiler already forces the edit
(`eventToAction`, `ChatTimelineRow`, channel types) an agent does well; the fix is mostly to extend that
to the lists that lack it. Rules and docs cost more than code: about 8,800 words always loaded, 5,000–7,700
more from path rules, and for any visible change the 23,000-word deck route.

## How the numbers were measured

- **Lines to read:** script, whole file if 160 lines or fewer, else ±25 lines around each relevant symbol
  (merged). It is a floor: it assumes the agent already knows which files.
- **Words:** `wc -w`. Rules = those whose `paths:` globs match the scenario's files.
- **Always loaded, every scenario:** 8,816 words (workspace CLAUDE.md, global, live-app-safety, both app
  CLAUDE.md). `docs/PITFALLS.md` 2,483 more if followed. MAP.md 13,283 if opened.
- **All six are visible changes**, so also: design guide 12,711 + AUTHORING 9,085 + feature-flow 689 +
  review-deck 656 = 23,141 words.
- **Generic gates, all six:** `verify.sh` = types, test types, knip ratchet, oxlint, design-lint warning
  ceiling (497), ast-grep rules, silent-catch baseline, related tests and source-scanning guards, journeys,
  screens. Any new sync call needs `main-blocking-calls.allowlist.json`; any new empty catch needs the
  silent-catch baseline; any new Map/Set in the four big files needs `per-chat-maps-guard`.

## Traces

### (a) New persisted setting a phone also sees
Two routes. An agent is likely to take the expensive one.

**Route A, appearance preference (cheap):** `src/r/state/theme-context.tsx` (interface, default, storage
key, state, apply block in `loadAppearance` ~540-585, **second apply block** in `onSync` ~605-665, setter,
context value and deps), one settings row, mock. No new channel: `appearance:set` takes any object
(`src/m/ipc/appearance.ts`). Real commit: abcb758bd (1 file, +27 for the store half).
6 files, ~1,320 lines, rules 6,229 words.

**Route B, new get/set channel pair:** settings module, `create-runtime.ts`, `ipc/<family>.ts`,
`backend-contract.ts` (two places), a `*-channel-types.ts`, `preload.ts` (method + regenerated list),
`remote-shim.ts` (method, maybe `REJECT_ON_NOT_OK`), `mock-shim.ts`, the settings page, its screen entry,
`tests/fixtures/phone-open-channels.json` (**needs Destin's approval**). Real commit: 4c6b6fb1b
(30 files, +747/−167). 12 files, ~1,200 lines, rules 7,109 words.

- Found only by failing: phone open-set fixture; preload list regeneration.
- Found by nothing: forgetting the `onSync` block (other window / phone does not update); forgetting
  `REJECT_ON_NOT_OK` (a refusal looks like success).
- First attempt goes wrong: edits one of the two apply blocks.
- `ipc-channels.test.ts` is deleted on PR #865; do not add to it.

### (b) New built-in tool with a permission rule and a chat card
Change: `src/m/harness/tools/<tool>.ts`, `tools/index.ts`, `src/shared/harness-manifest.ts`,
`src/shared/permission-types.ts`, `components/permissions/describe-rule.ts` (verbs and categories),
`ToolCard.tsx` (`friendlyToolDisplay`), `tool-views/ToolBody.tsx`, `utils/tool-group-summary.ts`,
`SessionContextPopup.tsx` (`TOOL_BLURBS`), workbench fixture; if helpers get it,
`specialists/definition-files.ts`; prompts that list tools by name. Tests: own test,
`permission-engine.test.ts`; `tool-registry-manifest.test.ts` enforces names, a `moreHint` or
bounds exemption, and strict schemas. Real commit: f0b55a5cc (15 files, +450/−22).
13 files, ~1,530 lines, rules 6,832 words (+ `youcoded/docs/native-runtime.md`, 24,963, if followed).

- Found only by failing: manifest ↔ registry match, `moreHint`.
- Found by nothing: no `describe-rule` words (shows as "other"), no blurb (generic sentence), no card body
  (raw dump), no group verb.
- First attempt goes wrong: tool works and passes tests, but the Permissions screen and the Context popup
  describe it generically.

### (c) New transcript event shown live, in history and on a phone
Change: `shared/types.ts` (`TranscriptEventType`), `shared/transcript-event-types.ts`,
`m/transcript-watcher.ts` (`parseTranscriptLine`), `r/state/transcript-event-actions.ts`,
`transcript-batch.ts`, `chat-types.ts`, `chat-reducer.ts`, `ChatTimelineRow.tsx`, **`PreviewTimeline.tsx`**,
`tests/helpers/transcript-event-matrix.ts`, surface-parity test, **the golden JSON**,
`youcoded/docs/cc-dependencies.md`. Phone needs nothing (the session record keeps any
`transcript:event`). History uses the same parser; check `transcript-page.ts` ~194 (compact-line
prefilter). Real commits: 405c3334c (new type, inside 29 files), bcecdbdb6 (enriched one, 6 files).
15 files, ~1,900 lines, rules 5,469 words.

- Forced by compiler: `eventToAction` (`never`), `ChatTimelineRow` (`never`), surface-parity `ALL_TYPES`.
- Found only by failing: a new matrix row with no golden entry throws.
- Found by nothing: `PreviewTimeline.tsx:87` `default:` drops an unknown kind, so the line shows live but
  not in the Resume preview.
- First attempt goes wrong: misses the preview; then hand-types golden JSON for code that never existed.

### (d) New file type in the viewer (e.g. audio)
Change: `artifact-views/<View>.tsx`, `RendererRegistry.ts`, `shared/artifacts/categorization.ts`,
`ArtifactThumbnail.tsx`, `RemoteFileCard.tsx`, possibly `FilepathToken.tsx`, `InputBar.tsx`,
`read-binary-access.ts` / remote size limits. Tests: `renderer-registry.test.ts`,
`artifacts/categorization.test.ts`; `whole-file-text.allowlist.json` if base64. Real commit: 6995f0945
(CSV viewer, 10 files, +303/−18; it also had to edit the path detector). CSP already allows `blob:` media.
13 files, ~1,360 lines, rules 5,067 words (+ `youcoded/docs/artifacts.md`, 5,394).

- Found by nothing: every extension list other than the registry.
- First attempt goes wrong: viewer opens on desktop; phone card and tile still say the old kind.
- Card 267-media-creation is in progress here: expect conflicts.

### (e) New saved-conversation field that syncs and shows in Resume
Change: `m/conversations/store-core.ts` (**interface, `parseRecord`, `mergeRecords`, maybe
`foldConflictCopies`**), `conversation-store.ts`, `service.ts`, `session-browser.ts` (`extractStoreMeta`
and **three row-building places**), `ipc/session.ts`, channel types, contract, preload, remote-shim
(including the field-by-field `session:meta-changed` repack at `remote-shim.ts:1271`), mock,
**four `PastSession` declarations**, `chatsearch-index/meta-builder.ts`, Resume and buddy lists.
Real commits: 2c680fc3f (10 files), 01c1c7e65 (**the follow-up fix: healing dropped the field**, over four
months later), ca5683f3c (tags, 28 files). 15 files, ~2,520 lines, rules 7,734 words
(+ `conversations.md`, 4,273).

- Found by nothing: everything in bold.
- First attempt goes wrong: field saves, then disappears or reverts after sync (see finding 1).
- Cheaper for a colour: tags already have colours and sync per key. Plain flags are on/off only.

### (f) Header menu row that opens a popup
Three surfaces: desktop right-click list (`SessionStrip.tsx` ~1667-1704), dropdown row controls (~2660),
phone details card (`header/phone-session-card.tsx`). Change: those, a new dialog, `menu-icons.tsx`,
`dev/workbench/screens/chat.ts`, `useScreenOpen`. Tests: `shoot-screens.test.ts` (both directions),
`Dialog` must have `screen=` or `noScreen=`. Real commit: 3ed731842 (dialog 55 lines, strip 13, icons 3).
8 files, ~1,200 lines, rules 6,506 words; ~25 `session-strip-*` ast-grep rules only speak when failed.

- Found by nothing: the right-click handler returns early without the detach-window ability, so a row
  added only there never appears on a phone or in a remote browser.
- First attempt goes wrong: desktop only.

## 2. Findings (biggest first): the six structural changes

### x-change-traces-1: A new saved-conversation field is erased by any device that does not know it
- kind: reliability. where: `src/m/conversations/store-core.ts` `parseRecord` (~97-135), `mergeRecords`
  (~180-245); `conversation-store.ts:165-178`. `carried: shared-1of1 (PastSession copies)`.
- today: `parseRecord` returns a fixed field list and every write saves that result, so an older app on a
  second computer removes the new field when it touches the chat. In a merge, a new field travels with
  whichever copy has the later message (`...newer`), so an edit on an idle device loses.
- simpler: keep unknown keys through parse; one table of fields with a merge rule each (flags map and
  `note` already show the two rules). Replace the four `PastSession` types with the shared one plus `Pick`.
- net: about −70 lines (the ResumeBrowser declaration is ~50 lines by line range, buddy ~16); merge table
  about even. Estimate.
- could break: merges must stay order-independent; keeping unknown keys keeps junk too.
- user notices: nothing today; prevents lost colours/labels later.
- why it is so: the whitelist sanitises synced, untrusted files. It can still validate known keys.
- disproof: read parse, mutate, merge and fold. `flags` keys do survive (tags rely on it). Fold carries a
  parsed field through `...base`, so fold alone does not drop it. Old versions already in use would still
  strip it: the fix only protects fields added after it ships.
- confidence: high on behaviour, medium on the fix.

### x-change-traces-2: Write the two client halves of each channel once
- kind: reduce. where: `src/m/preload.ts` (2,719), `src/r/remote-shim.ts` (3,782),
  `src/shared/backend-contract.ts` (1,712). `carried: D10`; same as bridge-1 and bridge-5 this round.
- today: 487 `defineChannel` entries already describe each call; preload has ~207 and the shim ~266
  one-line pass-throughs typed by hand, plus contract types, a hand refusal list and the mock.
- simpler: one hand-written, statically listed `channel → argument shape` file used to build both halves;
  refusal behaviour declared on the entry. Preload's channel list is already generated this way (D10 was
  reversed for that on 2026-09-29).
- net: −350 to −470. Basis: measured count of one-liners minus a small builder.
- could break: the phone security boundary must stay explicitly listed; positional arguments must map
  exactly. user notices: nothing.
- disproof: many methods reshape arguments and stay hand-written; counts include only one-liners.
- confidence: medium.

### x-change-traces-3: Retire the golden replay file
- kind: tests. where: `tests/fixtures/transcript-event-actions.golden.json` (2,020),
  `tests/transcript-event-actions.test.ts`.
- today: expected output recorded from three translators that no longer exist, with a growing header of
  exceptions; newer entries were written from the current code, so they check it against itself.
- simpler: keep the matrix, the compiler's `never`, surface parity and a few explicit assertions.
- net: about −2,100 (measured fixture 2,020, plus ~100 test lines).
- could break: an accidental change to an action's shape that no reducer test covers. user notices: nothing.
- why: it proved a merge preserved behaviour; that merge has shipped.
- disproof: `rg` shows only this test imports it. PR #865 keeps it (1,997 lines), so this is extra to #865.
- confidence: medium.

### x-change-traces-4: One preference table for appearance settings
- kind: reduce, reliability. where: `src/r/state/theme-context.tsx:540-585` and `605-665`.
  `carried: renderer-3of9 (MED pending-write, LOW copy-paste); hygiene code-contradictions #11`.
- today: the same per-setting apply code exists twice, plus state and setter per setting. They have
  drifted: only `onSync` clears `pendingLookWrite` (line 643), so after a reconnect a queued old look can
  overwrite the newer saved one. `preload.ts:1614-1618` types only 5 of the settings.
- simpler: `{key, storageKey, parse, default}` rows, one `applyPrefs`, one shared type.
- net: about −120 (two blocks of ~45 and ~60 lines become one loop plus rows). Estimate.
- could break: per-setting quirks (theme cycle default, look overrides, preview theme) stay as code.
- user notices: nothing, except the reconnect revert goes away.
- disproof: compared both blocks; the loader also has a generation guard for `theme`, which must remain.
- confidence: high.

### x-change-traces-5: Make the compiler demand every per-tool entry
- kind: agent-friction. where: `components/permissions/describe-rule.ts:28`,
  `SessionContextPopup.tsx:103`, `utils/tool-group-summary.ts`, `ToolCard.tsx`, `tool-views/ToolBody.tsx`;
  `shared/harness-manifest.ts` already exports `NATIVE_TOOL_NAMES as const`.
- today: tables typed `Record<string, …>` with friendly fallbacks, so a missing entry is invisible.
- simpler: type them `Record<NativeToolName, …>` (plus a separate partial map for Claude Code-only names),
  one shared file for the plain-word verbs and blurbs. No giant tool "descriptor" object.
- net: −30 to 0. Estimate; the gain is not lines.
- could break: nothing at runtime. user notices: nothing.
- disproof: fallbacks must stay, because add-on tools have arbitrary names. `tool-registry-manifest`
  checks none of these tables.
- confidence: medium-high.

### x-change-traces-6: One file-type list, and one timeline "what is this entry" path
- kind: reduce, agent-friction. where: `categorization.ts:52`, `ArtifactThumbnail.tsx:33-36`,
  `FilepathToken.tsx:22`, `RemoteFileCard.tsx:17-25`; `PreviewTimeline.tsx:49-90`.
- today: the image list is identical in three files and nearly so in a fourth. The preview's `switch` has a
  silent `default`.
- simpler: export the lists and `fileKind` from `categorization.ts` and import them. In the preview, list the
  ignored kinds and end with the same `never` check the chat row has.
- net: −30 to −50. Estimate.
- keep separate: `IMAGE_PREVIEW_EXTENSIONS`, model image support, Office picture lists, `InputBar`'s
  attachment list; they answer different questions.
- user notices: nothing (remote card would call `.ico` an image).
- confidence: high for the lists, high for the `never` check.

### x-change-traces-7 (small): editing the mock loads the website rules
- kind: agent-friction. where: workspace `.claude/rules/landing-page.md` glob
  `**/desktop/src/renderer/dev/workbench/**`.
- Every new bridge method touches `mock-shim.ts`, which loads 825 words about the landing page.
- simpler: narrow the glob to the recording/scenario files. net 0. confidence: medium (I did not check
  which workbench files the site recordings depend on).

## 3. Checked and dropped
- "Phone needs its own event handling": no, the session record forwards `transcript:event` generically.
- "History has a second parser": no, `transcript-page.ts` calls `parseTranscriptLine`.
- "Healing drops any new field": only unparsed ones; the `lastUsedModel` case was fixed in 01c1c7e65.
- "Audio is blocked by the content policy": `app-csp.ts` already allows `blob:`/`data:` media.
- "Three transcript translators": merged (D3 done).
- "All image extension lists should be one": several differ on purpose.
- Generating preload from a dynamic proxy: rejected in D10 as the security boundary.

## 4. Comments
About 48 comment blocks read beside code (random sample of 12 files plus those met while tracing).
My judgement: keep ~55%, shorten ~33%, delete ~10%, wrong 2.

- **Keep:** `store-core.ts:141` (why ties compare content); `theme-context.tsx:643` (why the queued write
  is cleared); `ipc/appearance.ts:73-76` (overlapping saves).
- **Shorten:** `ipc/appearance.ts:1-10` (history of the two old copies; keep the refusal fact);
  `describe-rule.ts:46-57` ("Fix (Finding 3)" story; one line needed);
  `session-browser.ts:128-145` (measurements and branch names).
- **Delete:** `RendererRegistry.ts:1` (the file's own path); `ToolCard.tsx:537` ("Unknown tool — show name
  as-is"); `session-browser.ts:862` ("Extract conversational messages…" restates the loop's intent).
- **Wrong:** `src/m/ipc/session.ts` header says `session:set-flag` stays refused for a phone; the entry at
  line 516 and the phone open-set fixture (line 211) say phones may call it.
  `RendererRegistry.ts:14` says SheetJS; the spreadsheet viewer uses ExcelJS.
- 55 files under `src/` mention a line budget or line limit that no longer exists (count of files matching).

## 5. Features that may cost more than they are worth
None found by this pass.

## 6. Coverage
- **Read fully or nearly:** the relevant parts of `store-core.ts`, the two apply blocks in
  `theme-context.tsx`, the golden test header.
- **Partly:** every other file named above, by search and ranges; twelve files for comments.
- **Not read:** Android/Kotlin, the marketplace worker, `App.tsx` and `chat-reducer.ts` beyond hits,
  `youcoded/docs/*` depth docs (only counted), most tests. PR #865 compared by file line counts only.
- **Not run:** nothing was executed, so "fails only at a check" comes from reading the checks, not from
  watching them fail. The line counts are a script's floor, not a measured agent session.
