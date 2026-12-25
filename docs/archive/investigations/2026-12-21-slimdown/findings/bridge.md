---
status: active
date: 2026-12-21
---
# Bridge review (ipc-handlers, ipc/, preload, remote-*, headless, shim, contract, types)

## Verdict
The main-process half is now good: one table, both doors, no hand-written channels left, phone policy on the
entry. The page half did not get the same treatment: `preload.ts` and `remote-shim.ts` are still two hand copies
of the same calls, and `window.claude`'s type is a third that almost nothing is checked against, although the
contract's header says otherwise. The rest is leftovers: the old Kotlin Android runtime, second channel-name
lists, files split for a line budget that no longer exists, and very heavy history comments.

## Answers to the four questions

**Adding one channel today** (traced `d2c28fcff`, `marketplace:report-item`, 2026-12-12): 8 files, about 18
non-UI lines. `shared/backend-contract.ts` (name in `IPC`, plus a `ClaudeApi` member), a `*-channel-types.ts` row,
`main/ipc/marketplace.ts` (entry), `main/preload.ts` (generated name line + hand-written method),
`renderer/remote-shim.ts` (method), `tests/fixtures/phone-open-channels.json`, `phone-open-set.test.ts`,
`channel-table-families.test.ts`. The workbench fake needed nothing (its catch-all answers `[]`). The request
shape is written four times (row, `ClaudeApi`, preload signature, shim signature).
`.claude/rules/ipc-bridge.md` lists neither the preload method nor the `ClaudeApi` member.

**What checks parity now** (master):
1. `defineChannel` types each handler against `ChannelTypes` (compile).
2. `satisfies PreloadBridge` / `RemoteBridge` check only `session`, `on`, `capabilities`, `protocolVersion`,
   `get/setFavorites`; everything else passes through `Record<string, unknown>` (`backend-contract.ts:1181-1188`).
3. Workbench: `Ns<>` partial typing on some namespaces, final `as unknown as Window['claude']`
   (`mock-shim.ts:715`); `mock-shim-window.test.ts` text-scans preload/shim for "real or MOCK_ONLY".
4. `generate-preload-channels.mjs --check` (in typecheck) + its test: preload's name block equals the contract.
5. `wire-shape-parity.test.ts`: preload and shim write the same payload keys; handlers read no key preload omits.
6. `channel-table-complete.test.ts`: no `ipcMain.handle` / phone `case` outside the table.
7. `channel-table*.test.ts`, `phone-open-set.test.ts`: phone policy. `android-host-channels.test.ts`: page vs Kotlin.
8. `ipc-channels.test.ts` (2,147 lines of per-family text greps; absent on PR #865's branch),
   `remote-channel-parity.test.ts`.
Not checked: that a method outside `session`/`on` exists in both preload and shim with the typed signature.

**The `*-channel-types` files:** there are 9. All but the queue one are imported only by the contract, and seven say
in their header they exist because of the line budget. Do not merge them into the 1,712-line contract; see
bridge-6.

**Is the shim's 3,782 lines necessary?** About half. Lines 1-2266 are real transport (sign-in, reconnect,
heartbeat, terminal backlog, fill cursors, uploads, push routing; 829 comment lines). Lines 2267-3782 are the
`window.claude` object (1,515 lines, 508 comment), of which about 400 lines are copies of preload (bridge-1).
About 140 more are removable (bridge-3, bridge-7).

## Findings

### bridge-1. preload and shim hand-write the same calls; write them once
- kind: reduce · `main/preload.ts:1058-2719`, `renderer/remote-shim.ts:2310-3771` · `carried: D10`
- Today: measured with a TypeScript-AST script: preload has 580 leaf members, shim 536, 521 shared. **309 send the
  same channel with a textually identical payload** (446 preload lines, 401 shim lines). Of 25 more that differ,
  most differ only by a longer timeout or a parameter name.
