---
status: shipped
date: 2026-12-13
type: investigation
parent: README.md
---

# The provider-branch census

> **Read `06-review-2026-12-16.md` first; where this page disagrees, that one is right.** A count taken before the build; most listed sites are since converted to the capability table.

The brief's first-pass figure was "about 60 source files". Recount, from `youcoded` `a43b4c16a`, `desktop/src`, excluding `*.test.*` and `renderer/dev/` (workbench):

| Measure | Result |
|---|---|
| Files that branch on the session provider (tight definition below) | **61** |
| Branch sites in those files | **229** |
| Files by the Codex spec's own command (`provider === 'claude'|'native'`, `!==`) re-run today, tests and workbench included | **48 files / 138 sites** (the spec counted 23 / 54 on 2026-08-31) |
| `isNativeSessionId` call sites | 14 (spec: 10) |
| Files naming the `SessionProvider` type | 16 |
| Kotlin files in `app/src/main/kotlin` that mention a provider branch | **0** (Android runs the desktop backend) |
| Provider strings in `window-registry.ts`, `pending-acquire.ts`, `ipc/detach.ts`, `ipc/buddy.ts`, `buddy-window-manager.ts` | **0** (detach and buddy windows are provider-neutral in main) |

**Tight definition** (what the 61/229 counts): a comparison of a variable named `provider`, `sessionProvider` or `runtime` against `'claude'`, `'native'` or `'shell'`; `?? 'claude'`, `|| 'claude'`; `? 'native' : 'claude'` in either order; `isNativeSessionId`; `asSessionProvider`; `switch (…provider)`. A looser regex finds 69 files; the 8 extra are `kind === 'shell'/'native'` on specialist or injected-notice metadata, `isClaudeSession` plumbing, and a provider-*type* switch (`error-card-copy.ts`) — not the session provider. The brief's "about 60" was right.

## By family

| Family | Files | Sites | Notes |
|---|---|---|---|
| **Creation and process** — `main/session-manager.ts` (8), `main/ipc-handlers.ts` (21), `main/ipc/session.ts` (10), `main/create-runtime.ts` (6), `main/pty-worker.js` (1), `main/startup-dialog-log.ts` (1), `main/claude-queue.ts` (1), `main/ipc/queue.ts` (1), `main/naming-identity.ts` (1), `main/harness/native-session-host.ts` (1), `main/assistant-browser/browser-main.ts` (1), `shared/session-create-args.ts` (1) | 12 | 53 | Where a session is made, started, stopped, queued, identified |
| **Store, sync, handoff, search** — `main/conversations/{service 14, handoff-transport 4, handoff-transcript 3, handoff-attempt 2, handoff-receipt 2, takeover 2, resume-model 1}`, `main/session-browser.ts` (1), `main/chatsearch-index/{refs-service 5, outbox-drain 2, transcript-reader 2, index-worker 1}` | 12 | 39 | Every one defaults or rejects by exclusion; this is the most dangerous family |
| **Chat view and input** — `renderer/App.tsx` (36), `ChatView` (4), `InputBar` (6), `ChatTimelineRow`, `SessionTerminal`, `AttentionBanner`, `BackgroundCommandsChip` (2), `ContextPopup`, `tool-views/SessionRefActions`, `state/{submit-outgoing, native-slash-actions 2, pty-input-gate 2, phone-actions}`, `components/native-send.ts`, `hooks/useAttentionClassifier`, `utils/drawer-availability 2` | 16 | 63 | What is typed where; what Stop does |
| **Model, usage, status** — `StatusBar` (7), `model-chip` (4), `ModelPicker` (4), `ModelPickerPopup` (4), `model/availability` (2), `session-runtime-label` (2), `provider-brand`, `hooks/useStatusBarProps`, `state/status-widgets` (2), `state/provider-sign-in-store` (3), `assistant-settings/pages` (3) | 11 | 33 | Chips, pickers, sign-in |
| **Resume, session strip, buddy, phone** — `SessionStrip` (10), `ResumeBrowser` (3), `ResumeOptions` (8), `RuntimeBinding` (3), `buddy/{BuddyNewSessionForm 6, BuddyResumeList 5, BuddyChat 2}`, `project-view/ConversationPreview` (2), `header/phone-screen-menu` (1), `SpecialistsSection` (1) | 10 | 41 | Lists and forms that offer a runtime choice |

