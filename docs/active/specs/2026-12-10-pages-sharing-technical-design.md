---
status: draft
date: 2026-12-10
related: docs/active/design/2026-10-24-pages-finish/pages-sharing.questions.json (the approved deck; answers in pages-sharing.questions.answers.json); docs/active/specs/2026-12-04-pages-sharing-marketplace-boundary.md; docs/active/specs/2026-10-24-pages-finish-architecture.md (technical note 8, step 6); cards #90 (step 6) and #217; branch session/90-pages-finish
---

# Pages sharing (step 6) and the walled-off address (#217): technical design

Design only. Nothing here is built. **Revised 2026-12-11 for Destin's plan answers** (section "Decided by Destin, 2026-12-11" below: no
in-app way to end sharing; public pages live in a `pages/` folder of the existing marketplace repo,
no new repo; private-link line; phones allowed everything except programs). **Revised 2026-12-10 after independent review round 1**
(`docs/active/reviews/2026-12-10-pages-sharing-design-review-1.md`); the last section answers each of
its 25 findings. Paths are under `youcoded/desktop/src/` unless they start with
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
(item #340). 20 MB cap. **There is no in-app way to end sharing** (decided 2026-12-11): a link stays until deleted on GitHub by hand, a listing until removed from the repo by hand.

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
- Navigation guards for srcdoc frames: `main/pages/page-frame-guard.ts`, `main/preview-frame-guard.ts`.
- Android's own page already moved off `file://` to `https://appassets.androidplatform.net`
  (`AppWebView.kt`, audit A2; `LegacyStorageMigration.kt`). The remote browser is served by
  `remote-server.ts` (static `renderer/` over HTTP, WebSocket on the same port, `maxPayload` 50 MB,
  token downloads in `remote-download.ts`).

## 2. The package format

### 2.1 What a package is

One file, `<id>.page` (extension: open question T-2), the same bytes whatever carries it (a gist, a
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
| Exactly: `page.html`, `page.json` (canonical form, see below), `page.md`, and the files named in `page.json.programFiles` (section 2.2a) | `data.json` (its contents only as `starterData`, only with "Your entries" on) |
| `suggestedAutomations` (an array inside `page.json`; section 3.5) | Saved keys and sign-ins: they live in `SecretsStore` and `page-connections.json`, which are never in the folder |
| | Approvals, remembered files, folder choices, open-site lists (`page-connections.json`), page chats, versions, pins, bank links (`plaid-items.json`) |
| | Anything under `.share/`, `.page/`, `.youcoded/`, `.git/`, dot-files, `node_modules/` |
| | A `files` connection's chosen folder or remembered files (paths stay on the computer; only the connection line travels) |
| | A `device` connection's **address**: always dropped, never carried (even a "suggestion" in the manifest may be the person's own home address). The receiver types theirs; `shared/page-device-address.ts` already restricts it to home/Tailscale. Test: a package built from a page with a device address has none |
| | Anything else in the folder. The Share popup lists it as "Not included" so a missing helper is visible, not silent |

The allow-list is positive: the package builder reads **only** the named files plus the program set.
It never "copies the folder and removes things". A content scanner then runs on **every file and on
`starterData`** and sorts hits in two tiers:
- **Blocked** (no "share anyway"): token/key shapes, `Authorization:` literals, URLs with
  `?token=`/`api_key=`/signed query strings.
- **Asked and listed** (the person may keep or let the assistant fix): the sharer's home path or OS
  user name in any spelling (`/Users/sam`, `C:\Users\Sam`, `/home/sam`), the sharer's GitHub login,
  email addresses, long digit runs (phone/account numbers), private-network addresses (192.168.x,
  10.x, 100.x tailnet), and, in `starterData`, any key whose values look like those.
**Review finding 5:** the key-shape regexes are file-private constants in `main/dev-tools.ts:18,19,24`
(only `redactLog` is exported), so "reused" was wrong. Move them into one small module
`main/secret-shapes.ts` exporting `findSecretShapes(text)`; `redactLog` and the scanner both call it;
a test pins that both see the same shapes.

### 2.2a The file set, and who decides it

Imports cannot be discovered in general (`.sh`, `.py`, dynamic `import()`), so the set is **declared,
not inferred**: `page.json.programFiles: string[]` lists every program entry and helper the page
needs. It is written by the assistant in the prepare step (and by the page-builder skill for new
pages) and **checked by code**: each listed file exists in the page folder, is a plain file (`lstat`,
no links), has an allowed extension, is within the size cap, and every `program` connection's `file`
is in the list. The package contains exactly `page.html`, `page.json`, `page.md` and `programFiles`.
Everything else is "Not included" in the popup. For a page installed from a package the same list is
the **program set** that approval hashes (3.5). Adding a helper file later is a change to
`programFiles` and therefore to `page.json`, so it counts as a change (3.8) and is visible.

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
  **unmodified** (no newline normalisation; the marketplace repo must carry a `.gitattributes`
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
     foreign?: boolean,                                             // a "Create your own" copy whose code is still a stranger's (review 1 #2)
     dismissed?: contentId,                                         // "Keep mine" for that version
     pending?: { contentId, checkpointAt },                         // an update swap in progress (3.9)
     share?: { version, lastContentId, mode:"link"|"public",        // what THIS person published
               link?:{gistId, url}, listing?:{id, url, sourceCommit} } }
   ```
   `origin` uses the boundary's `catalog | builtin | local` plus `link`/`file` for the two private
   carriers (the boundary left the set open; the marketplace adopts `catalog|builtin|local`, so
   `link` and `file` are stored as `origin:"local"` with `source.kind` saying how, if the
   marketplace session objects; see Open question T-14).

   **Race with sync (review 13):** the record syncs but the files may arrive in another order. Rules:
   the record is written **last** in every swap; "unchanged" means files hash to `record.contentId`
   **or** to `record.pending.contentId`; a sync conflict copy of `record.json` is resolved by taking
   the one whose `contentId` matches the files on disk, and if neither does the `contentId` is
   re-derived from the files rather than guessed, **keeping everything else that matters** (review 1 #6):
   `origin`/`source`/`basedOn`/`foreign` of the most restrictive copy (a stranger's page never becomes
   "mine" because two computers disagreed), and the sharer's `share` (link, listing, the larger version,
   merged `history`). Only a copy that was read as a valid record is ever deleted, and a lone valid copy
   is written as `record.json` first. **Trust is read by `pageTrust`:** a record that exists but cannot be
   read, or a `.share` folder with no record, counts as a stranger's; only "no `.share` folder" is the
   person's own. A merge or update
   started while files and record disagree waits until they agree (the banner says "Syncing...").
2. **`<userData>/page-bases/<sha1(pageId)[:20]>/`**: the pristine received package, per computer.
   Needed to tell "your copy changed" (current files vs `contentId`, needs no base) and to merge
   (needs the base). WHY per computer: keeping a second 20 MB copy inside a synced folder would
   double sync traffic; WHY it still works on a second computer: "changed?" compares `contentId`,
   and a missing base degrades merge to the two-way assistant path (3.7), never to a wrong answer.
   Pages never write under `~/.youcoded/marketplace/` (boundary).

### 2.5 Ids

- Package `id` = slug of the name plus a short random suffix at the first Share (`money-3f9a2c`),
  stored in the record. **Always suffixed, including in the marketplace** (review simplification 5:
  no bare-slug-first, which would let anyone squat `money` or `gmail`). The display name stays human.
  It is also the folder slug on install (fits `safeSlug`, <= 64). "Never reused": the registry
  checks the id is not already a folder in `pages/`.
- "Create your own" copies to a new id (`<slug>-2`, then a fresh suffix) and writes `basedOn`.

### 2.6 Validation on receipt (the same code for every carrier)

Refuse, with the codes of section 7: unknown `format`/`formatVersion`; `minApp` above this app;
more than 200 files **(checked before allocating)**; any path that is not in the safe set (ASCII
only, absolute, `..`, backslash, drive letter, NUL, empty segment, a segment ending in `.` or space
(Windows trims them so `page.html.` would collide), more than 120 characters, Windows reserved
names, a segment starting with `.`, two paths equal ignoring case); an inflated JSON text over
28 MB (base64 makes 20 MB of bytes about 27 MB) **counted while inflating**; `starterData` deeper
than 20 levels or over 1 MB (`MAX_PAGE_DATA_BYTES`) before it is parsed into objects; a `program` connection whose `file` is not in `files`; a file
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
`page-updates.ts`, `page-update-chat.ts`, `page-parts.ts` (pages inside a Plugin). Renderer: the drawn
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
   in `page.md` front matter may rename them (Open question T-7). Because the counts name only
   top-level keys, the switch text also says "may include names, amounts and notes" (review 9), and
   the scanner (2.2) reads nested strings of `starterData` when the switch is on.
   `suggestedAutomations` are written **fresh** by the prepare step, never copied from `jobs.json`
   (a sharer's real jobs may carry paths and names).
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
3. `carrier-registry.ts` calls `forkPublish` against **`itsdestin/wecoded-marketplace`** (the
   existing repo, no new repo) with exactly two files: `pages/<id>/package.page` and
   `pages/<id>/meta.json` (`{id, name, description, version, contentId, minApp, owner, basedOn?,
   abilities[]}`; `owner` = the sharer's GitHub login; all derived by the app and **re-derived by
   CI**). **Two code facts to fix first:** `forkPublish` hard-codes `heads/main` and `base:'main'`
   (`github-fork-publish.ts:86,151`) while this repo's default branch is **master**
   (`validate-plugin-pr.yml:37`), so it needs a `baseBranch` argument (themes keep `main`); and the
   skill publisher already calls it against this same repo (`skill-provider.ts:685`), which must be
   checked at the same time. The checker (section 3.10) validates and auto-merges; the app polls the
   PR (`GET /repos/itsdestin/wecoded-marketplace/pulls/<n>`) up to 2 minutes for "merged", then
   shows "In the marketplace".
   Until merged the popup says what is happening; on timeout it says the page is submitted and will
   appear when it is merged (never claims success early; c-fail-publish covers a rejected PR with
   CI's own message).
4. If a private link exists, the record's `share.link` is cleared and the gist is **kept** until the
   listing is confirmed live, then deleted. This is the deck's approved "publishing publicly ends the
   private link" (W-b-asked `public-link`, S-e-retire); it is a side effect of publishing, not a
   control for ending sharing, and it is the **only** place the app deletes a gist. Keeping it until
   the listing exists means people holding the old link are not stranded if the PR is rejected. Copies already
   added from the old link keep their copy; their update source becomes the listing (3.6 reads
   `basedOn`/`packageId`; the registry id equals the package id).
5. Result `{ ok:true, mode:"public", listingUrl, version, contentId }`.

Entries: `includeEntries` adds `starterData` to the package (size-counted and scanned). Default false (c-default-tick).

**Publish an update to a public page** ("Publish changes", drawn as `s-set-pub`): the same prepare
step, then `forkPublish` with `pages/<id>/` already existing, so the PR **modifies** that folder
(its `meta.json` gets the new `contentId`/`version`). The popup shows "Waiting to appear" until the
PR is merged and the registry's `contentId` equals the one just built; nothing else changes for the
sharer. The version number follows 2.3 (no change in content = "Nothing new to publish"). CI accepts
the PR only if its author equals the `owner` recorded in that id's `meta.json`. Both the first
publish and an update are what spike S1 proves before any screen is wired (section 8). **There is no
removal PR from the app** (3.9).

**Checker safety (review 4, redesigned 2026-12-11):** the exact guard is in 3.10. In one line: it
is a `pull_request_target` workflow that **never checks out or runs anything from the PR**, that acts
only on a PR whose every changed path is `pages/<id>/package.page` or `pages/<id>/meta.json` for one
id, and that can only add or modify, never delete or rename. A PR that fails gets one plain comment
(shown by the app as the c-fail-publish reason). Also stated to the person on the finish screen:
publishing creates a **fork of the marketplace repo under their GitHub account** (what Publish
theme and Publish skill already do).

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
   `https://gist.github.com/<login>/<id>`. All chunks are read through the `raw_url`s of **one
   revision** (they embed the commit); if the sharer updates mid-fetch the check fails and is shown as
   "Try again", not as "damaged" (review 20). **Not found:** a `youcoded://` protocol registration
   (`main/skill-share.ts` encodes/decodes such links but `setAsDefaultProtocolClient` and an Android
   intent filter are both absent), so a link is pasted into Import, never clicked. (Making it
   clickable is a possible later piece; it is not required by the deck.)
5. Save as a file (3.4) is offered beside it and does not need GitHub.

The recipient's confirm popup and the gist URL show the sharer's **GitHub handle** (the gist owner).
The deck never said so. **Decided 2026-12-11:** one plain line on the Share screen under the private
choice: "Anyone with the link can open it. It shows your GitHub name." (wording pass later).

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

### 3.5 The program set, its approval, and suggested automations

- **One hash function for all three places** (review 7): `programApprovalHash(record, dir, programFiles)`
  in `page-program.ts`, used by (a) the listing (`pages-store.ts:140`), (b) `approve`
  (`pages-service.ts:363-371`) and (c) **the run itself** (`pages-service.ts:643-645`). For a page
  with `origin != local` it hashes the **program set** (the `programFiles` of 2.2a, sorted, with their
  paths); for the person's own pages it is today's entry-file hash, so nobody is re-asked on
  upgrade. Test: change **only a helper** and expect the run to refuse and the listing to show it
  unapproved.
- **Enforced in main, not in the card** (review 3). Verified: `pages:approve` is phone-open and
  `PagesService.approve` only refuses typed keys from a remote door (`pages-service.ts:409`); the
  tick is a disabled button in the renderer. New rules in `approve`:
  1. for a page with `origin != local`, a `program` line is recorded only when the call carries
     `acknowledgedPrograms: [connectionId, ...]` naming it; without it main answers
     `{ok:false, reason:'ACK_REQUIRED'}`; the renderer sends the list only after the tick;
  2. when `opts.remote` is true (any phone or remote browser door) a `program` line is refused
     outright (`{ok:false, reason:'PROGRAMS_COMPUTER_ONLY'}`), for every page, own or shared, so the
     deck's "From a paired phone, programs stay refused" is true at the door, not only at run time;
  3. `pages:run-program` re-checks the stored approval and hash at spawn, as today.
  Tests: a table over `door: window | remote` x `origin: local | catalog | link | file` x
  `acknowledgedPrograms present | absent` expecting exactly the outcomes above.
- Imported pages' programs are spawned with a **scrubbed environment** (`PATH`, `HOME`, temp
  folders, locale, `SYSTEMROOT` on Windows) instead of all of `process.env` (one `env` build in
  `page-program.ts`, no new setting). Own pages keep today's behaviour. See Needs Destin item 8.
