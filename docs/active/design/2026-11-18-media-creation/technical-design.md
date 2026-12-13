---
status: active
card: 267
branch: session/267-media-creation (youcoded, youcoded-dev)
approved-ui: media-creation.json (growing deck, stage before, submitted 2026-12-13)
revision: 2 (after docs/active/reviews/2026-12-13-media-creation-design-review-1.md, all 23 findings triaged there)
---

# Make pictures, read-aloud and video from a chat — technical design

The approved deck is the contract: every behaviour below traces to a row of its before-build walkthrough
(`WB-asked`, `WB-behind`, `WB-choices`) or to a settled design topic. Anything here that would change what he sees
is a reopen in the deck, never a silent change. Paths are under `youcoded/desktop/src/` unless stated.
**Open for Destin (deck, before-build stage):** the phone's built-in voice (§8), what phones may do with made
items (§10), and one new failure notice (§2).

## 1. Shape

One backend module, `main/media/`, owns making things, money and files. Both kinds of chat reach it through
one runner, the way the browser tools do (`main/assistant-browser/`): native sessions as conditional `NativeTool`s,
Claude Code through a stdio MCP relay. The approval card is asked **from inside the runner** (like
`browser-service.ask`), so both chat kinds get the identical card and answer path.

```
model calls make_picture ──► media runner (main/media/runner.ts)
   0. who is calling: chat key (§5); specialist children have no media tools; relay calls need an open tool call (§11)
   1. Full Auto gate: first call bounces; next passes only after a new user message (§4)
   2. price estimate, or a conservative ceiling when unknown (§3)
   3. ledger check against the chat's limit ──► limit ask (§5)
   4. approval ask, serial per chat (unless allowed for this chat) ──► money ask card (§4)
   5. pending-charge row written; provider call with the user's key (§2)
   6. save file to Generated Media, write AI label (§6)
   7. charge settled with the real cost; result to the chat (§5, §7)
```

## 2. Providers

`main/media/providers/{openrouter,openai,google}.ts`, each `{ makePicture, makeSound?, makeVideo? }`.

- **Which key pays:** the chat's own provider row when its type can make the item (the key you chat with pays,
  deck `services`); otherwise the first enabled row of an accepted type, through a new public
  `ProviderRegistry.keyForRow(id)`/`rowsOfType(type)`. The result line names the account's label.
- **Pictures:** OpenRouter chat completions with `modalities: ["image","text"]` (images return base64 in
  `message.images`; `usage.cost` is the real cost); the maker list shows only models whose `/models` entry
  advertises image output. OpenAI Images (`gpt-image-*`, generations/edits). Google Gemini image models
  (`generateContent`, inline image parts). Editing passes the attached picture as an input image. One item per
  approval: the tool schema has no count (deck `D-one-picture`). An aspect/size field the assistant fills from the
  request, mapped per provider, shown on the card (deck `D-shape`).
- **Sound:** OpenAI `audio/speech` fixed to mp3; Gemini TTS returns 24 kHz 16-bit PCM → wrapped as WAV (§6).
- **Video:** OpenRouter `POST /api/v1/videos`, poll `GET /api/v1/videos/{id}` (completed / failed / cancelled /
  expired), fetch `GET /api/v1/videos/{id}/content`, models from `/api/v1/videos/models`; Google Veo through the
  Gemini API long-running operation. Duration capped by the remaining limit where the API takes a duration.
- **Failures** (deck `L-failures`): refusal → "refused, nothing charged"; 402/quota → "out of credit" with the
  billing link (reuse `openrouter-health.ts`); no accepted key → the no-provider or ChatGPT-only notice (exactly
  one, from the chat's provider). **New, for the deck:** an account not set up for a maker (OpenAI organisation
  verification, Veo needing a paid Gemini tier) → "This account isn't set up for <maker> yet", with a link to that
  service's page. Proposed as a row on the before-build page.

## 3. Makers and prices

`main/media/catalog.ts`: the picker's makers (default Google Nano Banana 2.1, deck `D-first-maker`); last maker and
voice remembered in `~/.youcoded/media-prefs.json`. Estimates from OpenRouter `/models` pricing (cached 24 h) or
pinned tables for OpenAI/Google, each table dated with `verifiedAt`. OpenAI and Google report tokens, not dollars,
so their real cost is computed from the table and marked "computed". **Unknown price:** the card says "price
unknown" (never free) and the limit check uses a conservative per-kind ceiling (picture $0.25, sound $0.10, video
$2.00 — tuned in task 3). A model in neither source cannot pass under Full Auto or allow-chat without a card
(test). **Formatting:** dollars; under one cent shows "under 1¢"; totals come from the ledger, to the cent (deck
`cost-currency`).

## 4. Asking and Full Auto

