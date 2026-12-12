# Phone build — fresh code review (2026-12-07)

Branch `session/narrow-screen-proposals` (app repo). Reviewed: the last four commits on top of the master merge (f171d70e5, 1b86f23bc, 206322d5c, ee72953ad) and the earlier phone-menu work they turned on. Read-only review.

## verify.sh summary

`bash scripts/verify.sh .../youcoded` (base origin/master), 24 changed files + 95 guards + 30 data-file tests:

```
PASS  types (tsgo --noEmit)
PASS  types in tests/
PASS  tests (related)
PASS  dead code (knip)
PASS  lint (oxlint)
PASS  design lint (oxlint --max-warnings ratchet)
PASS  invariants (ast-grep)
PASS  silent catches (R-1 frozen list)
PASS  screens open (shoot --check)
PASS  journeys (click paths)
OK — all checks passed.   Not covered: Android (./gradlew test), marketplace worker.
```

## Findings (most severe first)

- F1 — desktop/src/renderer/App.tsx:2788 (+ state/past-chat-reader.ts:60-66, InputBar.tsx:410) — a message typed in the reader is silently lost on the takeover/handoff path: `claimFirstMessage` files the words under the PENDING tab id (`pending-handoff:…`); when the transfer is admitted, `pendingAdmitRef` (App.tsx:2614-2625) swaps the tab to the real session id and moves only the composer DRAFT (`transferDraft`), so `takeFirstMessage(realId)` never finds them; they stay in `byTab` forever and the reader is already closed — confirmed by reading both call chains; no test covers the handoff path.
- F2 — desktop/src/renderer/App.tsx:4324-4326 + state/past-chat-reader.ts:41-42 — words held by `holdFirstMessage` are never cleared when the restart does not happen (built-in-runtime model picker cancelled, takeover declined, resume fails and "Try again" is dismissed), so the next UNRELATED resume of the same conversation (Resume page, deep link, the reader again) auto-sends the old message into it without the user asking — confirmed: `claimFirstMessage` runs on every `handleResumeSession` success (App.tsx:2788, 2819) and the map entry is only removed there. Meanwhile the reader has already closed (`continuePastChat`), so on a failed resume the typed words exist nowhere visible except the held entry.
- F3 — desktop/src/renderer/components/InputBar.tsx:410-422 — the words are taken only by whichever chat the single shared composer is showing (`ChatInputBar` is one instance keyed on the active `sessionId`, App.tsx:3828): if the user switches to another chat while the restarted one is still starting, the message waits and is sent later, the moment they come back to that tab; and if the chat is closed first, the `byTab` entry is never freed (PLAUSIBLE: read, not run).
- F4 — desktop/src/renderer/components/InputBar.tsx:410-422 — overwrites an existing draft: `setText(words)` replaces whatever is in the box, which matters when the resume "reuses" an already-open chat (adoptCreatedSession, App.tsx:2818) that has an unsent draft; and if the draft text already equals the held words, `text` does not change so the submit effect (line 418) never fires, `autoSendRef` stays armed and the message is neither sent nor cleared (PLAUSIBLE: read, not run).
- F5 — desktop/src/renderer/hooks/use-phone-layout.ts:13 + device.ts:23 — a phone's web browser on remote access gets the phone layout only while narrower than 640px: `inPhoneApp()` is true for the Android app only (`getPlatform() === 'android'`), the remote shim reports 'browser', so a phone turned sideways or a small tablet falls to the wide layout (walkthrough W-4 "tablet" row says wider-than-640 browsers keep today's layout, so tablets are as promised; a landscape phone is not addressed) — confirmed by reading device.ts; PLAUSIBLE that this is unintended for landscape phones.
- F6 — desktop/src/renderer/components/header/phone-screen-menu.tsx:180-215 — the "Previous sessions" list is a new list of the user's own chats with a hand-rolled 40-row cap instead of `useChunkedReveal` (renderer-lists.md), and no stress pin (1,000+ chats in, one chunk drawn) exists; the code comment admits "a real build reuses useChunkedReveal" — confirmed: no test file mentions `ScreenMenuPrevious`. Also its open-session filter hides any past chat whose NAME equals an open session's name (line 185) and lists an open chat whose tab was renamed.
- F7 — walkthrough W-2 row `s-menu` (answers file) — Destin's note says the phone session rows still need work (hidden/"complete" session rows and "show complete", the Resume page's other filters, touch-accessible row buttons, changing session details/closing) and "we haven't quite fully thought this through"; nothing on the branch addresses it (the Previous list has a search box only, no filters or completed-chat handling) — read the diff of SessionStrip.tsx and phone-screen-menu.tsx; this is an open promise, not a bug.
- F8 — desktop/src/renderer/components/StatusBar.tsx:752-754 (and SpecialistsChip.tsx:29-31, QuickChips.tsx:48-52) — WHY comments still say the compact row is "practice-only" and "if Destin adopts it they move to Icons.tsx"; it is now the real phone layout, so the comments lie — read.
- F9 — desktop/src/renderer/components/PastChatReader.test.tsx — the new reader tests cover open/back/send/wide-window but not the one behaviour the review asked about (message reaches the chat exactly once); the only pin is the native-provider InputBar test, which exercises `holdFirstMessage`/`claimFirstMessage` directly with a hand-built tab id, so App's claim sites (F1, F2) are untested — read.

