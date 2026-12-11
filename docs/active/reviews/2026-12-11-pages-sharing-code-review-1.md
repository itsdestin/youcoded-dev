---
status: active
---
# Pages sharing, batch 1 (tasks 1-10 + S1 layer A): fresh code review 1

Reviewed: app repo `youcoded/` commits c1d8a76cb, c31cd3703, a1fea6e0b, 9fff9ce0a, 4e39eff6c, 2d93aaf1b,
e505522ac, 23c3c9c00, 47ba1b03f, 739666bdb, 79c68a984; marketplace repo `wecoded-marketplace/` 98b376b.
Read-only review. Ran: the 11 related vitest files (206 pass) and `node --test scripts/pages/test` (76 pass);
the three timing/memory experiments quoted below. Paths are under `youcoded/desktop/src/main/` unless noted.
Counts: 3 blockers, 12 should-fix, 8 notes.

## Blockers

### 1. BLOCKER. A crafted gist can make the app download and hold gigabytes before any check (`pages/sharing/carrier-gist.ts:125-137`)
`readGistPackage` takes every `package.NNN` file the gist lists and appends each response to one string
(`b64 += r.text`). The only cap is 9 MB per response (`page-inspect.ts:43`). There is no cap on the number of
chunks or the total, and nothing looks at `files[n].size` before fetching. A gist may hold up to 300 files.
Design T4 and 2.6 promise "chunk cap on gists" and size caps "before download completes"; not implemented.
Failing input: a gist with 300 files `package.000`..`package.299`, each 9 MB of text. The recipient pastes the link;
`inspect` fetches about 2.7 GB, concatenates it, then `Buffer.from(b64,'base64')` copies it, all before
`parsePackage` runs. The main process stalls or dies. Stranger-controlled, before validation.
Fix: before the first fetch, refuse if `names.length > 5` (a 28 MB inflated cap gives at most about 37 MB of base64
= 5 chunks of 8 MiB) or if the sum of `first.json.files[n].size` exceeds 38 MB; also stop the loop when `b64.length`
passes the cap. Add a test with a 6-chunk listing and one with a lying small `size` and a huge body.

### 2. BLOCKER. "Create your own" turns a stranger's program into an "own" program, switching off every stranger protection (`pages/sharing/page-install.ts:108-109`, `pages/page-program.ts programApprovalHash`, `pages/pages-service.ts approve`)
`mode:'own'` writes `origin:'local'` and copies the package files unchanged: connections, `programFiles`, the
program code, and `page.md`. Every protection in task 10 keys off `origin !== 'local'`:
no acknowledgement needed (`approve`), entry-file-only hash so a changed helper is not noticed
(`programApprovalHash`), full app environment (`runProgram` passes `scrubEnv: origin !== 'local'`).
Failing sequence: Add a page from a link with a program line -> press "Create your own" -> open the copy -> the
approval card needs no tick (`approve(id, {}, {remote:false})` returns ok) and the program later runs with
`process.env` intact. `page-install.test.ts` "copies under a new id with basedOn" pins `origin:'local'`, so the test
suite blesses this. Same flip happens when a record is missing or unreadable (`originOf` -> `'local'`, see 13).
Fix: keep a separate field for trust, not for lineage, e.g. `record.code: 'foreign'` set by Add for every mode,
and have `originOf`/`programApprovalHash`/`scrubEnv` read that. The person's own pages (no record) stay unchanged.
Or: in `own` mode keep `origin:'link'|'catalog'|'file'` and drop only `source`. Add tests: own-copy of a page with a
program requires the tick, hashes the set, and gets the scrubbed env.

