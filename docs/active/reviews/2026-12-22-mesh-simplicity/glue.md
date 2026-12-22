# Mesh simplicity review — `glue` (read at 3104807a6; paths under desktop/src)

## Verdict
The shape is sound (one service, one boot switch, one view layer, one watch bridge), and I found no reason to rebuild how the Mesh joins the app. The extra size is `service.ts` holding about a dozen unrelated jobs and their loose flags, engine features no screen reaches, and joins written one call site at a time. But one reachable path is broken (joining two device sets), and with the Mesh off the app does **not** behave exactly as before.

## Map (fact — owners today → should be)
- Which session file belongs to which chat: `#boundFile/#boundChat/#aliasOf/#aliasFile/#placedAt/#foldedStrays/#leftoverCache` plus on-disk journals, all in service.ts → one `BoundFiles` owner.
- A chat's title/summary debts: six or seven maps in service.ts (1272-1295, 2510-2648) → one `ChatTitles` owner.
- "Am I still in the set": `#removed, #removedBelieved, #removedBy, #relayRefusesMe, #groupRefuses, #removalRefused`, `roster.isRemoved`, removal.json → one state value.
- Permission mode: control-log `permissionMode`, `sealedMode`, take-over memory, `youcoded-chat-modes.json`, native store, `SessionModeTrust`. The extra records are deliberate (work with Mesh off, survive kills) and resume-mode-sources.ts reads them in one place. Leave.
- Rename/flag/tag/note: local store **and** control log, written separately (ipc/session.ts `mirrorToControlLog`, records bridge) → one write function that does both.
- "This tab became that tab": `replacesTab` on created, extra arguments on destroyed, and `session:handed-over` → one announcement.

## Proposals (best first)

**1. Finish or remove "ask the other devices" when two sets join. Rebuild (small). OWNER.** See bug 1. Simplest: the other devices follow automatically (`consent:'auto'`), which lets join-flow.ts lose the pending/declined/withdrawn states and service.ts `pendingMove/decideMove` (3126-3129): about 80-150 lines. That gives up join-flow's "a move a person confirms" (from its security review), so the alternative is building the question screen. Re-test: join-sets*, join-companion-redelivery.

**2. Split service.ts by who owns the state, deleting on the way. Simplify, before catch-up.** Lifts, from method ranges: project files (1859-2380, ~500 lines) into files/; BoundFiles (~350); titles (~180); pairing and join (2919-3200, ~300). Also: a removal-state value instead of six flags; typed refusals instead of message prefixes re-parsed at service.ts:1631 and devices-ui.ts:392; move `continueHereNow` orchestration (retries, came-from memory, hand-back) out of devices-ui into the mover; `state()`/`rows()` call `status()` three times, compute once. Moving alone saves nothing; expect 200-400 net lines. Keep take-over/move/seal together. Keep public names so joins don't change. Risk: medium (start/stop ordering). Re-test: all service-world suites.