## Checked and found fine

- Exactly-once on the normal path: `takeFirstMessage` deletes on read; `claimFirstMessage` deletes on claim; the submit effect disarms `autoSendRef` before `requestSubmit`; a refused send leaves the words in the box (send() returns early before clearing).
- Built-in runtime first: `handleResumeSession` returns before holding a claim (App.tsx:2761) and the picker later re-enters with a binding (App.tsx:4589), so the held words survive the picker when it is confirmed (only the cancel case is F2).
- Android app: `usePhoneLayout` = narrow || `inPhoneApp()`, so a foldable's wide screen keeps the phone layout; the `isAndroid()` branches in SessionStrip remain consistent with `phone`.
- Remote-mode REMOTE label: header shows it when not phone layout, the pill row shows it when phone layout (no double or missing label).
- Reader is dropped when the window widens past the phone layout (PastChatReader.tsx:42).

## Not covered

- Runtime check in a dev window (not run: review is read-only, no dev instance launched); F1-F4 are from reading, not from reproducing.
- Android (`./gradlew test`) and the marketplace worker, which verify.sh does not cover.
- OverflowMenu.tsx internals (dead rows left from the old menu) beyond knip's pass; SessionPreviewPane's cost inside the reader; Android Kotlin side (no Kotlin touched on this branch).

Disagreement with approved design (one line): reading a past chat then restarting it by sending makes the typed words ride through three stores and two component boundaries; sending them as the restart's own first message (main-side) would have avoided F1-F4.

## Triage (implementing session, 2026-12-07)

- F1 accepted — fixed in app c5d1c7282: the takeover path puts the words in the new tab's message box, unsent.
- F2 accepted — fixed in c5d1c7282: a declined/failed restart or a cancelled model picker releases the held words and reopens the reader with them; nothing is left for a later restart. Pinned in phone-screen-menu.test.tsx ("come back when the restart does not happen"), seen red with the release removed.
- F3 rejected — by design: the restarted chat becomes the shown one; if the person switches away first, the words go out when they come back to that chat, in plain view. The leftover entry after closing such a chat is a few bytes until the app restarts.
- F4 accepted — fixed in c5d1c7282: an existing draft is never overwritten or sent (the words go under it); equal words still submit (a tick triggers it).
- F5 already handled — the approved rule (walkthrough W-4 "who": a touch browser under 640px). A landscape phone browser getting the wide layout is reported to Destin.
- F6 accepted — fixed in c5d1c7282: useChunkedReveal, memoised rows, a 1,500-chat stress pin (seen red drawing the whole list); open chats filtered by id only (session.browse already leaves them out).
- F7 already handled — the session-row look, touch sizes, rename/close and completed chats are the next design round, from Destin's own note.
- F8 accepted — fixed in c5d1c7282.
- F9 accepted in part — the hand-over store is pinned (once; given back); App's call sites stay covered by reading, not a test.