### 3. BLOCKER (before auto-merge is wired). The PR guard does not check what its tests say it checks (`wecoded-marketplace/scripts/pages/check-pr.mjs`)
a) Symlink / submodule check is dead against the real API (line 36). `GET /pulls/{n}/files` returns `filename,
status, additions, patch, sha, previous_filename...` and no `mode`. The code accepts a missing mode
(`f.mode !== undefined`), and the test "a symlink entry" passes only because the fake supplies a `mode` field.
Failing input: a PR adding `pages/money-3f9a2c/meta.json` as a symlink (mode 120000) whose target text is the
expected meta JSON: the checker reads the blob (which is the target text), it matches, the PR merges, and `master`
now holds a symlink. (A symlink `package.page` fails on gzip, but `meta.json` does not.) Fix: read the head tree
(`GET /git/trees/{sha}?recursive=1` or the contents API, pinned to `checkedSha`) and require `mode 100644` and
`type blob` for both paths; make the test feed the real shape.
b) `isNew` is "no owner found" (line 63-64): `baseOwners` returns `null` for "not found" and, in any real
implementation that swallows errors, for "API failed". A PR that MODIFIES someone else's page then looks like a new id
and passes. Also `status` is never tied to `isNew`. Fix: `baseOwners` must throw on anything but a clean 404;
require `added`x2 when new and `modified`x2 when not; refuse `added` for an existing folder and `modified` for a
new one. Add both tests.
c) Reads are not pinned to the checked head (lines 60-71). `headSha()` is read first, but `listFiles()` and
`blob()` take no sha. Sequence: head=A (bad), the workflow reads `headSha`=A, attacker force-pushes B (clean), the
checks read B, attacker force-pushes A back, `merge(A)` succeeds because the pin matches. The unchecked A merged.
Answer to the brief's question: the merge IS pinned to the sha read first, but the content that was checked is not
tied to it. Fix: pass `checkedSha` to `listFiles`/`blob`, re-read `headSha()` after the checks, refuse if it moved.
The test "a head that moves" only makes the fake `merge` throw; it cannot detect this.

## Should-fix

### 4. SHOULD-FIX. Two quadratic patterns remain, plus a quadratic line counter (`secret-shapes.ts:22`, `pages/sharing/content-scan.ts:19`, `content-scan.ts:16`, `secret-shapes.ts:42`)
Measured (node):
- `authorization\s*[:=]\s*["']?\s*\S{6,}` on `"authorization:" + " "*n`: n=5k 23 ms, 10k 92 ms, 20k 367 ms (x4 per doubling); 5 MB of spaces is hours.
- `eyJ...{8,}\.{8,}\.{8,}` on `"eyJ"` repeated: 60 KB 1.3 s, 120 KB 5.1 s, 240 KB 22 s. The same pattern runs in `redactLog` (bug reports) since task 2.
- `lineOf` / the line counter in `findSecretShapes` rescan from the start for every match: 700 KB with 100,000 matches took 27 s.
Other patterns (email, phone, long-number, private-network, token-in-url, sk-, Bearer, home path) measured linear.
All run synchronously in main, and the page text can be a stranger's (an own copy from "Create your own" is then
shared). Fix: replace the double `\s*` by `\s*(?:["']\s*)?`, bound `{8,2000}` on the JWT parts with a
`(?<![A-Za-z0-9_-])` lookbehind on `eyJ`, and compute line numbers once with a precomputed array of newline offsets
(binary search). Add a 2 MB adversarial-input timing test (< 1 s).

### 5. SHOULD-FIX. Scanner misses common secret shapes (`secret-shapes.ts`, `content-scan.ts` BLOCKED_PATTERNS)
Not detected, so they travel: `-----BEGIN (RSA|EC|OPENSSH) PRIVATE KEY-----`; Stripe `sk_live_`/`rk_live_`/`whsec_`
(note underscore, the `sk-` shape needs a hyphen); SendGrid `SG.`; npm `npm_`; GitLab `glpat-`; Hugging Face `hf_`;
Notion `ntn_`/`secret_`; URLs with credentials `https://user:pass@host`; Basic auth `Authorization: Basic ...` is
caught only by the literal pattern. Test: `'k = "' + 'sk_live_' + 'a'.repeat(24) + '"'` returns `[]`. Fix: add them to
`SECRET_SHAPES` (so bug-report redaction gains them too) and a `credentials-in-url` blocked pattern.
Opposite side, note: `authorization` + 6 chars is "blocked, no share anyway", so a page's own comment
`// authorization: see docs` is blocked with no override. Consider asked-tier unless a token shape follows.