(Family counts add to 61 files / 229 sites: 12+12+16+11+10 = 61; 53+39+63+33+41 = 229. Grouping is by file; recomputed by script.)

Per file (tight): `main/` — browser-main 1, index-worker 1, outbox-drain 2, refs-service 5, transcript-reader 2, claude-queue 1, handoff-attempt 2, handoff-receipt 2, handoff-transcript 3, handoff-transport 4, resume-model 1, service 14, takeover 2, create-runtime 6, native-session-host 1, ipc-handlers 21, ipc/queue 1, ipc/session 10, naming-identity 1, pty-worker 1, session-browser 1, session-manager 8, startup-dialog-log 1. `renderer/` — App 36, pages 3, AttentionBanner 1, BackgroundCommandsChip 2, BuddyChat 2, BuddyNewSessionForm 6, BuddyResumeList 5, ChatTimelineRow 1, ChatView 4, ContextPopup 1, ConversationPreview 2, drawer-availability 2, InputBar 6, availability 2, model-chip 4, ModelPicker 4, ModelPickerPopup 4, native-send 1, native-slash-actions 2, phone-actions 1, phone-screen-menu 1, provider-brand 1, provider-sign-in-store 3, pty-input-gate 2, ResumeBrowser 3, ResumeOptions 8, RuntimeBinding 3, SessionRefActions 1, session-runtime-label 2, SessionStrip 10, SessionTerminal 1, SpecialistsSection 1, StatusBar 7, status-widgets 2, submit-outgoing 1, useAttentionClassifier 1, useStatusBarProps 1. `shared/` — session-create-args 1.

Method: `rg` with the tight pattern per file, then reading the line and its neighbours at every site named in the next table. Counts are text hits: a comment or string that matches is counted, and a branch written another way (a lookup table, a helper) is missed. **A fourth value also needs `ProviderCaps` (03 §4) to be checked by `tsc`, because most of these sites would not fail to compile.**

## The silent-default list — sites that stay type-correct and take the Claude (or native) path for an unknown value

Each of these compiles forever after `SessionProvider` gains a value and does the wrong thing at runtime. I read each line. Group numbers are used in `03-the-map.md`.

