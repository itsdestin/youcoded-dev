---
status: active
---
# Coverage review of the trial merge (app ab6c4d2d0)

Read only; no tests were run. Compared campaign f88e23777, rethink c34146ae3 and base dfd6f62c2 with the trial. Test paths are under `desktop/` in the trial; product paths under `desktop/src/`.

**Outcome.** Sections A, B and C are restored or confirmed covered in app commit 2e4d0a911 (`session/test-suite-rethink-restore`), and the 257 files under "Not covered" have since been traced. See `2026-12-23-trial-test-rethink-dropped.md`.

**Method.** The campaign added 6,918 test titles; 6,677 are in the trial under the same name. The other 241 were traced by reading: 226 covered, 11 partly covered, 1 lost, 3 styling only. All 549 shortened assertion pairs and all of DROPPED.md were read too. Items marked (checked) were confirmed a second time.

**Not covered.** 257 deleted test files that the campaign had changed are not named in DROPPED.md. Those with a missing title were read; for the rest only their added titles were compared, so a changed assertion inside a test that kept its title could still be missing. Two-sided edits to kept files were not compared line by line.

## A. Restore before landing: nothing would fail if these broke
1. `/clear` marks the old conversation ended for sync (`main/ipc-handlers.ts:1262`). Add a `noteSessionEnded` check to `tests/window-requests.test.ts:804`. Campaign: `ipc-handlers.test.ts:1673`. (checked)
2. Closing a crashed chat tells phones (`main/ipc-handlers.ts:700`, `announceClosed`). Pass a fake remoteServer at `tests/window-requests.test.ts:853`. Campaign: `ipc-handlers.test.ts:1503`. (checked)
3. A phone going away closes its page sockets and videos (`main/remote-server.ts:556,626`). `tests/pages-remote.test.ts:115` calls closeOwner itself. Drop a real client instead. (checked)
4. App passes its chat list to the reconnect clean-up (`renderer/App.tsx:995`). Mount App, reconnect with one chat gone, its pill goes.
5. An OpenRouter chat model sends the saved key as its Authorization header. Campaign: `provider-registry.test.ts:166`. (checked)
6. Thumb answers carry the totals (`main/ipc/marketplace.ts:17`); `tests/phone-abilities.test.ts:101` checks only that a reply came.

## B. Shortened checks that no longer prove their point
1. `tests/office/office-no-lost-edits.test.tsx:614,623`: the alert awaited is already on screen from `failedWith()`, so the "no save, no switch" checks can run too early. Wait for the alert to change. (checked)
2. Same file `:727` look for the alert inside the Versions dialog; `:809` also rule out "older"; `:487` tell the two recovery notes apart.
3. `tests/agy-acp-translator.test.ts:107`: titled "no link, code or command reaches the chat", but only the fixed prefix is checked. Assert the card does not contain the held text. (checked)
4. `tests/claude-controls-renderer.test.tsx:63,84`: "can't tell if it went through" now equals "didn't go through". Assert they differ.
5. `tests/deny-list-copy.test.ts:39`: matches two different reasons. Assert notes are distinct per code.
6. `tests/friends-screen.test.tsx:358`: being hidden is not proved. Compare with the online line.
7. `tests/feedback-section.test.tsx:93,102`: "not allowed to vote" and "couldn't save" look the same.
8. Money: `tests/specialist-hire-clarity.test.tsx:47` (name the model); `tests/media-results.test.tsx:92` (price), `:269,:296` and `tests/media-bubble.test.tsx:61` (nothing charged), `:323`, `tests/MediaSound.test.tsx:299`, `tests/MediaVideo.test.tsx:178` (paid but not saved); `tests/page-share-connects.test.tsx:14` ("cannot move money" is no longer checked anywhere, checked); `tests/ReadAloudVoice.test.tsx:253` (costs each time).
9. `tests/agy-usage.test.ts:75`: name the 5-hour limit and rule out a made-up reset time.
10. `tests/remote-browser-connection.test.ts:517-541`: tie each reason to its code (4003 removed, 4005 update, 4006 unused).
11. `tests/queued-message-submit.test.ts:167`: the two "32" sentences could be swapped. Match "files at once" / "too large" / "couldn't be read" in order.

## C. Lower
- Privacy and permission facts dropped: `tests/page-connections.test.ts:26`, `src/renderer/components/development/DevelopmentDesign.test.tsx:321`, `tests/BrowserAskCard.test.tsx:70`, `tests/PageApproval.test.tsx:127`, `tests/agy-mode-cycle.test.tsx:69`. Match the key fact only.
- `tests/session-context-panel.test.tsx:221-246`: Antigravity counts, which plugin or folder an item came from, the accuracy caveat.
- `window:fullscreen-changed` (preload.ts:786) is the one computer-only event no longer checked against the contract.
- `links.items.properties.url` in SendUserLink's schema; a provider limit above the assumed window (compaction); `tests/agy-account.test.ts:184`; `tests/agy-questions.test.ts:176`; `tests/tag-cloud-honest.test.tsx:97`; supplied failure reasons in `tests/app-chats-and-screens.test.tsx:301,669` and `tests/app-antigravity-claude-leaks.test.tsx:240`.

## Fine
- Product fixes survive: dead-helper clean-up (now `harness/specialists/parent-deliveries.ts`), first-run seed (identical), both first screens in App.tsx, the load fixes.
- The missing personal Home page tests: the campaign replaced that page (ed5ffdf55). Add a line to DROPPED.md.
- The other dropped source checks judged are styling, or covered by behaviour tests. The ChatGPT off switch's usage poll is still checked (`tests/chatgpt-sign-in.test.ts:1069`).
- Not confirmed: five "campaign removed it" claims (project-rule prune, session store.remove, native-send routing, the 4005 older-page host side, resolve beside the session folder).