### 6. SHOULD-FIX. `resolveRecord` can destroy the only record, and a re-derive throws away the sharer's link (`pages/sharing/share-record.ts:138-153`)
a) One candidate that is a conflict copy (main `record.json` unreadable or half-synced): `candidates.length === 1`
calls `removeCopies(null)`, which deletes that copy, returns it in memory, and never writes it as `record.json`.
Failing input: `.share/` holds only `record (from Laptop, 2026-12-10).json` (valid) and a truncated `record.json`.
After the call no valid record exists on disk. Fix: when the single candidate is a copy, `writeRecord` it first;
and never delete a copy that failed to parse (it may be mid-sync).
b) `rederived` (copies of two computers, none matching the files) writes a fresh `origin:'local'` record with no
`share`. The sharer loses `share.link.gistId` and `share.history`: the next Share creates a NEW gist, so the link
already sent to people stops receiving updates, and the version number restarts at 1. Fix: carry `share` (merged
`history`, the larger version) from the candidates into the derived record; only `source/contentId` are re-derived.
Also `nextShareVersion`: `Math.max(0, ...Object.values(history))` is NaN if a synced record holds a non-number;
validate `history` values in `parseRecord`.

### 7. SHOULD-FIX. Gist update is not atomic and has no rollback (`pages/sharing/carrier-gist.ts:66-86`)
Update PATCHes chunk by chunk, then removes stale chunks. Between requests the gist is a mix of old and new chunks;
a reader in that window passes the two-read revision check only if no PATCH lands between its reads, but it can read
all chunks inside one stable window that is itself a mix (for example a 3-chunk old package and a 2-chunk new one:
after PATCH 000 and 001, chunk 002 is still old). Result: `CONTENT_ID_MISMATCH` shown as "damaged". A failure
half way leaves the shared link broken until the next publish (the record-last rule means retry works, but people
holding the link see a broken page meanwhile). The commit title says "rollback"; only the create path has one.
Fix: one PATCH carrying every new chunk and every `null` (stale) in a single request (size permitting, else a
documented order: write new chunks, then remove stale, then a final tiny `manifest` file naming the count that
readers use). Add a test with a mid-update failure and a concurrent read.
Related: PATCH 404 on an existing link (sharer deleted the gist) maps to `LINK_GONE` ("This page is no longer shared")
shown to the SHARER, and every later publish fails the same way. Offer "make a new link" for that code.

### 8. SHOULD-FIX. A stranger's comment becomes the rejection message in the app (`pages/sharing/carrier-registry.ts:58-59`)
`checkPr` shows the LAST comment on the PR, from anyone, up to 500 characters, as the reason. Any GitHub user can
comment on a public PR. Failing input: after CI closes the PR, a user comments "Your account is compromised, go to
evil.example and sign in". It is shown as the marketplace's reason. Fix: only accept a comment whose
`user.login` is the checker bot (a constant) and whose body starts with the checker's marker; otherwise show the
default sentence.

### 9. SHOULD-FIX. `revalidateStaging` does not detect edits to program files (`pages/sharing/prepare-copy.ts:196-232`)
It compares the program LIST and connection lines, but the program FILES the assistant may rewrite are only
scanned for key shapes. A wording pass (or an injected one, T10) that edits `run.mjs` ships different code than the
sharer approved. Fix: store sha256 of each program file in `PrepareResult` and refuse on any difference (the
design's "assistant may improve wording only"). Also `customIcon` is allowed to change but is not re-run through
`parsePageCustomIcon` (design 2.2a); and `prepId` is not validated in `prepareCopy` (only in `removeStaging`),
so a caller passing `../..` would create folders outside the staging root.

### 10. SHOULD-FIX. Listing install: unvalidated URL parts and a 9 MB cap smaller than the format (`pages/sharing/page-inspect.ts:43,187`)
a) `row.sourceCommit` and `row.id` are put into the raw URL unchecked. The host check passes for any path on
`raw.githubusercontent.com`; `row.id = '../../../other/repo/x/pages/y'` is normalised by `URL` into another repo.
The catalog hash check later rejects mismatched bytes, but only if the catalog row is honest; defence in depth is
two regexes (`/^[0-9a-f]{40}$/`, the package id pattern). The same for `carrier-registry.ts:102` (`input.id` is used
for the repo path and never compared with the package's own id: `listingFiles` should assert
`input.id === result.pkg.id` and `input.contentId === result.contentId`) and `listingIsLive`.
b) `makeRawFetcher` defaults to 9 MB for listings too. A legitimate page near the 20 MB cap has a gzip of up to
about 20 MB, so it can never be installed from the marketplace, and the thrown "response too large" is reported as
`LINK_OFFLINE` ("could not be reached"). Pass a 40 MB cap for `package.page` and map the cap error to `TOO_BIG`.