| # | Site | Shape | What an `'agy'` session would get |
|---|---|---|---|
| 1 | `main/session-manager.ts:276` | `opts.provider \|\| 'claude'` | fine for undefined; an unknown string passes through |
| 2 | `main/session-manager.ts:301, 341, 699` | native arm, then shell test, else the PTY arm whose spawn literal is `'claude'` | **`createSession` with an unhandled provider launches `claude`** with Claude's flags |
| 3 | `main/pty-worker.js:510` | `msg.command \|\| 'claude'` | same, second line of defence missing |
| 4 | `main/conversations/service.ts:394-396` (used at `:708-709, 815, 825-826`) | `asSessionProvider`: `native` → native, **everything else → claude** | a stored `'agy'` record is read through Claude's lane |
| 5 | `main/conversations/service.ts:369-375` | local path: native special-cased, else `~/.claude/projects/<slug>/<id>.jsonl` | wrong path |
| 6 | `main/conversations/service.ts:584-587` | `isNative ? 'native' : 'claude'` | metadata (flags, notes) written against Claude's store |
| 7 | `main/ipc/session.ts:140-145` | same shape, errors also fall to claude | same, for the session channels |
| 8 | `main/ipc-handlers.ts:438, 450` | `isClaude: p !== 'native' && p !== 'shell' && !!session` | **`'agy'` counts as Claude Code** for the host terminal reader (`SessionScreens`, which reads a PTY screen the session does not have) and the other caller at `:450` |
| 9 | `renderer/App.tsx:2833, 2947, 4110` | `provider === 'native' ? 'native' : 'claude'` | resume, handoff begin and the status bar get the Claude runtime |
| 10 | `renderer/App.tsx:4637` | `showAdvanced = provider !== 'native' && !== 'shell'` | Claude's effort/fast controls shown |
| 11 | `ResumeBrowser.tsx:2077`, `ConversationPreview.tsx:150`, `buddy/BuddyChat.tsx:113`, `StatusBar.tsx:1824` | `… === 'native' ? 'native' : 'claude'` | brand, runtime, preview and the buddy chat treat it as Claude |
| 12 | `StatusBar.tsx:981` | `provider ?? 'claude'` | missing provider is Claude |
| 13 | `header/phone-screen-menu.tsx:464` | provider inferred from the model id: `claudeAliasForModelId(id) ? 'claude' : 'native'` | an Antigravity model id would be labelled as a native one |
| 14 | `state/phone-actions.ts:10-15` | type `'claude' \| 'native' \| undefined`; native interrupt, **else** `stopClaudeTurn` | phone Stop sends a Claude stop |
| 15 | `state/native-slash-actions.ts:219-223` | comment: "Anything not explicitly native is treated as Claude Code" | slash input routed to PTY text |
| 16 | `state/pty-input-gate.ts:210-221` | native → false, shell → false, else writes allowed | PTY writes attempted into a session with no PTY |
| 17 | `main/conversations/takeover.ts:135-148` | native → quiesce/destroy; **else** `sendInput('\x1b')` to the PTY | handoff takeover tries a PTY Escape |
| 18 | `main/conversations/handoff-transcript.ts:196-208, 288-290` | claude → CC slug; **every other → native slug** | wrong folder (admission currently rejects, so this is dormant, not safe) |
| 19 | `chatsearch-index/index-worker.ts:14-22`, `refs-service.ts:31-34, 88`, `outbox-drain.ts:72, 101`, `session-browser.ts:727` | two lanes; ternary `native` vs else; a boolean `provider === 'native'` passed on | not indexed, or indexed through Claude's reader |
| 20 | `chatsearch-index/transcript-reader.ts:131, 146` | native → native-specialist detection, else Claude sidechain; `format: req.provider`; subagents dir only for claude | wrong head check |
| 21 | `main/transcript-page.ts:125` | `args.format ?? 'claude'` | history paged with the Claude parser |
| 22 | `renderer/components/model-chip.ts:36-47, 60` | `modelChipFor` falls through to the Claude alias chip for any non-native, non-shell provider; `supportsAliasCycling` is true for it | Claude alias chip (or red "Model unknown") and Shift+Space cycling that types `/model` into nothing |
| 23 | `main/ipc/session.ts:523`, `ipc-handlers` note/flag writers | `isNativeSessionId(...)` boolean passed to `noteFlagChanged` | flags written to the wrong store |

**23 groups, about 40 individual sites.** Explicit-claude tests (`provider === 'claude'` — the spawn gates at `session-manager.ts:503, 742, 806, 821`, `claude-queue.ts:25`, `useAttentionClassifier.ts:68`, the hook ownership gate) are the **safe direction**: an unknown provider is excluded from Claude-only machinery.

## Codex-spec §4.5's three named sites, now

| Spec (2026-08-31) | Today |
|---|---|
| `conversations/service.ts:368` `asSessionProvider` | `:394-396` — still there (#4) |
| `ipc-handlers.ts:3283` `isNativeSessionId` implicit else | moved: `ipc/session.ts:140-145` (#7) |
| `remote-server.ts:179` | gone — `remote-server.ts` has no provider branch; the equivalent lives in `create-runtime.ts` (6 sites) and `ipc/session.ts` |

## What a test should pin (Phase 2)

1. A table-driven test over `CAPS` (03 §4): every `SessionProvider` has an entry; adding a value without one fails `tsc`.
2. A fixture provider `'__test__'` pushed through `createSession`, `asSessionProvider`, `localJsonlPath`, `phone-actions.stopTurn`, `takeover`, the search lanes: each must **throw or refuse**, never default.
3. An ast-grep rule (`docs/code-intelligence.md`) that forbids a new `=== 'native'` / `!== 'claude'` on a provider outside `shared/session-capabilities.ts`, with an allow-list that only shrinks (the pattern `main-blocking-calls.test.ts` uses).
