---
status: draft
date: 2026-12-10
related: docs/active/design/2026-10-24-pages-finish/pages-sharing.questions.json (the approved deck; answers in pages-sharing.questions.answers.json); docs/active/specs/2026-12-04-pages-sharing-marketplace-boundary.md; docs/active/specs/2026-10-24-pages-finish-architecture.md (technical note 8, step 6); cards #90 (step 6) and #217; branch session/90-pages-finish
---

# Pages sharing (step 6) and the walled-off address (#217): technical design

Design only. Nothing here is built. Paths are under `youcoded/desktop/src/` unless they start with
`wecoded-marketplace/` or `docs/`. Everything in section 1 was checked by reading the code in this
worktree on 2026-12-10; where something was looked for and not there, it says "not found".

**Source of truth for behaviour: the deck.** Where the deck, the boundary document and the code
disagree, section 10 lists it. "Deck" below means `pages-sharing.questions.json` at its latest
state (W-b-asked, W-b-screens, W-b-behind b1-b11, W-b-choices).

## 0. The product in one paragraph (so the rest can be checked against it)

Share on a page asks one question, "Who can get this?": **Everyone, in the marketplace** or **Only
people I send it to**. A private share is an unlisted link on the sharer's own GitHub, with **Save
as a file** beside it. Publishing publicly ends the private link. The app numbers versions itself
and bumps the number only when the content fingerprint changed. A switch, **Your entries** (off),
decides whether the page's data travels. Every shared page says **Not reviewed**. A program in a
page asks for a tick, inside the warning, the first time it runs (not at install). Updates: one
**Update** for an unchanged copy; for a changed copy **Update and keep my changes**, **Replace with
the new one**, **Keep mine**; and **Later** on the banner. **Add a page** opens Create / Browse the
marketplace / Import a shared page (link or file). A page can sit inside a Plugin. No accounts
(item #340). 20 MB cap. How a sharer ends sharing is open (section 3.9, marked PENDING).

## 1. What exists today that sharing builds on

### 1.1 A page on disk

- A page is a folder. Files: `page.html` (the document), `page.json` (name, description, icon,
  `customIcon`, `connections`), optional `page.md` (notes for the page's assistant), optional
  `data.json` (`{ savedAt, data }`, written by the app), plus program files named by a `program`
  connection. Header of `main/pages/pages-store.ts`; manifest parse in `readManifest`
  (`pages-store.ts:224`).
- Two homes: `<personalRoot>/Pages/<slug>/` (the Personal sync space, `~/YouCoded/Personal`) and
  `<project>/Pages/<slug>/`. Ids are `personal:<slug>` and `project:<name>:<slug>`.
  `safeSlug` allows `^[a-z0-9][a-z0-9-]{0,63}$` (case-insensitive); a folder whose name fails it, or
  starts with a dot, is not listed. Two slugs that differ only by case: the first wins, the twin is
  skipped (`pages-store.ts:74-83, 125-135`).
- `page.json` is parsed leniently except `connections`, which `parseConnections`
  (`main/pages/page-connections.ts`, kinds in `main/pages/page-kinds.ts`) drops whole if it
  contradicts itself. Unknown top-level fields are ignored, so a new field (for example suggested
  automations) does not break older apps.
- A page is shown by a **sandboxed `<iframe srcDoc>`**: `renderer/components/pages/PageHost.tsx:1018-1025`
  (`sandbox="allow-scripts allow-forms"`, no `allow-same-origin`, `name=youcoded-page`). The
  document is built in the renderer by `prepareHostedDocument` (`page-theme.ts:~800`): the
  host's CSP meta, theme CSS, style kit, a bootstrap carrying the page's `data` and the approved
  abilities, then the author's document. The page talks to the host by `postMessage`; the host
  trusts only `e.source === frameRef.current.contentWindow` (`PageHost.tsx:473`).
- Sync: the folder is an ordinary folder in a synced space. `sync-spaces/guards.ts` ignores
  `.youcoded/`, `node_modules/`, `.git/`, build folders and secret file names (`NEVER_SYNC`). A
  `.share/` folder would sync (good for the record, section 2.4).
- **Not found:** any way for a page frame to load a sibling file. The frame is a `srcDoc`, its CSP
  is `default-src 'none'` with `img-src data: blob:` (`page-theme.ts:646-664`), and `base-uri 'none'`.
  So a shareable page is `page.html` + `page.json` + `page.md` + program files. The comment in
  `page-versions.ts:18` that mentions "pictures" describes files that may sit in a folder, not
  something a page can display by path.

### 1.2 Versions and history (`main/pages/page-versions.ts`)

- A version is a snapshot of **four files only**: `page.html`, `page.json`, `page.md`, `data.json`
  (`VERSION_FILES`, line 18). Program files and anything else are not saved. At most 40 per page,
  stored under `<userData>/page-versions/<sha1(pageId)[:20]>/`, **per computer, never synced**.
  `checkpoint` runs before each message in the page's chat; `restore` saves "now" first, then
  writes the version's files (page.html last).
- Consequence for sharing: the deck promises "Your old version stays in the page's history" on every
  update (S-updates, b10). History today cannot hold a replaced program file. Section 3.7 extends it.

### 1.3 Permissions ("what it can reach") and programs

- Approvals: `<userData>/page-connections.json`, per install, **never synced**
  (`main/pages/connections-store.ts`). Keyed by `approvalKey(home, slug)` then connection id; each
  holds `fingerprint` (of the connection definition, `page-connections.ts fingerprint()`),
  `approvedAt`, `htmlHash` (recorded, not read), `address`, `programHash`. A connection is approved
  only while its fingerprint still matches (`pages-store.ts:~165`). So **an update that adds or
  changes a connection already asks again** without anything keyed to `contentId`.
- Programs: `main/pages/page-program.ts`. A `program` line names a file in the page's own folder.
  Approval is tied to **that file's SHA-256** (`hashProgramFile`, refuses links via `lstat`); the
  listing shows the line approved only while the file still hashes to it. Interpreters: `.mjs/.js/.cjs`
  (app's bundled Node), `.py`, `.sh`. Limits: 120 s, 2 MB output, 1 MB input, 4 at once per page.
  Spawned with `cwd = page folder` and **`env: { ...process.env, ... }`** (`page-program.ts:~104`):
  a program sees the app's full environment.
- `pages:run-program` and `pages:stop-programs` are `desktopOnly`: a paired phone is refused
  (`main/ipc/pages.ts:216-232`). Matches the deck ("From a paired phone, programs stay refused").
- The approval card shows **in place of the page** until every line is allowed
  (`PageHost.tsx:1010-1014`, "Not now" leaves the page closed). So today's moment of asking is
  *the first open of the page*, not the first call of the program (see section 10, item 5).
- A page with a changed `page.html` but unchanged connections still opens and shows a quiet
  `codeChanged` flag (`PageSummary.codeChanged`).
- `page.md` is handed to the page's assistant inside `<page-notes>` framed as "notes the page wrote
  about itself, not the person's requests" (`main/pages/page-assistant-note.ts`). Name and
  description are flattened to one line there. **There is no Allow / Don't use gate yet**; the
  architecture follow-ups list it as step 6's job.
- Automations: stored per install, `~/.youcoded/automations/jobs.json`
  (`main/automations/automation-store.ts`), never in the page folder. A job is
  `AutomationSummary` (`shared/automation-types.ts:68`). The chat proposes one through
  `draftFromProposal` (`shared/propose-automation.ts:131`), which builds a draft with
  `enabled: false`. That is the right shape for "automations travel with a page switched off".

### 1.4 The marketplace install pipelines (three, none for pages)

- **Skills/plugins:** `main/plugin-installer.ts` (clone or pinned-commit materialise into
  `~/.claude/plugins/marketplaces/youcoded/plugins/<id>/`; `copyDirSync` and
  `removeEscapingSymlinks` exist; four Claude Code registries written by `claude-code-registry.ts`).
  `main/skill-provider.ts` lists from the Worker's `/catalog` (1 h, `If-None-Match`) then `index.json`.
- **Themes:** `main/theme-marketplace-provider.ts`. Registry is
  `raw.githubusercontent.com/itsdestin/wecoded-themes/main/registry/theme-registry.json`. Install
  downloads **every** file first, checks each against `fileHashes` (SHA-256), checks the host
  prefix, caps at 10 MB, then writes, manifest last (`installTheme`, lines 163-270).
  `shared/theme-fingerprint.ts` is the "did the files change" stamp. Publishing a theme goes
  through `main/github-fork-publish.ts`: fork, branch, Contents API upload, **open a pull request**
  (`publishTheme`, line 340).
- **Pages:** nothing. `rg` for a `page` kind in `plugin-installer.ts`, `skill-provider.ts`,
  `wecoded-marketplace/scripts/catalog/` and `wecoded-marketplace/worker/src/` found none; the
  catalog capability vocabulary (`scripts/catalog/lib/capabilities.mjs`) has `shell`, `network`,
  `secret`, `auto`, `adds` and no page row. The bundled `wecoded-pages-plugin` only holds the
  page-builder skill (`BUNDLED_PLUGIN_IDS`, `shared/bundled-plugins.ts`).
- The marketplace screens that would mount page parts: `renderer/components/marketplace/DetailPage.tsx`
  and `MarketplaceDetailOverlay.tsx`. The boundary document says Pages adds components those screens
  mount and changes the screens as little as possible.

### 1.5 GitHub sign-in already in the app

- `main/github-auth.ts` runs GitHub's device flow with the `gh` CLI's public client id; scopes
  `repo read:org gist workflow` (`SCOPES`). **`gist` is already granted.**
- `main/github-client.ts` is the one token custodian: encrypted in `<userData>/github-token.json`,
  falls back to `gh auth token`; `client.api(method, path, body, {anonymous?})`; the token never
  leaves main (hygiene wall in its header). `fetchAuthedLogin()` gives the sharer's handle.
- `main/github-connect.ts` drives the in-app connect screen (`github:connect-start/cancel/disconnect/status`).
- `forkPublish` (above) is the only "publish a folder to a registry via PR" code.
- A phone may already call `github:connect-start`, `github:status` and `theme-marketplace:publish`
  (`tests/fixtures/phone-open-channels.json`); the token stays on the computer.

### 1.6 The IPC pattern sharing must follow

One table entry per channel: `IPC.*` name and `ChannelTypes` rows in `shared/backend-contract.ts`,
one `defineChannel` in `main/ipc/<family>.ts`, listed in `main/ipc/channel-table.ts`; phone policy on
the entry (`desktopOnly`, `remoteAllowed:false`, `remoteOnError`). Phone's whole allowed list is
pinned in `tests/phone-open-set.test.ts` + `tests/fixtures/phone-open-channels.json`; **changing it is
Destin's decision** (rule `ipc-bridge.md`). The Android app runs this same backend headless
(`main/headless/`), so main-process modules are shared; Kotlin only holds phone-only calls
(`HostJsBridge.kt`).

### 1.7 What the "address" is today (for #217)

- The app's page carries `buildAppCsp()` (`shared/app-csp.ts`), stamped into `index.html`. Its
  `script-src` is `'self' 'unsafe-inline' 'unsafe-eval' blob: https:` **because srcdoc frames inherit
  the parent's policy** (measured in Electron 41, per the file's own header). Three places use
  `<iframe srcDoc>`: `PageHost.tsx:1020`, `artifact-views/HtmlView.tsx:45`, `ArtifactThumbnail.tsx:236`.
  Their own CSPs (`page-theme.ts pageCsp`, `artifact-views/html-preview-csp.ts`) can only narrow
  the inherited one.
- **The pattern already exists once:** Office. `main/office/office-protocol.ts` registers the
  `office:` scheme (`main.ts:454`, `{standard, secure, supportFetchAPI}`), one **origin per document**
  (token is the hostname), serves with its own CSP header, `nosniff`, confined reads with
  `realpath`, and `office/office-frame-guard.ts` stops the frame navigating itself. The frame is
  `renderer/components/office/EditorFrame.tsx:945` (`sandbox` with `allow-same-origin`, which is safe
  there only because the origin is the document's own).
- Navigation guards for srcdoc frames: `pages/page-frame-guard.ts`, `preview-frame-guard.ts`.
- Android's own page already moved off `file://` to `https://appassets.androidplatform.net`
  (`AppWebView.kt`, audit A2; `LegacyStorageMigration.kt`). The remote browser is served by
  `remote-server.ts` (static `renderer/` over HTTP, WebSocket on the same port, `maxPayload` 50 MB,
  token downloads in `remote-download.ts`).

## 2. The package format

### 2.1 What a package is

One file, `<id>.page` (name chosen in section 9), the same bytes whatever carries it (a gist, a
registry folder's contents, a saved file). Container: **gzip of one UTF-8 JSON document**.
Deliberately not zip: no entry paths, symlinks, nested archives or compression tricks to validate.

```
{
  "format": "youcoded-page", "formatVersion": 1,
  "id": "money-3f9a2c",            // stable lowercase slug, see 2.5
  "name": "Money", "description": "...",
  "version": 3,                    // integer the SHARER's app counts (2.3); display only
  "contentId": "sha256:<hex>",     // declared; the receiver recomputes and refuses a mismatch
  "minApp": "1.3.2",               // oldest app that understands every connection kind inside
  "basedOn": { "id": "...", "version": 2, "contentId": "sha256:..." },   // optional
  "files": [ { "path": "page.html", "size": 1234, "encoding": "utf8" | "base64", "data": "..." } ],
  "starterData": { ... },          // optional, only when "Your entries" was switched on
  "createdAt": "2026-12-10T...Z"
}
```

Author is **not** a field. Who published is taken from GitHub (gist owner login; registry PR
author), never from the package, so a package cannot claim to be someone else (section 7, T6).

### 2.2 What travels and what never does

| Travels | Never travels (enforced in code, not by the assistant) |
|---|---|
| `page.html`, `page.json` (canonical form, see below), `page.md`, program files named by `program` connections and any file those programs import from the page folder (section 3.5) | `data.json` (its contents only as `starterData`, only with "Your entries" on) |
| `suggestedAutomations` (an array inside `page.json`; section 3.5) | Saved keys and sign-ins: they live in `SecretsStore` and `page-connections.json`, which are never in the folder |
| | Approvals, remembered files, folder choices, open-site lists (`page-connections.json`), page chats, versions, pins, bank links (`plaid-items.json`) |
| | Anything under `.share/`, `.page/`, `.youcoded/`, `.git/`, dot-files, `node_modules/` |
| | A `files` connection's chosen folder or remembered files (paths stay on the computer; only the connection line travels) |
| | A `device` connection's **address** (the person's own home address): the package carries the page's *suggested* address only if it was the manifest's own suggestion, otherwise empty (the receiver types theirs; `page-device-address.ts` already restricts to home/Tailscale) |

The allow-list is positive: the package builder reads **only** the named files plus the program set.
It never "copies the folder and removes things". A content scanner then runs on the result and
**blocks** (does not redact): `GH_TOKEN_RE`, `ANTHROPIC_KEY_RE`, `SECRET_SHAPES` from
`main/dev-tools.ts` (reused, not copied), the sharer's home path, the sharer's GitHub login in a
path, `Authorization:` literals. A hit lists the file and line and asks the person to let the
assistant fix it; there is no "share anyway" for key shapes.

`page.json` is rewritten into canonical form in the package: keys sorted, `updatedAt` removed,
`customIcon` validated by `parsePageCustomIcon`. WHY: `readManifest` folds `page.json` conflict copies
by an `updatedAt` stamp, so that field can change without any real change; leaving it in would
bump the version on every save (the fingerprint must move only when the content does).

### 2.3 Fingerprint (`contentId`) and version numbering

- **Algorithm (v1)**, from the boundary document ("sha256 over the listing's files in sorted
  relative-path order, path + bytes; `data.json` and local state excluded, program files included"),
  made exact so two implementations agree:
  `sha256( "yc-content-v1\0" || for each file sorted by UTF-8 bytes of its path:
  u64be(len(path)) || path || u64be(len(bytes)) || bytes )`, written `sha256:<hex>`.
  Paths: `/` separators, ASCII `[A-Za-z0-9._-]` and `/`, no `..`. Bytes are the file's bytes
  **unmodified** (no newline normalisation; the registry repo must carry a `.gitattributes`
  `pages/** -text` line or Windows checkouts would change the id).
- The file set is the package's `files` (the canonical `page.json` included, `starterData` excluded).
- One small module: `main/content-id.ts` (main-only; the renderer never computes it) plus a
  byte-identical twin `wecoded-marketplace/scripts/pages/content-id.mjs` for CI. A golden test
  vector (fixed files, fixed expected id) sits in both repos and both tests read the same JSON
  fixture. WHY not `shared/`: `shared/` is bundled into the renderer, where `node:crypto` is not
  available; `theme-fingerprint.ts` avoided Node for that reason and is a weak hash, which is wrong
  here (this one is the integrity check).
- **Update available** = the listing answered and its `contentId` differs from the record's.
  Versions are never compared for that (boundary rule, kept).
- **The sharer's version number**, kept in `.share/record.json` (2.4): `version` and
  `lastContentId`. On Share: compute the cleaned copy's `contentId`; if it differs from
  `lastContentId`, `version += 1`; if equal, reuse `version`. "Saving twice without changing
  anything gives the same number" (deck S-e-filever) therefore holds, and a page whose only change
  was reverted gets its old number back. The number appears in the file name (`money-v3.page`), in
  Page settings and in the "newer version than the one you have" message. That message compares
  integers only when the receiver's record has the same package `id`; otherwise it says "a different
  version" (so a number is never compared across unrelated pages).
- Starter data is outside the fingerprint, so changing only starter data does not change `contentId`
  or `version`. Accepted: an update that carries only new starter data would not be offered (starter
  data is only ever written when the receiver has no `data.json`).

### 2.4 Records (no absolute paths; boundary fields kept)

Two files, both small, both JSON:

1. **`<page folder>/.share/record.json`**, synced with the folder so every computer agrees.
   ```
   { v:1, packageId, origin:"local"|"catalog"|"link"|"file"|"builtin",
     source: {kind:"catalog",id} | {kind:"gist",id,owner} | {kind:"file"} | {kind:"plugin",pluginId,part} | null,
     contentId, displayVersion, installedAt,                       // what was received
     basedOn?: {id, version, contentId},
     dismissed?: contentId,                                         // "Keep mine" for that version
     share?: { version, lastContentId, mode:"link"|"public",        // what THIS person published
               link?:{gistId, url}, listing?:{id, url, sourceCommit} } }
   ```
   `origin` uses the boundary's `catalog | builtin | local` plus `link`/`file` for the two private
   carriers (the boundary left the set open; the marketplace adopts `catalog|builtin|local`, so
   `link` and `file` are stored as `origin:"local"` with `source.kind` saying how, if the
   marketplace session objects; see Open question T-14).
2. **`<userData>/page-bases/<sha1(pageId)[:20]>/`**: the pristine received package, per computer.
   Needed to tell "your copy changed" (current files vs `contentId`, needs no base) and to merge
   (needs the base). WHY per computer: keeping a second 20 MB copy inside a synced folder would
   double sync traffic; WHY it still works on a second computer: "changed?" compares `contentId`,
   and a missing base degrades merge to the two-way assistant path (3.7), never to a wrong answer.
   Pages never write under `~/.youcoded/marketplace/` (boundary).

### 2.5 Ids

- Package `id` = slug of the name plus a short random suffix at the first Share (`money-3f9a2c`),
  stored in the record. It is also the folder slug on install (fits `safeSlug`, <= 64). Public
  publishing asks the registry for the bare slug (`money`) first and uses the suffixed one if taken.
  "Never reused": the registry keeps a tombstone list (3.9).
- "Create your own" copies to a new id (`<slug>-2`, then a fresh suffix) and writes `basedOn`.

### 2.6 Validation on receipt (the same code for every carrier)

Refuse, with the codes of section 7: unknown `format`/`formatVersion`; `minApp` above this app;
more than 200 files; any path that is not in the safe set (absolute, `..`, backslash, drive letter,
NUL, empty segment, more than 120 characters, Windows reserved names, a segment starting with `.`,
two paths equal ignoring case); a `program` connection whose `file` is not in `files`; a file
extension for a program the runner cannot run; total decoded size over 20 MB **counted while
decoding** (gzip bomb: stop reading at the cap, do not inflate then check); `size`/`encoding`
mismatches; a declared `contentId` different from the recomputed one; `page.html` over 5 MB;
`page.json` that `parseConnections` reduces to fewer connections than it declares (a page that
silently loses lines is not what the sharer approved). Extraction goes into a fresh staging folder
under `<userData>/page-staging/<random>/`, written with `O_EXCL` and `path.resolve` containment
checked **and** `realpath` of the parent, then moved into place with one rename (the theme
installer's "write everything or nothing" rule).

## 3. The flows, end to end (desktop)

Main-process modules (new, all under `main/pages/sharing/` so the marketplace rebuild moves a mount
point and untangles nothing): `package-format.ts` (build/parse/validate, pure), `prepare-copy.ts`,
`share-record.ts`, `carrier-gist.ts`, `carrier-file.ts`, `carrier-registry.ts`, `page-install.ts`,
`page-updates.ts`, `page-merge.ts`, `page-parts.ts` (pages inside a Plugin). Renderer: the drawn
components in `renderer/components/pages/sharing/` become real; `PageHost.tsx`, `PageSettings.tsx`,
`PagesView.tsx` mount them (they already have the hooks: `SharingLibraryLayer`, `SharingAddButton`,
`SharingRailDot`, `SharingUpdatePill`). No new branch in `plugin-installer.ts` or `skill-provider.ts`.

New IPC family `pageshare:*` in `main/ipc/page-sharing.ts` (one table entry each). Names are
proposals; payload shapes in each flow. Phone policy is **proposed**, not decided (section 6).

### 3.1 Prepare the copy (Share, step 1)

`pageshare:prepare { pageId }` -> `{ prepId, changes[], entries, size, blocked[] }`.

1. b1: main copies the **allow-listed** files into `<userData>/page-staging/<prepId>/` (the person's
   page is never touched).
2. b2, deterministic part (in code, always): drop `data.json`; canonicalise `page.json`; run the
   scanner (2.2); resolve the program set (3.5); count what is in `data.json` for the "Your entries"
   line: top-level keys with array/object values and their lengths, e.g. `{bills: 14, accounts: 3}`.
   The words ("Your 14 bills and 3 accounts") come from humanising those keys; a `dataLabels` hint
   in `page.md` front matter may rename them (Open question T-7).
3. b2, assistant part: the page's assistant generalises the copy (replaces personal text in
   `page.html`/`page.md` with neutral placeholders, writes setup steps for the next person's
   assistant into `page.md`). It runs through the existing page-chat session machinery
   (`page-assistant-session.ts`) **with its working folder set to the staging copy**, not the live
   page. Its edits are then **re-validated by the same deterministic code**: the file set must still
   be the allow-list, the scanner must pass, `parseConnections` must still read. The privacy
   guarantee therefore never depends on the model behaving; the model improves wording only.
4. `changes[]` is a plain list for the popup ("Removed your entries", "Replaced 'Sam's budget' with
   'Your budget'", "Added setup steps"), built from a file diff of live vs staging plus the
   assistant's own summary.
5. Size: sum of decoded file bytes (+ `starterData` if switched on) against 20 MB; `blocked[]`
   carries `{path, size}` of large files so the popup "says which files are large before it refuses".

`prepId` is a capability: random 128-bit, valid for the app session or 1 h, bound to the calling
window/phone door (`page-owner.ts` already derives an owner key from the door, never the request).
Staging folders are deleted at app start and when the popup closes.

### 3.2 Publish: Everyone, in the marketplace (b3, b4)

`pageshare:publish { prepId, who:"everyone", includeEntries:boolean }`.

1. Build the package; compute `contentId`; bump the number per 2.3.
2. Needs GitHub: `getGithubClient().getToken()`; none -> `c-nogithub` (section 7).
3. `carrier-registry.ts` calls `forkPublish` (reused as is) against the pages registry repo
   (name decided in section 9; recommendation `itsdestin/wecoded-pages`) with files
   `pages/<id>/package.page` and `pages/<id>/meta.json` (`{id, name, description, version,
   contentId, minApp, basedOn?, abilities[]}`, derived by the app and **re-derived by CI**). The
   registry CI (section 3.10) validates and auto-merges; the app polls the PR (`GET
   /repos/<registry>/pulls/<n>`) up to 2 minutes for "merged", then shows "In the marketplace".
   Until merged the popup says what is happening; on timeout it says the page is submitted and will
   appear when it is merged (never claims success early; c-fail-publish covers a rejected PR with
   CI's own message).
4. If a private link exists, the record's `share.link` is cleared and the gist is **kept** until the
   listing is confirmed live, then deleted (b11 ends the old link; keeping it until the listing
   exists means people who hold the old link are not stranded if the PR is rejected). Copies already
   added from the old link keep their copy; their update source becomes the listing (3.6 reads
   `basedOn`/`packageId`; the registry id equals the package id).
5. Result `{ ok:true, mode:"public", listingUrl, version, contentId }`.

Entries: `includeEntries` adds `starterData` to the package (size-counted). Default false (c-default-tick).

### 3.3 Publish: Only people I send it to (b5)

`pageshare:publish { prepId, who:"private", includeEntries }`.

1. Build the package as above.
2. `carrier-gist.ts`: `POST /gists { public:false, description:"YouCoded page: <name>", files }`
   through `client.api` (token stays in main). A **secret gist** is unlisted: not in search or the
   owner's public profile, readable by anyone with the URL, readable **without an account**, and
   updatable by the owner (`PATCH /gists/{id}`; the URL stays the same, so "updates you publish
   reach them"). The package is base64 of the gzip bytes, split into files `package.000`,
   `package.001`... of at most 8 MiB each. WHY: the Gists API returns only 1 MB per file inline and
   full files only through `raw_url` up to 10 MB per file (GitHub REST docs, read 2026-12-10); a
   20 MB cap therefore needs chunks, and gist files must be text.
3. On re-Share with changes: `PATCH` the same gist (delete stale chunks by setting them to `null`),
   not a new gist, so the link the person already sent keeps working. Same `contentId` -> no PATCH.
4. The link given to the person is the gist's own page URL
   `https://gist.github.com/<login>/<id>`. **Not found:** a `youcoded://` protocol registration
   (`main/skill-share.ts` encodes/decodes such links but `setAsDefaultProtocolClient` and an Android
   intent filter are both absent), so a link is pasted into Import, never clicked. (Making it
   clickable is a possible later piece; it is not required by the deck.)
5. Save as a file (3.4) is offered beside it and does not need GitHub.

Why a secret gist and not a repo: a repo has no unlisted state (public repos are browsable, private
need an account), a new repo is an "external account/repo" creation on the sharer's account, and the
`gist` scope is already granted. Trade-off recorded for Destin: secret gists are "unlisted, not
private" (anyone with the URL reads it; GitHub says so itself), which matches the deck's wording
("Anyone holding the link can open it. Nothing records who.").

### 3.4 Save as a file

`pageshare:save-file { prepId }` -> desktop: `showSave` (a new small dialog in `page-file-dialogs.ts`,
default name `<slug>-v<version>.page`, overwrite confirm) then write the package bytes with
`atomicWrite`. Over a paired phone's browser: the existing token download (`remote-download.ts`)
delivers the same bytes to the phone. The file number comes from 2.3 and is also inside the package,
so a person opening it can be told "A newer version of Money than the one you have".

### 3.5 What the program set and suggested automations are

- **Program set** (new, closes a hole): `page-program.ts` approves only the entry file's hash. A
  program can `import './helper.mjs'` from the page folder (cwd is the folder), and a helper is not
  hashed, so an update that changes only a helper would run new code under the old approval. For
  shared pages the approval hash is computed over **every package file that is not
  `page.html`/`page.json`/`page.md`** (sorted, concatenated with their paths), stored as
  `programHash` as before. For the person's own existing pages nothing changes (entry hash only) so
  nobody is re-asked on upgrade. Implementation: `hashProgramSet(dir, files)` next to
  `hashProgramFile`; the listing uses it when the page's record says `origin != local`.
- Also for imported pages: spawn the program with a **scrubbed environment** (`PATH`, `HOME`,
  `TMP*`, locale, `SYSTEMROOT` on Windows) instead of all of `process.env`, so a shared program
  cannot read tokens the app was started with. Own pages keep the current behaviour. (Open question
  T-9: Destin has not seen this; it is invisible unless a program relied on an env var.)
- **Suggested automations:** `page.json.suggestedAutomations: [{name, instruction, start, permissions}]`
  in the exact raw shape `draftFromProposal` already validates (`shared/propose-automation.ts`). On
  Add, the confirm popup lists them; each ticked one becomes a draft job with `enabled:false` through
  the same code path as the chat proposal, linked to the new page, and the person still presses
  "Turn on" in the automation's own check popup (b-c-auto). Nothing is written to `jobs.json`
  unticked.

### 3.6 Import (link or file), the Add popup, and install from the marketplace

Entry points (all drawn): **Add a page** -> Create (today's flow) / Browse the marketplace (opens the
marketplace screen on pages, mounting the page listing) / Import a shared page (one box: link, or a
dropped/opened file).

Common backend: `pageshare:inspect { source }` then `pageshare:add { inspectId, ... }`.
`source` is `{ link }`, `{ file: bytesOrPath }` or `{ listingId }`. Nothing is written to the
library until `add`.

`inspect` steps:
1. **Fetch** (never executes anything):
   - link: strict parse `^https://gist\.github\.com/([A-Za-z0-9-]{1,39})/([0-9a-f]{20,40})$` (also
     the `api.github.com/gists/<id>` shape); fetch `GET /gists/<id>` **anonymously** (the recipient
     needs no account; 60 requests/hour unauthenticated), then each chunk's `raw_url`. Allowed hosts:
     `api.github.com`, `gist.githubusercontent.com`; `redirect:'error'` for anything else; a 404 or
     deleted gist -> `c-fail-link` ("This page is no longer shared"), never naming the sharer.
   - file: desktop `showOpen` for `.page`; phone browser uploads the bytes over the socket (the
     remote door allows 50 MB payloads, `remote-server.ts:475`); Android: `<input type=file>`.
   - listing: the catalog row's pinned `sourceCommit` file URLs on
     `raw.githubusercontent.com/itsdestin/<registry>/`, each checked against the row's per-file
     hashes (as `theme-marketplace-provider.ts fileProblem`) and the whole against `contentId`.
2. **Validate** (2.6). Compute `contentId` from the bytes; compare to the declared and, for a listing,
   to the catalog's.
3. **Describe**: `{ inspectId, name, description, version, notReviewed:true, author (from GitHub, or
   null for a file), connects[], programs[], automations[], filesRead..., minApp, existing?:{pageId,
   relation:"same-content"|"older"|"newer"|"unrelated"} }`. `connects[]` and `programs[]` come from
   `parseConnections` and are exactly what the existing approval card words
   (`renderer/components/pages/page-connections.tsx`); so the confirm popup and the later approval
   card cannot disagree.
4. A package that needs a newer app -> `c-fail-old`; Add disabled.
5. **c-same:** if `existing` (same `packageId` in some record) the popup asks "update the one you
   have, or add a second copy". Update routes to 3.8; second copy gets slug `-2`.

`add`: move staging into `<personal>/Pages/<id>/` (or a project's `Pages/` when the person opened
Add from a project page; default Personal), write `.share/record.json` and the base copy, write
`starterData` as `data.json` **only if no `data.json` exists**, and create the ticked automation
drafts. **No approval is recorded**: the page's first open shows the existing approval card for its
connections and programs. For `origin != local` the first open also shows the "Not reviewed" chip
once (the label rule is per screen), and `page.md` stays out of the assistant's instructions until
the person presses Allow on a one-line card in the page's chat ("This page came with notes for the
assistant. Allow / Don't use"), stored beside approvals as a `notes` line (this is the architecture's
deferred "someone else's page.md" decision; wording is Destin's to edit last).

**A page inside a Plugin** (`page-parts.ts`): a plugin lists pages as `pages/<slug>/{page.html,
page.json,...}`. After a plugin installs, Pages scans `listInstalledPluginDirs()`
(`claude-code-registry.ts:87`) at app start and on the marketplace change push, finds such folders,
and offers "Add this page to my library". Taking it copies the folder into Personal Pages with
`origin:"catalog"`, `source:{kind:"plugin", pluginId, part}`. Pages **reads** the plugin folder and
never writes to it; no new branch is added to `plugin-installer.ts`. A person who wants only the
page can add the part without enabling the rest (the install record says what was taken). Update
detection for such a page compares the page folder inside the *installed* plugin to the record
(plugin updates arrive through the plugin's own update; Pages then offers the page update through
3.7). The listing UI (the "Part of X" row, the opened row with preview / View / Ask the assistant)
is Pages' component mounted by the marketplace session's detail layout (boundary).

### 3.7 First run of a program

No new mechanism for the gate itself: the existing approval card is the place (1.3), with two
changes:
- For a page with `origin != local`, a `program` line's card shows the warning **with the tick
  inside the yellow box**, wording as drawn: "Nobody has reviewed this program. It can do anything
  you can do on this computer." / "I understand, and I trust where this page came from." **Allow and
  open** stays disabled until ticked. Approval stores `programHash` (program-set hash, 3.5).
- A phone never reaches it: `pages:run-program` stays `desktopOnly`; on a phone the card says the
  program can only be allowed on the computer (existing refusal text, not new).

"Installing or opening a page never runs anything" holds: opening shows the card in place of the
page; the page and its programs do not start until Allow. The listing and the Add popup carry only
the one-line "what it can do" rows (the deck removed the extra warnings).

### 3.8 Update detection and the choices

**Check** (`page-updates.ts`): at app start and then once a day (b9), for each page with a record
whose `source.kind` is `catalog`, `gist` or `plugin`:
- catalog: read the listing's current `contentId` from the catalog row (already fetched hourly with
  `If-None-Match`; no extra request);
- gist: conditional `GET /gists/<id>` (ETag) anonymously, then recompute `contentId` from the bytes
  (never trust a declared id);
- plugin: re-read the installed plugin's page folder.
Result per page: `none | available(contentId) | gone`. `gone` (404/removed) shows nothing new in the
banner; the page keeps working (copies stay theirs). A `file` source is never checked (the deck's
"a file cannot be checked").
Pushed to windows and phones as `pageshare:update-changed` (list of `{pageId, contentId,
changed:boolean}`); the banner and the side-list dot read it. `Later` hides the banner until the
next app open (in memory only), the dot stays; `Keep mine` writes `record.dismissed = contentId`,
which silences exactly that version.

**changed** = `contentId(current files)` != `record.contentId` (computed on demand; canonical
`page.json`; `data.json` excluded). Unchanged -> one button, `Update`. Changed -> the three choices.

Actions (`pageshare:update-apply { pageId, choice }`):
- **Update** (unchanged copy): fetch, validate, stage the new package (as 3.6); history checkpoint
  (3.9); swap files in place (page.html last, as `restore` does); new record + base. Connections or
  program changed -> they are unapproved by fingerprint/program-set hash, so the open page shows the
  approval card again (the deck's "asks first").
- **Replace with the new one:** same as Update on a changed copy; the person's version is in history.
- **Keep mine:** `record.dismissed = newContentId`; no file changes.
- **Update and keep my changes:** `page-merge.ts` (3.8.1).
- **Later:** no state beyond memory.

#### 3.8.1 How "keep my changes" merges, and conflicts

Inputs: `base` (record's pristine package, per computer), `mine` (current page files), `theirs` (the
new package). For each of `page.html`, `page.json`, `page.md` and each program file:
1. `mine == base` -> take `theirs`. `theirs == base` -> keep `mine`. `mine == theirs` -> either.
2. Both changed: three-way text merge with the `diff` package already in `package.json` (v9, `merge`
   from jsdiff). Clean -> take the result. Conflicts -> that file is "needs the assistant".
3. Files only in `theirs` are added; files `theirs` removed but `mine` changed are kept and flagged.
4. **Assistant step** for flagged files: a staged candidate folder
   `<userData>/page-staging/<id>/` plus the three inputs are given to the page's assistant
   (staging-folder job, same machinery as 3.1) with the instruction "carry the person's changes
   (the difference base -> mine) onto theirs". After it returns, deterministic checks run again:
   `page.json` parses; its connections must equal `theirs`' connections **plus any the person's own
   copy already had**; the program set must equal `theirs`' program files (a merge may never edit a
   shared program: programs are always taken from `theirs` when they changed on both sides, with
   the person's program edits listed as "not carried over"). WHY: a merge cannot be a channel for
   widening permissions or smuggling a program change past the tick.
5. **Preview** before anything is written: `pageshare:merge-preview { pageId }` returns the candidate
   as a page document; the host shows it in the same page frame (a hidden folder name that
   `safeSlug` refuses, e.g. `.merge-<id>`, so the store never lists it, and `pages:get` for that
   private id is served only to the window that asked) with **Use this / Back**. Use this =
   history checkpoint, then swap in. **Undo** = the existing Put back (history, 3.9).
6. **Cannot combine cleanly** = any of: assistant reports it cannot, candidate fails checks, missing
   `base` on this computer with `page.html` changed on both sides and no assistant available. The
   popup says so in one sentence and offers **Replace** or **Keep mine** only (deck S-updates).
   No half-merged state is ever written; the live page is untouched until Use this.
7. Missing `base` (another computer): the same two-way path runs with `mine` vs `theirs` only and
   the assistant is told it has no base; the preview and undo still guard. (T-8: whether to sync
   the base.)

### 3.9 History for updates, and ending sharing

**History.** Extend `PageVersions` rather than add a store: `checkpoint(pageId, label, {full:true})`
saves the **whole package file set** (all program files and `page.json` connections included), not
only the four `VERSION_FILES`. Updates use `full:true`; chat requests keep the four-file behaviour
(so existing versions and the 40-version cap are unchanged for them). `restore` of a `full` version
removes files that version did not have (only inside the package file set) and writes the rest.
Per computer as before. Tests in section 8 pin that a program replaced by an update comes back on
Put back.

**Ending sharing: PENDING (Destin's call).** The deck's last question (Q-b-end) offers a row, a red
foot button, or nothing, and his latest saved answer picks "No way to end it here" with an unfinished
note, while the Sharing page drawings and rows b11 / S-e-remove / c-remove-words assume an ending. Not
resolved, so this is a separable piece with nothing else depending on it:
- Data model already carries what it needs: `share.link.gistId` and `share.listing.id`.
- Private: `pageshare:end { pageId }` -> `DELETE /gists/<id>`; clear `share.link`; the confirm
  (`FootConfirm`) says new people cannot open it and that copies stay.
- Public: `pageshare:end` opens a removal PR (`pages/<id>/` deleted) to the registry; CI auto-merges
  it only when the PR author equals the id's recorded owner (3.10); the catalog retires the row on
  its next ingest (existing retire list; one removal is far below the mass-retire guard). Copies
  already added stay and stop getting updates (`gone`).
- A saved file cannot be recalled; the sentence says so.
- If Destin picks "none", the only change is that those two buttons are not drawn; every other flow
  is unaffected.

### 3.10 What the registry repo and Worker must provide, vs what exists

| Need | Exists | To build |
|---|---|---|
| Public store of page packages, one folder per page | Nothing for pages. Themes have `wecoded-themes` (PR in, CI validates, registry JSON regenerated on merge, files pinned by commit, 10 MB limit) | New repo (recommend `itsdestin/wecoded-pages`, themes-shaped) with CI: schema + `contentId` recompute + size + path rules (2.6) + id ownership + reserved/lookalike names + auto-merge for passing PRs authored by the id's owner + `registry/page-registry.json` (`{id, name, description, version, contentId, sourceCommit, author, abilities[], minApp, basedOn?, fileUrls, fileHashes}`). Own repo vs `wecoded-marketplace/pages/` is Destin's/Pages' call per the boundary; creating a repo is a Needs-Destin item |
| One catalog for the marketplace screen | Worker `/catalog`, hourly ingest, 4 sources (`scripts/catalog/sources/`), rules 1-4 in `docs/catalog.md` | A fifth source `sources/pages.mjs` emitting rows with the existing row shape (boundary: do not change it): `kind:"page"`, `id`, `contentId`, `displayVersion`, `sourceCommit`, `capabilities[]` (derived from connections: reuses `shell`/`network`/`secret`/`auto` kinds; a program = `shell`), `basedOn`. **Rule 3 corollary applies**: no field that moves on its own (no stars/downloads in the row) |
| Ratings, comments, reports | `worker/src/ratings`, `reports` (ids are strings; marketplace:rate/comment/report channels exist) | Verify they accept a page id (**not verified**: I did not read their id validation) |
| Install counts | `worker/src/installs/routes.ts` | Optional; none needed for the deck |
| Private link storage | Not needed: sharer's own GitHub | None. This is why no Worker route is required for sharing itself |
| Accounts / who is the author | Not in scope (#340) | Author = GitHub login from the PR / gist owner |

The Worker needs **no new route** for sharing as designed. The one hard external dependency is the
registry auto-merge policy (T-1/N-3): the deck says publishing makes the page appear in the
marketplace; a PR that waits for a human does not do that. (`publishTheme` opens a PR; whether
`wecoded-themes` auto-merges could not be checked because that repo is not in this worktree.)

## 4. #217: the walled-off address for untrusted content

### 4.1 What is isolated from what

Today: a page, an HTML file preview and a card thumbnail are `srcDoc` frames inside the app's own
page. Their sandbox gives them an opaque origin (no `allow-same-origin`), so they cannot read the
app's storage or call `window.claude`. What they share with the app: **the same renderer process
neighbourhood, and the app's CSP** (inherited), which is why `script-src` in `app-csp.ts` must stay
`'unsafe-inline' 'unsafe-eval' https:` for the whole app. That is the exposure Q-14 named: a
script that ever ran in the app's own page would face a policy that allows any https script.

Target: **every document from outside the app is loaded from its own origin on a separate
scheme/port, as a cross-origin frame**, still sandboxed (no `allow-same-origin`), still talking to the
host only by `postMessage` with the `e.source` check that already exists. Gains, each independently
true:
1. The frame's CSP is its own, delivered as an HTTP-style header by the wall, not inherited.
2. The app's CSP can then become `script-src 'self'` (no inline, no eval, no https scripts), which
   is the real protection of the app's own screens against injected script. (Office and the app's
   own screens are the only remaining frames/scripts, and Office already has its own origin.)
3. Chromium can put the frame in its own process (site isolation keys on the origin); an
   opaque-origin srcdoc frame is not guaranteed that.
4. Per-kind response headers: `X-Content-Type-Options: nosniff`, `Cross-Origin-Resource-Policy:
   same-origin`, `Referrer-Policy: no-referrer`, a `Permissions-Policy` denying camera, microphone,
   geolocation, clipboard-read, USB, serial, payment.
5. The navigation guards (`page-frame-guard.ts`, `preview-frame-guard.ts`) get a stable thing to
   match (the wall scheme) instead of `about:srcdoc`.

What does **not** change: the page bridge (`youcoded.fetch`, `startSession`, `files`, `program`,
sockets) is `postMessage` to the host, which forwards to main with all the approvals. A walled page
still has no network of its own (`connect-src 'none'`), no storage (opaque origin), no popups
(existing `open` handling in `shared/page-open-rule.ts`).

### 4.2 The wall (general, not page-only)

`main/wall/` (new), a registry of **documents the app serves to untrusted frames**:

```
openWall({ kind, document, ownerKey }) -> { token, url }
closeWall(token)
kinds: "page" | "html-preview" | "thumbnail" | "app" (later)   // each kind = one policy row
policy[kind] = { csp(connections?) , sandbox, headers, maxBytes, maxLive, ttl, bridge: "page"|"none" }
```

- `token` is 128 random bits; the registry maps `token -> { bytes, contentType, policy, ownerKey,
  expires }`. A request without a live token is 404 with the same headers. Documents are immutable
  per token; a theme change is a `postMessage` as today (the page's frame already never reloads for
  a theme change).
- Who builds the bytes: **still the renderer** (`prepareHostedDocument` needs the live theme CSS,
  kit and data), which sends them to main in `wall:open` and gets back the URL; `PageHost.tsx`
  changes `srcDoc={load.doc}` to `src={wallUrl}` and keeps `sandbox="allow-scripts allow-forms"`,
  `name`, and the message handler. `HtmlView.tsx` and `ArtifactThumbnail.tsx` do the same with kind
  `html-preview` / `thumbnail`. The kind's CSP comes from main (the wall), so a renderer cannot ask
  for a looser one; `pageCsp(connections)` moves into a shared function the wall calls and the
  renderer no longer sets by meta (it keeps the meta too as a second layer).
- Caps: document 8 MB (`page.html` limit 5 MB + data 1 MB + theme/kit), 32 live per window, 5 minute
  TTL until first request then bound to the frame's lifetime; closed when the frame unmounts, the
  window navigates, crashes or is destroyed, or the phone drops (reusing `page-owner.ts`'s owner
  rules, so the same cleanup path as sockets and videos).

Transports (one registry, three ways to serve it):

| Where | How the wall is reached | Notes |
|---|---|---|
| Desktop window | Electron custom scheme `ycwall:` registered next to `office:` in `main.ts:454` (`{standard, secure, supportFetchAPI}`, no `bypassCSP`), host = token, so each document is its own origin, like Office | `protocol.handle('ycwall', ...)` mirrors `office-protocol.ts` (same header discipline, same confined lookups, a 404 for everything not a live token). `ycwall-frame-guard.ts` generalises `office-frame-guard.ts`/`page-frame-guard.ts` (a frame that loaded `ycwall:` may only go to `ycwall:` itself or `about:blank`). The app CSP gains `frame-src ycwall:` |
| Remote browser (a phone's browser, a second computer) | A second listener in `remote-server.ts` on the next port (bound to the same address), serving `/<token>` from the same registry. A different port is a different origin | The URL returned to a remote door carries that host:port. The page document is a capability URL (token), so no cookie/auth is involved, which is also why cross-origin works. If the second port is unreachable (firewall) the page shows an error; **there is no fallback to srcdoc** (a silent downgrade would remove the wall). Open question T-4 |
| Android app (the in-app WebView) | The headless backend (`main/headless/`) opens the same listener on `127.0.0.1:<random>`; the WebView already allows plain http only to loopback/Tailscale (`WebViewUrlRouter.kt`, `AppWebView.kt` mixed-content note) | No new Kotlin file expected; `frame-src` gets the loopback origin. **Not verified on a phone** (the repo's own rule: pins are phone tests) |

The listener on loopback/remote binds the registry only; it has no static files, no directory
listing, no other routes. On the http transports different tokens share one origin; each frame is
still sandboxed with an opaque origin, so one wall document cannot read another (this is the same
isolation the pages have today; the scheme transport on desktop gives the stronger per-document
origin).

### 4.3 What a walled document can and cannot reach

Can: draw itself; run its own inline script; `postMessage` to the host; receive host messages;
(page kind) call only what its approved connections allow, through the host. Cannot: read or write
the app's storage, call `window.claude` or the IPC bridge, reach the Worker or any network
(`connect-src 'none'`, `webrtc 'block'`, dns-prefetch off), navigate itself or its parents (guard),
open windows without the existing rule, read another document's wall URL (token unguessable and
never placed in anything the document can read), load another page's data, use camera/mic/geolocation.

### 4.4 How it generalises

Any future "show someone else's web content in YouCoded" (the marketplace's full open-source apps in
a panel, a rendered document from a chat, a theme preview that runs script) adds a `kind` row to the
policy table and, if it needs a bridge, a bridge name. It never adds a new way to serve or a new
CSP code path. Kinds with their own native protocol today (Office) keep it; they are not folded in.

### 4.5 Migration and risks

- The deck's b7 says pages and file previews move; Q-14's card text says phone users' saved look
  settings need copying. That worry applies to moving the **main page's** origin (Android already did
  that in audit A2, with `LegacyStorageMigration.kt`). Here the main page does not move, so **no
  settings copy is needed** (state this to Destin: the card's caveat is obsolete).
- Tightening the app CSP (`script-src 'self'`) is the **last** step and a separate commit: it breaks
  anything still relying on inheritance. A test fails if any `srcDoc=` remains in `renderer/`
  outside `dev/`.
- Everything that renders HTML in a frame is re-tested (pages, previews, thumbnails, Tailwind/React
  CDN previews that need eval: they keep their own kind CSP, now delivered by header, so they still
  work).
- Performance: one extra IPC per open and a custom-protocol round trip; thumbnails open many frames,
  so `thumbnail` is a lighter kind (no bridge, short TTL) and shares the cap logic.

## 5. Android and remote web parity

- **The flows run on the computer** (or in the phone's own headless backend on the Android app).
  The UI is the shared React UI, so every drawn screen exists on both; the deck drew phone layouts
  (listing one column, banner wraps, Add popup rows).
- **Paired phone to a computer:** Share, Add, Update and the popups work through the same channels.
  Programs stay refused (`desktopOnly`). Publishing from a phone uses the **computer's** GitHub
  sign-in (a phone already can start the GitHub connect and publish a theme, same pattern).
  `pageshare:save-file` reaches the phone as a download (existing token download). Importing a file
  from a phone's browser uploads bytes over the socket (50 MB cap, above our 20 MB).
- **Android app (own backend):** GitHub device flow already works there. Gist publishing and link
  import need only network. File **Open**: `<input type=file>` already exists in `AppWebView`; file
  **Save**: not found as a phone call (the backend has no save dialog on Android; Android files
  (#203) are explicitly not built, per the architecture follow-ups), so on Android "Save as a file" is
  recommended to ship as "Copy link" only, with the file route hidden until #203 or a share-sheet
  call is built (open question T-12; "we aren't finishing Android" is Destin's own 2026-10-24 line).
- **The wall on each platform** is in 4.2. It is the largest phone risk and is unverified on a device.
- **Needs a Destin decision, not decided here:** which of the new `pageshare:*` and `wall:*`
  channels a paired phone may call. Facts to decide with: today a phone may call all other pages
  channels except programs, folder picking and Plaid, may publish a theme, and may start GitHub
  sign-in. Recommendation only (section 9.1 item 4): open all `pageshare:*` (publish, add and
  update run on the computer under its own approvals) and `wall:open/close` (without it a phone's
  pages cannot show at all).

## 6. Security and privacy threats, and the mitigation for each

| # | Threat | Mitigation |
|---|---|---|
| T1 | **Malicious page** (script in `page.html`) | Opaque-origin sandbox + the wall's own origin and header CSP; `connect-src 'none'`; everything outward goes through approvals; navigation guard; no `allow-same-origin`; the `Not reviewed` chip; connections shown as the same "what it can do" rows before anything is allowed |
| T2 | **Malicious program in a page** | Never runs at install or open; approval card gates the whole page; tick inside the warning; approval bound to the program **set** hash so a helper cannot change under an approval; refused on paired phones; scrubbed environment for imported pages; existing 120 s/2 MB/4-process limits. Residual risk, stated to the person: an allowed program can do whatever they can on that computer |
| T3 | **Malicious link** (a gist or URL that is not a page, a lookalike host, a redirect) | Strict URL parse to `gist.github.com`/`api.github.com` only; fetch hosts allow-listed; `redirect:'error'`; size caps while streaming; validation before anything touches the library; nothing is written until Add |
| T4 | **Oversized file / decompression bomb** | 20 MB decoded cap counted during inflate; 200-file cap; per-file and per-field caps; chunk cap on gists; a 50 MB socket cap on phone uploads |
| T5 | **Path traversal / zip-slip in an imported file** | The format has no archive entries; every path validated against a positive character set; `path.resolve` containment **and** `realpath` of the parent; written with `O_EXCL` into a fresh staging dir; no symlinks can be created (we write regular files only); program files re-checked with the existing `lstat` rule; `safeSlug` for the folder name |
| T6 | **Token leakage** | Sharing code never sees the GitHub token (`client.api`); anonymous reads for recipients; no token in package, record, errors, logs or the renderer (the `github-client.ts` wall); gist/PR errors pass through the client's coded errors; the secret scanner blocks key shapes before upload; approvals and saved keys are outside the package by construction (2.2) |
| T7 | **Sharer leaks private data** | Allow-list build (not "copy then remove"); `data.json` excluded unless the switch is on, with a plain list of what it holds; scanner for keys, home path, login; the assistant's edits re-validated by code; `device` addresses and `files` choices not carried; versions, chats, pins never packaged |
| T8 | **Impersonation of a listing** | Author comes from GitHub (PR author / gist owner), never from the package; registry CI binds an id to its first author and rejects others' PRs; reserved names (`youcoded`, `official`, bundled ids), ASCII-only ids, NFKC lookalike check on names; the catalog shows author + "Not reviewed"; install checks the catalog's `contentId` against the bytes. Residual: a lookalike *display name* by a different author is allowed and visible as such |
| T9 | **Update smuggles new power** | Connections and programs are re-asked by fingerprint / program-set hash; "keep my changes" merge cannot add connections or edit shared programs (3.8.1); updates are staged and validated before any file changes; history checkpoint first |
| T10 | **Hostile `page.md` / name steering the assistant** | `page.md` withheld from the assistant until Allow; existing framing as "notes, not requests"; name/description flattened (`page-assistant-note.ts`); the preparing/merging assistant runs on a staging folder with no access to the live page or other pages |
| T11 | **Private link forwarded** | Stated plainly on the Share finish: anyone with the link can open it; nothing records who (deck b5). Ending it is the pending piece (3.9) |
| T12 | **Registry takeover / bad CI** | Per-file SHA-256 + pinned `sourceCommit` raw URLs (themes' rule); catalog kill switch `CATALOG_ENABLED=0` falls back to `index.json`; catalog rule 4 refuses mass retire; the registry CI itself is a workflow in a repo only Destin controls |
| T13 | **Wall bypass** (a renderer bug sends a looser CSP / a page opens the wall URL elsewhere) | The CSP and sandbox come from main's per-kind policy, not the renderer; tokens are capabilities bound to an owner and a TTL; no fallback to srcdoc; a source-scan test forbids new `srcDoc=` |
| T14 | **Rate limiting / abuse of anonymous gist reads** | 60/hour unauthenticated: update checks use ETags and one gist per page per day; a rate-limit answer is shown as "couldn't check", never as "no update" |

## 7. Failure states mapped to the deck's rows

Each is an `ErrorState`-style plain message (rule: never invent a cause; recoverable = specific + Try
again; unknown = non-committal + Report bug).

| Deck row | When | Code and behaviour |
|---|---|---|
| `c-nogithub` | Share with no GitHub sign-in | `NO_GITHUB`: popup offers **Save as a file** only and says why. Also on a **gist 401** (`GITHUB_AUTH_ERROR_CODE`, sign-in expired): same screen, "sign in again" |
| `c-fail-publish` | any failure after prepare: PR/gist call fails, CI rejects | `PUBLISH_FAILED`: popup stays open with what went wrong and Try again; the prepared copy (`prepId`) is kept so retry does not start over; nothing half-published: gist created then chunk upload fails -> the gist is deleted in the same call; PR opened then app closes -> next open the popup state is lost but PR/CI outcome is shown from the record's `share.pending` |
| `c-fail-link` | link gone, deleted, private, malformed, or fetch failed | `LINK_GONE` -> "This page is no longer shared" (sharer not named); `LINK_BAD` (not a recognised link) -> "That doesn't look like a shared page link"; `LINK_OFFLINE` -> Try again. Nothing is added |
| `c-fail-old` | `minApp` above this app, or a connection kind it does not know | `NEEDS_NEWER_APP` message before Add, **Add disabled**, button to update the app (existing update flow) |
| `c-same` | the package `id` matches a page in the library | popup asks: update the one you have (-> 3.8), or add a second copy (`-2`) |
| `c-size` | decoded size over 20 MB | `TOO_BIG`: Share popup lists the large files by name and size before refusing; Import says the file is larger than a page can be. Gist chunking keeps the private link able to carry the full 20 MB |
| `c-remove-words` | Stop sharing / Remove from marketplace | (pending, 3.9) `FootConfirm`, one sentence: other people's copies stay |
| `c-own` | Create your own on a listing | copies into a new id with `basedOn`; no `source` so it never receives the original's updates unless the person asks (a later "Pull in updates" would reuse 3.8; not in the deck) |
| `c-auto` | page has suggested automations | listed switched off in the Add popup; only ticked ones become drafts, still disabled |
| `c-default-tick` / `c-default-who` | defaults | `includeEntries=false`; "Who can get this?" preselects Everyone |
| `c-later` | Later pressed | in-memory hide, dot stays |
| `c-phone-*` | layouts | UI only |
| (S-updates notice) | merge cannot combine | `MERGE_UNCLEAN`: says so, offers Replace / Keep mine; old version in history either way |
| (S-programs) | program on a phone | existing refusal |
| scanner hit | a key shape / home path in a file | `SECRET_FOUND`: names the file and line; no "share anyway" |
| rate-limited | gist/API 403 with rate headers | `RATE_LIMITED`: "Couldn't check right now", never "no update" |

## 8. Build order: small tasks, each independently testable

Each task is its own commit on `session/90-pages-finish`; tests are written first. Test files are
under `youcoded/desktop/tests/` unless noted. `bash scripts/verify.sh` after each.

1. **Content id** (`main/content-id.ts` + `.mjs` twin + shared fixture). Tests: golden vector; order
   independence; CRLF vs LF differ; `data.json` and dot-files excluded; Unicode paths refused.
2. **Package format** (`pages/sharing/package-format.ts`). Tests: round trip; every refusal in 2.6
   (path traversal list, symlink-like names, Windows reserved, case twins, over-cap while inflating a
   crafted bomb, `contentId` mismatch, program not in files, connection loss); canonical `page.json`
   (`updatedAt` ignored, key order).
3. **Prepare copy** (`prepare-copy.ts`). Tests: allow-list only (a `.env`, `.share/`, an unlisted file
   never appear); `data.json` excluded and summarised; scanner blocks the key shapes from
   `dev-tools.ts` and a home path; assistant-edited staging that adds a file or a key is rejected;
   size breakdown.
4. **Share record and version counter** (`share-record.ts`). Tests: same content -> same number;
   change -> +1; revert -> old number; record survives sync conflict copies; no absolute paths.
5. **Gist carrier** with a fake `GithubClient`. Tests: chunking at 8 MiB, update in place, stale
   chunk removal, failure mid-upload deletes the gist, 401 -> `NO_GITHUB`, token never in errors
   (extends the pattern in the github-client tests).
6. **Registry carrier** (reuses `forkPublish`, fake). Tests: file layout, PR polling states, rejected
   PR message, private link kept until listing confirmed.
7. **Inspect + validate for link / file / listing** (`page-install.ts`, part 1). Tests: strict URL
   parse table (lookalike hosts, `@`, userinfo, redirects), host allow-list, 404 -> `LINK_GONE`,
   per-file hash mismatch, `minApp`, `c-same` detection.
8. **Add** (staging -> library). Tests: atomic (a failure leaves no folder), `starterData` only if no
   `data.json`, automation drafts disabled and only ticked ones, slug collision `-2`, no approvals
   recorded, `page.md` withheld flag.
9. **Program set hash and scrubbed env** (`page-program.ts`, `pages-store.ts`). Tests: changing only
   a helper un-approves; own pages unchanged (no re-ask); imported program's env lacks a planted
   secret variable; approval card tick (`renderer`, `PageApproval` test).
10. **Update check** (`page-updates.ts`). Tests: catalog/gist/plugin sources, ETag 304, `gone`,
    rate-limited, `dismissed`, Later in memory, file source never checked, daily schedule with a fake
    clock.
11. **History `full` checkpoints** (`page-versions.ts`). Tests: program file replaced by an update
    returns on Put back; chat checkpoints unchanged; cap respected.
12. **Update apply: Update / Replace / Keep mine** (+ banner/popup wiring, the drawn
    `UpdateBannerR2`). Tests: new connection un-approves; atomic swap order (page.html last).
13. **Merge** (`page-merge.ts`). Tests: the file-by-file rules, clean three-way, conflicting hunks go
    to the (fake) assistant, connection widening rejected, shared program never edited, preview
    never writes, `Use this` writes after a checkpoint, missing-base path, unclean -> only Replace/Keep.
14. **Pages in a Plugin** (`page-parts.ts`). Tests: discovery in a fake plugin dir; add copies, never
    writes to the plugin dir (a read-only fixture); update through the plugin.
15. **`pageshare:*` channels + `backend-contract.ts` rows + shims**. Tests: `ipc-channels.test.ts`,
    `channel-table-complete.test.ts`, `remote-channel-parity.test.ts`; the phone policy pinned in
    `phone-open-set.test.ts` + fixture **after Destin decides**; owner binding of `prepId`.
16. **The Share popup, Sharing row, Add popup, Import, listing, banner** wired to the channels
    (replacing the workbench-only hooks). Tests: the screens (`shoot` names already exist under
    `pages/library/share`), journeys, `PagesView.test.tsx`; no `workbenchPagesSharing` branch left in
    production paths.
17. **Wall registry and `ycwall:` protocol** (`main/wall/`). Tests: token capability (404 otherwise),
    headers per kind, TTL/owner close, cap, `realpath`-free (no file reads at all), scheme frame guard.
18. **Move PageHost to the wall**, then **HtmlView and ArtifactThumbnail**. Tests: page bridge still
    answers only `e.source`; theme change by message; page-frame-guard parity; the existing
    `page-theme.test.ts` / `PagesView.test.tsx` still pass; a scan test forbids `srcDoc=`.
19. **Remote and Android transports** for the wall. Tests: second-port listener serves only tokens;
    a manual phone check (marked unverified until run).
20. **Tighten the app CSP** to `script-src 'self'` (own commit). Tests: `buildAppCsp` snapshot; every
    frame kind still renders in the workbench boot check.
21. **Registry repo CI + catalog source** (`wecoded-marketplace/scripts/catalog/sources/pages.mjs`,
    CI workflow in the new repo): row-shape test, rule-3 drift test (no moving fields), content-id
    twin vector, id ownership, mass-retire guard.
22. **Assistant skill part**: the page-builder skill (`wecoded-pages-plugin`, bundled; ships with the
    app) gets a "preparing a page to share" reference and the `suggestedAutomations` / `dataLabels`
    conventions. Test: the plugin's own reference checks.
23. **Ending sharing** (PENDING; ship only after Destin answers): `pageshare:end`, gist delete, removal
    PR, copies-stay wording. Independently droppable.
24. **Two-install proof** (the deck's check): one dev instance publishes privately and publicly, a
    second adds, runs a program with the tick, gets an update, keeps changes; pictures of each step.
    Android practice-copy run if the SDK is present that day (`ls $HOME/.android-sdk/platform-tools
    /usr/lib/jvm`), otherwise reported as not run.

Order rationale: 1-8 give a complete private/file round trip with no UI; 9-14 are updates; 15-16
connect the drawn screens; 17-20 are #217 and can proceed in parallel with 9-14 by a second person
because they share only the document builder; 21-22 are in other repos; 23 is optional.

## 9. Decisions needed from Destin, and open technical questions

### 9.1 Needs Destin (money, privacy, deletion, external accounts/repos, or visible behaviour the deck does not settle)

1. **Create the pages registry repo** (`itsdestin/wecoded-pages`, public) and give its CI permission
   to auto-merge passing page PRs. External repo creation; and the policy "anyone can publish, listed
   without a human" is exactly what "Not reviewed" implies, but it is his to confirm. Alternative: a
   `pages/` folder in `wecoded-marketplace`. (Boundary says it is Pages' call; repo creation is his.)
2. **Ending sharing** (the pending piece): the row, the red button, or nothing. His saved answer
   picked "nothing" with an unfinished note. Consequence of "nothing": a private link stays live
   until the sharer deletes the gist on GitHub; a marketplace page stays listed.
3. **Private links are unlisted, not private.** Anyone holding or guessing the URL can read the
   page; GitHub's own description of secret gists. The deck says "anyone holding the link". Confirm
   he accepts that this is also true if the sharer's GitHub account is later closed (the link dies
   with it).
4. **Phone access** to the new channels (section 5): which `pageshare:*` / `wall:*` a paired phone
   may call. Recommendation: all `pageshare:*` and `wall:open/close`, because they run on the
   computer under its own approvals and without `wall:open` a phone's pages cannot show.
5. **Imported pages' notes for the assistant** are held back until "Allow / Don't use" (the
   architecture's deferred decision). The deck lists the approval but never drew it. Visible: a one-line
   card in the page's chat. Wording and placement need a drawing or his OK.
6. **Android file save** (T-12): ship Android without "Save as a file" (link only) until Android files
   (#203) exist? He said "we aren't finishing Android" (2026-10-24) but also wants phone/computer parity.
7. **Imported-page programs get a trimmed environment** (T-9): invisible unless a program expects a
   variable from the app's start-up. Offered as a safety default; his call if he wants none.
8. **Moving from a private link to the marketplace.** The deck says people who added a page from the
   old link get updates from the listing afterwards. That works only if the app recognises the two as
   the same page, which it does by the package id (no accounts needed). Confirm that is enough: a
   different person publishing the same id first would not be recognised as the same author.

### 9.2 Open technical questions (recommendation for each)

- **T-1 Registry auto-merge** (can a CI bot validate and merge a PR from a fork it does not trust?).
  Recommend a `pull_request_target` workflow that only reads the PR's package (never runs it),
  validates, then merges. Verify before building 21.
- **T-2 Package file extension and name.** Recommend `.page` is too generic; use `.youcoded-page`
  (`money-v3.youcoded-page`). Registered with the OS only if deep links are ever added.
- **T-3 Gist chunk size and the 20 MB cap.** Recommend 8 MiB chunks of base64 (so <=~6 MB of gzip
  each). The deck's single 20 MB number is on the decoded size; the encoded form is smaller after
  gzip for text but not for images. Verify a 20 MB private share end to end once before release.
- **T-4 Remote second port.** Recommend `remote port + 1`, same bind address; document it in the
  remote-access settings text; error (never srcdoc) when unreachable. Verify Tailscale ACL behaviour.
- **T-5 Where the document is built.** Recommend keeping `prepareHostedDocument` in the renderer
  (needs the live theme) and sending bytes to the wall; the alternative (build in main) duplicates the
  theme code. Cost: one extra IPC with up to 8 MB.
- **T-6 `contentId` of a plugin-carried page.** Recommend identical to a standalone page (same file
  set), so "Part of X" and a standalone listing of the same page match.
- **T-7 Data summary wording** ("Your 14 bills and 3 accounts"). Recommend deterministic counts from
  top-level keys plus optional `dataLabels` from `page.md` front matter written by the page-builder
  skill; fall back to the key name humanised.
- **T-8 Sync the merge base?** Recommend no (per computer); a missing base degrades to the two-way
  assistant path, which still previews and undoes.
- **T-9 Program environment** (see 9.1.7). Recommend scrub for imported pages only.
- **T-10 Fork behaviour:** "Create your own" gets `basedOn`, no `source`. Recommend a later
  "Pull in updates from the original" reuse 3.8; not in this build.
- **T-11 Update check cost:** one anonymous gist request per page per day, ETag-conditional. Recommend
  also a manual "Check for updates" in Page settings. Verify the 60/hour limit with many pages.
- **T-12 Android Save-as-file** (see 9.1.6). Recommend hide the file buttons on the Android app.
- **T-13 Ratings/comments/reports on page ids** not verified in the Worker. Recommend reading
  `worker/src/ratings/routes.ts` id validation before task 21; add `kind:"page"` only if it refuses.
- **T-14 `origin` values.** The boundary fixes `catalog | builtin | local`; this design needs
  `link`/`file` to be distinguishable for the update check. Recommend `origin:"local"` plus
  `source.kind` (above), so the marketplace session's reader needs no change. Confirm with that session.
- **T-15 Theme gating of the walled page:** nothing in the wall depends on the theme, but
  `prepareHostedDocument` embeds theme CSS; a theme with a very large wallpaper data URL could push the
  document over 8 MB. Recommend measuring the largest bundled theme before fixing the cap.

## 10. Where the deck, the boundary document and the code disagree

1. **Approvals keyed to `contentId` (boundary) vs the code.** The code keys approvals to the
   connection fingerprint and the program file hash, and deliberately ignores `page.html` changes
   (`codeChanged` is only a quiet flag; Frontier Lab rebuilds weekly). Keying to `contentId` would
   ask again on every page edit. Recommendation: keep the code's rule; it already gives "an update
   that adds a connection or program asks again". Update the boundary text.
2. **"Your old version stays in the page's history" (deck b10, S-updates) vs `page-versions.ts`.** It
   stores four files only (no programs), 40 per page, per computer. Fixed by 3.9 (`full` checkpoints).
3. **One 20 MB cap (deck c-size) vs GitHub gists.** The Gists API serves 1 MB inline and 10 MB per
   file by `raw_url`; larger needs a git clone. Fixed by chunking (3.3).
4. **A program's approval covers one file (code) vs "asks again if the program changes" (deck).** A
   helper file the program imports is not covered. Fixed by the program-set hash (3.5).
5. **"The first time a page's program would run" (deck b8) vs the code**, which shows the approval
   card when the page is **opened**, before anything of the page runs. Equivalent in practice for a
   page's first open; differs for a page whose program is only called later. Recommendation: keep
   the card at open (one gate, fewer surprises) and say so in the deck's after-walkthrough.
6. **"Stop sharing deletes the private copy on your GitHub" (deck b11) vs Q-b-end** whose latest
   answer is "no way to end it here". b11 is therefore not final (3.9, pending).
7. **"Publishing makes it appear in the marketplace" (deck b4) vs the only publisher in the code**,
   which opens a pull request and stops (`github-fork-publish.ts`). Needs the registry auto-merge in
   3.10 or the popup cannot honestly say "In the marketplace".
8. **#217 card text ("phone users' saved look settings would need copying across")** describes
   moving the main page. This design leaves the main page where it is, so that caveat does not apply.
9. **A deep link is not found.** `main/skill-share.ts` defines `youcoded://` links but nothing
   registers the protocol on desktop or Android, so a shared link is pasted, not clicked.
10. **`page.md` reaches the assistant with no Allow** today; the architecture and boundary both say it
    must for someone else's page.
