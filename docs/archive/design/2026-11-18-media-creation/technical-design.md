---
status: shipped
card: 267
branch: session/267-media-creation (youcoded, youcoded-dev)
approved-ui: media-creation.json (growing deck, stage before)
revision: 4 (after review rounds 1-3 in docs/archive/reviews/2026-12-13-media-creation-design-review-{1,2,3}.md; every finding triaged there; round 3 was the last)
---

# Make pictures, read-aloud and video from a chat — technical design

> **Shipped 2026-12-21** (youcoded#871 and #885). Where a section and an "Adjusted while building" note disagree, the later note is
> what was built. §9's Piper, Kokoro and eSpeak voices were all dropped. The "Open for Destin" line below was answered on the deck.
> Built after this document's last note: the basic voice speaks eight languages (KittenTTS nano for English, KittenTTS 2 nano for
> Spanish, French, German, Italian, Portuguese, Russian and Hindi). The message's language is detected and that language's last-chosen
> voice is used; if unsure, the person's own voice. At most two languages stay loaded. The speed slider is hidden for cloud voices that
> cannot change speed. Not built: word highlighting (#379), iPhone read aloud (#381), media making in Antigravity chats (#382).

The approved deck is the contract: every behaviour traces to a before-build row (`WB-*`) or a settled design topic.
Anything that would change what he sees is a reopen in the deck. Paths are under `youcoded/desktop/src/`.
**Open for Destin (deck, page "Three things found while planning"):** the phone's voice (`Q-b-phone-voice`), what a
paired phone may do (`Q-b-paired-phone`), the "account not set up" notice, the account named on the card, and
Allow for this chat surviving a restart (`L-b-failure` rows). §8 and §10 give the design for each answer.

## 1. Shape

`main/media/` owns making things, money and files. One runner serves both chat kinds: native sessions through
conditional `NativeTool`s, Claude Code through a stdio MCP relay. The money card is asked from inside the runner,
published as a `session:live` fact, so both chat kinds, a late-attaching window and a phone all draw the same card.

```
make_picture / make_sound / make_video (or a cloud Read aloud click, §8)
  0. resolve the chat key (§5); refuse if unresolved. Specialist children and small-model profiles have no media tools.
  1. Full Auto gate (§4)
  2. estimate, or the kind's ceiling when unknown (§3)
  3. RESERVE: in one ledger mutation, check the limit and write a pending charge (§5) ──► limit card if it would pass
  4. money card, serial per chat, unless Allow for this chat (§4)
  5. provider call with the paying account's key; no automatic retry (§2, §6)
  6. save the file, write the AI label, record the file in the ledger (§7)
  7. settle the charge with the real cost; result "Saved <name>; cost $x; media id m_…" (§8)
```

## 2. Providers

`main/media/providers/{openrouter,openai,google}.ts`, each `{ makePicture, makeSound?, makeVideo? }`.

- **Which account pays (deterministic):** the maker on the card decides the service; the account is that service's
  row the chat itself runs on, else that service's first enabled row (`ProviderRegistry.rowsOfType(type)`, new
  public `keyForRow(id)`). Claude Code chats have no provider row, so the first enabled row decides. If he accepts
  the deck row, the card names the account after the maker when more than one account of that service exists.
- **Pictures:** OpenRouter `POST /api/v1/images` (adjusted while building: image-only makers such as FLUX and
  Seedream answer only there; edits via `input_references`; real cost in `usage.cost`); makers limited to models whose `/models` entry advertises image output. OpenAI Images
  (`gpt-image-*`). Google Gemini image models (`generateContent`). Editing passes the attached picture as input.
  The tool schema: `maker` is an enum built from the catalog at attach time (the native tool list is rebuilt per
  turn); anything else returns "not available, pick from <list>". No count (one item per approval, `D-one-picture`).
  An aspect/size field the assistant fills, mapped per provider, shown on the card (`D-shape`).