**3. Delete what nothing reaches. Delete; partly OWNER.** Verified by search of src:
- `pairConfirmMs` (declared "no longer used", still set by boot-hook).
- `continueInNewChat`: only its own start-up journal resume calls it, so new-chat.ts (164) and `isFrozen` are unreachable (~220 with tests' subject).
- Test verbs (`repCreate…`, `stressAppend`, test notes, direct-carrier pairing) → a test-only module (~250 out of the service).
- OWNER (may be for planned screens, DECISIONS "still open"): `setStorageMode/storageSweep`, delete/restore/release chat, `setRelayHolding`, `shareFolder`, `startChatOver`.
- Stale "SWITCHED OFF / no screen yet / test only" comments (service.ts header, mesh-remote-chats.ts, ipc-handlers.ts:2738, app-bridge.ts:74).

**4. One app seam, one renderer state. Simplify.** app-bridge `meshHost/meshWatcher`, move-bridge `moveHost`, active.ts globals and super-host-role are one job; move-bridge's comment shows it was split because two builders worked at once. Merge (~60 lines). In the renderer, mesh-gate's retry timers (4/12/30/60s) and separate `state()` asks (DirectAsk, RepairAsk, DeviceNotices) exist because nothing says "Mesh is up": push state once. The sealer check is done twice in boot-hook.ts. ~100 lines.

**5. Boundaries in existing files, after catch-up. Simplify.**
- One "tab replaced (old,new)" event handled by the cleanup's session registry, replacing the three announcements, most App.tsx refs and `hand-over-follow/swap-tab`. 150-250 lines.
- One "forward if watched" wrapper at the channel table instead of per-handler lines (session, native, queue, permissions, specialists). Keep explicit cases where forwarding is wrong.
- One send gate for the move hold (InputBar, session input, claude control, native send, prompt answer, peer actions, queue).
- Declare the ~45 `mesh:*` calls once through the cleanup's `bridge-methods.ts`, not in both preload and remote-shim (~200 lines).
Risk: high (lost or doubled sends). Re-test: phone-send-during-move, mesh-late-send-after-move, move-draft, watch-parity.

**6. Land the non-Mesh changes separately (not a code cut).** With the Mesh off these still change behaviour: only one app instance per profile (main.ts:428); resume keeps permission mode and Skip permissions, and per-chat effort/Fast (both approved by Destin); git runs through a new helper process; deleted-page conflict copies now become separate pages instead of being folded away (pages-store.ts); `.youcoded/` is excluded via git's exclude file instead of `.gitignore`; new "not ready to send" toast and refused-send words put back; a fix for stopped-turn refusals. Releasing or reviewing them apart shows what broke what. OWNER for release order.

**7. Tests: rename by promise, delete little.** ~48,600 lines in tests/mesh plus mesh/. Suites named after review rounds (replicator-review*, ~2,600; store round files, ~2,700; round3*, security-survivors) mostly pin distinct crash and rot promises; merge by promise, sharing rigs, only when touching that area. Delete only with dead code (new-chat.test). Replace source-text tests (close-everywhere.test.ts:82,174,182; replicator-review4:439; resume-preview-clickable:9): they pin spelling and the cleanup will break them. I saw no safe large deletion.

## Sequencing
**The plan is right**: inside mesh/ first (none of the 72 conflicts is there, re-checked with `git merge-tree`), then catch up, then joins. Caveats:
- Do not pre-simplify: App.tsx tab hand-over (25 conflict hunks), preload/remote-shim entries, ipc-handlers start and bind code, per-handler forwarding, InputBar. SettingsPanel is the largest UI conflict.
- Inside-mesh work must keep bridge, devices-ui and shared-type shapes, or it becomes join work twice.
- Gets easier: hand-over maps onto the registry's `admit` (swaps a tab in place), `moved` and `takenOver`; add one `replace` action. Mesh's per-chat facts (mode, model, tab order) belong in that registry. ipc-handlers there has `startSession` under `createSession`: seat Mesh start logic (talk-only, carried mode) as one pre-start and one post-start step. `mesh:*` moves to `bridgeMethods`.
- Removed code: a named-import check found nothing Mesh imports removed or renamed. Not proof: run tsc after merging. Reshaped and needing a careful merge: session-record, session-manager, conversations/service, transcript-mirror, sync-spaces merge handling (beside Mesh's git-transport and pages changes).
- Item 6 conflicts with the cleanup too; landing it first only helps if the cleanup session agrees.

## Leave alone
boot-hook's single switch and teardown, config.ts, lazy mesh-gate, devices-ui as view layer, mesh-remote-chats' proxy design, renderer/components/mesh (already uses Dialog, ErrorState, SettingRow, Button, Menu; only two raw buttons, SyncProblems.tsx:88 and WatchChat.tsx:71; three unused words). The old lease/handoff is not a second owner under the Mesh: it switches off with old sync (`isSyncSpacesEnabled`).

## Bugs found
1. **Confirmed by reading and search.** Joining two sets leaves the joiner's other devices stuck. Laptop+phone joins desktop: service.ts:553 uses `consent:'ask'` (boot-hook passes none), join-flow.ts:311 stores a pending question, and nothing in the app (no screen, IPC or test verb) reads or answers it. The phone stays in the old set and stops syncing with the laptop, with no notice on screen. Contradicts DECISIONS: "joins the two sets. It does not move one device."
2. **Plausible.** "You can always read a chat whose device is off": `chatLines` has no app caller except take-over paths, rollback and test verbs. Check that opening such a chat shows it without taking it over.
3. **Plausible.** Phones default to keeping only recent chats (storage-policy.ts:54); no screen changes it, and `openChat`'s fetch-back has no app caller. Older chats may be unreadable on a phone until taken over.

## Not checked
Patch order (git log -L); store/replicator/crypto/control/files internals; design.md in full; no tests run; no merged tree compiled; bugs 2-3 not traced through the renderer.
