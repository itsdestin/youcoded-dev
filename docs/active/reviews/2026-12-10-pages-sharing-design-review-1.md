---
status: active
date: 2026-12-10
reviews: docs/active/specs/2026-12-10-pages-sharing-technical-design.md
against: docs/active/design/2026-10-24-pages-finish/pages-sharing.questions.json (+ .answers.json), docs/active/specs/2026-12-04-pages-sharing-marketplace-boundary.md
---

# Pages sharing + walled address (#217): independent design review, round 1

Reviewer did not write the design. Paths are under `youcoded/desktop/` unless stated. Nothing was changed except this file.
Scope read: whole design, boundary doc, deck rows W-b-asked / W-b-screens / W-b-behind / W-b-choices / Q-b-end and the saved answers, and the code named below. Not read: Worker ratings/reports routes, `wecoded-themes` (not in this worktree), Android Kotlin beyond `WebViewUrlRouter.kt`.

## Verdict: READY AFTER FIXES

The design is thorough and its security posture is mostly sound (positive allow-list, validate-before-write, no archive format, approvals by fingerprint). Four items must change before building: B1-B4.

---

## Blockers

### 1. [blocker] The "three-way text merge with the `diff` package" does not exist
- Design 3.8.1 step 2 relies on "`merge` from jsdiff (v9)". `node_modules/diff` is 9.0.0; `libesm/patch/` holds only apply, create, line-endings, parse, reverse; `rg "merge" libesm/index.js` finds nothing. The only `diff` uses in the app are `diffLines` (`renderer/components/diff/diff-rows.ts:1`) and `structuredPatch` (`main/harness/tools/edit.ts:3`).
- Effect: task 13 would fail at the first test, and the whole "clean merge without the assistant" tier is fiction.
- Fix (also the simpler option, see 8.1): make "Update and keep my changes" assistant-only. Inputs base/mine/theirs go to the staging-folder assistant; deterministic checks (finding 11) run on the result; preview; undo. Delete the text-merge tier and the "files only in theirs / removed by theirs" prose. If a mechanical tier is wanted later, add `node-diff3` deliberately as a new dependency.

### 2. [blocker] Android (and remote-browser) wall transport will not load as designed
- Verified: `app/src/main/kotlin/com/youcoded/app/ui/WebViewUrlRouter.kt:252-257` refuses any sub-frame navigation that is not `about:*` and has no user gesture (`if (!hasGesture) return true`). An `<iframe src="http://127.0.0.1:<port>/<token>">` is exactly that. Design 4.2 says "No new Kotlin file expected" and treats it as unverified; it is in fact blocked by existing code and needs a Kotlin change plus a Kotlin test (the router has tests; the design lists none).
- Verified: the app CSP is a build-time `<meta>` (`shared/app-csp.ts` header; `frame-src 'self' office: blob: https:`). A per-install loopback port or a tailnet address cannot be listed in a stamped meta, so "`frame-src` gets the loopback origin" (4.2 table) is impossible as written. Options: `frame-src http:` (widens), or serve the app CSP as a header per transport, or a fixed well-known wall port with a fixed host (loopback only).
- Fix: add to 4.2 (a) router exemption keyed to the wall origin only (exact scheme+host+port from the headless backend, not "any http"), (b) how the CSP admits the wall origin per transport, (c) a mixed-content check (page is served from `https://appassets.androidplatform.net`; framing `http://127.0.0.1` depends on WebView mixed-content settings, not read), (d) move the Android/remote spike to the FIRST wall task (finding 22) and make "no fallback to srcdoc" a visible, specific error.

