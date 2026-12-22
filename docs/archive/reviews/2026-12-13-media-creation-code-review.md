# Media creation (card 267) - whole-branch code review, 2026-12-13

verify.sh summary: all checks PASS (types, tests related to 214 files + guards, knip, lint, design lint, ast-grep, screens, journeys). Not covered by verify: Android gradle tests, marketplace worker. Also ran 33 media/tts/recording/relay/channel-parity test files: 647 passed.

Scope: money seams (ledger, runner, jobs, read-aloud), Full Auto gate, Claude Code relay, phone/remote policy, file locations, main-process blocking. No "also check" comments were left on the row.

- F1 - desktop/src/main/media/read-aloud.ts:26,245-248 and renderer/components/read-aloud/store.ts:90-110 - Pausing a cloud reading for more than 90 s ends it in main (idle timer settles the charge and deletes the reading); when the person presses Play, the current part finishes, the page asks for the next part (`from > 0`), main finds no reading and answers OUT_OF_PLACE ("That part of the message was already read."), so the reading dies with a false error. The idle timer is also shorter than a paused part plus its playback. - read from code (no test pauses past idleMs: media-read-aloud.test.ts only covers idle with no resume)
  - Triage: fixed: c7a025213 (youcoded repo) - the idle timer still ends a paused reading, but main remembers where it stopped; Play asks for exactly that next part and it starts as a fresh, separately settled charge. Any other part-way start is still refused.
- F2 - desktop/src/main/media/runner.ts:176-189 (readEditImage, 627-643) - `edit_image` only refuses `kind: 'deny'`; the path guard's `external` verdict (a file OUTSIDE the project, e.g. ~/Documents/tax.png) is silently accepted and the file's bytes are uploaded to the cloud service. Under "Allow for this chat" or Full Auto there is no card naming the file, so a model can send any non-secret picture on the computer off-machine with no ask. A native session's Read tool would raise an external-directory ask for the same path. - read guards.ts:339-341 (returns `external`); media-runner.test.ts has no external case
  - Triage: fixed: c7a025213 (youcoded repo) - a picture outside the project always gets the money card naming the file, even under Allow for this chat or Full Auto (card is the bounce; nothing uploads before a yes). deny still refused. No new sentence.
- F3 - desktop/src/main/media/runner.ts:309-313 (runVideo) - if `ledger.markSent` throws after `jobs.reserve` wrote the provisional job row, `run()` releases the reserved charge but the provisional job row stays in the ledger, owned by this live process. `jobs.factsFor` then reports it as a "making" video for that chat (and starts the 60 s foreign recheck) until the app restarts. Fix: discard the provisional row in a catch around markSent. - call chain read (jobs.ts:154, ledger.ts adoptOrphanJobs only adopts dead owners) [PLAUSIBLE: needs a ledger failure to trigger]
  - Triage: fixed: c7a025213 (youcoded repo) - provisional job row discarded when markSent throws.
- F4 - desktop/src/main/media/ledger.ts:370-377 - `clearAllAllowChat()` has no caller outside its own test (design decided Allow for this chat survives restarts). Dead code. - `rg clearAllAllowChat` repo-wide (knip does not see class methods)
  - Triage: fixed: c7a025213 (youcoded repo) - clearAllAllowChat and its test removed.
- F5 - desktop/src/main/session-record.ts:696 - `beginReplay()` has no caller (its own comment says no replay path exists today), so `humanLive` is always true; the guard it describes is not wired. Dead until a replay path exists. - `rg beginReplay`
  - Triage: fixed: c7a025213 (youcoded repo) - no replay path exists (nothing in main emits replay-complete), so beginReplay and the humanLive switch were removed with a WHY note.