- **Ask:** `media/ask.ts`. One pending ask per chat; further calls queue behind it. Pushed as `media:ask`, answered
  through `media:answer` (`approve` | `allow-chat` | `decline`, the chosen maker, the new limit for the limit card).
  Cancelled by Stop / the call's abort signal; a 10-minute timeout returns "not done — ask the user in the chat";
  re-sent to a window that attaches later. Drawn with the existing `ToolCardAsk` money variant in
  `PendingAskBubble`. The ask payload carries the attached picture's path for the edit card (deck `S-edit`).
  "Allow for this chat" is stored in the ledger entry; queued calls then skip the card but are still checked
  against the limit.
- **Full Auto:** mode read through `isFullAutoMode` (browser precedent), from the native permission-mode store or
  the Claude Code session's mode; unknown → ask (fail closed). Claude Code: only `bypass` counts as Full Auto;
  `acceptEdits`, `auto`, `plan` and normal get the card. In Full Auto the first media call returns his sentence
  verbatim and records the chat's user-turn count; a later call passes only once a newer user message exists
  (deck `full-auto`: "goes ahead only after checking with you"). The limit still applies.
- **Instructions:** native — a `media` section in `prompts/shared-doctrine.ts` when the tools are present; Claude
  Code — the relay's MCP `instructions` and tool descriptions. Offer paid making only when clearly asked; suggest
  free ways (code, SVG, Blender) with pros and cons where they fit (deck `ask-first`).

## 5. The ledger

`main/media/ledger.ts`, file `~/.youcoded/media-spend.json`, written with `NativeHome.mutateJson` (file lock),
the `permission-mode-store.ts` shape and reasons (per machine, outside the synced append-only transcript):
`{v:1, chats:{[chatKey]:{spentUsd, limitUsd, allowChat, bounceTurn, pending:[…charges], jobs:[…videos]}}}`.
Defaults `limitUsd: 5`.

- **chatKey:** native → the session id (stable). Claude Code → the first Claude conversation id seen for the chat:
  carried to the new id when Claude Code's `/clear` changes it (the adopt step in `session-id-mapping.ts`), and
  found again on `--resume` from the resumed transcript's id — because the desktop id is new on every launch
  (`session-manager.ts:314`). Specialist children never reach the ledger (no media tools).
- **Before asking:** if `spentUsd + estimate (or ceiling) > limitUsd`, the limit ask shows first (his sentence; a new
  limit in $5 steps; Stop / Continue).
- **Charges:** a pending charge (estimate) is written before the provider call and settled with the real cost
  after, so a crash between the two cannot lose a charge; a pending charge left by a crash counts at its estimate.
- **Scope:** only made items count, cloud read-aloud included (deck `limit-scope`, `WB-behind` b7).
- **Reads:** the renderer gets the one chat's entry with the ask; nothing polls (performance rule 3/4).
- Tests: spend → fresh module on the same file → total, limit and allow-chat hold; Claude Code resume and /clear
  keep the same entry; a child session has no media tool (deck check `limit-test`).

## 6. Files and the AI label

- Folder `<project cwd>/Generated Media/`; no project → `~/Pictures/YouCoded/` (deck `folder`,
  `D-personal-folder`). Names `<yyyy-mm-dd> <short words>.<ext>`, never overwriting, never deleted automatically.
- Label inside the file (deck `label`): PNG `iTXt` XMP; JPEG APP1 XMP; WebP XMP chunk; MP3 ID3 `TXXX`; WAV RIFF
  `_PMX` chunk; MP4 XMP `uuid` box appended in place with streams (no full copy). Fields: IPTC `DigitalSourceType =
  trainedAlgorithmicMedia`, `CreatorTool = YouCoded`, maker, made-at. Byte writers in `media/label/`, tested by
  reading back. A label that cannot be written fails soft: the file is kept and the result says "no label". No
  in-app filter (deck `no-rows-label`).

## 7. Results in the chat

- **Payload:** `{kind, file (relative to its media root), root ("project" | "pictures"), maker, account, costUsd,
  costComputed, width, height (required for pictures), durationS?}`. Native: on the `tool-result` event. Claude
  Code: the relay's result holds a short model-facing line ("Saved <name>; cost $x") plus the payload in a separate
  content item the renderer reads for `mcp__youcoded-media__*` tools; a payload that fails to parse shows the plain
  line.
- **Opening files:** main re-resolves `file` against the chat's media roots and checks realpath containment on
  every read or open; a path from a transcript is never opened as given. Pictures are read through the existing
  `artifacts:read-binary` with the two media roots added as read roots; video shows a poster frame only and opens
  in the system player.
- **Drawing** (approved designs): picture full width with its height reserved from width/height (performance rule
  12), then the file box (icon, name, maker · cost, Open and View in folder); sound in the two-tight-lines box (shared
  `AudioContext` from `utils/sounds.ts`); video: the making line with progress and Stop, then the small first-frame
  card. Calls are pulled out of tool groups like `DeliverablesCard`'s `SENT_FILES_TOOL`.
- **Picture menu:** Copy image (`media:copy-image`), Save image as (`media:save-as` on the computer;
  `artifacts:download` to the device on a phone), Open file, View in folder (hidden on a phone), Ask about this.