### 3. [blocker] The program "tick" and the "programs stay desktop-only" rule are not enforced in main
- Verified: `pages:approve` (`main/ipc/pages.ts:84-94`) is phone-open (`tests/fixtures/phone-open-channels.json:151`); `PagesService.approve` (`main/pages/pages-service.ts:347+`) receives `remote:boolean` but the only remote refusal is typed keys (`:409`). Nothing refuses recording a `program` line from a remote door, and nothing in main knows about a tick: the tick is a disabled button in the renderer (`page-connections.tsx`). Design 3.7 and T2 present the tick and the phone refusal as security controls. A crafted `pages:approve` (a paired phone or a remote browser) records the program approval with no tick; `pages:run-program` (desktopOnly) then runs it on the computer.
- Fix: for pages with `origin != local`, `approve` takes an explicit `acknowledgedPrograms:[connectionId]` and main refuses a program line without it; refuse program lines entirely when `opts.remote`. Test both (a table test over `door`). The deck says "From a paired phone, programs stay refused"; this is how that becomes true.

### 4. [blocker, for build order] Public publishing rests on an unverified auto-merge and it is scheduled last
- The deck's b4 says the page "appears in the marketplace". The only publisher (`main/github-fork-publish.ts`, `forkPublish`) opens a PR and returns `{prUrl, prNumber, username}`; it hard-codes `heads/main`. `wecoded-themes` is not in the worktree and the design admits it could not check whether it auto-merges (3.10). Section 9.2 T-1 ("verify before building 21") puts the check at task 21 of 24, after the popup that depends on it (16).
- Also uncovered: 3.2 describes a first publish only. "Publish changes" on a public page (s-set-pub) is a PR that modifies an existing `pages/<id>/`; CI's owner check (author == id's recorded owner) is described but the app-side flow (PR to existing id, "waiting" state, version bump) is not. A PR from a fork by an unknown author running `pull_request_target` is the classic repository-takeover pattern: the design must say the workflow checks out only data, never the PR's code, and runs with a token scoped to merging only.
- Fix: make "registry repo + CI + auto-merge proven on a throwaway repo" task 0, before UI (16). Add the update-publish flow to 3.2.

---

## Should-fix

### 5. Section 1 factual claims: results
Checked 29 claims. **Correct (with evidence):**
`PageHost.tsx:1018-1025` sandbox `allow-scripts allow-forms`, `name`, `srcDoc`; `:473` `e.source` check; `:1010-1014` approval card replaces page; `page-theme.ts:650-659` `default-src 'none'`, `connect-src 'none'`, `img-src data: blob:`, `base-uri 'none'`, `frame-src 'none'`; `page-versions.ts:18` four files; `:25` `MAX_VERSIONS = 40`; `page-program.ts:102` `env: { ...process.env, ...interp.env }`, `:40-44` `lstat` + `isFile`, interpreters `.mjs/.js/.cjs/.py/.sh`; `ipc/pages.ts:216-232` desktopOnly run/stop; `pages-store.ts:116` `safeSlug`/dot refusal, `:140-141` program approved only while hash matches; `github-auth.ts:50` SCOPES `repo read:org gist workflow`; `github-client.ts:59` `GITHUB_AUTH_ERROR_CODE`, `:155` `anonymous` option; `main.ts:454-461` scheme registration (office: `standard, secure, supportFetchAPI`); `EditorFrame.tsx:943`, `HtmlView.tsx:44`, `ArtifactThumbnail.tsx:236` the only `<iframe>`s in the renderer besides PageHost (my own grep: 4 iframes, so "Office and the app's own screens are the only remaining frames" is right); `remote-server.ts:475` `maxPayload` 50 MB; `main/office/office-protocol.ts` token-as-hostname `:117`, `realpath` `:55-67`, `nosniff` `:168`; `fixtures/phone-open-channels.json:296` `theme-marketplace:publish`, `:87-91` `github:*`; `automation-store.ts:80` `jobs.json`; `propose-automation.ts:132` `draftFromProposal`; `theme-marketplace-provider.ts` `publishTheme` `:340`, 10 MB caps `:30,:35`, per-file `fileProblem`; `claude-code-registry.ts:87` `listInstalledPluginDirs`; `pageshare`/`wall`/`page-staging`/`ycwall` do not exist (rg over `src`); no `setAsDefaultProtocolClient` anywhere; `PageHost`/`PagesView`/`SharingLayers.tsx` hooks exist.

