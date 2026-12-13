---
status: active
card: 267
branch: session/267-media-creation (youcoded, youcoded-dev)
approved-ui: media-creation.json (growing deck, stage before, submitted 2026-12-13)
---

# Make pictures, read-aloud and video from a chat — technical design

The approved deck is the contract: every behaviour below traces to a row of its before-build walkthrough
(`WB-asked`, `WB-behind`, `WB-choices`) or to a settled design topic. Anything here that would change what he sees
is a reopen in the deck, never a silent change. Paths are under `youcoded/desktop/src/` unless stated.

## 1. Shape

One backend module, `main/media/`, owns making things, money and files. Both kinds of chat reach it through
the same runner, the way the browser tools do (`main/assistant-browser/`): native sessions as conditional
`NativeTool`s, Claude Code through a small stdio MCP relay. The approval card is asked **from inside the tool**
(like `browser-service.ask`), so both chat kinds get the identical card and answer path and no Claude Code
permission hook or broker whitelist is involved.

```
model calls make_picture ──► media runner (main/media/runner.ts)
   1. instructions gate (Full Auto first-call bounce)       §4
   2. price estimate (catalog)                             §3
   3. ledger check: would this pass the chat's limit?       §5 ──► limit ask
   4. approval ask (unless allowed for this chat)          §4 ──► money ask card
   5. provider call with the user's key                     §2
   6. save file to Generated Media, write AI label          §6
   7. ledger add real cost; result to the chat              §5, §7
```

## 2. Providers (pictures, sound, video)

`main/media/providers/{openrouter,openai,google}.ts`, each `{ makePicture, makeSound?, makeVideo? }` returning
bytes or a pollable job plus the real cost when the service reports it.

- Keys: add `ProviderRegistry.keyForType(type)` (first enabled row of that type; OpenRouter by its fixed id),
  public, never throws. The key a chat already uses for chatting pays (deck: "Same key").
- Pictures: OpenRouter chat completions with image output (`modalities: ["image","text"]`); OpenAI Images
  (`gpt-image-*`, generations and edits); Google Gemini image models (`generateContent`, inline image parts).
  Editing an attached picture passes it as an input image on all three.
- Sound (cloud read-aloud voice and assistant-made sounds): OpenAI `audio/speech`; Google Gemini TTS.
- Video: Google Veo through the Gemini API (long-running operation, polled); OpenRouter video where its API offers
  it. **Verify at build start** which OpenRouter video endpoints exist; if none, video ships Google-only and that is
  an "adjusted" row with why.