- **Sound:** OpenAI `audio/speech` as mp3; Gemini TTS 24 kHz 16-bit PCM wrapped as WAV.
  Adjusted while building: OpenRouter voices were added after all (the first build skipped them, wrongly believing OpenRouter has no
  speech service). `POST /api/v1/audio/speech` (OpenAI-compatible, raw audio back, `response_format: wav` is Gemini-TTS-only), default
  `google/gemini-3.8-flash-tts` with the same 30 voices as Google's own; it serves both `make_sound` and cloud Read aloud, listed after
  Google and OpenAI as pictures do, and Google stays the default maker. The reply carries no dollars (only an `X-Generation-Id`), so the
  price is the exact WAV length at the pinned Gemini rate, shown as "about".
- **Video:** OpenRouter `POST /api/v1/videos`, poll `GET /api/v1/videos/{id}` (completed / failed / cancelled /
  expired), `GET /api/v1/videos/{id}/content`, models from `/api/v1/videos/models`; Google Veo via the Gemini API
  long-running operation. Duration capped where the API takes one.
- **Failures:** only what the service states is mapped — a refusal → "refused, nothing charged"; an explicit
  out-of-credit (OpenRouter 402) → billing link; an account-not-set-up error code (if he accepts that row) → its
  notice; no accepted key → the no-provider or ChatGPT-only notice. A rate limit (Google 429) is "busy, try again".
  Anything else is the unknown-cause `<ErrorState>` with Report bug (error-message standards).

## 3. Makers and prices

`main/media/catalog.ts`: makers (default Google Nano Banana 2.1); last maker and voice in `~/.youcoded/media-prefs.json`.
Estimates from OpenRouter `/models` (cached 24 h) or dated pinned tables (`verifiedAt`) for OpenAI/Google; their real
cost is computed from the table and marked "computed". Unknown price: the card says "price unknown"; the limit
check uses the kind's ceiling (picture $0.25, sound $0.10, video $2.00, tuned in task 3). Dollars; under a cent
shows "under 1¢"; totals from the ledger to the cent.

## 4. Asking and Full Auto

