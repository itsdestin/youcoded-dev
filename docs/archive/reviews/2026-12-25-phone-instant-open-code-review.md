---
status: shipped
---
# Phone instant open — code review

**verify.sh --final:** in progress at review time.
Reviewed `youcoded` `origin/session/polish-campaign...e0b511888`. `e23ec2fd4` landed during the review (account delete forgets the copy, failed bridge calls reported); its diff was read and the line numbers below were checked on it.

- F1 — desktop/src/renderer/saved-chat/SavedChatHandOver.tsx:72 — While the chat list is not yet `listed` but another chat is already current, the "held" guard is skipped and words typed or sent in the saved copy are put into, and sent to, that other chat. — temporary vitest (`listed={false}`, `sessionId='s2'`, copy of s1): `takeOver` received `{text:'for s1', send:true}` once s2 drew.
- F2 — desktop/src/renderer/saved-chat/saved-chat.ts:79 — Anything typed after pressing Send in the copy (the next message) is thrown away at hand-over, because only `sent.text` is taken; a second Send is also ignored (line 33). — call chain read: `sendFromCopy` empties the box, `takenOver` returns `sent.text` and never reads the box again, then the copy is removed.
- F3 — desktop/src/renderer/saved-chat/SavedChatHandOver.tsx:86 — If the chosen chat's element never appears within 4 s, `finish(null)` removes the copy and silently drops the typed or sent words (no `keepWords`, no notice). — temporary vitest: after 6 s with no live chat element, `takeOver` was never called and the copy was gone.
- F4 — desktop/src/renderer/saved-chat/capture.ts:34 — The copy is the whole app shell, not the chat: the Settings panel (`role="group"`, stays mounted once opened) and its scrim are not stripped, so leaving with Settings open draws Settings over the next launch with taps swallowed, and even closed, its contents go to disk. — read `SettingsPanel.tsx` and `NOT_THE_CHAT`; neither matches. Other non-dialog drawers and typed `value=` attributes (password boxes) carried the same way are PLAUSIBLE.
- F5 — desktop/src/renderer/state/account-context.tsx:196 — "Deleted when you sign out" lasts only until the app is next left: the chat is still on screen, so the `visibilitychange` handler saves it again (same for ChatGPT and Antigravity sign-out, remote-shim.ts:2431/2451). — call chain read: nothing disables `saveLastChat` or changes `chatView`/`sessionId` on sign-out.
- F6 — desktop/src/renderer/remote-shim.ts:1359 — When the computer revokes or retires the phone, `fallBackToLocalRuntime` forgets the computer but never calls `forgetLastChat`, so that computer's chat stays on the phone's disk. — read both forget sites; only `disconnectFromHost` deletes the copy.
- F7 — desktop/src/renderer/saved-chat/capture.ts:8 — The copy's owner is taken from `lastComputer()`, not from where the chat on screen came from: a computer chat still on screen just after leaving is saved as "phone", and phone chats shown while the computer is remembered (password refused, address refused, device list unreadable) are saved as the computer's. — call chain read (remote-gate.tsx:338-350 keeps `youcoded-last-computer`). The "just after leaving" timing is PLAUSIBLE.
- F8 — desktop/src/renderer/remote-gate.tsx:298 — A phone merely slow for 4 s (first opening after an update) pulls the sent message back into the box, shows "Reconnecting… Press Send again", and dims Send; the approved row says it goes out by itself and comes back only if the assistant never becomes ready. — read `phoneSlow` (line 387) → `holdSending`/`returnSentToBox`; it does not look at `phoneBackend()`.
- F9 — desktop/src/renderer/styles/saved-chat.css:2 — The copy covers everything at the top z-index and has no time limit of its own, so if App never mounts the hand-over (render crash, page load failure at remote-gate.tsx:464 `loadFailed`, first-run check never answering) the error sits hidden under a frozen picture. — read: the only removers are `SavedChatHandOver`, `endSavedChat` in the first-run check, and leaving a computer. The 4 s give-up only starts once a chat id exists.
- F10 — app/runtime/bundle-backend.mjs:47 — A bundled AI SDK download helper loads `undici` at run time with `createRequire(...)("undici")`, which the bundler cannot see; `undici` is no longer in the phone's `node_modules`, so downloading a remote file or image URL through it fails with "Cannot find module". — built the bundle into a scratch folder: `createSafeNodeFetch` in `headless-app.js` and `chunks/dist-*.js`; the same require from there throws MODULE_NOT_FOUND. The test only checks worker paths.
- F11 — desktop/src/renderer/hooks/useTailscaleOff.ts:28 — The 1 s Tailscale question (and SavedChatHandOver.tsx:88's 50 ms loop, which runs as long as the copy waits for a computer) keeps going with the app off screen, against "hidden means idle". — read: neither checks `document.visibilityState`. How far Android throttles these timers is PLAUSIBLE.
- F12 — desktop/src/renderer/components/FirstRunView.tsx:172 — A way pressed early is not dropped when setup stops on a failed step, so after a later Try again the browser opens unasked. — read the `waiting`/`isStopped` logic; `pressed` is only cleared by Cancel or by running. PLAUSIBLE
- F13 — desktop/src/renderer/remote-gate.tsx:374 — Tailscale coming back starts a second `connectToHost` to the same address while one may be in flight; if the old one rejects late (the `computerAnswers` path), `targetUrl !== mine` cannot tell them apart and it tears down the new attempt. — read remote-shim.ts:1612-1637 and the onclose path. PLAUSIBLE

## Not covered
- Gradle tests, the APK build and anything on a phone (not allowed here); Kotlin was reviewed by reading only, and no confirmed fault was found in `BackendService` / `RuntimeInstaller` interruption paths.
- `preserve-npm-legal.py --mark-retained --packages` against a real production install, and `test_backend_licenses.py`.
- The full test suite, screen pictures and the workbench mock/screen changes.
- iPhone, desktop and browser paths were checked by reading the platform gates only (no unintended change found beyond the approved layout and narrow-window text).

## Implementing session

F1 to F13 accepted; fixed in youcoded 0fac73f02.
- F1 accepted
- F2 accepted
- F3 accepted
- F4 accepted
- F5 accepted
- F6 accepted
- F7 accepted
- F8 accepted
- F9 accepted
- F10 accepted
- F11 accepted
- F12 accepted
- F13 accepted