- Errors map to the deck's failure rows: refusal/safety block → "refused, nothing charged"; 402 / quota →
  "out of credit" with the billing link (reuse `openrouter-health.ts`'s 402 reading); no key of any accepted type →
  the no-provider / ChatGPT-only notice (the app knows the chat's provider, so exactly one shows).

## 3. Makers and prices

`main/media/catalog.ts`: the maker list the card's picker shows (default Google Nano Banana 2.1, deck `D-first-maker`),
remembered per user in `~/.youcoded/media-prefs.json` (last maker, voice choice). Estimates come from OpenRouter's
`/models` pricing (cached 24 h) or a small pinned table for OpenAI/Google; no estimate → "price unknown", never
"free". The real cost comes from the response (`usage.cost` on OpenRouter; computed from the pinned table
otherwise, marked as computed in the result).

## 4. Asking, Full Auto, and the instructions

- **Ask:** `media/ask.ts` emits a pending ask over a new `media:ask` push and waits for `media:answer`
  (`approve` | `allow-chat` | `decline`, plus the chosen maker and, for the limit card, the new limit). The renderer
  draws it with the existing `ToolCardAsk` money variant (this branch's design work) inside `PendingAskBubble`,
  like `BrowserAskCard`. "Allow for this chat" is remembered in the chat's ledger entry (§5), so it survives
  restarts with the limit — the limit is then the only check (deck `allow-chat`).
- **Full Auto:** no card. The first media call in a chat returns, as the tool result, his sentence verbatim
  ("Has the user explicitly approved…"), and sets `bounced: true` in the ledger; the next call proceeds. The limit
  still applies (deck `full-auto`, `limit`).
- **Instructions:** native — a `media` section in `prompts/shared-doctrine.ts`, included when the media tools are
  present; Claude Code — the relay's MCP `instructions` plus tool descriptions (the app passes Claude Code no system
  prompt). Text: offer paid making only when clearly asked; suggest free ways (code, SVG, Blender) with pros and
  cons where they fit (deck `ask-first`).

## 5. The ledger (spending limit, per chat)

`main/media/ledger.ts`, file `~/.youcoded/media-spend.json`, `{v:1, chats:{[chatId]:{spentUsd, limitUsd,
allowChat, bounced}}}`, written with `NativeHome.mutateJson` (file lock; dev and built apps share `~/.youcoded`),
exactly the `permission-mode-store.ts` shape and its reasons (per machine, not in the synced append-only
transcript). Defaults `limitUsd: 5`.

- **chatId:** native → the session id (stable). Claude Code → the app's desktop session id, which stays the same
  across Claude Code's `/clear` id changes (`session-id-mapping.ts`); so the limit follows the chat as he sees it.
- **Check before asking:** if `spentUsd + estimate > limitUsd` the limit ask shows first (his sentence; new limit
  in $5 steps; Stop / Continue). Unknown price counts as $0 for the check and the real cost is added after.
- **Counts only made items** (deck choice `limit-scope`); cloud read-aloud counts (`WB-behind` b7).
- Pinned by a test that spends, restarts (fresh module, same file) and sees the total and the card (deck check
  `limit-test`).

## 6. Files and the AI label

- Folder: `<project cwd>/Generated Media/`; a chat with no project → `~/Pictures/YouCoded/` (deck `folder`,
  `D-personal-folder`). Names `<yyyy-mm-dd> <short words from the request>.<ext>`, never overwriting. Never deleted
  automatically.
- Label (deck `label`), written inside the file: PNG — an `iTXt` XMP packet; JPEG — APP1 XMP; WebP — XMP chunk; MP3
  — ID3 `TXXX`; MP4 — XMP `uuid` box. Fields: IPTC `DigitalSourceType = trainedAlgorithmicMedia`, `CreatorTool =
  YouCoded`, maker, made-at. Pure byte writers in `media/label/`, unit-tested by reading the label back. No in-app
  filter yet (deck choice `no-rows-label`).

## 7. Results in the chat

The tool result carries a structured `media` payload `{kind, path, maker, costUsd, costComputed, durationS?,
width?, height?}`; native puts it on the `tool-result` event; the Claude Code relay returns it as a fenced JSON
block the renderer recognises for `mcp__youcoded-media__*` tools. The renderer pulls these calls out of tool
groups (like `DeliverablesCard`'s `SENT_FILES_TOOL`) and draws, per the approved designs:

- picture: full width, then the file box (icon, name, maker · cost, Open and View in folder icon buttons);
- sound: the two-tight-lines box with play/pause, filling wave, time (Web Audio, one shared `AudioContext`,
  performance rule 10);
- video: the making line with progress and Stop while the job runs, then the small first-frame card that opens in
  the system player. A job is recorded in the ledger file; on reopening a chat an unfinished job is polled and
  fetched (deck `F-video-closed`).

Local files need a safe way in: a new read-only `media:file-url` channel returns a `blob:`-able byte stream for
paths inside Generated Media / Pictures/YouCoded only. The picture menu (Copy image, Save image as, Open file, View
in folder, Ask about this) gets `media:copy-image` and `media:save-as` (the existing picture actions refuse
non-website addresses).

## 8. Read aloud

- **Store:** the practice store in `read-aloud/ReadAloudPreview.tsx` becomes the real `read-aloud/store.ts`
  (one reading at a time, deck `one-reading`); the chip, outline and menu items stay exactly as approved; the
  `?readAloud=` switch goes.
- **Text:** the message's words with code blocks and tables replaced by a short "code skipped" (deck `skip-code`).
- **Built-in voice (desktop):** sherpa-onnx `OfflineTts` from the already-pinned runtime plus a new pinned voice
  model (Kokoro or Piper, under 100 MB — deck `voice-size`), downloaded on first use through a generalized
  `VoiceAssets` (digest check, unpack in-process, `.complete` marker), run in the existing voice `utilityProcess`.
  Audio streams to the renderer in sentence chunks (`tts:chunk` push) and plays through the shared `AudioContext`.
  First use shows the approved download card.
- **Cloud voice:** the voice setting card beside Session naming (Built-in / Cloud; Service, Voice, Play a sample);
  synthesis through §2, priced and counted in the ledger.
- **Phone and remote browser:** the voice runtime is desktop-only. **Proposed:** there, the built-in voice is the
  device's own system voice (Web Speech API); cloud voice works the same. Not in the walkthrough → reported as an
  "adjusted" row after the build, with why.

## 9. Recordings

- Mic menu: Speech to text (today) / Attach a recording. Recording uses `MediaRecorder` (Opus in WebM), saved by
  a new `recording:save` channel into the project's attachments area (not temp — it must outlive the hourly sweep).
- The user message carries it as an audio attachment and shows the approved sound box.
- Model input: models that accept audio (catalog flag) get the audio part; others — Claude Code included — get the
  built-in speech-to-text's written copy, and the recording stays in the message (deck `recording-models`).

## 10. Channels (IPC)

New, each through the four-step rule (`backend-contract.ts`, `ipc/<family>.ts` + `channel-table.ts`, regenerated
preload list, `remote-shim.ts`): `media:answer`, `media:ask` (push), `media:file-url`, `media:copy-image`,
`media:save-as`, `media:prefs-get/set`, `media:limit-get`, `tts:status/download/speak/stop`, `tts:chunk` (push),
`recording:save`. Desktop-only ones reject on the phone. Workbench fakes go in the mock shim; the design-time
`MOCK_ONLY` rows are removed as each ships.

## 11. Order of work (each task: tests first, a reviewer per task)

1. Ledger + prefs + `keyForType` (pure, tested).
2. Labels (byte writers, tested).
3. Providers: pictures on all three; catalog and prices.
4. Runner + ask + Full Auto bounce; native tools; instructions.
5. Claude Code relay (MCP, socket, token) reusing the runner.
6. Renderer: money ask wired to real channels; picture result; picture menu; limit card; failure notices.
7. Video job, polling, resume on reopen; video card.
8. Sound results and the sound box.
9. Read aloud: real store; built-in voice download and synthesis; cloud voice; setting card.
10. Recordings.
11. Remove the practice switches and design-only code paths; screens for `shoot`; journeys.

## 12. Risks

- OpenRouter video availability (verify first; fallback above).
- Exact maker names and prices change; the catalog is data, refreshed from OpenRouter.
- Claude Code tool results are text: the fenced payload must not be shown raw if parsing fails (fallback: plain
  text result, file still saved).
- The built-in voice's quality is his to judge (left-for-you row); the model choice is swappable by pin.
- No real paid call is made in testing (he left that check off); providers are tested against recorded responses.