- Simpler: `shared/bridge-methods.ts` exporting `bridgeMethods({ call, send, listen })`, a literal object (no
  Proxy, no runtime lookup: still statically enumerated). Preload and shim spread it and add their own members.
  Preload must then be bundled (one esbuild step for that file, since a sandboxed preload cannot `require`), which
  also removes the generated 590-line name block (`preload.ts:32-622`), the 128-line generator and its test.
- Net: about -1,200 (estimate: 847 measured duplicate lines become ~440; plus 590 + 128 + 71 removed).
- Could break: preload build step; timeouts must become call options the desktop ignores; text-scanning tests
  (`mock-shim-window`, `wire-shape-parity`, `ipc-channels`) need rewriting to call the factory with a recorder.
- User notices: nothing.
- Why it is so: sandbox forbids imports from tsc output; until one-core R2 the two passed different argument
  shapes. R2 removed that. D10 was "measured, not recommended" before R2, as a generator; this is not a generator.
- Disproof tried: checked that preload is compiled by plain `tsc` (no bundler today), and that Kotlin has no third
  copy (`HostJsBridge.kt` holds only phone-local calls). Confidence: medium (not prototyped).

### bridge-2. `window.claude`'s type is hand-written and mostly unchecked; the header says it is checked
- kind: reliability / agent-friction · `shared/backend-contract.ts:11-18, 1181-1188, 1197-1707`,
  `mock-shim.ts:715`
- Today: ~510 lines of `ClaudeApi`, separate from `ChannelTypes`. Outside `session` and `on`, neither bridge is
  compared with it, so a renderer call can type-check and be missing or differently shaped on one platform
  ("is not a function" on a phone). `ipcRenderer.invoke` payloads are untyped, so preload-to-handler shape relies
  only on the key-name test. The header claims preload, shim and mock "are checked against ONE definition".
- Simpler: in bridge-1's factory, `call<N extends keyof ChannelTypes>(name: N, payload: ChannelTypes[N]['request'])`
  returning the typed response; derive `ClaudeApi` as the factory's return type plus platform extras.
  Until then, fix the header.
- Net: about -350 (estimate: most of the 510 lines restate rows that already exist).
- Could break: compile errors where types were looser than reality (that is the point). User notices: nothing.
- Disproof tried: grepped for other users of `ClaudeApi`/`Window['claude']`: none annotates preload or the shim.
  Confidence: high for the gap, medium for the line count.

### bridge-3. Old Kotlin Android runtime paths that no host drives
- kind: reduce
- Where: `pty:raw-bytes` (`hooks/usePtyRawBytes.ts` 57 lines, `TerminalView.tsx:831-886`, `remote-shim.ts:1225-1230,
  2469-2473`, the preload stub, `terminalTransport` in `shared/capabilities.ts`); `prompt:show/dismiss/complete`
  (`remote-shim.ts:1303-1311, 2524-2526`, `App.tsx:1652-1684`, `promptShowMeansStarted`);
  `session.reportInputBlocked` (shim no-op `:2422`, caller `usePromptDetector.ts:138`);
  `ANDROID`/`SessionService` comments (`remote-shim.ts:1329, 2609-2632, 2659, 2829, 2857`).
- Today: rg over `desktop/src/main`, `hook-scripts`, `app/src`, `ios` finds no sender of `pty:raw-bytes` or
  `prompt:*`. Code says so itself (`TerminalView.tsx:841-842` "can go with the next cleanup"). The Android app now
  runs this backend.
- Net: about -180 source lines (estimate from the ranges above), plus `use-pty-raw-bytes.test.tsx` and
  `raw-byte-listener-contract.test.ts`.
- Could break: only an Android app from before 2026-10-14 on its own Kotlin runtime, which ships its own page.
  An older *computer* never sent these either. User notices: nothing.