- **Video after closing** (deck `F-video-closed`, `WB-behind` b6): each video is a job in the ledger (provider job
  id, chat key, file). A main-side poller runs only while jobs exist; the chat shows a job-keyed card ("still being
  made", then the finished card) when opened, independent of the tool call (which native back-fills as interrupted
  and Claude Code loses with the process). The model gets a one-line note on its next turn. At the service's expiry
  the job is dropped with a notice.

## 8. Read aloud

- **Store:** the practice store becomes `read-aloud/store.ts` (one reading at a time, deck `one-reading`); chip,
  outline and menu exactly as approved; the `?readAloud=` switch goes.
- **Text:** words with code blocks and tables replaced by a short "code skipped" (deck `skip-code`).
- **Built-in voice (computer):** sherpa-onnx `OfflineTts` from the pinned runtime (its TTS wrapper added to the
  pin's required paths, pin test) plus a pinned voice model with its `espeak-ng-data` folder, downloaded on first use
  by a generalized `VoiceAssets` that handles a folder model. Runs in **its own** utility process (the voice fork
  helper), not the mic worker. Synthesised per sentence; chunks sent as transferred ArrayBuffers with a bounded
  queue and scheduled gaplessly in the shared `AudioContext`. Model picked and sized in task 9; over 100 MB is
  reported as an adjusted row (deck `voice-size`).
- **Cloud voice:** the setting card beside Session naming (Built-in / Cloud; Service, Voice, Play a sample); priced
  and counted in the ledger.
- **Phone and remote browser — for Destin (deck):** the built-in voice cannot run on a phone. Options: the phone's
  own system voice through the Android host (like its voice typing); the computer's voice streamed when the phone
  is paired; or cloud voices only on phones. Not built until he picks.

## 9. Recordings

- Mic menu: Speech to text (today) / Attach a recording. Recording reuses `voice-capture.ts`'s PCM path and writes
  WAV (accepted by audio models, unlike WebM), saved by `recording:save` into the project's attachments area
  (outlives the temp sweep; deleted with the chat). Android's mic permission is asked through the host as voice
  typing does.
- The message shows the approved sound box. Models that accept audio (catalog flag) get the WAV; others — Claude
  Code included — get the built-in speech-to-text's written copy, and the recording stays in the message.

## 10. Channels, and phones

New channels, each through the four-step rule: `media:ask` (push), `media:answer`, `media:copy-image`,
`media:save-as`, `media:prefs-get/set`, `tts:status/download/speak/stop`, `tts:chunk` (push), `recording:save`.
`artifacts:read-binary` gains the two media read roots.

| Channel | Computer | Phone (Android app, local) | Paired phone / remote browser |
|---|---|---|---|
| media:ask, media:answer | yes | yes | **needs the phone-open set** |
| reading made pictures (read-binary roots) | yes | yes | **needs the phone-open set** |
| media:copy-image | yes | yes | refuse (copy is per device) |
| media:save-as | yes | — (download) | — (artifacts:download) |
| media:prefs-get/set | yes | yes | refuse |
| tts:* | yes | per the voice decision | per the voice decision |
| recording:save | yes | yes | refuse (no mic on that door) |

**For Destin (deck):** letting a paired phone answer the money card and see made pictures adds entries to the
phone-open set, which is his decision (ipc-bridge rule). Without it, a paired phone shows "answer on the computer".

## 11. The Claude Code relay

Built on a new shared relay module (stdio JSON-RPC script + socket server, parameterised by tool list and env
names); the three existing relays are left as they are. A relay call is accepted only while that chat has an open
MCP tool call (its request id passes through the relay), so a script or nested program in the session cannot spend
without a visible call; every call's cost appears in the chat's result.

## 12. Performance

Rule 1: file writes, label writes and the MP4 box append are async streams; the poller and providers never block
main. Rule 2: the job poller lives in main and runs only while jobs exist; the sound player and reading stop when
their message is hidden or the chat closes. Rules 3/4: one chat's ledger slice per ask, no polling. Rule 10: one
shared `AudioContext`; TTS chunks scheduled ahead. Rule 12: pictures reserve height from width/height.

## 13. Order of work (tests first, a reviewer per task)

1. Ledger (chat key incl. Claude Code resume/clear, pending charges, jobs), prefs, provider-row lookup.
2. Labels (byte writers incl. WAV and streamed MP4).
3. Providers for pictures; catalog, prices, ceilings, formatter.
4. Runner, ask queue, Full Auto gate; native tools (none for children); instructions.
5. Shared relay module and the media relay.
6. Renderer: money ask on real channels; picture result; picture menu; limit card; failure notices.
7. Video jobs, poller, job-keyed card.
8. Sound results and the sound box.
9. Read aloud: real store; built-in voice process and download; cloud voice; setting card; phone voice per his pick.
10. Recordings.
11. Remove practice switches; screens for `shoot`; journeys.

## 14. Risks

- Maker names and prices move; the catalog is data, OpenRouter's refreshed, pinned tables dated.
- The built-in voice's quality and size are judged in task 9 and by him (left-for-you row).
- No real paid call in testing (that check is off); providers are tested against recorded responses.