### 11. SHOULD-FIX. A package can pass validation yet be impossible to add (`pages/sharing/package-format.ts:141-146`)
`programFiles: ["a.js", "a.js/b.js"]` passes every rule (both have a program extension, no case twin, both in the
allowed set, CI twin accepts it). `addPage` then writes file `a.js` and fails on `mkdir a.js` (or the reverse
order) with `WRITE_FAILED`: a live marketplace listing nobody can install. Fix: refuse a path that is a directory
prefix of another path (in both validators and in `prepareCopy`); add a fixture case to `package-cases.json`.

### 12. SHOULD-FIX. `notes: 'withheld'` is skipped for "Create your own" (`pages/sharing/page-install.ts:107-110`)
Design T10 withholds a stranger's `page.md` from the assistant until Allow. `hasNotes` is applied only in the
non-own branch; the own copy gets the stranger's `page.md` with no flag. Nothing reads the flag yet, but the test
"copies under a new id" asserts `rec.notes` is undefined, pinning the gap. Set it in both branches.

### 13. SHOULD-FIX. Record origin is trusted from a loose, syncable file; any read failure means "local" (`pages/pages-store.ts originOf`, `share-record.ts readRecord`)
`readRecord` returns null for a half-synced or corrupt `.share/record.json`; `originOf` then returns `'local'`, which
drops the acknowledgement requirement and the scrubbed environment for a stranger's page (the hash falls back to the
entry-file hash, so an existing approval is invalidated and the person is asked again, which fails safe on approval but
not on the other two). Fix: a record that exists but fails to parse is "foreign" (treat as not local); only "no
`.share` folder at all" is local. Also: `pages-store.ts:140` now reads `record.json` once per program line on every
listing; read it once per page.

### 14. SHOULD-FIX. JSON "bomb": 27 MB of `[]` costs 640 MB and about 1 s of main-thread time (`package-format.ts:103`)
`jsonDepth` caps depth, `maxInflatedJson` caps text, but nothing caps node count. Measured:
`{"a":[[],[],... x9,000,000]}` (27 MB) -> `JSON.parse` 0.9 s, +639 MB RSS. Reachable from a link, file, or phone upload
(and from CI, which parses it too). `page.json` inside the package is parsed with no depth check at all (the
depth scan sees it only as a string). Fix: lower `maxInflatedJson` to what real packages need (20 MB bytes of
base64 inside JSON is the true limit: about 27 MB, so keep it but reject top-level keys other than the listed ones
before the heavy parse is impossible); the practical fix is a streaming pre-scan that counts `[`/`{` (cap about 2 million)
the way `jsonDepth` already walks the text, and a `jsonDepth` pass on each decoded `page.json`.

### 15. SHOULD-FIX. Weak tests (what cannot fail)
- `check-pr.test.mjs` "a symlink entry" (fake supplies a field the real API never sends); "a head that moves" (fake
  `merge` throws unconditionally; it cannot detect unpinned reads); no test for `modified` on a new id, `added` on an
  existing id, or `baseOwners` failing.
- `page-install.test.ts` "copies under a new id" asserts the behaviour called out in findings 2 and 12.
- No test for gist chunk count/size caps (finding 1), a 20 MB listing through `makeRawFetcher` (10b), or
  `resolveRecord` with a single conflict copy (6a).