**Wrong or overstated:**
- 2.2 "`GH_TOKEN_RE`, `ANTHROPIC_KEY_RE`, `SECRET_SHAPES` from `main/dev-tools.ts` (reused, not copied)": all three are file-private `const`s (`dev-tools.ts:18,19,24`); only `redactLog` is exported. Fix: export one `findSecretShapes(text)` from a small shared module and have `redactLog` use it (and add a test pinning both).
- 1.7 names `pages/preview-frame-guard.ts`; it is `main/preview-frame-guard.ts`. 1.3 names `main/pages/page-device-address.ts`; it is `shared/page-device-address.ts`. Cosmetic, but the build tasks reference them.
- 3.8.1 jsdiff `merge` (finding 1).
- 1.2/3.9 "History cannot hold program files" is right, but the design then proposes to store whole packages 40 deep (finding 14).

### 6. Package file set is never defined
2.2 says program files "and any file those programs import from the page folder"; 3.5 hashes "every package file that is not page.html/page.json/page.md". Nothing says how imports are found (impossible in general for `.sh`/`.py`/dynamic `import()`). With a positive allow-list the builder either includes more than the person expects, or a program's helper silently does not travel and the page breaks.
Fix: `page.json` gets an explicit `programFiles: []` list (written by the assistant in "prepare", checked by code: every listed file exists, plain file, extension allowed, size cap), and the package contains exactly page.html/json/md + `programFiles`. Anything else in the folder is shown in the Share popup as "not included".

### 7. Program-set hash touches more places than the design says
Approval hash is checked in `pages-store.ts:140` (cached listing), `pages-service.ts:363-371` (approve) and `:643-645` (run). 3.5/task 9 names only "the listing". If run still hashes the entry file, the "helper changed, approval kept" hole stays open at the one place that matters (the spawn). Fix: one `programApprovalHash(record, dir, file)` used by all three; a test that changes a helper only and expects the RUN to refuse.