- **The card:** a `session:live` fact of a new kind `media-ask` (generalising the Browser's `browser-ask`, card #205),
  held in the session record so a late window or phone receives it, with a renderer reducer fact like
  `browser-ask-fact.ts`. Answer `media:answer {askId, choice: approve|allow-chat|decline, maker?, newLimit?}`. Main
  matches the ask id, uses its own stored estimate and offered makers, ignores any renderer price, and rejects a
  limit that is not a $5 step above the spend. One open ask per chat; others queue. The fact is cleared (published
  empty) on answer, Stop, abort, the 10-minute timeout (which returns "not done — ask the user in the chat"),
  `startNewTranscript` and session exit. Answers are idempotent by ask id: a second answer gets "no such ask", no effect. The edit card's attachment path
  rides in the fact (`S-edit`).
- **Allow for this chat:** stored in the ledger; queued and later calls skip the card but still reserve against the
  limit. Survives restarts if he accepts that row; otherwise cleared at spawn.
- **No second card:** native tools declare `permissionSubject: () => undefined` and join the always-allowed set and
  the conditional list (Browser precedent, `harness/tools/browser.ts`, `harness-session.ts:1694`); Claude Code gets
  the relay's tools in `--allowedTools` (`session-manager.ts:429-433`).
- **Full Auto:** native mode from `records.facts(id).permissionMode` through `isFullAutoMode`. Claude Code: Full Auto
  only when the scraped mode is `bypass` AND the last hook event's `permission_mode` (if any) agrees; anything else
  asks (fail closed; a stale value must not skip the card). In Full Auto the first media call returns his sentence
  verbatim and stores the chat's current `humanUserUuid`; a later call passes only when `humanUserUuid` is defined,
  differs from the stored one, and was set after the bounce in this run. `humanUserUuid` is a NEW session-record fact
  (`turnUserUuid`, which Stop confirmation reads, is untouched): set only by a user message that is not sub-agent
  stamped, not a slash command, not `data.injected`, not a Claude Code task-notification or meta row (exact test with a
  fixture per kind), and only for events after that record's replay has finished (a live flag on the fold). This proves a new message from
  him exists — the deck's "goes ahead only after checking with you" — not that he said yes. Tests: an injected
  message does not open it; a real one does; a restart keeps it closed; leaving bypass asks on the next call; Stop is
  still confirmed for a turn opened by an injected notice.
- **Instructions:** native — a `media` section in `prompts/shared-doctrine.ts` when the tools are present; Claude
  Code — the relay's MCP `instructions` and descriptions. Offer paid making only when clearly asked; suggest free ways
  with pros and cons (`ask-first`).

## 5. The ledger

`main/media/ledger.ts`, `~/.youcoded/media-spend.json`:
`{v:1, aliases:{[claudeId]:chatKey}, chats:{[chatKey]:{spentUsd, limitUsd, allowChat, bounceUuid,
charges:[{id, estimate, cost?, state, account, owner}], jobs:[{…, owner}]}}, files:{[mediaId]:{path, kind,
chatKey}}}`. Default limit $5. Per computer (a chat resumed elsewhere starts again; deck b5 says "on this
computer").

- **Writes:** built on `mutateFileUnderLock` (`artifacts/cas-write.ts:198`), not `mutateJson` (which reads a corrupt
  file as absent). Inside the lock: raw text that does not parse → try `.bak`, else throw (call refused, both files
  untouched); the raw text is copied to `.bak` before each write; the reserve verdict is a per-attempt variable.
- **Reads:** an in-memory copy loaded once asynchronously, refreshed from each mutation's result, used for display
  only. Media calls refuse until it has loaded. Limit, allow-chat and charges are always decided from the locked
  current file.
- **Two instances** (dev and built share `~/.youcoded`): every charge and job carries an `owner` (instance id + pid,
  liveness-checked); the startup sweep touches only dead owners' rows; a job is polled only by its owner and adopted
  after the owner dies.
- **Reserve:** the limit check and the charge row are one mutation, so parallel calls cannot both pass.
- **Charge states:** `reserved` (at step 3) → `sent` (written in a mutation just before the request leaves) →
  `settled` | `released` | `unconfirmed`. Decline, timeout, cancel and abort-before-send release; a dead owner's
  `reserved` is released and its `sent` becomes unconfirmed. Only `sent` can ever show "may have been charged".
- **Chat key:** native → session id. Claude Code → the first Claude conversation id seen for the chat. An alias
  `claudeId → chatKey` is written and awaited when the key is set and on an adopt whose source is `clear` only (not
  an in-session `/resume` onto another conversation). An in-memory `desktopId → chatKey` is set at spawn (a resume
  looks up `aliases[id] ?? id`) and at adopt. An adopt with a missing or unknown `source` aliases when the new
  transcript is empty (the `/clear` invariant) and logs a warning otherwise; `source` is recorded as load-bearing in
  cc-dependencies. After an in-session `/resume` onto another conversation the live chat keeps its old key for the rest
  of that process. A call before the key is known (a fresh chat before its first SessionStart) refuses. Accepted
  gap: quitting between `/clear` and the alias write loses the link. Accepted gap, written down: a transcript copied or forked outside the app has an unseen id
  and starts at $5.
- **Pruning:** spend/limit/allow entries with nothing pending and 180 days idle are removed; the file records live in a
  separate index by media id that is never pruned (they are tiny).
- **Scope:** made items only, cloud read-aloud included.
- **Tests (deck check `limit-test`):** spend → restart → same total, limit, allow; start, spend, `/clear`, spend, quit,
  resume the post-clear id → one entry with both; in-session `/resume` elsewhere does not inherit; corrupt file and
  lock failure refuse; two parallel calls near the limit cannot both pass; a child session has no media tool.

## 6. Paid-call outcomes

| Outcome | Charge | What he sees |
|---|---|---|
| Success | settled at real or computed cost | the result |
| Refused before making (service says so) | released | "refused, nothing charged" |
| Service states a refund / nothing billed | released | the failure notice |
| Stop pressed after sending, network drop after sending, 200 that can't be read, crash after `sent` | **unconfirmed** at the estimate | a line under the result: "may have been charged — check your <service> account"; Clear removes it from the total |
| Timeout or 5xx | no automatic retry of any paid request | the failure notice; the assistant may ask again |
| Video job | a job record (local id, account id, estimate) written before the POST returns; settled when the poller sees completed; released on failed/cancelled only if the service says nothing was billed; expired → notice, charge kept unconfirmed | the job card |

The poller uses the account id stored on the job; if that row is gone it marks the job unconfirmed.

## 7. Files and the AI label

- Folder `<cwd>/Generated Media/`; "no project" (the working folder is the home folder) → `~/Pictures/YouCoded/`.
  Names `<yyyy-mm-dd> <short words>.<ext>`, never overwriting, never deleted automatically. Every written file is
  recorded in the ledger by media id and realpath.
- Label inside the file: PNG `iTXt` XMP; JPEG APP1 XMP; WebP XMP; MP3 ID3 `TXXX`; WAV RIFF `_PMX`; MP4 XMP `uuid`
  box appended in place with streams. IPTC `DigitalSourceType = trainedAlgorithmicMedia`, `CreatorTool = YouCoded`,
  maker, made-at. Written by streaming byte writers (`media/label/`), tested by reading back; a failure keeps the
  file and the result says "no label".

## 8. Results in the chat

- **Result text** (both chat kinds): "Saved <name>; cost $x; media id m_…". The renderer recognises media tool calls
  and asks main for the payload by id (`media:info`); nothing structured travels through the model or the
  transcript text, and no path from a transcript is ever opened.
- **Reading files:** `media:read {sessionId, mediaId}` (and `media:info`) resolve the chat key in main and the path from the file index and checks
  realpath containment; `artifacts:read-binary` is unchanged. A file that is missing or was made on another
  computer shows a "not on this computer" box. On a phone a picture over 10 MB shows name, size and Download.
  Video shows a poster frame and opens in the system player.
- **Drawing** (approved designs): picture full width with height reserved from stored width/height (rule 12) and
  the file box (icon, name, maker · cost, Open, View in folder); sound in the two-tight-lines box (shared
  `AudioContext`); video: making line with progress and Stop, then the small first-frame card, shown from the job
  record on chat open even when the tool call was cut off. No note is sent to the model about a finished video.
- **Picture menu:** Copy image (`media:copy-image`), Save image as (`media:save-as`; on a phone `artifacts:download`),
  Open file and View in folder (computer only), Ask about this.

## 9. Read aloud

- **Store:** `read-aloud/store.ts` replaces the practice store (one reading at a time); chip, outline and menu as
  approved; the `?readAloud=` switch goes. Text skips code blocks and tables with a short "code skipped".
- **Built-in voice (computer):** sherpa-onnx `OfflineTts` from the pinned runtime (TTS wrapper added to the pin's
  required paths, pin test) plus a pinned voice model with its `espeak-ng-data` folder, downloaded on first use by a
  generalised `VoiceAssets` that handles a folder. Its own utility process. Per-sentence synthesis; chunks as
  transferred ArrayBuffers with a bounded queue, scheduled gaplessly. Model picked in task 9; over 100 MB is an
  adjusted row.
- **Cloud voice:** the setting card beside Session naming. A cloud Read aloud runs runner steps 0, 2, 3, 5, 7; the
  click is the approval (step 4 skipped on purpose). Estimate by characters; over the limit, the limit card shows;
  Stop settles what was spoken.
- **Phone voice — answered 2026-12-13: phone's own voice.** Per that answer: *phone's own voice* → Android `TextToSpeech` through a new host call
  (`invokeAndroidHost`, `HostJsBridge.kt`, `android-host-channels.test.ts`), offline, no download; *cloud only* →
  the cloud path above through the phone door, and the menu says to turn on a cloud voice. A remote browser uses
  the cloud path in either case.

- **Adjusted while building (2026-12-13): three voice tiers, Kokoro replaces Piper.** The owner's aim is a choice of
  tiers, so Settings offers **This device** (the device's own engine: renderer `speechSynthesis` on the computer and in
  phone browsers, the host calls `speech:status|speak|stop` + `speech:event` in the Android app, which an iOS shell
  answers the same way, see `youcoded/docs/android-runtime.md`), **Built-in** (sherpa-onnx Kokoro `kokoro-int8-en-v0_19`,
  11 speakers, default Sarah, about 103 MB download / 158 MB unpacked, Apache-2.0; unpacked in-app by `bunzip2.ts` +
  `tar-bz2.ts` because the release is one .tar.bz2 and the app ships no bzip2) and **Cloud** (as before). The page decides
  the tier and `tts:speak` refuses a call without an explicit `tier`, so nothing paid happens by omission. Defaults:
  computer Built-in, Android app and phone browsers This device. The choice is saved per device (backend `media-prefs.json`
  on the computer and Android app, `localStorage` in a browser). Built-in is hidden, with a one-line reason, on Android
  (its backend is musl Node with no sherpa-onnx) and in phone browsers (pushed audio reaches only the desktop window;
  remote doors have no audio path). A leftover Piper folder is replaced whole by the Kokoro install or removed by Remove voice.

- **Adjusted while building (2026-12-20): two tabs, one dropdown, and a fourth voice (the YouCoded basic voice).** Read-aloud
  settings are now **Built-in voices** and **Cloud voices**. Built-in is ONE dropdown with every voice as its own row, labelled by
  engine ("YouCoded basic · American", "Kokoro · Sarah (American)", "Apple/Windows/Android/System voices · <name>"); each row has
  its own play button (a sample of that voice, not selected; starting another stops the first, via `store.start(..., override)`) and
  one grey line under the list says what the picked engine is like, its download size, or why it cannot run. No Remove voice
  button (the `tts:remove` channel stays). Saved `mode` gains `'basic'` (+ `basicVoice`, an eSpeak voice name); older saved
  values keep their meaning. **Defaults** come from `tts:status.defaultTier`: Linux computer = basic, Windows/Mac = device,
  Android app and phone browsers = device. No silent fallback. **Basic voice** = `@echogarden/espeak-ng-emscripten` 0.3.5
  (eSpeak NG as WASM, GPL-3.0), downloaded on first use from the npm registry (pinned sha256, ~12.5 MB, `tts-pin.ts`
  `basicFileSet`, a `standalone` set that needs no sherpa runtime), run in its own read-aloud utility process
  (`tts-worker.js <userData> basic`, `basic-voice.ts` is the only call into it), same chunk/ack/stop path as Kokoro. It is never
  bundled (MIT app); its COPYING sits beside it and About lists it. Desktop only, for the same pushed-audio reason as Kokoro.
- **Adjusted while building (2026-12-21): Kokoro is dropped.** Owner: "i think we should just drop kokoro tbh". The `'builtin'` tier, its ~104 MB pin, service and process, and its Kokoro rows are gone; read aloud is device voices, the YouCoded basic voice (KittenTTS) and Cloud. A saved `mode: 'builtin'` now reads as `'basic'` with the default speaker (Bella, id `"1"`) in the backend prefs, the page's copy and the store (`parseTier`); the file is not rewritten, and if the basic voice is not downloaded the normal "Not downloaded yet" + Download path applies. The leftover `<userData>/voice/tts-model/kokoro-*` folder is deleted once, 20 s after the window loads (`kokoro-cleanup.ts`). The shared sherpa-onnx runtime stays for the basic voice. Voice-list order: Linux basic first then device voices; elsewhere device voices first then basic.
  Measured in a real Electron utility process: first sound 140 ms cold, 3-6 ms warm, real-time factor 0.004-0.016.

## 10. Recordings

Mic menu: Speech to text / Attach a recording. Recording reuses `voice-capture.ts`'s PCM path and writes WAV, saved by
`recording:save` in the project's attachments area (deleted with the chat). Android's mic permission through the
host as voice typing does. Audio-capable models get the WAV; others (Claude Code included) get the built-in
speech-to-text's written copy; the recording stays in the message. A paired phone's mic menu has no Attach a
recording (no mic on that door).

- **Adjusted while building (2026-12-19): recordings live in the app's own per-chat folder.** The owner chose "App's own folder: hidden
  from your project; deleted with the chat." `recording:save` writes `<home>/.youcoded/recordings/<chat key>/Recording ….wav`
  (chat key = the media ledger's: a native chat's session id, a Claude Code chat's first conversation id; on the Android app the
  same path in the phone's app data) instead of the project's `Recordings` folder or `~/Music/YouCoded`. The save keeps its link
  refusal, no-overwrite, WAV checks and size cap; `recording:delete` only removes the recorder's own file in that chat's folder.
  The sent card reads it back through `artifacts:read-binary`, which now also allows exactly the recorder's own files one level
  inside a chat folder there (a phone under its usual size ceiling). Recordings an earlier build saved in a project stay where they
  are and still play. **Delete with the chat:** the app has no "delete this chat" action today (only Claude Code's own retention
  sweep removes transcripts, out of the app's sight), so `deleteChatRecordings(chatKey)` in `recording-store.ts` is the one call a
  chat delete must make when that action exists; until then the folders stay.

## 11. Channels and phones

Each new channel is one `defineChannel` entry with its phone policy on it (preload list generated, remote-shim
method, `channel-table-complete.test.ts`): `media:answer`, `media:info`, `media:read`, `media:copy-image`,
`media:save-as`, `media:prefs-get/set`, `tts:status/download/speak/stop`, `tts:chunk` (push), `recording:save`; the
card travels as the `media-ask` session-live fact.

| | Computer | Android app | Paired phone / remote browser: **allow** (answered 2026-12-13; build this column) | ~~computer only~~ (not chosen) |
|---|---|---|---|---|
| money card (fact + `media:answer`) | yes | yes | yes (phone-open set) | card on the computer; phone shows "waiting for approval on the computer" |
| `media:info`, `media:read` | yes | yes | yes (phone-open set) | refused; the box shows "on your computer" |
| `media:copy-image` | yes | yes | refused (per device) | refused |
| `media:save-as` / download | save dialog | download | `artifacts:download` | refused |
| `media:prefs-*` | yes | yes | refused | refused |
| `tts:*` built-in | yes | phone voice via host, or cloud | cloud | cloud |
| `recording:save` | yes | yes | refused; menu item hidden | refused; menu item hidden |

## 12. The Claude Code relay

A new shared relay module (stdio JSON-RPC script + socket server, configured by tool list and env names); the three
existing relays stay as they are. **Task 5 starts by checking** whether Claude Code puts its tool-use id in the MCP
request's `_meta` (recorded in `youcoded/docs/cc-dependencies.md` with the allowed-tools list, the scraped mode, the
hook `permission_mode` and SessionStart `source`). If it does, main requires a matching tool call in the chat's
transcript with no result yet (short wait for the watcher). If not, every relay call still passes the same per-chat
gates and the limit and writes a visible chat notice and ledger entry, so nothing spends unseen; a script started
by the model with the app's token is the same accepted gap the Browser relay documents.

## 13. Performance

Rule 1: async streams for files, labels and the MP4 append; in-memory ledger; providers and poller never block.
Rule 2: the poller lives in main and runs only while jobs exist; players stop when hidden or closed. Rules 3/4: the
card carries its own facts; nothing polls the ledger. Rule 10: one shared `AudioContext`; chunks scheduled ahead.
Rule 12: reserved picture height.

## 14. Order of work (tests first, a reviewer per task)

1. Ledger on mutateFileUnderLock: chat key, aliases, reserve, charge states, owners, fail closed, `.bak`, in-memory copy, file index, pruning; prefs; account lookup.
2. Labels.
3. Pictures on three providers; catalog, prices, ceilings, formatter; error mapping.
4. Runner, `media-ask` fact, queue, Full Auto gate, new `humanUserUuid` fact; native tools; instructions.
5. `_meta` check; shared relay module; media relay; cc-dependencies entry.
6. Renderer: card on the fact; results by media id; picture box and menu; limit card; failures; unconfirmed line.
7. Video jobs, poller, job card.
8. Sound results and the sound box.
9. Read aloud: store, built-in voice process and download, cloud path, setting card, phone voice per his answer.
10. Recordings.
11. Phone policies per his answer; remove practice switches; `shoot` screens; journeys.