- F6 - desktop/src/renderer/components/read-aloud/ReadAloudChip.tsx:44-62 - `useIsReading` and `ReadAloudChip` subscribe to the WHOLE store state, whose object is replaced on every `set` (download percent ticks, play/pause). Every assistant bubble that has text, in every mounted chat, re-renders its shell on each change (children are pass-through so it is cheap, but it breaks the "slice subscriptions" rule in performance.md). Fix: subscribe with a primitive snapshot, e.g. `useSyncExternalStore(store.subscribe, () => store.readingKey() === bubbleKey)`; `readingKey()` already exists (store.ts:116). - read code
  - Triage: fixed: c7a025213 (youcoded repo) - useIsReading subscribes to a boolean snapshot; the chip is a gate plus an inner body drawn only for the bubble being read.
- F7 - desktop/src/main/media/read-aloud.ts:153 - while the limit card for a cloud read is open (up to 10 min), pressing Stop on the chip does nothing to it: the ask is not tied to a signal, so the card stays on screen and "Raise the limit" would reserve then immediately release. Cosmetic/confusing, no money lost. - read code [PLAUSIBLE]
  - Triage: fixed: c7a025213 (youcoded repo) - Stop aborts the set-up, which withdraws the open limit card.
- F8 - desktop/src/main/media/providers/common.ts:16-35 (sendOnce/sendOnceBytes) - no request timeout on the paid picture/sound request; a service that accepts and never answers leaves the charge `sent` (counted against the limit) until the person presses Stop or, for Claude Code, 15 min. Not a money-loss bug (it is counted), but the limit is held hostage. - read code; no `AbortSignal.timeout` anywhere under media/providers [PLAUSIBLE as a user-visible problem]
  - Triage: fixed: c7a025213 (youcoded repo) - 300 s whole-request timeout on sendOnce/sendOnceBytes (2.5x the ~120 s worst picture); abort is sent=true so it reads as may have been charged.
- F9 - desktop/src/main/media/wiring.ts:180-195 - `media:read` allows a 40 MB base64 reply on the desktop door (53 MB string through IPC; `toString('base64')` is synchronous). A big video opened in the chat could stall main for a noticeable moment. The phone cap is 10 MB. Consider streaming or a lower desktop cap. - read code [PLAUSIBLE]
  - Triage: fixed: c7a025213 (youcoded repo) - desktop door returns a Uint8Array (no base64 in main); phone/remote door keeps base64 under its 10 MB cap.

## Looked at and found sound
- Ledger: reserve = limit check + charge in one locked mutation; fails closed on corrupt file; sweep touches only dead owners; sent -> unconfirmed counted at estimate.
- Runner: every throw between reserve and markSent releases via `held`; post-sent failures settle/unconfirm, never release on ambiguity; 4xx releases, 5xx/dropped connection stays "maybe charged".
- Full Auto gate: fails closed (bypass AND hook mode must agree; first call per process always bounces; needs a new human message uuid).
- Relay: token + session + open tool-call id of the right tool name; replay of one id refused while running.
- Phone/remote: media:answer/info/read/stop/clear open, open-file/reveal/save-as and recording channels desktopOnly/remoteAllowed:false; channel-parity tests pass. Android: tts + recording host calls and file provider present.
- File locations: Generated Media / Pictures/YouCoded / Recordings, `wx` writes, link checks on recording save/delete and on media:read.

## Not covered
- Android Kotlin tests (gradle not run), live provider calls (none allowed), visual quality of cards, the full renderer (MediaResults/MediaVideo) for list render cost beyond the bubble seams.
- Design disagreement: none.

## Follow-ups from the fresh review of c7a025213 (fixed in 5a9f08036, youcoded repo)
- Unknown chat folder fell back to the app's own folder for the outside-the-project check - fixed: the relay now passes cwdUnknown and the runner always shows the card for an edit_image then.
- The 5-minute timeout was worded as a cancel - fixed: its own timedOut reason; model and read-aloud say the service did not answer within 5 minutes and it may have been charged.
- A declined or failed Play lost the resume place - fixed: the place is kept until the resume really starts.
- Outside-picture card offered Allow for this chat and named no folder - fixed: button and its sentence hidden, folder shown; workbench screen chat#media-ask-edit-outside added.