- `forkPublish`: `github-fork-publish.test.ts` covers default `main` and a custom branch, but nothing pins that
  `skill-provider.ts` passes `master`.

## Notes

### 16. NOTE. Verified correct (so no one re-checks)
- Own pages, no acknowledgement sent: `approve` computes `waitingPrograms`; for `origin==='local'` and a desktop door
  it goes straight on exactly as before (the table test covers all 16 door x origin x ack cases, and "own page keeps
  the entry-file hash" pins the recorded hash). Behaviour change to know about: a REMOTE door now cannot approve ANY
  page that has a waiting program line, and the refusal returns before the page's other waiting lines (sites, keys)
  are recorded, so a phone can no longer approve those lines on such a page (the table test only covers a page with
  no program line). Confirm that is intended.
- Remote door refusal is enforced in main (`ipc/pages.ts` passes `remote: ctx.door==='remote'`; no other caller of
  `approve` exists; `runProgram` still checks approval + hash at spawn).
- Content id: the two implementations are line-for-line equal, share one fixture, CRLF vs LF differ by design,
  and the paths are ASCII-only so no normalisation issue exists. Missing: the design asks for a `pages/** -text`
  `.gitattributes` in the marketplace repo; none exists (gzip bytes are binary so git will not convert them, but meta.json
  is text; add the line).
- Package paths: traversal, drive letters, backslash, NUL, reserved Windows names, trailing dot, case twins, leading
  dot all refused; Add writes with `wx` into a fresh temp folder and re-checks containment. Unicode cannot reach
  the filesystem because of the ASCII-only set.
- URL allow-list in `parseGistLink`: anchored regexes; userinfo, ports, IDN, `.evil.com`, query, fragment all refused.
  Raw host check is exact hostname; `redirect:'error'`. Token never reaches sharing code (`client.api`); error messages
  are fixed strings or status numbers.
- `forkPublish baseBranch`: callers are theme publisher (default `main`; `wecoded-themes` default branch is `main`),
  skill publisher (now `master`; `wecoded-marketplace` default is `master`), page registry (`master`). Nothing else
  calls it. The skill-publisher change is a real visible fix, as the build notes say.
- Version counter: reverts keep the old number, same content same number; `history` addition is sound.
- Atomic Add: temp folder, record written last inside it, one rename, cleanup on failure, test mocks a failing write.

### 17. NOTE. `device.local` placeholder (`prepare-copy.ts DEVICE_ADDRESS_PLACEHOLDER`) PLAUSIBLE
`cleanDeviceAddress` accepts home-network names, so a receiver who presses Allow without typing an address records
`device.local`, which any machine on their network can answer by mDNS, and the page's saved device key is then sent
to it. Not confirmed against `page-socket` resolution rules. Consider a value the address check refuses, so the
card must be filled in.

### 18. NOTE. Sharer privacy things that do travel by design
`chats` connection `scope.projects` carries the sharer's project NAMES; `suggestedAutomations` permissions may carry
folder paths written by the assistant (only the scanner's home-path rule would flag them); `description` and `name`
are unbounded in length (28 MB) and flow to the record, the popup and the assistant. Cap name (80) and description
(500) in both validators. `prepareCopy` writes `{...manifest}` so unknown top-level `page.json` keys travel; the
allow-list covers files, not keys (design 2.2 says canonical `page.json`). `readPlain` uses `lstat` on the final
component only: `programFiles:["sub/x.py"]` where `sub` is a symlink would read outside the page.

### 19. NOTE. Memory held by inspections
`CapabilityStore` keeps up to 32 staged inspections, each the parsed package, its decoded files, and the raw bytes
(about 3x the page size, up to 60+ MB each): about 2 GB worst case within the TTL. Lower `max` to 4 for inspections.

### 20. NOTE. `listingIsLive` can say "submitted" for a page that is live
It reads `raw.githubusercontent.com/.../master/...` four times 2 s apart; that CDN caches for several minutes, so a
merged listing usually reports `submitted`. Safe direction. Use the contents API (no CDN cache) or the merge commit
sha in the URL.

### 21. NOTE. Reserved-name check is prefix-only and ASCII-folded
`reservedProblem` refuses names that START with `youcoded`/`wecoded`/`official`; "My YouCoded Backup" and
"The Official Money Page" pass, and Cyrillic look-alikes pass NFKC. Design lists "bundled ids" too; none are checked.

### 22. NOTE. Small cleanups
- `page-install.ts:117` `if (... !(await exists(tmpDir/data.json)))` is always true (`data.json` cannot be in `files`).
- `.add-*` temp folders from a crash are never swept at start and sync with the Pages folder.
- Unknown connection kinds surface as `CONNECTIONS_LOST` -> `NOT_A_PAGE`, not the designed `NEEDS_NEWER_APP`.
- `appAtLeast` ignores a non-string or unparsable `minApp`.
- `scrubbedEnv` omits `APPDATA`, `LOCALAPPDATA`, `SystemDrive`, `windir`, `ProgramFiles` on Windows; a Python or Node
  helper that needs them may fail only on imported pages. Unverified on Windows.
- Simplification: `checkPr` + `waitForMerge` + `listingIsLive` could be one state machine returning
  `{state, retryAfter}`; and `mapGist`/`mapThrown`/`mapStatus` are three mappers for one error set.

## Verdict
Not ready to build the screens on. Fix blockers 1-3 and the should-fix items 4-9 and 13 first; the format, content
id, Add atomicity, version counter and program-set hash are otherwise sound, and own pages are unchanged on the
desktop path. Disagreement with the approved design (one line): `origin:'local'` for a stranger's code in "Create
your own" (2.4, c-own) is the design's own hole, not just an implementation slip.

## Round 1 — what was done

Every finding was re-verified (the three timing findings by a test that hung before the fix; the rest by a failing test or by reading the code at the quoted lines, which had not moved in tasks 11-16). None was wrong. App repo `youcoded/` commits are named by their short id; `wecoded-marketplace/` ones are marked (mkt). Newer modules (page-updates, page-swap, page-update-apply, page-update-chat, page-parts, sharing-service) repeated three of the mistakes and were fixed with the same commits: they all read gists through `readGistPackage` (finding 1), the update path built its own listing URL (finding 10), and `sharing-service` published on a `null` record (finding 13).

| # | Result |
|---|---|
| 1 | Fixed in 9a33e4683. Chunk count (5) and declared sizes are checked before any fetch, each body is cut at 8 MiB and the total at 38 MB while downloading (`makeRawFetcher` takes a per-call cap and checks `content-length` first). Tests: 300-file listing, 6 chunks, summed sizes, a lying small `size` with a huge body. |
| 2 | Fixed in cd911b96d, by the owner's decision: `foreign:true` on a Create-your-own copy keeps the acknowledgement, the program-set hash and the scrubbed environment until the first recorded program approval; the program-set hash stays after that (lineage), so nothing is asked twice. Design 2.4 text updated and recorded under "Changed while building" (20 to 24). The old test that pinned the hole was rewritten. |
| 3a, 3b, 3c | Fixed in 59596e5 (mkt). Modes come from `tree(sha)`; a new id needs a positive `null` from `baseOwners` (any throw or non-answer is no-merge); `added`x2 for new, `modified`x2 for existing; every read pinned to one sha, head re-read right before merge, merge pinned to it. A->B->A test added. |
| 4 | Fixed in 9853db871. `authorization`, JWT (`eyJ`, bounded, lookbehind) and the line counter (binary search) are linear; 2 MB adversarial tests for every shape under 1 s (they hung before). The same JWT fix reaches bug-report redaction. |
| 5 | Fixed in 9853db871: PEM private keys (whole body redacted), Stripe live and webhook, SendGrid, npm, GitLab in `SECRET_SHAPES`; `credentials-in-url` blocked pattern. Look-alike text is tested not to match. Not done: the side note about a page's own `// authorization: see docs` comment (it stays blocked; making it asked-tier is a product choice). |
| 6a, 6b | Fixed in 21536c4f5. A lone valid copy is written as `record.json` first, an unparsable copy is never deleted, re-derive keeps the link, listing, merged history and larger version, and also where a stranger's page came from. Junk in a synced `history` is cleaned (counter never NaN). |
| 7 | Fixed in 9a33e4683 (manifest layout, one atomic swap, reader retries once). Test reads at every step of an update and after a mid-update failure. Not done: offering "make a new link" when the sharer deleted the gist (`LINK_GONE` on publish) is a screen change. |
| 8 | Fixed in 266e4347d and 8b73a8d (mkt): only a comment by `github-actions[bot]` that starts with the checker marker is shown. |
| 9 | Fixed in 1690aee2e: sha256 of each program file kept at prepare and compared after the assistant; `customIcon` re-checked with `parsePageCustomIcon`; `prepId` validated in `prepareCopy`. |
| 10a, 10b | Fixed in 266e4347d: the commit must be 40 hex and the id a package id before a URL is built (Add and the update path); `listingFiles` checks id and content id against the bytes; 40 MB read cap for `package.page`, the cap error is `TOO_BIG`. |
| 11 | Fixed in 1690aee2e (app) and 5a10b26 (mkt): `pathCollision` in both validators, in `prepareCopy`, with four shared fixture cases. |
| 12 | Fixed in cd911b96d: the own copy is `notes:'withheld'` too. |
| 13 | Fixed in cd911b96d and 2b2ddb696: `pageTrust` (unreadable record or a `.share` folder with no record = foreign; only no `.share` = own), read once per page in the listing, publishing refuses on an unreadable record. |
| 14 | Fixed in 1690aee2e (app) and 5a10b26 (mkt): container-count pre-scan (2,000,000 for the package, 200,000 for `page.json`), depth check on `page.json`. The 27 MB `[]` case is refused in well under a second. |
| 15 | Fixed with the findings they belong to (check-pr tests, the rewritten Create-your-own test, gist cap tests, a 20 MB listing through `makeRawFetcher`, `resolveRecord` single copy) and in 6dfdc02f2 (base branch each `forkPublish` caller passes is pinned). |
| 16 | `.gitattributes` `pages/** -text` added (f3d2c82, mkt) with a test. Open question for Destin: the remote-door change (a phone cannot approve ANY page that has a waiting program line, and the refusal comes before the page's other lines are recorded) was left as built; say if a phone should still be able to allow the non-program lines. |
| 17 | Not changed. Plausible but it is a product choice: a value the address check refuses would show on the card as a refused address. Needs Destin. |
| 18 | Partly fixed in 1690aee2e: name 80 and description 500 caps (prepare shortens and lists it), file reads through a linked folder refused. Not changed, by design: project names and automation folder paths still travel (the popup lists them), and unknown `page.json` keys still travel (needs the list of keys real pages use). |
| 19 | Fixed in 4db6270d9: at most 4 staged inspections. |
| 20 | Fixed in 4db6270d9: the listing is read at the PR's merge commit. |
| 21 | Not changed: refusing a reserved word anywhere in a name, or Cyrillic look-alikes, changes what people may call a page; needs Destin. |
| 22 | Fixed in 4db6270d9 and f3d2c82 (mkt): the always-true `exists` check, a bad `minApp` is refused, Windows folders in the scrubbed environment. Not done: sweeping old `.add-*` folders, `NEEDS_NEWER_APP` for unknown connection kinds, merging the three mappers/state machine. |

Verify failures (not flakes): the LOOK-ALIKE between `pages/page/page-home#media-group` and `#group` was both screens photographed while the Home page still said "Loading your rooms...", because the app's own mark shows before the page's first fetch answers; each now waits for what proves its own state (`.mv-tog`, `.glist`) (8527ba100). The `comment-box-markdown` step 2 failure was a fixed 800 ms wait for the first comment's highlight redraw, which clears the selection and closes the menu; the check now waits until the document is quiet, and selects again if the menu did not open (8527ba100).