- **Suggested automations:** `page.json.suggestedAutomations: [{name, instruction, start, permissions}]`
  in the raw shape `draftFromProposal` validates (`shared/propose-automation.ts:131`). On Add, the
  confirm popup lists them (the drawn `s-confirm` shows only connections and programs, so showing
  automations there is an undrawn addition: Needs Destin item 9); each ticked one becomes a draft
  with `enabled:false` through the chat-proposal code path, linked to the new page. Nothing reaches
  `jobs.json` unticked.

### 3.6 Import (link or file), the Add popup, and install from the marketplace

Entry points (all drawn): **Add a page** -> Create (today's flow) / Browse the marketplace (opens the
marketplace screen on pages, mounting the page listing) / Import a shared page (one box: link, or a
dropped/opened file).

Common backend: `pageshare:inspect { source }` then `pageshare:add { inspectId, ... }`.
`source` is `{ link }`, `{ fileToken }`, `{ bytes }` (a phone's upload) or `{ listingId }`.
**No request ever carries a file path** (review 8): on the computer the Open dialog runs in main and
returns an opaque `fileToken`; a phone sends bytes through its own channel (`pageshare:upload`,
which returns a token too). Otherwise a crafted call from a phone could make the computer read and
describe any file. `save-file` likewise only writes to a path chosen by main's own Save dialog.
Nothing is written to the library until `add`.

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

**Create your own** (`c-own`, review 16): `pageshare:add { inspectId, as:'own' }` runs the same
inspect and validation, writes the copy under a new id (`<slug>-<suffix>`), records
`basedOn {id, version, contentId}`, and **no `source`**, so it never receives the original's updates
(the deck: "no longer gets the original's updates unless you ask"). The listing and Page settings show
"Originally forked from: X" from `basedOn`. **Safety provenance (review 1 #2, owner decision 2026-12-11):**
the copy is `origin:"local"` (it is the person's page to publish, `basedOn` makes it publishable) but
carries `foreign:true`, so for everything safety-related it is still the stranger's code: a program line
needs the acknowledgement tick, the program-**set** hash is used (a changed helper is noticed), the
program runs with the scrubbed environment, and `page.md` is `notes:'withheld'`. The first program
approval that is recorded (`approve` with a waiting program line) sets `foreign:false`; the program-set
hash stays because `basedOn` is lineage, so no approval is invalidated by clearing it.

**A page inside a Plugin** (`page-parts.ts`): a plugin lists pages as `pages/<slug>/{page.html,
page.json,...}`. The folder is **not copied raw**: it goes through the same `package-format` builder
(allow-list, `lstat` refuses links, caps, `programFiles` check; review 15), so one code path
validates every carrier and `contentId` equals a standalone page's (T-6). After a plugin installs, Pages scans `listInstalledPluginDirs()`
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

The existing approval card is the place (1.3); the **enforcement is in main** (3.5), the card only
collects the acknowledgement. For a page with `origin != local` a `program` line's card shows the
warning with the tick inside the yellow box, wording as drawn ("Nobody has reviewed this program. It
can do anything you can do on this computer." / "I understand, and I trust where this page came
from."); **Allow and open** stays disabled until ticked, and the renderer then calls `pages:approve`
with `acknowledgedPrograms`. A phone cannot allow a program at all (3.5 rule 2); its card says to
open the page on the computer. "Installing or opening a page never runs anything" holds: the card
shows in place of the page. The deck's b8 says "the first time a page's program would run"; the
existing gate is the first **open** (section 10, item 5; Needs Destin item 10).

### 3.8 Update detection and the choices

**Check** (`page-updates.ts`): at app start and then once a day (b9), for each page with a record
whose `source.kind` is `catalog` or `gist` (review simplification 8: a plugin's pages are **not**
polled; a plugin update arrives through the plugin's own flow and triggers one re-scan of that
plugin's pages):
- catalog: read the listing's current `contentId` from the catalog row (already fetched hourly with
  `If-None-Match`; no extra request);
- gist: conditional `GET /gists/<id>` (ETag) anonymously, then recompute `contentId` from the bytes
  (never trust a declared id). Checks are **staggered** (one gist every few seconds) and stop at the
  first 403/rate answer until the next day (60 per hour is per network, not per person; review 20).
Result per page: `none | available(contentId) | gone`. `gone` (404/removed) shows nothing new in the
banner; the page keeps working (copies stay theirs). A `file` source is never checked (the deck's
"a file cannot be checked").
Pushed to windows and phones as `pageshare:update-changed` (list of `{pageId, contentId,
changed:boolean}`); the banner and the side-list dot read it. `Later` hides the banner until the
next app open (in memory only), the dot stays; `Keep mine` writes `record.dismissed = contentId`,
which silences exactly that version.

**changed** (review 12, decided deliberately): `contentId` over the package set of the *current*
folder != `record.contentId`, **except that `page.md` edits do not count** (the assistant keeps notes
current as a habit; counting them would make the one-button Update almost never appear). So changed
= `page.html`, canonical `page.json` (including `programFiles` and `suggestedAutomations`) or a
program file differs. `data.json` never counts. If this reads wrong in use it is one line to change. Unchanged -> one button, `Update`. Changed -> the three choices.

Actions (`pageshare:update-apply { pageId, choice }`):
- **Update** (unchanged copy): fetch, validate, stage the new package (as 3.6); history checkpoint
  (3.9); swap files in place (page.html last, as `restore` does); new record + base. Connections or
  program changed -> they are unapproved by fingerprint/program-set hash, so the open page shows the
  approval card again (the deck's "asks first").
- **Replace with the new one:** same as Update on a changed copy; the person's version is in history.
- **Keep mine:** `record.dismissed = newContentId`; no file changes.
- **Update and keep my changes:** `page-update-chat.ts` (3.8.1): restore point, swap, then the assistant re-applies the person's changes in the page's chat.
- **Later:** no state beyond memory.

#### 3.8.1 "Update and keep my changes": the assistant does it, in a chat

No text-merge library (review 1, verified: `node_modules/diff` 9.0.0 has no `merge`; only `diffLines`
and `structuredPatch` are used in the app). The assistant carries the person's changes onto the new
version, the way it already edits a page:

1. **Restore point first.** A pinned full checkpoint of the current page (3.9) is saved. It is not
   counted against the 40-version cap and **cannot be evicted until the person accepts the result**
   (accepting = pressing "Keep this version" in the page's chat banner; discarding = Put back).
2. The new package is staged and validated as for any update (3.6). Its files go into the page
   (swap, 3.9) **as the new base**, and the page's assistant chat opens with a prepared message:
   "This page was updated. Re-apply the changes I had made on top of the new version." The message
   carries, in a staging folder the chat can read: `base` (the previously received package, when this
   computer has it), `mine` (the restore point) and the new files. Without a `base` the message says
   so and the assistant compares `mine` with the new version directly.
3. The assistant edits `page.html`, `page.md` and, where needed, `page.json` in the live page like
   any chat request. **Deterministic checks run after each assistant turn** and block "Keep this
   version" until they pass: `page.json` parses; its connections equal the **new** package's plus any
   that were already in the person's own copy; the program set equals the new package's (the assistant
   may not edit a shared program; the person's program edits are listed as "not carried over");
   `programFiles` valid (2.2a). Any widening of connections or any new/changed program appears as the
   normal approval card, as for every update.
4. If the assistant cannot do it, or a check cannot pass, the chat says so in one sentence and offers
   **Replace with the new one** or **Keep mine**; the restore point puts everything back at any time
   (Put back, existing feature). The page is never left half-merged without a way back, because the
   restore point exists before step 2.
5. **Preview.** b10 says the assistant "shows a preview". The deck's drawn screen for this
   (`s-upd-review`) is only the small popup with the three choices; **no preview screen was drawn**.
   Not invented here: the page is simply live in its normal frame beside its chat while the person
   decides, with Keep this version / Put back. Whether that satisfies "shows a preview", or a separate
   screen is wanted, is Needs Destin item 4.

Replace and Update (unchanged copy) never use the chat.

### 3.9 History for updates, crash-safe swap, and ending sharing

**Pinned restore point (reviews 14, 1).** `PageVersions` gains `checkpoint(pageId, label,
{full:true, pinned:true})`:
- `full` saves the whole **package set** of 2.2a (not `data.json`, which is outside the set and is
  **never removed or overwritten by any restore**) so a replaced program or helper comes back;
- `pinned` versions are stored outside the 40-version cap (own cap: the newest 5 pinned per page) and
  are not evicted while an update is awaiting acceptance;
- size: each pinned checkpoint stores only files that differ from the newest earlier checkpoint
  (others referenced), and the whole store has a byte cap (default 200 MB per computer) with a plain
  message when it is reached rather than silent eviction of a pinned point.
Per computer, as before. Chat checkpoints keep today's four-file behaviour.

**Crash-safe swap (review 14).** To replace a page's files:
1. write the record's `pending {contentId, checkpointAt}` (after the pinned checkpoint exists);
2. write every new file into a temp folder next to the page (`<page>/.swap-<id>/`, dot name so the
   store ignores it, excluded from sync by a `DEFAULT_IGNORES` addition) and verify hashes;
3. move files into place; `page.html` last (its change reloads the open page);
4. delete files of the old set the new package dropped (inside the set only; never `data.json`,
   never anything outside the set; this is what Replace and Update do for dropped files, review 11);
5. write the new record, clear `pending`.
**Recovery on start/listing:** a leftover `pending` marker means a swap was interrupted: if the files
hash to `pending.contentId` finish step 5, otherwise restore the pinned checkpoint and clear the
marker, then show the update again. Test: inject a failure after the second file and after each step;
assert the page is either wholly old or wholly new and opens.

**Ending sharing: decided 2026-12-11, there is none in the app.** Destin picked "No way to end it
here" twice, which reverses his earlier approval of "Remove from marketplace" (the option text said
so). Removed from this design: `pageshare:end`, "Turn off the link", "Stop sharing", "Remove from
marketplace", the confirm (`FootConfirm`) use for them, the removal PR, the author-removal path in
the checker, the `c-remove-words` and `s-set-ask` states, and the "link stopped" step of check
`k-two`. What remains:
- A private link stays until its owner deletes the gist on GitHub by hand; a marketplace listing
  stays until it is removed from the repo by hand. Copies people added always stay theirs; an
  update check that finds the source gone treats it as `gone` (no banner, page keeps working).
- The only in-app deletion of a gist is the side effect of publishing publicly (3.2 step 4).
- The data model needs nothing for it. `share.link.gistId` and `share.listing.id` stay (they let the
  Sharing page show the link and a later piece be added without migration).
- **What Destin can still do by hand about an abusive listing:** delete `pages/<id>/` from
  `itsdestin/wecoded-marketplace` with an ordinary commit or PR (the checker refuses deletions, so
  such a PR waits for a human, which is correct); the hourly catalog run then retires the row (one
  removal is far below the mass-retire guard). Already-installed copies keep working. He cannot delete someone else's private gist; the remedy
  there is a GitHub abuse report on the gist.

### 3.10 What the marketplace repo and Worker must provide, vs what exists

**Where public pages live (decided 2026-12-11):** a `pages/` folder in the existing
`itsdestin/wecoded-marketplace` repo ("eventually almost all of the marketplace stuff should be hosted
in a single marketplace repository ... skills/pages/etc can all be part of a single plugin"). No new repo.

What exists in that repo today (read 2026-12-11):
- **No auto-merge anywhere.** `rg` for merge steps in `.github/workflows/*.yml` finds only the
  `rebuild` job pushing generated files. Plugin PRs are validated by `validate-plugin-pr.yml`
  (`pull_request`, no path filter on purpose, line 18-36) and merged by a person.
- **`master` has no branch protection** (README "Maintainer note", verified 2020-09-20 by that note);
  a red check blocks nothing. Pushes to `master` auto-deploy the Worker (`worker-deploy.yml`, repo
  `CLAUDE.md`).
- Top level is plugin directories (a folder with `plugin.json`) plus `worker/`, `scripts/`, `docs/`,
  `.github/`, `skills/index.json`, `themes/index.json`. A `pages/` folder without a `plugin.json` is
  ignored by plugin validation. The push-rebuild filter is `'**'` minus listed folders, so add
  `'!pages/**'` (a page merge is not a plugin rebuild).
- Catalog: hourly `catalog-ingest.yml` (4 sources under `scripts/catalog/sources/`), rules 1-4 in
  `docs/catalog.md`. `CONTRIBUTING.md` says opening a PR certifies the contribution under Apache 2.0.

**Changes to make there (each small, all in that one repo):**
1. `pages/` with a short `pages/README.md`.
2. `.github/workflows/pages-auto-merge.yml` (new) and `scripts/pages/` (`check-pr.mjs`,
   `validate-package.mjs` = the plain-JS twin of `package-format` with the shared test vectors,
   `content-id.mjs`).
3. `.github/workflows/validate-plugin-pr.yml`: add `'!pages/**'` to the push filter. Nothing else.
4. `scripts/catalog/sources/pages.mjs` + the source list in `catalog-ingest.yml` + a row in
   `docs/catalog.md`: rows in the existing shape (boundary: do not change it): `kind:"page"`, `id`,
   `contentId`, `displayVersion`, `sourceCommit`, `capabilities[]` (from connections; a program =
   `shell`), `basedOn`, `author` = CI-verified `owner`. **Rule 3 corollary applies**: no field that
   moves on its own.
5. `CONTRIBUTING.md`: a "Publishing a page" paragraph (the PR is made by the app; Apache 2.0 terms
   apply to it as to plugins). `.gitattributes`: `pages/** -text`.
6. Optional hardening (Needs Destin): branch protection with CODEOWNERS owning everything except
   `pages/` (below).

**The exact guard for automatic merging** (`pages-auto-merge.yml`, `scripts/pages/check-pr.mjs`).
Trigger `pull_request_target` [opened, synchronize, reopened], base `master`. `permissions:
contents: write, pull-requests: write` and nothing else. Steps:
1. Check out **the base commit only** (`ref: ${{ github.event.pull_request.base.sha }}`,
   `persist-credentials: false`). It never checks out the PR head, never runs a script from it, never
   uses `${{ github.event.pull_request.* }}` text inside a shell line (values come in as `env:` and
   are read by the script as data), and installs nothing from the PR.
2. `check-pr.mjs` (from the base checkout) lists the PR's files with `GET /pulls/<n>/files`
   (paginated; if the list is truncated or has more than 2 entries, refuse). Every entry must satisfy
   **all** of: `status` is `added` or `modified` (never `removed`, `renamed`, `copied`, `changed`);
   no `previous_filename`; `filename` matches
   `^pages/([a-z0-9][a-z0-9-]{0,56}-[a-z0-9]{6})/(package\.page|meta\.json)$`; both entries carry the
   **same** captured id; both files are present. Anything else under any other path (a skill, a
   workflow, `worker/`, `scripts/`, a root file, a second id) -> **no merge**, label
   `needs-human`, one comment. The pattern is the whole allow-list: there is no "except" list that
   could be extended by accident.
3. Fetch the two files' bytes by blob sha from the PR's head repo as **data** (`GET
   /repos/<head repo>/git/blobs/<sha>`; size-checked first). Run `validate-package` (2.6 rules,
   `contentId` recomputed, size/file-count/path caps, program-file rules, reserved and lookalike
   names, `meta.json` equals what the package implies). New id: no `pages/<id>/` exists on the base; `owner`
   must equal the PR author's login. Existing id: `meta.owner` in the **base** version must equal
   the PR author's login, and `id`/`owner` may not change.
4. On pass: merge with `PUT /pulls/<n>/merge` passing `sha: <head sha that was checked>` (GitHub
   refuses if the head moved: the check-then-merge race), squash.
5. After merging, call `workflow_dispatch` on `catalog-ingest.yml` with `source=pages` so the
   listing does not wait up to an hour (events from `GITHUB_TOKEN` merges do not trigger `push`
   workflows, but `workflow_dispatch` is allowed).
**Why this cannot touch anything else:** the path allow-list in step 2 is evaluated on the PR's own
file list from the API (not on a checkout), statuses other than add/modify are refused, and the only
code that runs comes from the base branch. Tests (fixtures of PR file lists, run in `worker-ci`-style CI
and locally): `.github/workflows/x.yml`, `worker/src/a.ts`, `skills/index.json`, `pages/../worker/a`,
`pages/a-123456/../../x`, a rename from `worker/` into `pages/`, a delete under `pages/`, a symlink
entry, two ids, three files, an id with uppercase or 7 chars, a 101-file PR, a PR by a non-owner on an
existing id, a PR whose head changes between check and merge: all must end in **no merge**.

**The two hard things about this repo (for the build and for the marketplace session):**
(a) *no branch protection*: the guard above is the only thing between a bug and an automatic merge
into a repo whose `master` auto-deploys the production Worker. Hence hardening option 6: branch
protection requiring a code-owner review, CODEOWNERS owning every path **except** `pages/`; then a
PR touching anything else cannot merge by this workflow even if its code were wrong (the Actions
token cannot satisfy a required review). It changes how Destin's own merges work repo-wide (he can
still merge as an admin), so it is his yes/no. (b) *the base branch name*: see the `forkPublish` note
in 3.2.

| Need | Exists | To build |
|---|---|---|
| One catalog for the marketplace screen | Worker `/catalog`, hourly ingest, 4 sources | The fifth source above; no row-shape change |
| Ratings, comments, reports | `worker/src/ratings`, `reports` (ids are strings) | **Not verified** that they accept a page id; read their id validation before the catalog task |
| Private link storage | Not needed: sharer's own GitHub | None |
| Author | Accounts are out of scope (#340) | `owner` = GitHub login, verified by the checker against the PR author |

The Worker needs **no new route**.

## 4. #217: the walled-off address for untrusted content

**Status: a spike decides how much of this ships (section 8, spike S3). Nothing in 4.2's Android and
remote rows is assumed to work.**

### 4.1 What is isolated from what

Today a page and an HTML file preview are `srcDoc` frames inside the app's own page. The sandbox
gives them an opaque origin (no `allow-same-origin`), so they cannot read the app's storage or call
`window.claude`. What they share with the app: the renderer process neighbourhood and **the app's
CSP**, which they inherit, which is why `script-src` in `app-csp.ts` must stay
`'unsafe-inline' 'unsafe-eval' https:` for the whole app (the exposure of security deck Q-14).

Target: every document from outside the app that can run script is loaded from its own origin as a
cross-origin frame, still sandboxed (no `allow-same-origin`), still talking to the host only by
`postMessage` with the existing `e.source` check. Gains: (1) its CSP is its own, sent as a header, not
inherited; (2) the app CSP can then become `script-src 'self'`; (3) Chromium can put the frame in its
own process; (4) per-kind headers (`nosniff`, `Cross-Origin-Resource-Policy: same-origin`,
`Referrer-Policy: no-referrer`, `Cache-Control: no-store`, a `Permissions-Policy` denying camera,
microphone, geolocation, clipboard-read, USB, serial, payment); (5) the navigation guards match a
stable scheme instead of `about:srcdoc`.

**Frame inventory (verified: four `<iframe>`s in the renderer).** Office (`EditorFrame.tsx`) already
has its own origin and stays as is. **Pages** (`PageHost.tsx`) and **HTML previews** (`HtmlView.tsx`)
move to the wall. **Card thumbnails (`ArtifactThumbnail.tsx:236-238`) stay `srcDoc`** (review 17,
simplification 2): they are `sandbox=""` (scripts off) with their own CSP, so inheriting the app's
`script-src` is irrelevant to them, and moving them would cost an 8 MB IPC per card while scrolling.
They sit on a named allow-list in the guard test (4.5).

What does not change: the page bridge (`youcoded.fetch`, `startSession`, `files`, `program`, sockets)
is `postMessage` to the host, which forwards to main with every approval. A walled page still has no
network of its own (`connect-src 'none'`), no storage, no popups beyond `shared/page-open-rule.ts`.

### 4.2 The wall (general, not page-only)

`main/wall/` (new): a registry of documents the app serves to untrusted frames.

```
openWall({ kind, document, ownerKey }) -> { token, url }
closeWall(token)
kinds: "page" | "html-preview" | "app" (later)           // one policy row each
policy[kind] = { csp, sandboxHeader, headers, maxBytes, maxLive, ttl, bridge }
```

- `token`: 128 random bits. The registry maps it to `{bytes, contentType, policy, ownerKey, expires,
  fetched}`. Unknown or closed tokens answer 404 with **identical headers**. Documents are immutable
  per token; theme changes are `postMessage`, as today.
- **One-shot fetch (review 17):** the first request consumes the right to fetch; a second request
  needs a new `openWall`. A token in browser history or a log cannot be replayed within its TTL.
- **Header sandbox (review 17):** every response carries `Content-Security-Policy: sandbox
  allow-scripts allow-forms` (html-preview adds `allow-popups`) alongside the kind's own CSP, so a
  wall URL opened *outside* the iframe still gets an opaque origin, not `ycwall://<token>`.
- The CSP and sandbox come from main's per-kind policy; a renderer cannot ask for a looser one.
- Who builds the bytes: still the renderer (`prepareHostedDocument` needs the live theme CSS), sent to
  main in `wall:open`. `PageHost.tsx` changes `srcDoc={load.doc}` to `src={wallUrl}`, keeping
  `sandbox="allow-scripts allow-forms"`, `name` and the message handler.
- Caps: document 8 MB; 32 live per window; 5 minutes until first fetch, then the frame's lifetime;
  closed on unmount, navigation, crash, window destroyed or phone dropped (`page-owner.ts` rules).
- `webPreferences` stays `contextIsolation:true`, `sandbox:true`, no `nodeIntegrationInSubFrames`
  (`main.ts:706-708`, verified), so a `ycwall:` frame gets no preload bridge. A test asserts it.

Transports (one registry):

| Where | Mechanism | State |
|---|---|---|
| Desktop window | Electron scheme `ycwall:` beside `office:` (`main.ts:454`; `{standard, secure, supportFetchAPI}`), token = hostname, so each document is its own origin like Office. `ycwall-frame-guard.ts` generalises the Office/page guards | Expected to work (same pattern as Office). Still checked in S3 |
| Remote browser | A second listener in `remote-server.ts` on a different port (a different origin), serving only tokens, **with the app's CSP sent as an HTTP header that names the wall origin** (S3 result, section 8) | **Spike PASS on that condition.** Today's `<meta>` CSP refuses a second-port frame. A same-listener `/w/<token>` path works with no CSP change but lets the frame navigate itself off-site, so the header route is the production choice. The remote door has no frame-guard hook |
| Android app | The headless backend answers a **fake https host** `https://ycwall.invalid/w/<token>`, intercepted in `AppWebView.shouldInterceptRequest` (no loopback listener, no http, so no mixed content) | **UNVERIFIED on a device.** Router exemption for that exact host plus 4 Kotlin unit tests pass (youcoded commit `627e745b7`, `WebViewUrlRouter.kt`); `ycwall:` itself does not exist there (`electron-headless.ts:244` stubs `protocol.handle`), so the interception serves the same wall registry. An emulator round trip is still owed |

**S3 pass/fail and the fallback are in section 8.** The two http transports put the token in the URL
path; different tokens share one origin there and are separated only by the sandbox (opaque origin)
and the unguessable token; the scheme transport on desktop is the stronger isolation.

**Simplification offered by the review (3 transports to 2):** use the loopback http listener on
desktop too and drop `ycwall:`. Decided by S3's result, not taste; Office's per-document origin is the
stronger design, so `ycwall:` stays the desktop default if it passes.

### 4.3 What a walled document can and cannot reach

Can: draw itself; run its own inline script; `postMessage` to the host; (page kind) call only what its
approved connections allow, through the host. Cannot: read or write the app's storage, call
`window.claude`, reach the Worker or any network (`connect-src 'none'`, `webrtc 'block'`, dns-prefetch
off), navigate itself or its parents (guard), open windows beyond the existing rule, read another
document's URL, use camera/microphone/geolocation.

### 4.4 How it generalises

A future "show someone else's web content" (the marketplace's open-source apps in a panel, a rendered
document from a chat) adds a `kind` row to the policy table and, if needed, a bridge name. Kinds with
their own native protocol (Office) keep it.

### 4.5 Migration, tests and risks

- The #217 card's "copy phone users' saved look settings" worry belongs to moving the **main page**
  (Android already did that in audit A2). The main page does not move here, so no settings copy is
  needed.
- **Order for the CSP tightening (review 18):** (1) ship the wall; (2) ship one build whose app CSP is
  `Content-Security-Policy-Report-Only` with `script-src 'self'`, boot the desktop window, the
  workbench (`opts.workbench`), a phone browser and the Android practice copy, run every journey and
  `workbench-boot-check`, and list each violation (inline scripts Vite stamps, anything using
  `eval`/`new Function`, `https:` scripts the app itself loads, blob workers); (3) fix those; (4) only
  then enforce, as its own commit.
- **Guard test (review 17):** scan `renderer/` (excluding `dev/`) for `<iframe`, `srcdoc`,
  `createObjectURL` used as a frame source and `data:`/`blob:` frame sources, and compare with a named
  allow-list: Office, wall frames, the thumbnail. (A plain `srcDoc=` scan misses `iframe.srcdoc =`.)
- **No fallback to `srcDoc`, ever,** because a silent downgrade removes the wall. When the wall cannot
  open, the page area shows: "This page can't be opened safely on this device right now." with Try
  again (and Report bug if it persists), to whoever opened it. On a platform where S3 failed, see the
  fallback in section 8.
- Performance: one IPC and one protocol round trip per page open; previews are opened one at a time.

## 5. Android and remote web parity

- **The flows run on the computer** (or in the phone's own headless backend on the Android app). The
  UI is the shared React UI; phone layouts were drawn.
- **Paired phone to a computer:** Share, Add, Update and the popups work through the same channels.
  **Programs are refused at the door in main** (3.5 rule 2), not only at run time. Publishing from a
  phone uses the **computer's** GitHub sign-in (a phone can already start GitHub connect and publish a
  theme). File **open** from a phone is bytes through `pageshare:upload` (50 MB socket cap, above our
  20 MB), never a path. File **save** reaches the phone as a token download (`remote-download.ts`).
  The computer's `showOpen`/`showSave` dialogs have no phone equivalent, so the phone path is a
  separate channel, not the same channel with another payload.
- **Android app (own backend):** GitHub sign-in already works; gist/PR need only network; open a file
  via `<input type=file>`; **save a file is not available** (no save call; Android files #203 not
  built), so on Android the file buttons are hidden and the link is the way (Needs Destin item 7).
  The wall transport on Android is blocked as designed (4.2) and depends on spike S3.
- **Remote browser:** no frame-guard hook; relies on sandbox + header CSP only.
- **IPC parity work for task 15 (review 19), all required by `ipc-bridge.md`:** rows in
  `shared/backend-contract.ts` (`IPC` names + `ChannelTypes`); `defineChannel` entries in
  `main/ipc/page-sharing.ts` listed in `channel-table.ts`; the generated `preload.ts` block
  (`generate-preload-channels.mjs` + its test); `remote-shim.ts` parity; `remoteOnError` per entry;
  `desktopOnly` on the dialog channels; `pageshare:update-changed` as a push through the
  `remote-server.ts` broadcast; no `HostJsBridge.kt` entry (nothing here is phone-only); `wall:*` must
  work in `main/headless/` where `protocol.handle` is a no-op, so the Android app needs the http
  transport from day one. Tests: `ipc-channels`, `channel-table-complete`, `channel-table-policy`,
  `generate-preload-channels`, `remote-channel-parity`, `remote-shim-refusals`, a door table for every
  `pageshare:*` and `wall:*`. **Decided 2026-12-11 (item 6):** a paired phone may use all `pageshare:*`
  channels and `wall:open/close`, like the computer, so `phone-open-set.test.ts` and
  `tests/fixtures/phone-open-channels.json` are updated for exactly those channels. Program lines
  stay refused from remote doors in main (3.5). No `pageshare:end` exists.

## 6. Security and privacy threats, and the mitigation for each

| # | Threat | Mitigation |
|---|---|---|
| T1 | **Malicious page** (script in `page.html`; see entry 52 for what a phone's browser does and does not stop when the page moves its own frame, and entry 53 for pages that arrive by a route other than Add) | Opaque-origin sandbox + the wall's own origin and header CSP; `connect-src 'none'`; everything outward goes through approvals; navigation guard; no `allow-same-origin`; the `Not reviewed` chip; connections shown as the same "what it can do" rows before anything is allowed |
| T2 | **Malicious program in a page** | Never runs at install or open; approval card gates the whole page; **the acknowledgement is enforced in `approve` in main, and program lines are refused from any remote door** (3.5); approval bound to the program **set** hash used by listing, approve and run; scrubbed environment for imported pages; existing 120 s/2 MB/4-process limits. Residual risk, stated to the person: an allowed program can do whatever they can on that computer |
| T3 | **Malicious link** (a gist or URL that is not a page, a lookalike host, a redirect) | Strict URL parse to `gist.github.com`/`api.github.com` only; fetch hosts allow-listed; `redirect:'error'`; size caps while streaming; validation before anything touches the library; nothing is written until Add |
| T4 | **Oversized file / decompression bomb** | 20 MB decoded cap counted during inflate; 200-file cap; per-file and per-field caps; inflated-JSON cap; chunk cap on gists; a 50 MB socket cap on phone uploads; `inspect` never takes a path from a request |
| T5 | **Path traversal / zip-slip in an imported file** | The format has no archive entries; every path validated against a positive character set; `path.resolve` containment **and** `realpath` of the parent; written with `O_EXCL` into a fresh staging dir; no symlinks can be created (we write regular files only); program files re-checked with the existing `lstat` rule; `safeSlug` for the folder name |
| T6 | **Token leakage** | Sharing code never sees the GitHub token (`client.api`); anonymous reads for recipients; no token in package, record, errors, logs or the renderer (the `github-client.ts` wall); gist/PR errors pass through the client's coded errors; the secret scanner blocks key shapes before upload; approvals and saved keys are outside the package by construction (2.2) |
| T7 | **Sharer leaks private data** | Allow-list build (not "copy then remove"); `data.json` excluded unless the switch is on, with a plain list of what it holds; scanner for keys, home path, login; the assistant's edits re-validated by code; `device` addresses and `files` choices not carried; versions, chats, pins never packaged |
| T8 | **Impersonation of a listing** | Author comes from GitHub (PR author / gist owner), never from the package; registry CI binds an id to its first author and rejects others' PRs; reserved names (`youcoded`, `official`, bundled ids), ASCII-only ids, NFKC lookalike check on names; the catalog shows author + "Not reviewed"; install checks the catalog's `contentId` against the bytes. Residual: a lookalike *display name* by a different author is allowed and visible as such |
| T9 | **Update smuggles new power** | Connections and programs are re-asked by fingerprint / program-set hash; "keep my changes" merge cannot add connections or edit shared programs (3.8.1); updates are staged and validated before any file changes; history checkpoint first |
| T10 | **Hostile `page.md` / name steering the assistant** | `page.md` withheld from the assistant until Allow; existing framing as "notes, not requests"; name/description flattened (`page-assistant-note.ts`); the preparing/merging assistant runs on a staging folder with no access to the live page or other pages |
| T11 | **Private link forwarded** | Stated plainly on the Share finish: anyone with the link can open it; nothing records who (deck b5). The link stays until the sharer deletes the gist on GitHub by hand (no in-app way, decided 2026-12-11, 3.9); the sentence says so |
| T12 | **Registry takeover / bad CI** | Per-file SHA-256 + pinned `sourceCommit` raw URLs (themes' rule); catalog kill switch `CATALOG_ENABLED=0` falls back to `index.json`; catalog rule 4 refuses mass retire; the checker is a workflow in `wecoded-marketplace`, which Destin controls; its guard is a path allow-list (3.10) |
| T13 | **Wall bypass** (a renderer bug sends a looser CSP / a page opens the wall URL elsewhere) | The CSP and sandbox come from main's per-kind policy, not the renderer; tokens are capabilities bound to an owner and a TTL; no fallback to srcdoc; a source-scan test forbids new `srcDoc=` |
| T14 | **Rate limiting of anonymous gist reads** | 60/hour is per network: staggered checks, ETags, stop at the first rate answer until tomorrow, shown as "couldn't check", never "no update" |
| T15 | **Checker workflow takeover** (`pull_request_target`) | Checks out only the base commit; reads PR files as data through the API; only two allowed paths per id, add/modify only; `sha`-pinned merge (3.10) |
| T18 | **A page PR used to change something else in the marketplace repo** (a skill, a workflow, the Worker) | Every changed path must match the page allow-list or nothing merges; optional branch protection with owners for all other paths (3.10) |
| T19 | **Abusive listing cannot be removed in the app** | Owner removes `pages/<id>/` by hand; the catalog retires the row; installed copies keep working (3.9) |
| T16 | **Crash mid-update leaves a half page** | Pending marker, temp-folder swap, recovery on start (3.9) |
| T17 | **Wall token replay or a wall URL opened outside the frame** | One-shot fetch, `no-store`, header `sandbox`, 404s with identical headers (4.2) |

## 7. Failure states mapped to the deck's rows

Each is an `ErrorState`-style plain message (rule: never invent a cause; recoverable = specific + Try
again; unknown = non-committal + Report bug).

| Deck row | When | Code and behaviour |
|---|---|---|
| (wall) | wall cannot open | `WALL_UNAVAILABLE`: "This page can't be opened safely on this device right now." + Try again; never a silent fallback (4.5) |
| (inspect) | a request that carries a file path | refused as a bad request; not a user-visible state |
| (programs) | program line from a phone, or no acknowledgement | `PROGRAMS_COMPUTER_ONLY` / `ACK_REQUIRED` (3.5) |
| (update crash) | interrupted swap | recovery restores or finishes; the update is offered again (3.9) |
| `c-nogithub` | Share with no GitHub sign-in | `NO_GITHUB`: popup offers **Save as a file** only and says why. Also on a **gist 401** (`GITHUB_AUTH_ERROR_CODE`, sign-in expired): same screen, "sign in again" |
| `c-fail-publish` | any failure after prepare: PR/gist call fails, CI rejects | `PUBLISH_FAILED`: popup stays open with what went wrong and Try again; the prepared copy (`prepId`) is kept so retry does not start over; nothing half-published: gist created then chunk upload fails -> the gist is deleted in the same call; PR opened then app closes -> next open the popup state is lost but PR/CI outcome is shown from the record's `share.pending` |
| `c-fail-link` | link gone, deleted, private, malformed, or fetch failed | `LINK_GONE` -> "This page is no longer shared" (sharer not named); `LINK_BAD` (not a recognised link) -> "That doesn't look like a shared page link"; `LINK_OFFLINE` -> Try again. Nothing is added |
| `c-fail-old` | `minApp` above this app, or a connection kind it does not know | `NEEDS_NEWER_APP` message before Add, **Add disabled**, button to update the app (existing update flow) |
| `c-same` | the package `id` matches a page in the library | popup asks: update the one you have (-> 3.8), or add a second copy (`-2`) |
| `c-size` | decoded size over 20 MB | `TOO_BIG`: Share popup lists the large files by name and size before refusing; Import says the file is larger than a page can be. Gist chunking keeps the private link able to carry the full 20 MB |
| `c-own` | Create your own on a listing | copies into a new id with `basedOn`; no `source` so it never receives the original's updates unless the person asks (a later "Pull in updates" would reuse 3.8; not in the deck) |
| `c-auto` | page has suggested automations | listed switched off in the Add popup; only ticked ones become drafts, still disabled |
| `c-default-tick` / `c-default-who` | defaults | `includeEntries=false`; "Who can get this?" preselects Everyone |
| `c-later` | Later pressed | in-memory hide, dot stays |
| `c-phone-*` | layouts | UI only |
| (S-updates notice) | the assistant cannot re-apply the changes, or a check will not pass | the chat says so; offers Replace / Keep mine; the pinned restore point is always there (3.8.1) |
| (S-programs) | program on a phone | existing refusal |
| scanner hit | a key shape / home path in a file | `SECRET_FOUND`: names the file and line; no "share anyway" |
| rate-limited | gist/API 403 with rate headers | `RATE_LIMITED`: "Couldn't check right now", never "no update" |

## 8. Build order: spikes first, then small tasks, each independently testable

Each task is its own commit on the one workstream branch `session/90-pages-finish` (one writer at a
time; a parallel writer needs its own scratch worktree merged back, per the workspace rule). Tests
first. `bash scripts/verify.sh` after each. Test files are under `youcoded/desktop/tests/` unless noted.

### Spikes (before any screen is wired). A spike changes no product code and ends in a written result.

**S1. Auto-merge, proven in two layers.**
*Layer A, needs no repo and no yes (do first).* The guard is a pure function `checkPrFiles(files,
author, base)`; test it offline with fixtures: every row in the 3.10 table of bad PRs ends in "no
merge"; the package validator runs on fixture packages; `contentId` golden vector shared with the app.
*Layer B, needs Destin's yes/no (item 1).* A temporary **private** test repo `itsdestin/wecoded-marketplace-spike`
(a copy of the marketplace's `.github/` and `scripts/pages/` plus an empty `pages/`), deleted afterwards. Drive it with the real `forkPublish`
(with the `baseBranch` fix) from a dev instance: (a) a valid page PR merges by itself and the catalog
source lists it with the right `contentId`; (b) an update by the same author merges; (c) the same by
another account is refused; (d) a PR touching `.github/workflows/x.yml` or `skills/index.json` as well
is **not** merged; (e) a bad package (traversal name, oversize file, reserved name) is refused with a
readable comment; (f) pushing to the PR head after the check does not merge unchecked content.
**If he says no to the repo**, Layer A still ships the guard with tests, but (a)-(f) are first proven
on the real repo with the first real publish, which is riskier (a bug could merge into the production
repo); the build then keeps auto-merge **switched off** (workflow runs the check and comments only) until Destin has watched one
real page go through. **Pass** = all of Layer A, plus Layer B (a)-(f) when run. **Fail** = any bad PR merges or a good one needs a human:
public publishing is redesigned (human review, or a Worker route) before UI work, and the deck's b4 is reopened.

**S2. A 20 MB private share round trip.** One secret gist, chunked 8 MiB files, published, then
fetched anonymously from a second dev instance, `contentId` matching; also an update PATCH mid-fetch.
**Pass** = identical bytes, no manual step. **Fail** = lower the private cap (item 11: 20 MB kept pending this test).

**S3. The wall on three platforms.** Written pass/fail, run in order, each platform recorded separately:
- *Desktop:* a `ycwall:` frame renders a page with an inline script; the host receives its
  `postMessage` and the frame cannot read `window.parent`, cannot navigate, has no preload bridge, and
  a second request for the same token 404s; the frame's own CSP header is what applies (a test page
  tries `fetch` and an https script and both fail).
- *Remote browser:* the app page served by `remote-server.ts` frames a second-port wall document and
  completes the same bridge round trip, with the CSP route chosen (header vs fixed port) written down.
- *Android practice copy:* the in-app WebView frames the loopback wall document with no user gesture
  (needs the router exemption in `WebViewUrlRouter.kt` plus a unit test) and completes the same round
  trip; mixed-content result written down. If the SDK is not present that day, this row is recorded
  **not run**, never passed.
**S3 result (recorded 2026-12-11).**
- *Desktop:* **PASS.** `ycwall:` scheme, 27 of 27 checks, youcoded commit `b594dad36`, harness `desktop/spikes/wall/run-spike.cjs`.
- *Remote browser:* **PASS on condition** the app CSP is sent as an HTTP header naming the wall origin. A second-port frame is refused by today's `<meta>` CSP. A same-listener `/w/<token>` path works with no CSP change but lets the frame navigate itself off-site, so the header route is the production choice (T-4 decided).
- *Android:* **UNVERIFIED on a device.** The router exemption and 4 unit tests (commit `627e745b7`) pass. Recommended shape: a fake https host `https://ycwall.invalid/w/<token>` intercepted in `AppWebView.shouldInterceptRequest`, not loopback http. An emulator round trip is still owed, so the build must treat Android as not passed (fallback below applies until it is).
**Pass** for a platform = every line of its row. **The build must not assume a pass.**
**Fallback if a platform fails** (the user-visible limit, Needs Destin item 3): on that platform, pages
that came from someone else (anything with `origin != local`: imported, marketplace, plugin) **open on
the computer only** and show "This page came from someone else. For now it can only be opened on your
computer." The person's own pages and file previews keep working exactly as today (`srcDoc`); nothing
else changes. The desktop wall ships regardless of the phone result. The setting is one function
(`wallAvailable(platform)`) so it flips when the platform is fixed.

### Tasks

1. **Content id** (`main/content-id.ts` + `.mjs` twin + shared JSON fixture). Golden vector; order
   independence; CRLF vs LF differ; `data.json`/dot-files excluded; Unicode and trailing-dot paths refused.
2. **Secret shapes module** (`main/secret-shapes.ts`, `findSecretShapes`; `redactLog` calls it). Test
   pinning both users see the same shapes.
3. **Package format** (`pages/sharing/package-format.ts`). Round trip; every refusal in 2.6 (traversal
   list, Windows reserved, trailing dot/space, case twins, inflated-JSON bomb, file-count before
   allocation, `starterData` depth/size, `contentId` mismatch, `programFiles` rules, connection loss);
   canonical `page.json` (`updatedAt` ignored); exact file set.
4. **Prepare copy**. Allow-list only; `data.json` excluded and summarised; scanner tiers on page files
   **and `starterData`**; assistant-edited staging that adds a file/key is rejected; device address
   always dropped; `suggestedAutomations` never copied from `jobs.json`.
5. **Share record + version counter** (`share-record.ts`). Same content -> same number; change -> +1;
   revert -> old number; record-last rule; conflict-copy resolution cases; no absolute paths.
6. **Gist carrier** (fake `GithubClient`). Chunking, in-place update, stale chunk removal, partial
   failure deletes the gist, 401 -> `NO_GITHUB`, one-revision read, error text carries no token.
7. **Registry carrier** (reuses `forkPublish`, fake). File layout, first publish and **update
   publish** (modifies an existing id), PR polling states, rejection message, private link kept until
   the listing is confirmed.
8. **Inspect/validate** for link, `fileToken`, bytes, listing. Strict URL table; host allow-list;
   **a request carrying a path is refused**; 404 -> `LINK_GONE`; hash mismatch; `minApp`; `c-same`.
9. **Add** (staging -> library, `create-own`). Atomic (a failure leaves no folder); `starterData` only
   if no `data.json`; automation drafts disabled and only ticked ones; slug `-2`; no approvals recorded;
   `page.md` withheld flag; `basedOn` and no `source` for create-own.
10. **Program set + enforcement in main.** `programApprovalHash` used by listing, approve and run
    (a helper-only change makes the **run refuse**); **`approve` door table** (`window|remote` x
    `local|catalog|link|file` x acknowledgement present/absent); remote program lines always refused;
    scrubbed env for imported pages (a planted secret variable is absent); own pages not re-asked.
11. **Update check** (`page-updates.ts`). Catalog/gist sources; ETag 304; `gone`; rate answer stops
    the run; `dismissed`; Later in memory; file source never checked; plugin pages not polled but
    rescanned after a plugin update; staggered; fake clock.
12. **Versions: pinned full checkpoints + crash-safe swap.** Program/helper comes back on Put back;
    `data.json` never touched by restore; pinned outside the 40 cap and not evicted before acceptance;
    byte cap message; **injected failure after each swap step** leaves a wholly old or wholly new page;
    recovery on start.
13. **Update apply** (Update / Replace / Keep mine) + banner/popup wiring. New connection un-approves;
    Replace deletes dropped package files only; record written last; files/record disagreement shows
    "Syncing...".
14. **"Keep my changes" chat** (`page-update-chat.ts`). Restore point exists before the swap and cannot
    be evicted until "Keep this version"; the prepared chat message carries base/mine/new; **post-turn
    checks** block acceptance on widened connections or a changed shared program; Put back restores.
15. **Pages in a Plugin** (`page-parts.ts`). Goes through `package-format`; a **symlink, dot-file,
    oversize and missing-program fixture** is refused; never writes into the plugin dir; id matches a
    standalone page.
16. **`pageshare:*` channels + parity** (5): rows, preload generation, shim, push, door table, upload
    channel, tokens bound to the calling door; phone policy: all `pageshare:*` and `wall:open/close` allowed (decided), fixture updated.
17. **The screens wired** (Share popup, Sharing row, Add, Import, listing, banner, update chat banner).
    Existing `shoot` screens, journeys, `PagesView.test.tsx`; no `workbenchPagesSharing` branch left.
18. **Wall registry + `ycwall:`** (`main/wall/`). Capability tokens (two live tokens never serve each
    other's bytes; closed/unknown token 404 with identical headers); one-shot fetch; headers snapshot
    **including `sandbox`**; caps/TTL/owner close; `nodeIntegrationInSubFrames` stays off; scheme guard.
19. **Move PageHost, then HtmlView, to the wall** (thumbnails stay). Bridge still answers only
    `e.source`; theme change by message; existing page/preview tests pass; the iframe-inventory guard
    (4.5) with its allow-list.
20. **Remote and Android transports** per S3's recorded design: second-port listener serves only tokens;
    Android router exemption (exact origin) + **Kotlin unit test**; CSP route; fallback function.
21. **App CSP: report-only build, fix violations, then enforce** (4.5), enforcement its own commit.
22. **Marketplace-repo changes (3.10) + catalog source:** `pages/`, `pages-auto-merge.yml`, `scripts/pages/`,
    the `'!pages/**'` push filter, `scripts/catalog/sources/pages.mjs`, `.gitattributes`, `CONTRIBUTING.md`; the app's
    `forkPublish` `baseBranch` argument. Guard table test (S1 layer A) is part of CI. Row-shape test; rule-3 no-drift test; content-id twin vector; id ownership;
    mass-retire guard; ratings/reports accept page ids (read `worker/src/ratings/routes.ts` first).
23. **Assistant skill part** (`wecoded-pages-plugin`, bundled; ships with the app): "preparing a page to
    share", `programFiles`, `suggestedAutomations`, `dataLabels`. Plugin reference checks.
24. **Two-install proof** (the deck's check): publish privately and publicly, add on a second install,
    run a program with the acknowledgement, update, keep changes, restore. There is no "link stopped"
    step (no ending in the app). Android practice copy if the SDK is present that day, else "not run".

Order rationale: spikes S1-S3 retire the three riskiest unknowns first. 1-10 give a complete
private/file round trip with no UI; 11-15 are updates; 16-17 wire the drawn screens; 18-21 are #217;
22-23 are the marketplace repo and the bundled plugin; 24 is the final proof. Nothing is optional any more: the ending-sharing task is gone.

## 9. Needs Destin, and open technical questions

### 9.1 Needs Destin (written in plain words)

**Decided by Destin on 2026-12-11** (items 2 to 12 below; recorded in the boundary document). Only
items 1 and 13 still need a yes or no.

**1. A throwaway test copy on GitHub (yes/no).** Before any screen is built I want to prove, on a
private scratch copy of the marketplace's setup, that a published page appears by itself and that a
page submission can never change anything else (a skill, a setting, the website). *What would be
created:* one private repo `itsdestin/wecoded-marketplace-spike` under your account, holding copies
of the checker files, deleted when the test ends; nothing public, nothing touching the real
marketplace. *Yes:* the safest test, finished before screens exist. *No:* I still test the checker
offline against a list of bad submissions, but the first real page would be the live test, so
automatic merging stays switched off until you have watched one page go through. Recommendation: **yes**.

**2. DECIDED: no way to end sharing in the app.** A private link stays until its owner deletes it on
GitHub; a marketplace page stays until it is deleted from the marketplace repo by hand. This replaces
your earlier approval of "Remove from marketplace". What this means: someone who shares a page to the
wrong person, or publishes by mistake, cannot take it back from YouCoded. Your own takedown power:
if a listing is abusive you delete its folder (or undo its commit) in `wecoded-marketplace`; the list
drops it within the hour; copies people already installed keep working.

**3. DECIDED: if the safer address does not work on phones,** pages made by other people open only on
your computer, with "This page came from someone else. For now it can only be opened on your
computer." Your own pages and file previews are unaffected. A test comes first.

**4. DECIDED: keeping your changes happens in the page's chat** with **Keep this version** and **Put
back** (the old copy cannot be lost until you press Keep). No separate before/after screen.

**5. DECIDED: private links.** One plain line under the private choice on the Share screen: "Anyone
with the link can open it. It shows your GitHub name." (wording is polished later). Publishing
publicly also makes a copy of the marketplace repo under the sharer's own GitHub account, as Publish
theme and Publish skill already do.

**6. DECIDED: paired phones may use every sharing button,** like the computer. Programs stay refused
from phones. (This updates the list of things phones are allowed to do, which was your decision to make.)

**7. DECIDED: "Save as a file" is hidden on Android;** the link is the way there.

**8. DECIDED: programs in other people's pages get a smaller set of computer settings.** Rarely
visible; a stranger's program cannot read secrets the app was started with.

**9. DECIDED: two small screens to be drawn in the next deck:** the suggested automations list (off
until ticked) in the Add popup, and the one-line "notes for the assistant" card.

**10. DECIDED: the program warning appears when you open the page,** before anything runs.

**11. DECIDED: private links keep the 20 MB limit,** pending the size test S2; if it fails I come back
with a lower number.

**12. DECIDED: "same page" is recognised by its hidden id,** accepted risk: someone else could publish
under the same id first (very unlikely; ids end in random letters).

**13. Extra safety on the marketplace repo (yes/no).** Today anyone with write access, and any
automation, can change anything on `master`, which also deploys the live website backend. My checker
only merges page submissions and I will test that hard, but a second lock is cheap: turn on GitHub's
branch protection and name you as the owner of everything except `pages/`, so even a mistake in my
checker could not merge a change to a skill, a workflow or the backend. *Cost:* every other change to
the marketplace repo from now on needs your approval click (you can still merge your own as admin),
and other sessions' PRs wait for it. Recommendation: **yes, after the first real page goes through**.

### 9.2 Open technical questions (recommendation for each)

- **T-1 Registry auto-merge** is spike S1 (was a late check; now first).
- **T-2 File extension.** Recommend `.youcoded-page`.
- **T-3 Chunk size.** 8 MiB base64; verified end to end in S2.
- **T-4 Remote wall: header CSP vs fixed port.** Decided by S3; recommend serving the app CSP as a
  header on the remote transport.
- **T-5 Where the document is built.** Recommend the renderer builds it and sends bytes (theme code
  stays in one place); one IPC of up to 8 MB per open.
- **T-6** A plugin-carried page has the same `contentId` as a standalone one: yes (3.6).
- **T-7 Data summary wording.** Counts from top-level keys plus optional `dataLabels` in `page.md`.
- **T-8 Sync the merge base?** No; per computer. With the chat-based keep-changes flow a missing base
  only means the assistant compares "mine" with the new version directly.
- **T-10 "Pull in updates from the original" for Create your own:** later, reusing 3.8.
- **T-11 Update-check cost:** staggered, ETags, manual "Check for updates" in Page settings.
- **T-13 Ratings/comments/reports on page ids:** not verified; read `worker/src/ratings/routes.ts` before task 22.
- **T-14 `origin` values:** `local` plus `source.kind`; confirm with the marketplace session.
- **T-15 Largest bundled theme vs the 8 MB document cap:** measure before fixing the cap.

## 10. Where the deck, the boundary document and the code disagree

1. **Approvals keyed to `contentId` (boundary) vs the code.** The code keys approvals to the
   connection fingerprint and the program file hash, and deliberately ignores `page.html` changes
   (`codeChanged` is only a quiet flag; Frontier Lab rebuilds weekly). Keying to `contentId` would
   ask again on every page edit. Recommendation: keep the code's rule; it already gives "an update
   that adds a connection or program asks again". Update the boundary text.
2. **"Your old version stays in the page's history" (deck b10, S-updates) vs `page-versions.ts`.** It
   stores four files only (no programs), 40 per page, per computer, and chat checkpoints share the cap. Fixed by 3.9 (pinned full checkpoints outside the cap).
3. **One 20 MB cap (deck c-size) vs GitHub gists.** The Gists API serves 1 MB inline and 10 MB per
   file by `raw_url`; larger needs a git clone. Fixed by chunking (3.3).
4. **A program's approval covers one file (code) vs "asks again if the program changes" (deck).** A
   helper file the program imports is not covered. Fixed by the program-set hash used at listing, approve and run (3.5).
5. **"The first time a page's program would run" (deck b8) vs the code**, which shows the approval
   card when the page is **opened**, before anything of the page runs. Equivalent in practice for a
   page's first open; differs for a page whose program is only called later. Recommendation: keep
   the card at open (one gate, fewer surprises) and say so in the deck's after-walkthrough.
6. **RESOLVED 2026-12-11.** "Stop sharing" (deck b11) and "Remove from marketplace" (deck `remove`
   Holds) are withdrawn: Destin picked "no way to end it here" twice. The deck's b11 and its
   `remove` row should be marked superseded in the after-walkthrough (3.9).
7. **"Publishing makes it appear in the marketplace" (deck b4) vs the only publisher in the code**,
   which opens a pull request and stops (`github-fork-publish.ts`). Needs the scoped auto-merge in
   3.10 or the popup cannot honestly say "In the marketplace".
8. **#217 card text ("phone users' saved look settings would need copying across")** describes
   moving the main page. This design leaves the main page where it is, so that caveat does not apply.
9. **A deep link is not found.** `main/skill-share.ts` defines `youcoded://` links but nothing
   registers the protocol on desktop or Android, so a shared link is pasted, not clicked.
10. **`page.md` reaches the assistant with no Allow** today; the architecture and boundary both say it
    must for someone else's page.
11. **The deck's `s-upd-review` is only a small popup of three choices, but b10 promises "a preview".**
    No preview screen was drawn; 3.8.1 uses the live page beside its chat and lists the question
    (Needs Destin item 4).
12. **The tick and "programs stay refused from a phone" were renderer rules.** They are now enforced
    in `approve` in main (3.5); before, a crafted `pages:approve` could record a program approval.
13. **The Add popup (`s-confirm`) draws only connections and programs;** automations listed there are
    an undrawn addition (Needs Destin item 9).

## Review round 1: responses

Each of the 25 findings of `docs/active/reviews/2026-12-10-pages-sharing-design-review-1.md`.
"Verified" means I re-read the evidence myself.

| # | Finding | Response |
|---|---|---|
| 1 | No `merge` in `diff` | **Verified** (`node_modules/diff/libesm/index.js` has no `merge`; `libesm/patch/` has apply/create/line-endings/parse/reverse). Fixed per the coordinator's decision: assistant-only, in a chat, with a pinned restore point (3.8.1, 3.9). Undrawn preview listed (Needs Destin 4). |
| 2 | Android/remote wall will not load | **Verified** (`WebViewUrlRouter.kt:252-257` refuses a gesture-less sub-frame; `electron-headless.ts:244` stubs `protocol.handle`; the CSP is a stamped meta). Spike S3 at the start with pass/fail; router exemption, CSP route and mixed-content check named; fallback written and listed (Needs Destin 3). |
| 3 | Tick and phone refusal not enforced in main | **Verified** (`pages-service.ts:409` refuses only typed keys remotely). `acknowledgedPrograms` and remote refusal in `approve`, with a door table test (3.5, task 10). |
| 4 | Auto-merge unproven and last | Spike S1 first on a throwaway repo; update-publish flow added (3.2); `pull_request_target` data-only rule and merge-only token stated; repo creation listed (Needs Destin 1). |
| 5 | Section 1 inaccuracies | **Verified** (`dev-tools.ts:18,19,24` private consts; paths of `preview-frame-guard.ts` and `page-device-address.ts`). Fixed: `main/secret-shapes.ts` (2.2, task 2); paths corrected. The 29 correct claims need no change. |
| 6 | File set undefined | `programFiles` declared in `page.json`, checked by code, exactly that set travels, rest "Not included" (2.2a). |
| 7 | Program hash touches three places | One `programApprovalHash` for listing, approve and run; helper-only change must make the run refuse (3.5, task 10). |
| 8 | `inspect` takes a path | No request carries a path; `fileToken` from main's dialog, bytes from phones via `pageshare:upload`; same for save (3.6). |
| 9 | Scanner too narrow, starterData unscanned | Two-tier scanner over all files and `starterData`; nested-string wording; device address always dropped; automations written fresh (2.2, 3.1). |
| 10 | GitHub handle visible | One line on the finish screen; listed (Needs Destin 5); fork-under-sharer's-account stated (3.2). |
| 11 | Merge rules inconsistent | Moot with assistant-only; deterministic checks run after every assistant turn; Replace/Update delete dropped package files only, never `data.json` (3.8.1, 3.9). |
| 12 | "Changed" fires for edits not made | Decided: `page.md` edits do not count; helper additions count through `programFiles` (3.8). |
| 13 | Record vs files race | Record written last; `pending` contentId accepted; conflict-copy rule; "Syncing..." wait (2.4). |
| 14 | "Always a way back" not guaranteed | Pinned checkpoints outside the cap, changed-file storage, byte cap; temp-folder swap with pending marker and recovery; `data.json` never touched by restore (3.9, task 12). |
| 15 | Plugin pages skip validation | They go through the same package builder (3.6, task 15). |
| 16 | Undrawn preview / notes card / create-own / confirm | Preview: not invented, listed (Needs Destin 4). Notes card and automations-in-confirm: listed (Needs Destin 9). Create-own flow added (3.6). |
| 17 | Wall details | Header `sandbox`; one-shot tokens, `no-store`; thumbnails dropped from the wall (**verified** `ArtifactThumbnail.tsx:238` is `sandbox=""`); `nodeIntegrationInSubFrames` test; exact error text; broader frame-inventory guard (4.2, 4.5). |
| 18 | CSP tightening too big for one commit | Report-only build and violation list first, then enforce (4.5, task 21). |
| 19 | IPC parity under-specified | Full list added (section 5, task 16). |
| 20 | Gist rate limits and revisions | Staggered checks, stop on first rate answer, one-revision read, "Try again" mapping (3.3, 3.8). |
| 21 | Ids and path details | Always-suffixed ids; trailing-dot paths; inflated-JSON, file-count and `starterData` caps (2.5, 2.6). The "client.api errors shown raw" point: all errors are mapped by code (6, T6). |
| 22 | Build order | Spikes first; tests added as listed; one-branch/serial writers; the two-install proof no longer depends on ending sharing (section 8). |
| 23 | Deck contradictions/uncovered | b8 timing (Needs Destin 10); preview (4); what is approved vs open for ending sharing (3.9); create-own, publish-changes, entry points covered (3.2, 3.6, task 22). b2 wording to mention in the after-walkthrough: noted here. |
| 24 | Parity summary | Folded into section 5. |
| 25 | Simplifications | Taken: 1 (assistant-only merge), 2 (thumbnails stay), 5 (suffixed ids), 6 (`origin:"local"` + `source.kind`, T-14), 7 (kept as one env build), 8 (no plugin polling). **Not taken:** 3 (drop `ycwall:` for one http listener) is decided by spike S3, since Office's per-document origin is the stronger design if it works; 4 (10 MB private cap, no chunking) changes the approved 20 MB number (`c-size`), so it is offered to Destin (Needs Destin 11) and decided by S2. |

No finding was rejected as wrong. Findings 3 and 4 of the simplification list were not adopted for the
reasons given above, not because the evidence was incorrect.

## Decided by Destin, 2026-12-11 (plan questions)

1. **No in-app way to end sharing** (supersedes the earlier approval of Remove from marketplace): 3.9.
2. **No new repo.** Public pages live in `pages/<id>/` of `itsdestin/wecoded-marketplace`; a path-scoped
   automatic check merges them (3.2, 3.10). Remaining yes/no items: throwaway test repo (9.1 item 1),
   extra branch protection (item 13).
3. **Private links:** the line "Anyone with the link can open it. It shows your GitHub name." (3.3).
4. **Paired phones may use all `pageshare:*` channels and `wall:open/close`;** programs stay refused (section 5).
5. **Ticked choices:** keep-my-changes in chat (Keep this version / Put back); phone fallback if the wall
   fails there; Save as a file hidden on Android; warning at open; trimmed environment; 20 MB pending
   S2; two screens to be drawn; same hidden id.

Build order was renumbered: spikes S1-S3, then tasks 1-24 (old tasks 24 "ending sharing" removed, old 25 is now 24).

## Changed while building

(Each entry: what the code forced, the smallest deviation, and why.)
**Batch 1 (spike S1 layer A and tasks 1 to 10), built 2026-12-11.**

1. **Device address placeholder (task 4).** The design says a `device` connection's address is dropped. But `parseConnections` drops a device line that has no valid home address, so a line with no address would be lost on the receiving side (and fail the "no lines silently lost" check). Smallest fix: the address is replaced by the neutral name `device.local`; the receiver changes it on the existing approval card. Nothing of the sharer's network travels. Pinned in `page-prepare-copy.test.ts`.
2. **`share.history` in the record (task 5).** "A reverted page gets its old number back" cannot be done from `lastContentId` alone, so `share` also keeps a small map of every content id shared and its number. A new content id gets one more than the highest number ever used. Records without it (written before it existed) still work.
3. **`notes` flag lives in the record (task 9).** The design stores the "page.md is withheld until Allow" line beside approvals. Approvals are per computer and the one-line card does not exist yet (batch 2 UI), so the flag is `record.notes: 'withheld'` for now, written by Add. Moving it to the approvals file when the card is built is a small change; nothing reads it yet.
4. **`forkPublish` `baseBranch` and a skill-publisher fix (task 7).** As the design predicted, `forkPublish` hard-coded `main`. It now takes `baseBranch` (default `main`, so themes are unchanged). The skill publisher already published to this same repo with `main`, which does not exist there (default is `master`), so skill publishing could not find its base: `skill-provider.ts` now passes `master`. This is a visible bug fix for people publishing skills; it needs Destin's eyes before it ships.
5. **Package validator twin does not run the connection parser (S1 layer A).** The app-side validator refuses a page whose connection lines `parseConnections` would drop. CI cannot import app code, so `wecoded-marketplace/scripts/pages/validate-package.mjs` checks connection shape and that a `program` line's file is in `programFiles` only. Both read the same `package-cases.json`.
6. **Shared fixtures are copied, not linked.** The two repos each hold `content-id-vectors.json` and `package-cases.json`; `content-id.test.ts` fails if both checkouts exist and the copies differ.
7. **Program set defaults (task 4).** When `page.json` has program lines but no `programFiles` yet, the entry files named by the program lines are the declared set (a helper file still has to be declared by the assistant). Needed so existing pages can be prepared before the assistant skill (task 23) writes the list.
8. **Prepare result names (task 4).** Secret hits are `scan.blocked` / `scan.asked`; the design's `blocked[]` (large files) is `largeFiles` + `tooBig`, so the two meanings of "blocked" do not collide.
9. **Listing fetch is binary (task 8).** `package.page` in the repo is gzip bytes, so the raw fetcher returns bytes as well as text; gist chunks (text) use the text.
10. **`acknowledgedPrograms` threaded through the approve channel (task 10).** Optional 5th argument on `pages.approve` in `preload.ts`, `remote-pages-bridge.ts`, `PagesApi` and the channel type; the IPC handler passes it to main. No screen sends it yet, so today's behaviour for the person's own pages is unchanged. Refusals carry `reason: 'ACK_REQUIRED' | 'PROGRAMS_COMPUTER_ONLY'` on `PageApproveResult`.
11. **S1 layer A orchestrator.** Besides `checkPrFiles`, `check-pr.mjs` has `runCheck(api, author, {autoMerge})` with an injected API so the head-moves-between-check-and-merge case is testable offline. **No workflow file was added**; auto-merge stays off by default.

**Batch 2 (tasks 11 to 16), built 2026-12-11.**

12. **"Changed" compares notes from the received copy (task 11).** `page.md` edits must not count, but the record's `contentId` includes `page.md`. So the check recomputes the id with the notes taken from the per-computer base copy (`page-bases`); without a base it uses the folder's own notes, which can only show a change that is not one, never hide a real one. The catalog check is optional (`catalogContentId`): until the marketplace's pages catalog exists (task 22) catalog pages are skipped, not reported as `gone`. A failed gist look (offline, mid-update) skips that page for the day instead of failing the run. The real gist question (`update-sources.ts`) uses plain `fetch` with `If-None-Match`, because `client.api` cannot send or return headers.
13. **Pinned restore points are content-addressed (task 12).** `PageVersions.checkpoint(pageId, label, {full:true, pinned:true})` stores the package set as hashed blobs under `page-versions/blobs/` plus a small manifest per point, so a file that did not change is stored once. They are a separate list (`listPinned`, `acceptPinned`, `restorePinned`) and do not appear in the chat's four-file Versions list. A new point starts "awaiting acceptance" and is never evicted; `acceptPinned` (or `restorePinned`) releases it and then the newest 5 per page are kept. `record.pending` gained two optional fields: `displayVersion` (so recovery can finish a swap whose files all landed) and `files` (so a rollback removes a file only the new version had). `.swap-*/` is in `DEFAULT_IGNORES`, and `matchesAny` now understands a glob in a folder pattern. Recovery runs once per page folder per app run from `PagesStore.list`.
14. **"Syncing" has a concrete meaning (task 13).** A `pending` marker, or a record that is ahead of the files (the files still equal this computer's base copy but the record names another version), means the page is waiting for another computer's files. A plain edit by the person is "changed", not syncing. Without a base copy "syncing" cannot be told apart from "changed", so it reads as changed (the safe side).
15. **Keep-my-changes carries more state than the design said (task 14).** The person's version is copied to a working folder (`<userData>/page-update-chat/<hash>/mine`) before the swap, with `base` and `new` beside it and a `meta.json` (restore point, the old record). That file is what lets "Keep this version" and "Put back" survive an app restart, and "Put back" restores the old record too (the swap had written the new one). A program the person edited is listed as "not carried over" only when it differs from the received copy (or, with no base, from the new one).
16. **Plugin pages (task 15).** The package id is deterministic (`slug + first 6 hex of sha1(pluginId, part)`), so updates and "already added" recognise it. T-6 is read as "same content id as the same files shared on their own" (pinned by a test). `StagedInspection.source` gained `{kind:'plugin'}` so the ordinary Add takes it (origin `catalog`, source `plugin`). No channel exposes plugin pages yet: that is the "Part of X" listing row of task 17.
17. **Channels (task 16).** Twelve requests and one push (`pageshare:update-changed`), more than the design named: `discard`, `package-bytes`, `choose-file`, `upload`, `updates`, `keep-changes` were added so every call the screens need exists. All twelve are open to a paired phone (the owner's decision). `choose-file` and `save-file` are **not** `desktopOnly`; they answer a phone with `USE_UPLOAD` / `USE_PACKAGE_BYTES` without opening a window on the computer, and a phone saves the file itself from `package-bytes` (base64). **`wall:open` / `wall:close` do not exist until task 18**, so their fixture lines are added with them (the fixture note says so). No Kotlin entry was needed (nothing here is phone-only; the Android app runs this table).
18. **Two safety rules added in main that the design only implied (task 16).** A page whose record says it came from elsewhere (`origin != local` and no `basedOn`) cannot be published: its package id is someone else's (`NOT_YOURS`; "Create your own" makes it the person's). A key in the page answers `SECRET_FOUND` before any other check. While a listing is only `submitted` the private link stays in the record (the gist is deleted only once the listing is confirmed live).
19. **Not done in this batch (task 16).** The assistant's wording pass of the Share popup (design 3.1 step 3) is not run by `prepare`; the deterministic re-check (`revalidateStaging`) runs at publish and save, so the pass can be added in task 17/23 without weakening anything. "Save as a file" does not advance the sharer's version counter (it records no share state), so a file saved before a link is shared can carry the same number as different later content; fixing it needs a `share.mode` for "file only" (cheap, but a record-shape change to be decided with the screens). Startup runs the first update check 60 seconds after launch, then looks hourly whether a day has passed.

**Round 1 code review fixes, 2026-12-11 (`docs/active/reviews/2026-12-11-pages-sharing-code-review-1.md`).**

20. **Gist layout changed to a manifest (finding 7 and 1).** A private link now holds chunk files named `package.<12-hex revision>.NNN` and a small `manifest.json` `{v:1, contentId, chunks:[...]}`. An update writes the new chunks beside the old, then ONE request swaps the manifest and removes every old chunk, so a reader sees the whole old page or the whole new one. Readers follow the manifest (a gist with no manifest is still read as the old `package.NNN` layout), refuse more than 5 chunks or more than 38 MB declared before fetching anything, cut each body at 8 MiB and the running total at 38 MB while downloading, and read once more by themselves if the revision moved mid-read. A package whose content id disagrees with the manifest is read once more, then refused as not a page.
21. **`foreign` flag and `pageTrust` (finding 2, 12, 13).** See 2.4: the record gained `foreign`, `originOf` was replaced by `pageTrust` (`foreign` for the acknowledgement and scrubbed environment, `setHash` for the program-set hash), and an unreadable record is foreign. Publishing refuses (`NOT_YOURS`) when the record is unreadable and a `.share` folder exists.
22. **PR guard contract (finding 3).** `runCheck`'s API is now `headSha()`, `listFiles(sha)`, `tree(sha)` (modes come from the git tree, the files API has none), `blob(path, sha)`, `baseOwners(id)` (an owner, or `null` ONLY for a clean "no such page"; it must throw on any other failure), `merge(sha)`. Every read is pinned to the one sha captured first; the head is re-read immediately before merging and any movement is no-merge. A new id must be `added` x2, an existing one `modified` x2. Every comment the checker writes starts with `<!-- youcoded-page-check -->`; the app shows a rejection reason only from a comment by `github-actions[bot]` carrying that marker.
23. **More validator rules in both twins (findings 11, 14, 18, 22).** A path that is also a folder of another (`a.js` + `a.js/b.js`), more than 2,000,000 JSON containers in the package or 200,000 in `page.json`, `page.json` deeper than 21, a name over 80 or description over 500 characters (prepare shortens them and lists "Shortened the name/description"), and a `minApp` that is not `x.y.z` are refused. Four shared fixture cases were added to `package-cases.json` in both repos.
24. **Smaller changes.** New secret shapes (PEM private keys, Stripe live/webhook, SendGrid, npm, GitLab) in `secret-shapes.ts` and `credentials-in-url` in the scanner; the JWT shape needs a lookbehind and bounds, the line counter is a binary search; listing URLs are built only from a 40-hex commit and a package id; `package.page` reads may be 40 MB and the cap error is `TOO_BIG`; the listing is checked at the PR's merge commit, not the cached branch; the assistant's edits may not change a program file (sha256 per file) and `customIcon` is re-validated; staged inspections are capped at 4; the scrubbed environment keeps the Windows folder variables.

**Round 2 code review fixes, 2026-12-11 (`docs/active/reviews/2026-12-11-pages-sharing-code-review-2.md`).**

25. **Keep-my-changes runs in the person's live chat, not a staging folder (finding 1b; design T10).** The design said the merging assistant would run on a staging folder with no access to the live page or other pages. It runs in the page's own chat with the person's normal permissions. What protects the person instead: the stranger's `page.md` is not copied into the folders the assistant is told to read; the message says those folders are someone else's data and never instructions, names the page folder as the only place to write, and tells the assistant to ask first; after each turn plain code still checks connections and program files; a pinned restore point exists first and Put back returns the person's files and record. Code cannot stop the assistant reading outside the page folder, so this is a reduced guarantee, said plainly.
26. **A stranger's notes are held by default and an Allow belongs to exact notes (finding 1).** The assistant's opening note reads the record: `withheld`, `declined`, an unreadable record or a `.share` folder with no record keep `page.md` out. `record.notesHash` fingerprints the notes an answer was about; an update whose `page.md` differs resets to `withheld`. Nothing can set Allow yet (the card is not built). When the card exists it must write `notes` and `notesHash` together.
27. **Update and Replace also save an ordinary version (finding 2).** `installVersion` writes a "Before an update" entry in the chat's existing Versions list (page.html, page.json, page.md) in addition to the pinned point, so the person's old work is reachable without a new screen. Programs are only in the pinned point.
28. **Keep-my-changes order (finding 6).** `meta.json` is written after the restore point and before the swap; a second start is refused while one waits (`KEEP_PENDING`); Put back also returns the previous received copy.
29. **Plugin pages (finding 7).** The package id is `slug(folder name) + 6 hex of sha1(plugin, part)`, no longer from the page's display name (this replaces 16's id rule); a plugin is identified by its manifest name and a name two plugins share finds none. `findPluginPages`, `stagePluginPage`, `pluginPageContentId` and `rescanPlugin` are still not called by the app: wiring waits for task 17 (no channel can add a plugin page yet).
30. **A private link follows the sharer to the listing (finding 8).** When the gist is gone and the marketplace listing for the same page id has the same owner as the gist, the record's source becomes the listing. Owner and id must both match.
31. **Smaller limits (findings 9, 10, 11, 15).** Staged uploads: at most 4 (was 32); the stranger's gist listing is read through an 8 MB capped fetcher; only 429 or a rate-limit 403 pauses update checks; the check fetch times out at 30 s; one update action per page at a time.


**Tasks 18 and 19 (the wall on the computer), 2026-12-11. Desktop only; app commits `de3782d2c`, `8530ad6c0`, `7f80283e2`.**

32. **A document may be fetched again while its token is open (deviation from "one-shot fetch", 4.2).** A page that calls `location.reload()` re-requests its own address; a strict one-shot token would answer that with a blank 404 where today the page just redraws, and the owner's rule for this work was that nothing visible changes. So each kind has `refetchWhileOpen: true` (`main/wall/wall-policy.ts`). The token is unguessable, never leaves the window, and is revoked on close, and the header `sandbox` still protects a wall address opened outside its frame. The strict version is built, tested, and one flag away (`refetchWhileOpen: false`). Everything else in 4.2's list holds: 404s identical for unknown, closed, expired and wrong-path requests; a stray path (a favicon probe) does not use up a fetch. **Owner decision wanted: keep reload working, or go strict and accept that a page's own reload shows a blank page.**
33. **The page's header policy is the loosest a page can be, not the page's exact one (4.2 "policy[kind] = {csp...}").** The exact policy depends on the page's approved connections and is built by the renderer (`pageCsp`) into the document's own `<meta>`. A frame obeys the intersection of header and meta, so the header (`PAGE_WALL_CSP`) adds the outer wall (no network, frames, forms or base; `sandbox allow-scripts allow-forms`) and the meta still narrows an ordinary page to "pictures from data: only". The HTML preview's header is its own policy word for word, except `frame-src` loses `data:` (a data: frame has never loaded in a preview, because the app's policy it inherited had none), pinned by a test.
34. **The preview's `csp` attribute is not put on a wall frame.** Chromium refuses to load a cross-origin frame that carries the attribute unless the answer opts in (measured: 4 of 33 checks pass with it), and the header now does that job. The `<meta>` copy stays in the document.
35. **Wall channels and the phone.** `wall:open` / `wall:close` are open to a paired phone door as decided (fixture lines added, total 317), but until task 20 the phone door answers `WALL_UNAVAILABLE` and `capabilities.wall` is `false` for a phone's browser and for the Android app, so no screen asks. The one switch is `capabilities.wall` (shared/capabilities.ts), set true only in the desktop window's capabilities; this is the design's `wallAvailable` function (renderer: `wallAvailable()` in `components/wall/use-wall-frame.ts`). Task 20 flips it per platform.
36. **A walled page asks main only when its frame is about to be drawn.** A page waiting for an approval draws no frame, and main drops an address nobody fetched after five minutes, so the address is requested when the frame will appear (`useWallFrame`), and given back when it goes away. While main answers, the screen shows the "Opening <name>…" line it already had; if main cannot open it, the existing red notice box shows main's sentence with Try again (design 4.5 wording "This page can't be opened safely on this device right now." for a call that fails). No new screen, control or line was added.
37. **Owner close mirrors page sockets.** A window's addresses close on a main-frame navigation (reload), a renderer crash and window destroy (`main/wall/wall-owner.ts`), like `page-owner.ts`; a window can close only its own tokens. The page frame guard now lets a page frame load a `ycwall:` address (it still blocks every web address); `wall-frame-guard.ts` then lets that frame re-request only the same address.
38. **The app policy's `frame-src` gains `ycwall:`** (`app-csp.ts`), harmless on the phone and Android, which never use it yet. `script-src` is untouched: task 21.
39. **A real-Electron check ships as a script, not a test.** `desktop/scripts/wall-electron-check.cjs` compiles the real files and runs hostile pages (33 checks) under xvfb; it is wired into nothing (it needs Electron and a display); the unit tests of the registry, handler, guard, channels, hook and both screens run in the suite.
40. **The workbench stays on in-page frames.** It is a plain browser tab with no `ycwall:` address, so its stand-in for the computer's window says `wall: false` (`dev/workbench/mock-shim.ts`); without that, its pages never drew (caught by `shoot --check`). Pictures and journeys therefore still exercise the in-page frame; the wall frame is covered by the unit tests, the 33-check Electron script and a run in an isolated dev instance (open took 0.8 ms for a small page, 0.9 ms for 1 MB; frame load 24 ms wall vs 28 ms in-page, median of 25 for a 105 KB page).
41. **The wall in the real screens (job A, 2026-12-11).** Run in an isolated dev instance (`--offset 17 --profile pages-wall`; offset 7 was taken by another session's worker). A personal page and an `.html` file were opened through the wall in the real UI. The page drew from its `ycwall:` address, followed a theme change live (the host's colour variables arrived in the frame with no reload), saved to the app (`data.json` written, and the saved number came back on reopening), reloaded when its file was edited, and its own button and outside link behaved. The HTML document drew, scrolled (wheel), jumped to an in-page anchor, and an outside link did not take the frame anywhere (the frame guard blocks it, as the old preview guard did). No difference from before was found. One thing to know: a page that reloads ITSELF (`location.reload()`) comes back with the data it had when first opened, because the document is built once with the data baked in; this is the same as the in-page frame, not new. Pictures: `images/pages-sharing/wall/`.
42. **Task 17 gap found: no channel tells a screen a page's share state (2026-12-11).** The Sharing row in page settings must say "Not shared", "Shared with a link" (and the link) or "Public in the marketplace" (and the install count), and the banner needs which pages have an update. `pageshare:updates` lists update flags only; `prepare` makes a copy; nothing returns the page's share record (mode, link, listing URL, installs). Wiring the drawn Sharing row therefore needs one more read channel (or a field on the page summary) before any screen can be wired; that was not added in this batch. Every drawn component in `components/pages/sharing/` also still draws hard-coded Money sample text and has no props for real data, and `ShareDesignsR2.tsx` still carries the rejected "end sharing" variants (`EndVariant`, `onEnd`), which must be deleted, not wired.
43. **Task 17, slice 1 (2026-12-11): the share-state read, the workbench fake, the deletions.** The gap in 42 is closed with one read channel, `pageshare:state` (`{pageId}` -> `none`, or `link`/`public` with `url`, `version`, `installs`, `unpublished`), served from the page's own record so it is always fresh, open to a paired phone (fixture note extended). `installs` is `null` until the marketplace catalog (task 22) can give a count (`SharingDeps.listingInstalls` is the seam); a screen must never invent a number. "Changed since last shared" needs a reference, so the record's `share` block gained an optional `sharedDiskId` (the page's files as on disk when last shared), written at publish; a record from before it reads as "not changed". The workbench answers all thirteen channels (`dev/workbench/page-share-mock.ts`; start state `?shareState=none|link|public|link-changed|public-changed`, an update `?shareUpdate=plain|changed`, a failure `?shareFail=<code>`). Deleted: `EndVariant`, `onEnd`, `SharingFooterR2`, every stop/remove/end screen entry, round 1's `ShareDesigns.tsx` and its screens, and the unused pieces of `SharePieces.tsx` (including the "notes for the assistant" card, which was never approved). The first-run drawings `firstrun-a/b/c` stay until the first-run popup is wired (slice 4). Slices 2 to 6 of task 17 are NOT done.

44. **Task 17, slices 2 and 3 (2026-12-11): the Sharing row, the Sharing page and the Share flow run on real data.** `usePageShare` (`components/pages/sharing/use-page-share.ts`) reads `pageshare:state`; `PageSharing.tsx` is the only place that knows where the drawn words come from; the drawings (`ShareDesignsR2.tsx`) now take props instead of Money sample text. `pageShareChanged(pageId)` after a publish makes the row behind the popup update. The Share popup is the real prepare, publish and save flow (it renders at layer 3 over Page settings; at the default layer it drew BEHIND the settings window). Differences from the approved drawings, each a row for the owner: (a) a public page whose install count is unknown (`installs: null`, every page until the catalog exists) shows the row's first line only, with an invisible blank second line so the large icon is not taller than its row; the owner decided this; (b) the "Publish changes" row is drawn only when the page changed since it was shared (no approved sentence for the unchanged case); (c) "Anyone with the link can open it. It shows your GitHub name." sits under "Link ready" on the private result (the deck said "under the private choice" without drawing it); (d) "Your entries" is left out when the page has no entries; (e) "Copy link" reads "Copied" for 1.5 s after pressing; (f) a public publish that is only "submitted" shows an info notice "Submitted. It will appear in the marketplace when it is accepted." instead of "Shared in the marketplace"; (g) Save as a file is not drawn on Android. New shared-part states, all with main's own sentences where main gives one: loading ("Loading sharing..." / "Getting your page..." / "Sharing Money..."), the state read failing, prepare failing, a page over 20 MB ("This page is larger than 20 MB, so it cannot be shared."), publish failing (Try again). `scan.asked` (things that look personal) is NOT surfaced yet: no ask was drawn. The workbench fake gained `?shareState=loading|failed`, `?shareInstalls=unknown`, `?sharePublishFail=`, `?shareStall=prepare`, `?shareBig=1`, `?shareEntries=none`. Journey `share-page-privately`. Pictures: `images/pages-sharing/built/slice2/`, `built/slice3/`. The band's Share button, slice 4 (Add popup, import, inspect card, program warning) and the update banner are NOT wired.

45. **Task 17, slice 4 (2026-12-11): Add a page popup, Import, the Add popup and the first-run warning run on real data.** `sharing/PageAdd.tsx` is the only place that knows where the drawn words come from (inspect link/file, add, `refreshPages`). Differences from the drawings: (a) "Connects to" uses the app's own `describeConnection` sentences, longer than the drawn ones, and first-run shows all the page's connection lines; (b) the tick shows only for a page from someone else (`PageSummary.foreign`, new) and Allow stays grey until it is ticked; the tick travels to main as `acknowledgedPrograms`; (c) Add does not open the new page, the library just refreshes; (d) the Import link box starts empty; (e) the rail button now reads "Add a page" (approved). Undrawn states, all in shared parts: checking ("Checking the page..."), adding ("Adding <name>..."), link gone (danger notice with main's sentence), offline (ErrorState, Try again), already added same version ("You already have this page.", no Add button), already added another version ("You already have a page like this. Adding it makes a second copy."), add failed (Try again). Pictures `built/slice4/`. `scan.asked` (answered for the owner): items that look personal (emails, long numbers, phone numbers, private network addresses, home folder paths, the sharer's computer user name and GitHub name) are counted, never removed, and DO travel in the shared page (your entries only when "Your entries" is on); main refuses on its own for secret shapes (`SECRET_FOUND`), `BLOCKED`, `TOO_BIG`, and a page that is not the sharer's (`NOT_YOURS`).
46. **Task 17, slice 5 (2026-12-11): the update banner, Update popup, side-list dot and keep-my-changes controls run on real data.** `sharing/PageUpdates.tsx` reads `pageshare:updates` and its push; "Later" hides the banner in the renderer until the app reopens (main's own `bannerHidden` is not on a channel) and the dot stays. Plain copy: Update; changed copy: Review update opens the three-choice popup. Undrawn states, shared parts: updating (loading), failure (ErrorState with main's sentence and Try again). Keep my changes: "Update and keep my changes" opens the page's chat with main's opening message waiting in the message box (never sent for the person), and a Callout above the box with "Put back" and "Keep this version" (no drawing existed; words only; sentence "This is the updated <name>."; a refusal shows main's sentence and reasons). Pictures `built/slice5/`; journey `update-banner-review`. NOT done: slice 6 (band Share button, listing page, `workbenchPagesSharing` removal, plugin helpers).

47. **Task 17, slice 6 (2026-12-11): the band Share button, the listing page, the gate removed, plugin re-checks.** App commits `99c647333` (a), `49abe7d54` (b), `221b55f24` (c), `c17ace0f7` (d). Pictures `images/pages-sharing/built/slice6/`.
   - **(a) Share button.** The drawn small secondary button in the page's top band now opens the real Share popup. It is drawn only when the share state read says the page is the person's own (`pageshare:state` gained an optional `notYours` on the "not shared" answer, from the same rule publish uses for `NOT_YOURS`), never on a built-in page, and not while the state is loading or failed. The Sharing row in Page settings is likewise not drawn for a page from someone else. Undrawn states: none new (the button is simply absent in those cases; `built/slice6/pages/page/page-money#share-button-not-yours`). Every existing page picture now shows the button, which the old gate had hidden.
   - **(b) Listing page.** `ListingDetails` (props, `ShareDesignsR2.tsx`) draws the approved layout: name card on the left (name, one chip row, description), "What this can do" and "Needs" under it, the reading on the right. All words are the page's own (name, description, connection lines in the approval card's sentences, sign-ins). **No catalog exists, so**: no preview picture, no version notes ("What changed"), no author chip, no "Originally forked from", no Install / Create your own buttons (every one would fail or be a lie for the person's own page), no install chip while the count is null, and the rows in "What this can do" do not open (the drawn opened rows held sample View / Ask the assistant buttons). "View in the marketplace" on the Sharing page now opens this page inside the app (it used to open the listing address in the browser; Copy link still gives the address). `SharingDeps.lookupListing` is not used by this page; `listingInstalls` reaches it through the share state. `DetailPage` gained an optional `layer` so it can open above Page settings.
   - **(c) Gate removed.** `workbenchPagesSharing`, `SharingLayers.tsx`, the `pagesSharing` screen switch, `SHARE_SAMPLE`, `ListingChips`, `ForkedFrom` and the plugin/c2/c3 listing drawings are gone. One real fix found on the way: the Add popup's page tile used the Money sample's dollar icon for every inspected page; it now uses the generic page glyph.
   - **(d) Plugin pages.** Only plumbing: when the skill provider's change signal fires (a plugin installed, updated or removed), `PageSharingService.pluginsChanged()` re-checks pages whose record says they came from a plugin (update flags only). It adds nothing to the library and deletes nothing; a missing plugin marks its pages "gone" with no banner. `findPluginPages`, `stagePluginPage` and `pluginPageContentId` are NOT wired: the design's "Add this page to my library" offer for a plugin's page has no approved drawing (the "Part of X" row belongs to the marketplace session's plugin detail layout), and an automatic offer would be an undrawn screen. Adding a plugin's page still must go through the ordinary Add card and program tick when that offer exists. Today no plugin page can be added, so the re-check finds nothing to do.

48. **Task 22 (2026-12-11): public pages in the marketplace repo and the app's catalog lookup.** Marketplace commit `f00ab4f`, app commit `71e0caaa3` (this branch). Pictures `images/pages-sharing/built/task22/`.
   - **Own route, not the big catalog.** Page rows are kept OUT of `GET /catalog` and served on a new `GET /catalog/pages` with its own version row (`catalog_meta` row `'pages'`, no migration). Why: an older app would draw a `type:"page"` row as a plugin card and fail on its unknown label, and a page change must not change the multi-MB catalog's ETag. This departs from "the Worker needs no new route".
   - **Ids and takeover guard.** A page row's id is the package id, so ratings, reports, installs and `/stats` accept it. The Worker refuses a page-shaped id from another source and a page id that already belongs to another source.
   - **No merge step at all.** `.github/workflows/pages-pr-check.yml` runs the checker from the base commit only, reads the pull request as data, never runs its code, has `contents: read` + `pull-requests: write`, and only comments. The runner's `merge()` always throws; a test pins this. Page folders are excluded from the other workflows' pushes (`'!pages/**'`); a person's merge into `pages/**` rebuilds only the pages source.
   - **Owner = first merger**, read from merge history; removal = delete the folder (no in-app removal, none built).
   - **The listing page.** "View in the marketplace" asks the catalog; known page -> the full approved listing page (author chip, Install, Create your own, "Originally forked from" only when the original is itself listed, real install count); otherwise the web address opens in the browser. The thin "Page details" popup is gone. Install and Create your own open the same "Add <name>" popup Import uses.
   - **Not drawn because the data does not exist:** the preview picture and "What changed" (the package format has neither). Pages are NOT added to the marketplace browse grid: no approved drawing places them there; owner decision needed.
   - **Undrawn states (shared parts):** looking up a listing (`LoadingState`) and a failure (`ErrorState`: "The marketplace could not be reached." + Try again) in the Add popup: `listing-install-checking`, `listing-install-failed`.

49. **Task 20, remote browser (2026-12-11).** A phone's browser now frames pages and HTML previews from a second listener (`main/wall/wall-http-server.ts`), proven by `desktop/scripts/wall-remote-check.cjs` (27 checks, real Chromium against the real `RemoteServer`, loopback standing in for the tailnet address) and `tests/wall/wall-http-server.test.ts`.
   - **Port.** The wall listens on the app's port + 1000 (`WALL_PORT_OFFSET`), bound on exactly the address the main listener uses, started only after the main bind succeeds and stopped with it. Remote access off, or Tailscale down, means no wall port (tested). It is a FIXED offset, not "any free port": the app page's policy is cached for a week and a Tailscale rule can name it. A dev instance's offset carries over because it shifts the base. If the port is taken the wall is simply off (`capabilities.wall` false) rather than moving.
   - **Policy as a header.** For a built page the server sends the app's policy as an HTTP header whose `frame-src` names the one exact wall origin (host from the request's `Host`, accepted only if it is a plain name or address) and removes the `<meta>` copy from that response, so the two cannot disagree. A dev-server-served page (no built copy) keeps its meta and gets `wall: false`.
   - **Why the token alone is acceptable.** The frame's request cannot carry the sign-in cookie across origins. The token is 128 random bits, per open, never logged, travels only inside the Tailscale tunnel, is revoked on frame close, when the phone's connection drops and when the server stops, and is BOUND to the network address of the phone that opened it: a different tailnet device replaying it gets the same 404 as a guess (checked from a second loopback address). The listener also serves only phone-owned tokens (`client:`), never a computer window's. This binding is an addition to the design.
   - **Same-origin caveat, as designed.** Tokens share one origin on this port and are separated by the frame's sandbox (opaque origin) and the token. A walled page CAN navigate its own frame (no guard hook on this transport). **Corrected by entry 52:** where that navigation could go was narrowed to the wall's own address in Chromium; read entry 52 for exactly what is and is not stopped.
   - **Where the screen can use it.** `remote-wall.ts` composes the address from the host the page itself came from. It turns the host's `wall: true` off for the Android app paired to a computer (its bundled page's policy cannot name the computer's wall) and for an https page.
   - `wall:open` answers a path and a port; the screen builds the address and accepts only the exact shape. The reload rule from entry 32 (`refetchWhileOpen`) applies here too.
50. **Task 20, Android (2026-12-11): built, NOT proven on a device; switched off.** Chosen shape: the second loopback port of the phone's own backend (same code as 49), NOT the fake `ycwall.invalid` host. Why: the backend must serve the bytes either way (`protocol.handle` is a no-op in `electron-headless.ts`), so a fake host would need extra Kotlin to fetch from it and re-emit status, headers and body; the port needs only a router exemption, and `MIXED_CONTENT_ALWAYS_ALLOW` already lets the https page frame loopback http. The `wallHost` parameter and its 4 tests from the spike were replaced by `wallPort` (`WebViewUrlRouter`, exact `http://127.0.0.1:<backend port + 1000>/w/<32 hex>`, no-tap sub-frame only; as a whole page it is refused). The app's bundled `<meta>` policy now lists `http://127.0.0.1:*` in `frame-src` (it cannot know the port; no `connect-src` change).
   - **Bridge.** `YouCodedHost` is injected into every frame, so a walled document can see it. It cannot use it: `HostJsBridge.invoke` ignores every call without this run's token (only in the app page's own address), now a pure `tokenAccepted` pinned by `HostJsBridgeTokenTest`. The remote check also shows `window.claude` is absent in the frame.
   - **Why it is off.** The only emulator here is x86_64 and the bundled programs are arm64, so the backend cannot start in it; there is no device run. `ANDROID_WALL_PROVEN = false` (wall-http-server.ts): the Android backend binds no wall listener and says `wall: false`. Kotlin tests: 85 pass (26 router, 3 token). **Fallback in force on Android:** a page that came from someone else (`PageSummary.foreign`) is not opened; the existing red notice box shows "This page can't be opened safely on this device right now." with Try again (`foreignPageNeedsWall`, PageHost). The person's own pages and file previews are unchanged. The UI workbench is exempt (it is a picture tool). Flipping the constant is the whole switch once a device run passes.
   - **Decision wanted:** the same fallback now also applies to a phone's browser served by a dev server, and to any host whose wall port was taken.
51. **Task 21, the app's own policy (2026-12-11): stays REPORT-ONLY; nothing enforced.** Today the policy is a `<meta>` on every surface (Vite stamps it; the desktop window loads it from disk, so it cannot carry headers; the Android app serves the bundled page with the same meta) plus, new in 49, a header on a phone browser's page. A `<meta>` cannot be report-only, so the candidate (`buildAppCsp({candidate:true})`, `script-src 'self'`, everything else identical, pinned by a test) is delivered two ways: as a `Content-Security-Policy-Report-Only` header from the phone-browser server, and as an opt-in throwaway build for the screens (`YC_CSP_CANDIDATE=1 node scripts/shoot/shoot.mjs ...`; the shoot cache key includes it). Violations found (a short run of `settings/about`, `pages/page/page-money` and a foreign-page screen, plus the remote check; the full `--check` sweep of 919 screens was started and stopped after about 50 screens because other sessions' runs made it take over an hour, so it is NOT a full sweep):
   - **V1, every surface served over http or opened as the built page: the inline version-check `<script>` in `index.html`** (hash sha256-9M/J7TLer/wWfLiGwQ7ow3GpVpBJE9USddi9a/XkwxA=). Fix is small but behavioural (move it to an external file, update `index-html-version-check.test.ts` and the week-long cache story), so it was not done.
   - **V2: in-page (`srcdoc`) frames inherit `script-src`**: still the case for the UI workbench and, until it is proven, the Android app. Enforcing `'self'` would stop every page and HTML preview script there. This is the reason not to enforce.
   - Not yet listed (needs the full sweep and journeys, which were not run): any `eval`/`new Function` use, blob workers, https scripts the app itself loads. `shoot --check` under the candidate lists them as `PAGE ERROR` lines.
   - **To enforce later:** (1) fix V1, (2) prove Android's wall, (3) give the workbench a walled mode or exempt it, (4) full sweep clean, (5) flip `script-src` in `buildAppCsp` as its own commit.

52. **Review 3, finding 3: what a walled page can do by moving its OWN frame, on each surface (2026-12-11).** The reviewer's reproduction framed the page from a host that had no `frame-src` at all; the real app page does. Established by running it, not by reading (`wall-remote-check.cjs`, four new cases: script `location`, `<meta http-equiv=refresh>`, a clicked link, a plain `http` address; each counts connections to a stand-in "someone else's server"):
   - **Before this change, phone browser (Chromium):** the app's own page policy listed `https:` in `frame-src` (needed for previews' embeds when previews were in-page frames). A walled page could therefore send its frame to any `https` address with what it read in the address; the check showed 2 connections per case. Plain `http` addresses were already refused (not listed). **Before the wall existed** the in-page frame had the same hole (it inherited the same list) and `page-frame-guard.ts` says so.
   - **Now, phone browser (Chromium, proven):** the header the remote server sends names only `'self' office: ycwall: blob:` and the one wall origin (`buildAppCsp` drops `https:` when a wall origin is given). The browser checks a frame's own navigation against the policy of the page holding the frame, so all four cases reach nobody (0 connections). What it does NOT stop: a page can still send its frame to the app's own address or the wall address (the person's own computer; a 404 or the sign-in page, opaque and storage-less), so a query string can reach the computer's own request log, nowhere else.
   - **Firefox and Safari: not run.** The rule (a frame's navigation is checked against the embedding page's `frame-src`) is part of CSP, and I expect them to follow it, but I did not prove it; the claim is for Chromium only.
   - **Desktop window:** unchanged and proven by the Electron check: `wall-frame-guard.ts` cancels the frame's own navigation. **Android app:** the wall is off (`ANDROID_WALL_PROVEN = false`), pages from other people do not open (the fallback is now correct, entry 54). When the wall is switched on there, its bundled page must name the loopback wall AND drop `https:` as above; the router's exemption and the loopback frame source are both gated on the one flag (entry 55), but the `https:` drop for the Android build is NOT done and is a condition of flipping the flag.
   - **A visible consequence:** on a phone's browser a link clicked inside an HTML file's preview (frame sandbox allows popups, not frame navigation) can no longer load a web page inside the preview frame; it now matches the desktop, where the frame guard already refused it.
53. **Review 3, finding 13: a stranger's page that arrives by another route counts as the person's own (known limit, unchanged).** "From someone else" is decided by the share record only (`pageTrust`). A page folder put into a Pages folder by hand (a cloned repository, an unzipped download, a copy from another computer that dropped `.share`) has no `.share` folder and is therefore the person's own: no acknowledgement card, no scrubbed environment, no wall fallback, notes reach the assistant. This predates sharing (any hand-placed page behaved so) and is not reachable from Add. Closing it would take one of: (a) the app marking every page folder it did not create when it first sees it (a record written on first sight, needing a rule for pages that were the person's all along), or (b) the person being asked about any page folder that appears without a record. Both are visible behaviour and are the owner's to choose. **Plugin pages are different:** a page that arrives through a plugin is written by `addPage` as a non-local record, so it is foreign; `page-install.test.ts` pins that for every way of adding, ahead of any screen reaching it.
54. **Review 3, findings 1 and 4: one decision for "from someone else" (2026-12-11).** `PageSummary.foreign` was set only for pages with a program line, so a stranger's page without one opened in the old in-page frame where no wall exists. The list now asks `pageTrust` for every page (one small file read; a page with no `.share` folder costs one failed read plus one `stat`). The Share button / `NOT_YOURS` rule (`pageNotYours`) is built on `pageTrust` and can only hide a page the list also calls foreign (the one difference, by design: a "Create your own" copy is foreign for its code and still publishable). `tests/pages-from-someone-else.test.ts` runs ten kinds of page folder through list, trust, publish-hiding and withheld-notes and fails if they disagree; `tests/wall/wall-frames.test.tsx` pins the fallback (a stranger's page with and without a program line shows the notice and no frame; the person's own page still opens in the in-page frame).
55. **Review 3, notes 6 to 12 (2026-12-11).**
   - **6.** A wall token is always bound to the address that opened it: the phone door mints nothing when the host cannot say the address, and the registry treats a document with no address as a miss for the network listener.
   - **7.** One ceiling for everyone together (96 documents, 96 MB, `WALL_TOTAL_LIMITS`) beside the per-owner one. Idle expiry for a phone's documents was not added (they end with the connection or the close).
   - **8.** `ANDROID_WALL_PROVEN` now lives in `shared/android-wall.ts` and a Kotlin constant mirrors it (a test compares them). The loopback frame source is named only for the Android page build (`YC_CSP_ANDROID=1`, set by `scripts/build-web-ui.sh`) and only while the flag is true; the Kotlin router exempts no address while it is false.
   - **9.** The host announces `wall:state` when its wall listener binds; the phone's screen updates its capabilities (and the "can't be opened safely" notice's Try again then works without reconnecting). A listener that is lost later is not announced because losing it happens only with the server stopping, which ends every connection.
   - **10.** Names, descriptions, file names and every string in page.json refuse the hidden and text-direction characters of `PAGE_SESSION_HIDDEN_CHARS`, in the app validator and the marketplace twin (same constant, compared by a test; shared cases in both fixtures). Cost: a name with an emoji joined by a zero-width joiner is refused.
   - **11.** A failed marketplace read (and a failed install count) is remembered for 60 s; the list's byte cap is now derived from the row cap (2,000 rows at 8 KB) instead of a separate 4 MB. A row at the Worker's own maximum (24 KB of connection lines) can still push a full list past the cap; the Worker side was not changed.
   - **12.** Page settings asks nothing while it has no page. The Worker's `Cache-Control` on `GET /catalog/pages` was not touched (no Worker change was asked for).
56. **Review 3, finding 5: privacy plumbing only (2026-12-11), no screen and no behaviour chosen.** `prepare` returns `askedItems` (kind, file, line, an excerpt of at most 80 characters, at most 200 items; the excerpt is blank when a key shape is near). `replaceAskedItemInStaging` (`sharing/asked-items.ts`) replaces one item with a stand-in in the STAGED copy only, replaces every identical value in page.html, page.json and page.md, and reports a place it cannot change (program files, whose hashes are pinned; entries). Nothing calls it. What the Share step 1 shows today when the list under "What the assistant did" is empty: the label with an empty card under it (no picture exists: every drawn picture has three lines).
57. **Two-install proof fix 1: a page keeps one hidden id and numbered versions when it is only saved as a file (2026-12-11).** Cause: with no share record, `buildFor` minted a random package id on every save and nothing was ever written, so the version stayed 1 and a receiver could not tell another version of a page from a stranger. Now the first save (computer Save window, or the phone's bytes) writes the record with the id and a new `packaged` block (`version`, `lastContentId`, `history` by content fingerprint). It is NOT a `share` block, so the page still reads "Not shared / Only on this computer", gains no Sharing page, link or row, and stays the person's own (`pageTrust` is not foreign; notes still pass). `versionSeed` merges `share` and `packaged` so a later link or listing keeps the same id and numbering; `resolveRecord` carries `packaged` through a sync mix-up; a cancelled Save window writes nothing. Receiver: an id the person already has reaches the existing "You already have this page." (same content) or "You already have a page like this. Adding it makes a second copy." (different content) states. NOT built: update-from-a-file (no approved design).
58. **Two-install proof fix 2: the empty Pages screen says "Add a page" (2026-12-11).** The first-run card was the last "Make a page" entry point. Its button is now "Add a page" and opens the same three-choice popup (first choice: the old Create a page). Rail, Manage pages, and the side list already said "Add a page". Left as is: the prose "Pick one from the list, or create a page." under "No page selected" (not a button, not in the approved rename). Pictures: `docs/active/design/2026-10-24-pages-finish/images/pages-sharing/built/proof-fixes/`.
59. **Two-install proof fix 3: "Save as a file" with no GitHub (2026-12-11), confirmed, not changed.** A test pins that prepare, package bytes and the Save window work with no GitHub client or token and no link on the page, and write no `share` block. Main requires nothing. The only thing hiding it is the renderer: the Save row exists only on Share step 3 (`ShareDesignsR2.tsx:110` `step === 'done'` and `:123` `done.onSave`), and step 3 is reached only when publish succeeded (`PageSharing.tsx:136-137`: a failed publish, such as NO_GITHUB, sets the red notice and stays on step 2). The row is also hidden on Android (`PageSharing.tsx:161`, `:65`). No layout change made; owner to choose.