### 8. `pageshare:inspect { file: bytesOrPath }` accepts a path from the caller
From a phone door a request carrying a path would make the computer read an arbitrary file and describe it (name/description fields echo content). Fix: desktop-only dialog returns an opaque `fileToken`; bytes from a phone come only as bytes; `inspect` never takes a path string from any request. Same rule for `save-file` (path chosen by main's dialog only).

### 9. Secret/privacy scanner is too narrow and skips starter data
2.2 blocks token shapes, home path, GitHub login. It does not cover: email addresses and phone numbers, the OS user name outside the path form (`/Users/sam`, `C:\Users\Sam`, other machines' homes), URLs with `?token=`/`api_key=`/signed query strings, private network addresses (192.168/100.x tailnet) in `page.html`, personal names in `page.md`, and **`starterData` is not scanned at all** though it is the one part the person chose to send as arbitrary data. Also "Your 14 bills and 3 accounts" counts top-level keys only; nested strings (account numbers, names) are not disclosed.
Fix: (a) add those shapes as warnings (blocked: key shapes; ask-and-list: the rest), (b) scan `starterData` and list keys whose values look like emails/long digit strings, (c) the switch text names top-level keys AND says "may include names, amounts and notes". (d) `device` connection: the design says address is dropped unless it was "the manifest's own suggestion"; a suggestion the person typed into the manifest is still their home address - drop it always and test.
Also unspecified: who writes `suggestedAutomations` (3.5). If it is copied from the sharer's real jobs, their instructions may carry paths/names; the scanner runs on page.json so key shapes are caught but not names. State it is written fresh by the prepare step, never copied from `jobs.json`.

### 10. GitHub handle is exposed to private recipients; gist URL = identity
3.3 link is `https://gist.github.com/<login>/<id>`; 3.6 "Describe" returns `author` from the gist owner. The deck says "Nothing records who" about recipients but never says the sharer's handle is visible to them. Not a leak the sharer did not choose by design, but a person sharing "only people I send it to" may not expect their handle on the confirm popup. Surface to Destin (9.1) and add one line to the finish screen text; also the public path creates a fork of the registry on the sharer's account (existing themes behaviour) - say so.

### 11. Merge-path rules are inconsistent
Rules "connections = theirs + mine's own" and "shared programs always from theirs" (3.8.1 step 4) apply only to the assistant tier; the clean-text tier (step 2) would let a merged `page.json` or program file through unchecked. With finding 1 fixed (assistant-only) this resolves; if a mechanical tier remains, run the same deterministic checks on every candidate. Also define: when theirs deletes a file mine never changed (3.8.1 step 3 only covers changed), and what `Replace` does to files absent from the new package (delete? keep?). State: Replace/Update delete package-set files that the new package dropped, never `data.json`, never anything outside the set.

### 12. "Changed" detection will fire for edits the person never made
`changed` = contentId(current files) != record.contentId (3.8). The page-builder convention is that the assistant "keeps page.md up to date when you change what the page does" (`page-assistant-note.ts:30`), and the person's own assistant edits `page.html` through chat. So "unchanged copy" (one-button Update) will be rare; most pages will show the three choices. That may be right ("changed means changed") but the deck's promise of a clean one-button path is then mostly theoretical. Decide deliberately: either accept and say so, or define `changed` over page.html/page.json/programs only (page.md edits do not count). Also define what the file list is when the person adds a new helper file (changed or not).

### 13. Record in a synced folder races with the files
`.share/record.json` syncs, `page-bases` does not (2.4). Computer A applies an update; B receives record.json first, files later (or only some files): B briefly computes `contentId(current) != record.contentId` and offers "Update and keep my changes" or marks the page changed; a merge started then would use a missing base. Also two computers updating at once create conflict copies of record.json; the design's test says "record survives sync conflict copies" with no algorithm. Fix: write the new record LAST in the swap (after files), carry the new contentId, and on read treat "files hash == record.contentId OR files hash == record.pendingContentId" as unchanged; define conflict-copy resolution (take the one whose contentId matches the files; else mark unknown -> re-derive by hashing, origin local).

### 14. "There is always a way back" is not guaranteed
- History is capped at 40 per page and chat checkpoints share the cap (`page-versions.ts:25,103`). A person who chats 40 times after an update loses the pre-update version. Fix: update checkpoints are pinned (not counted, or a separate small cap of ~5).
- Full-package checkpoints can be 20 MB each; 40 x 20 MB per page per computer is 800 MB in `userData`. Fix: cap per-checkpoint at the existing size and store only changed files (or compress), or cap total bytes.
- The swap writes many files in sequence ("page.html last"); a crash in the middle leaves a half-updated page that may still list and open. Fix: write `pendingUpdate:{contentId, checkpointAt}` to the record before the swap, clear after; on listing, a leftover marker triggers restore of the checkpoint (or finishing). Test with an injected failure after file 2.
- `restore` of a `full` version "removes files that version did not have": define that `data.json` is never removed or overwritten by a `full` restore (it is outside the package set), otherwise Put back can erase the person's data.

### 15. Pages inside a Plugin skip validation
3.6 copies a folder from `listInstalledPluginDirs()` into Personal Pages. A plugin folder is not run through 2.6: it may hold symlinks, dot files, 40 MB, a `program` whose file is absent. Fix: build the page-set from the plugin folder through the same `package-format` builder (allow-list, `lstat` refuse links, caps), so one code path validates every carrier; compute `contentId` from that package so T-6 holds.

### 16. Merge preview, notes card and "Create your own" are new visible behaviour with no drawing
- 3.8.1 step 5 shows the candidate "in the same page frame ... with Use this / Back" under a hidden `.merge-<id>` private id. The deck's drawn screen is only `s-upd-review` ("a normal small popup with the three choices") and b10 promises "shows a preview". The preview screen, Use this/Back buttons and the hidden-folder trick (`pages:get` for an id that `safeSlug` refuses, served to one window) are not in the deck; per repo rules approved UI is what is built, so this needs a drawing or a decision. A simpler way to preview: write the candidate to a real staging page in the library flagged "preview", delete on Back.
- 3.6 `page.md` Allow/Don't-use card is admitted undrawn (9.1.5) - fine, but it must be in the same deck round as the merge preview.
- `c-own` ("Create your own" on a listing) has only a table row (section 7) and 2.5: no flow for fetching a listing's package into a new id, no `basedOn` display, and 3.8 says no `source` while the deck says "Originally forked from". Add it to 3.6 as `pageshare:add { create-own }`.
- `c-same` / "automations listed in the Add popup" (c-auto): confirm that `D-add-r2-confirm` (s-confirm) draws the automations; the deck text for s-confirm says only "what it connects to and what programs it runs".

### 17. Wall: header `sandbox`, thumbnails, and token placement
- Policy table lists `sandbox` per kind; make explicit that the wall also sends `Content-Security-Policy: sandbox allow-scripts allow-forms` (and for html-preview `allow-popups`). Without it, a wall URL opened outside the iframe (a link, `window.open` if ever allowed, the remote browser's address bar) gets a real origin `ycwall://<token>` instead of an opaque one.
- Thumbnails do not need the wall at all: `ArtifactThumbnail.tsx:238` is already `sandbox=""` (scripts disabled) with its own CSP, so inheriting the app's script-src is irrelevant to it. Moving it adds 8 MB IPC per card per scroll (many cards) for no gain. Keep thumbnails as srcDoc and exempt them from the "no srcDoc" scan by an explicit allow-list.
- The remote/loopback transports put the token in the URL path; send `Referrer-Policy: no-referrer` (listed) and `Cache-Control: no-store`, and add a one-shot rule (the first request consumes the right to fetch; later requests from a different frame need a new open) so a token seen in browser history cannot be replayed within its TTL. Same-origin on the http transports means documents differ only by token; fine for confidentiality only because tokens are unguessable.
- Verified safe: `webPreferences` has `contextIsolation: true`, `sandbox: true` and no `nodeIntegrationInSubFrames` (`main.ts:706-708`), so a `ycwall:` subframe gets no preload bridge. Add a test that asserts it stays so.
- "No fallback to srcdoc" is right; list the exact error text and who sees it.
- The "scan forbids `srcDoc=`" test misses `iframe.srcdoc =`, `blob:` and `data:` frame sources. Scan for `<iframe`/`srcdoc`/`createObjectURL` + frame in `renderer/` and compare to a named allow-list (Office, wall, thumbnail).

### 18. App-CSP tightening (task 20) is bigger than "its own commit"
`script-src 'self'` also kills: any inline script Vite stamps, `blob:` workers (`worker-src` is separate, fine), libraries using `eval`/`new Function` (the current policy has `'unsafe-eval'` for the previews, but the app's own bundles may rely on it too), the workbench (`opts.workbench`), the Android WebView and phone-browser builds, and `https:` scripts the app itself may load (CDN fonts/maps/terminal?). Fix: before the commit, run the full journeys + `workbench-boot-check` + a phone-browser boot with a report-only policy first (`Content-Security-Policy-Report-Only`) for one build, and list every violation. Put the report-only step in the build order.

### 19. IPC parity work is under-specified
3.x / task 15 name the contract rows and three tests. The repo rule (`.claude/rules/ipc-bridge.md`) also requires: `preload.ts` generation (`generate-preload-channels.mjs` + its test), `remote-shim.ts` parity, `HostJsBridge.kt` only for phone-only calls, `remoteOnError` per channel, desktopOnly declarations for the file dialogs (`showOpen`/`showSave` have no phone equivalent: the phone branch must be a separate bytes-upload / download channel, not the same channel with a different payload), a push event (`pageshare:update-changed`) wired through `remote-server.ts` broadcast, and `wall:*` for the headless backend (`main/headless/electron-headless.ts:244` stubs `protocol.handle` as a no-op: `ycwall:` simply does not exist there, so the Android app needs the HTTP transport from day one). Add all to task 15; the phone-open fixture change stays Destin's call (the design correctly says so).

### 20. Rate limits and chunk consistency on anonymous gist reads
60/hour/IP anonymous (T14) is per network, not per person: an office or household behind one address shares it. Update checks run per page per day, plus every Import; a library of 20 gist-sourced pages checked at app start on several computers will hit it. Fix: stagger checks, use ETags (already), stop on first 403 and back off to next day, and say "couldn't check" (already). Read all chunks from the API's `raw_url`s of ONE revision (they embed the commit sha); a PATCH by the sharer mid-fetch would otherwise mix revisions and fail the `contentId` check with a confusing "damaged" message - map that to "try again".

### 21. Ids and impersonation details
- 2.5 "asks the registry for the bare slug (`money`) first": first come first served on short generic names (`money`, `calendar`, `gmail`) is a squatting and lookalike channel. Reserve the obvious service names, or always publish suffixed ids (simpler; the display name stays human).
- 2.6 path rules: also refuse trailing dot/space segments (Windows trims them, so `page.html.` collides) and NFC/NFD is moot only because paths are ASCII - keep that explicit.
- 2.6 caps the decoded file bytes at 20 MB; also cap the INFLATED JSON text (base64 makes it ~27 MB) and the number of `files` entries before allocating, and the `starterData` depth/size before parsing it into objects.
- A gist's `owner` is the identity shown as author; a gist can be edited by its owner at any time with no review. That is an update path an owner controls, covered by update-asks-again. But the same URL can also be reassigned: if the sharer deletes the gist and another person registers the same login later... gist ids are unique, fine; note only.
- Token handling verified good: `GithubClient.api` keeps the token in main, anonymous option exists; the design must also make sure error objects from `client.api` for gist 4xx are not shown raw (they include request URL, not token; still map by code).

## Notes

### 22. Build order (item 7)
Tasks 1-8 are independently testable; 15-16 are fine. Problems:
- Risk is at the end: wall transports (19), Android router/CSP (finding 2), auto-merge (4), 20 MB gist (T-3), CSP tightening (20) are all after UI. Move spikes first: (0a) auto-merge on a throwaway repo, (0b) a 20 MB gist round trip, (0c) a `ycwall:` frame + Android loopback frame in a dev instance and the Android practice copy if the SDK is present.
- Task 13 (merge) fails on day one (finding 1).
- Task 17 says "`realpath`-free (no file reads at all)" - fine - but the wall serves from memory with a 128-bit token; add a test that two live tokens never serve each other's bytes and that a closed token 404s with identical headers.
- "17-20 in parallel with 9-14 by a second person": per repo rule one workstream = one branch, parallel writers need worktrees; say so, or serialise.
- Missing tests: `approve` remote/tick (finding 3); `inspect` rejecting caller paths (8); helper-change-refuses-run (7); update with injected crash (14); record/files race (13); plugin-page symlink fixture (15); wall response headers snapshot incl. `sandbox`; `nodeIntegrationInSubFrames` stays off; Android router unit test for the wall origin; phone-door table for every `pageshare:*`; `starterData` scanning; Windows-reserved/trailing-dot paths.
- Task 24 "Two-install proof ... link stopped" depends on ending sharing, which is pending.

### 23. Where the design contradicts or does not cover the deck
**Contradicts / needs Destin:**
- b8 "The first time a page's program would run, the warning asks" vs design 3.7 (card at first OPEN). Design 10.5 admits it; b8 was not edited. The saved answers mark W-b-asked rows Holds; W-b-behind has no recorded answers in the file I read, so b8 is unconfirmed. Ask.
- s-upd-review is "a normal small popup with the three choices"; design adds an in-frame preview screen (finding 16).
- Ending sharing: W-b-asked `remove` is marked Holds (a public page can be taken down), `guide` row says nothing is built until he picks, Q-b-end's latest answer is "none" with an unfinished note. The design isolates this as task 23, good, but should state that "Remove from marketplace" is approved by the Holds on `remove`, and only the private "turn off the link" question is open. `c-remove-words`, `b11`, `s-set-ask` and check k-two ("has its link stopped") all depend on the answer.
- b2 says the removal of typed text/keys happens "in the copy" by the assistant; design correctly makes it deterministic code - no conflict, but Destin read b2 as assistant behaviour; mention in the after-walkthrough.
**Uncovered or thin:** `c-own` flow; "Publish changes" for a public page; private-to-public from the Sharing page (publish ends link, 3.2 step 4: covered, but copies' source switch to the listing relies on same package id - 9.1.8 flags it); `s-dot` (covered by `update-changed`); Browse the marketplace entry needs the pages row in the marketplace screens (catalog source in task 21, after UI); `openrows` "Ask the assistant/View" (delegated to marketplace, fine); phone layouts (UI only).
**Covered:** whole, market-first, two, nolist, label, public-link, filever (2.3), settings, deadspace, add, import, tick (with finding 3), popup, banner (Later in memory, Keep mine dismissed), merge (needs finding 1), entries, nosheet, c-default-*, c-auto, c-later, c-nogithub, c-fail-*, c-same, c-size, b1-b7, b9, b10 (history, finding 14).

### 24. Parity summary (item 6)
- Desktop: all flows. Phone through a computer: share/add/update via channels; programs refused (needs finding 3 to be true); import file by bytes (finding 8); wall needs the second listener (finding 2).
- Android app: gist/PR need only network; file save unsolved (T-12) - agree with hide; wall blocked by Kotlin router (finding 2); headless `protocol.handle` is a no-op stub (finding 19).
- Remote browser: no frame-guard hook (the existing guard comment says so); relies on sandbox + header CSP only.

### 25. Simpler alternatives (item 8)
1. **Merge:** assistant-only (finding 1). Removes jsdiff, the clean tier, and half of 13's tests.
2. **Thumbnails stay srcDoc** (finding 17): drops the `thumbnail` kind, the many-frame performance risk and a migration.
3. **Walls:** two transports not three if the desktop also uses the loopback HTTP listener (one code path, tested on Android and remote too) and `ycwall:` is dropped; cost: documents share one origin per port (still opaque via sandbox + `Content-Security-Policy: sandbox`). Recommend deciding by the spike (0c), not by taste; Office's per-document origin is the stronger design if the transports work.
4. **Private cap:** gist chunking exists only for the 20 MB cap. Pages are KB-sized; a 10 MB single-file private link ("larger: Save as a file") needs no chunking, no stale-chunk removal, no chunk tests. This changes a deck number (c-size 20 MB) so it is Destin's call; offer it.
5. **Ids:** always `slug-suffix` (drop bare-slug-first and its collision/squatting rules).
6. **Records:** one record file is right; drop `origin` extra values and use `origin:"local"` + `source.kind` (T-14) - agree.
7. **Scrubbed environment:** keep, but it is one `env` build in `page-program.ts`; no new setting.
8. **Update checks:** skip the plugin source in the daily check (plugin updates already arrive through the plugin's own flow and trigger a rescan).

## Findings by priority
Blockers: 1, 2, 3, 4. Fix before building.
Should-fix (before the matching task): 5-21.
Notes: 22-25.