- Keep: the shim's handling of older computers (fill, capabilities): phones really do pair to older hosts.
- Confidence: high for raw-bytes, medium-high for prompt:* (check the workbench fixtures and #865 tests).

### bridge-4. Second lists of channel names
- kind: reduce / agent-friction · `main/artifacts/ipc-channels.ts` (77 lines), `main/doc-comments/ipc-channels.ts` (23)
- Today: all 21 `ARTIFACT_IPC` values also sit in the contract's `IPC`; the contract also has the 13
  `docComments:` names. `ARTIFACT_IPC` is used for `.CHANGED` at `ipc-handlers.ts:2421, 2429`; `DOC_COMMENTS_IPC`
  in `ipc/doc-comments.ts`. Also `ChannelKind 'push'` (`backend-contract.ts:904`, branch in `channel-table.ts`):
  no entry uses it.
- Simpler: use `IPC.*`; delete both files and the `push` kind.
- Net: about -100. Could break: `ipc-channels` / `wire-shape-parity` tests read these maps. User notices: nothing.
- Confidence: high.

### bridge-5. Which refusals reject on a phone is a hand list in the shim, far from the entry
- kind: reliability · `remote-shim.ts:932-990` (`REJECT_ON_NOT_OK`, 31 names), `ipc/channel-def.ts`, rule
  `ipc-bridge.md`
- Today: an entry that refuses a phone with `{ok:false}` must also be listed here, or the phone treats the
  refusal as success (the comments record that this already happened: unpair, password). Thrown errors are
  flagged automatically (`TABLE_ERROR_FLAG`); declared refusals are not.
- Simpler: `serveRemoteChannel` stamps the flag on a `refusal: {kind:'reply'}` whose payload is `ok:false`, so new
  refusals need no list entry. Keep the list for older computers and handler-returned `ok:false`.
- Net: ~0. Could break: a caller that reads a refusal as data (audit the 31 first). User notices: nothing.
- Disproof tried: the list holds names whose failures are returned, not thrown, so it cannot be deleted outright.
  Confidence: medium.

### bridge-6. Line-budget splits now scatter one channel family across the contract and a side file
- kind: agent-friction / comments · `shared/*-channel-types.ts`, `backend-contract.ts`
- Today: names live in one ~900-line `IPC` block, rows partly in the contract and partly in side files, bridge
  types partly in `ClaudeApi`. 13 comments across the area still justify splits by a "line budget"
  (also `transcript-event-types.ts`, `android-local-bridge.ts`, `remote-pages-bridge.ts`, `remote-dev-proxy.ts`).
- Simpler: after bridge-1 (which drops the generator that requires a literal `IPC` object), one
  `shared/channels/<family>.ts` per family holding names, rows and bridge type; the contract only composes them.
  Without bridge-1: just delete the stale comments.
- Net: ~0 code, about -40 comment lines. User notices: nothing. Confidence: medium.

### bridge-7. Shim push routing is 31 identical cases
- kind: reduce · `remote-shim.ts:1182-1427`
- Today: 31 of 44 `case` labels do only `dispatchEvent(sameName, payload)`.
- Simpler: one literal `PLAIN_PUSHES` set; keep the 13 special cases. Still statically listed.
- Net: about -70 (31 × ~3 lines minus the set). Could break: little; keep the useful comments beside the set.
  Confidence: high.

### bridge-8. `ipc-handlers.ts` is not IPC handlers any more
- kind: agent-friction · `main/ipc-handlers.ts:314-2546`, `ipc/session.ts:54-106` · `carried: D2`
- Today: one ~2,200-line function holding window event routing (`:369-520`), the status poller (`:1108-1320`),
  topic/title watchers (`:1322, :1875-2015`), session create/destroy/naming/paging, and push wiring. 15 `bind*`
  calls hand these closures to module globals in `main/ipc/*`; "session" behaviour is therefore looked for in
  `ipc/session.ts` and found here. Phase 5's D2 moved the runtime out but not this.
- Simpler: move by responsibility into `status-poller.ts`, `topic-watch.ts`, `window-send.ts`, `session-ops.ts`
  with explicit deps (session-ops then needs no `bindSessionOps` indirection).
- Net: ~0. Could break: ordering at boot (the two ordering notes at `:580`, `:2525`). Coordinate with branches
  64, 232, 378, 90, 267: each touches these four bridge files (137-511 changed lines).
- Confidence: medium.

### bridge-9. Small
- `hooks/useIpc.ts` is only two PTY hooks; its global-listener fallback (`:23-34`) is dead because
  `ptyOutputForSession` is required on both bridges. -10, high.
- `shared/types.ts`: `IntegrationStatusValue`, `IntegrationInfo`, `SessionOwnershipLost`, `DetachStartPayload`,
  `DragDroppedPayload`, `CrossWindowCursor` have no reference in src, tests or scripts. -40, high (run knip).
- `remote-server.ts:1295-1305`: a degraded `chat:hydrate` notice for phone tabs loaded before the 2026-10-01
  protocol; makes main import `renderer/state/chat-types`. Drop after one more release, keep the close. -12, medium.

## Checked and dropped
- Phone door `default:` answering `unsupported` looks redundant with the table: it stops 30 s hangs for older pages.
- `remote-shim`'s REMOTE types re-declared (`MarketplaceUser`, `ApiResult`): 8 lines; bridge-2 covers it, not alone.
- Two service bundles `DesktopServices` / `RemoteServices`: different audiences on purpose (window-only pushes).
- `TABLE_ERROR_FLAG` in its own tiny file: keeps the contract out of the page bundle; still true.
- Kotlin copy of the channel surface: gone; `HostJsBridge` list is test-pinned.
- `remoteReply` / `remotePayload` / `remoteOnly`: few uses (3/5/4) but each live.
- Workbench mock `Proxy`: dev-only, not the security boundary.

## Comments
Area total is about 6,200 comment lines. From well over 40 read beside code (estimate): keep 45%, shorten 35%,
delete 17%, wrong 3%. The recurring fault is history ("R3-7", dates, what the phone used to do) wrapped round one
useful fact.
- Keep: `channel-table.ts` on calling `on` handlers without a promise hop (keystroke latency);
  `ipc-handlers.ts:~572` on `nextTick` vs `assignSession` ordering; `channel-def.ts` `remoteOnly`.
- Shorten: `remote-admin.ts:1-22` (22 lines; the fact is "phones arrive as 127.0.0.1, so host admin is refused by
  the entry"); the R3-x paragraphs in `remote-server.ts:1320-1340`; `github.ts`/`openrouter.ts`/`tags.ts` headers.
- Delete: `remote-server.ts:1321-1340` "X has no case here" blocks (three of them);
  `ipc-handlers.ts` "X moved to ipc/y.ts" notes (`terminal:get-screen-text`, `dev:*`);
  `remote-shim.ts:1335, 1347, 1351` ("subscribers listen on this channel").
- Wrong: `backend-contract.ts:11-12` ("an EMPTY table today") and `:14-18` (see bridge-2);
  `channel-table.ts:8` ("R2 ships the mechanism EMPTY"); `remote-shim.ts:1329, 2829, 2857` (SessionService/Kotlin
  handlers that no longer exist); `remote-server.ts:1404` ("document-comment cases below": there are none).

## Features that may cost more than they are worth
None found in this area.

## Coverage
- Fully: `channel-table.ts`, `channel-def.ts`, `generate-preload-channels.mjs`, `android-local-bridge.ts`,
  `useIpc.ts`, `usePtyRawBytes.ts`, a few small `ipc/` files.
- Partly: `backend-contract.ts`, `remote-shim.ts` (~900 lines), `preload.ts` (mostly through the AST comparison),
  `ipc-handlers.ts` (map and ~200 lines), `remote-server.ts` (~350 lines), `types.ts`, parity tests.
- Not read: `main/headless/*`, the other `remote-*` files (config, devices, download, static, throttle),
  most `main/ipc/<family>.ts` bodies (artifacts, session, native, detach, browser, buddy), `mock-shim.ts` beyond
  its wrapper. Nothing was run except read-only scripts.
