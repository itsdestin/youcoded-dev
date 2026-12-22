---
status: active
date: 2026-12-21
---
# x-duplicates: two modules doing one job (desktop main / renderer / shared)

All paths are under `youcoded/desktop/src/`.

## Verdict
Most jobs already have one owner (byte formatting, fork-and-PR publishing, reconnecting sockets,
big-file resume, per-chat cleanup, diffing, fork publishing). Where an owner exists, the problem is
that it was never finished: older copies stayed, and later fixes landed in only one of them. That has
already happened to file locking (two fixes missing from two copies), clipboard copy (remote browser
buttons dead) and rule-file parsing (inline `paths:` never fires). The atomic-write family is the
largest single block. The total worth having is roughly 450 net lines; none of it needs a big new
abstraction.

## Findings (ranked by lines saved x drift risk)

### x-duplicates-1: Atomic temp+rename has ~28 implementations, three of them "the shared one"
- kind: reliability + reduce. `carried: 2026-11-18 ROOT-CAUSES #3 / dup-and-dead "About 40 copies"` (still open).
- where: owners `main/atomic-write.ts:39` `atomicWrite` (mode, retries on all OSes), `main/artifacts/cas-write.ts:192` private `atomicWrite` (fsync, stale-tmp sweep) with `renameReplacing` :172 (Windows-only retry), `main/sync-service.ts:634` private (blocking busy-wait up to 300 ms, then a NON-atomic overwrite fallback).
  Inline copies: claude-code-registry.ts:141; announcement-service.ts:45; changelog-service.ts:43; marketplace-auth-store.ts:85; saved-folders.ts:46; folder-usage.ts:67; skill-config-store.ts:196; integration-installer.ts:94; chatsearch-index/index-store.ts:44; chatsearch-index/outbox-drain.ts:55; sync-spaces/project-registry.ts:190,318; sync-spaces/space-manager.ts:199; github-client.ts:240; engine/model-presets.ts:552; engine/load-times.ts:65; update-service.ts:318,609; plugin-blocklist.ts:83; welcome-back-store.ts:197; assistant-browser/browser-settings.ts:135; harness/accepted-history-store.ts:815; harness/image-prepare.ts:243; providers/chatgpt-auth.ts:773; providers/openrouter-health.ts:110; models/download-manifest.ts:172,184; logger.ts:37; ipc/artifacts.ts:425. (scan-cache.ts:45 refuses to create parents on purpose; leave it or give the helper an option.)
- today: they differ in temp-name uniqueness, cleanup on failure (registry, auth store, index-store, outbox, project-registry, space-manager, model-presets, manifest never remove the temp), Windows rename retry (most have none), fsync, file mode. Only "per-process temp name" is enforced (`scripts/ast-grep/rules/atomic-tmp-name-per-process.yml`).
- simpler: `atomic-write.ts` owns `atomicWrite` + `atomicWriteSync`, options `{mode, fsync}`; cas-write and everything above import it. Sync sites stay sync (changing timing is where regressions would come from). Extend the ast-grep rule to forbid a `.tmp` + rename outside that file.
- net: ~140 removed. Counted from the printed blocks: ~168 code lines deleted or collapsed to one call (37 of them sync-service), minus ~26 for the sync twin and options.
- could break: callers that swallow errors must keep their try/catch; `mode` must be preserved (auth store, GitHub token 0600); ipc/artifacts copies the original file's mode; accepted-history has a `beforeRename` test hook. Sync-service's direct-overwrite fallback is deliberate ("data-preserving"); keep it as an option or ask before dropping it.
- user notices: nothing; on Windows, fewer lost saves.
- why it is so: the shared helper arrived 2026-09-30 for two callers only; nothing forces the rest.
- disprove: read every block above; the differences that matter are listed. Serialised callers (space-manager, load-times) are safe today despite a pid-only name, so this is drift risk, not a live bug at those sites.
- related, same file owned twice: `toolkit-state/config.json` is read-modify-written by `main/sync-state.ts:343-637` (async, no queue or lock seen) and `main/sync-service.ts:359,1261` (sync). Two quick settings changes could drop one. Low confidence: I did not trace the callers.
- confidence: high (inventory), medium (line count).

### x-duplicates-2: The file lock is copied into two MCP scripts, and two fixes never reached them
- kind: reliability.
- where: `main/artifacts/cas-write.ts:64-147` (owner); `main/claude-code-pages-mcp.ts:209-244`; `main/claude-code-doc-comments-mcp.ts:295-365` (plus its own `atomicWrite` :329).
- today: all three take the same `<file>.lock` on the same files. cas-write gained (a) a Windows rename retry (912577cc5, 2026-09-26) and (b) a `.lock.break` guard so two waiters cannot both break a stale lock (a0ccde089, 2026-12-09; `git show --stat`: only cas-write.ts and its test changed). The scripts have neither: they `stat` then `rm -rf` the lock, so after a crash they can delete a lock the app has just re-taken, and one write is silently lost. Both headers still claim "the SAME mkdir-lock ... the app uses".
- simpler: one `LOCKED_WRITE_JS` string (lock + atomic write) that both script templates interpolate, or one `mcp-common.js` written beside each at deploy. The JSON-RPC stdio boilerplate (send/replyResult/replyError/messageOf, also in claude-code-mcp.ts:93-110) can ride along.
- net: ~50 (two lock+write blocks of ~36 and ~70 lines become one of ~55), ~70 with the boilerplate. Estimate from the line ranges.
- could break: the scripts must stay dependency-free files that run under plain node; existing tests `claude-code-{pages,doc-comments}-mcp.test.ts` cover them.
- user notices: nothing.
- why it is so: the scripts are spawned by Claude Code "with nothing beside them". That forbids importing app code, not sharing one source string.
- disprove: checked git history of both fixes and grepped the scripts for `.break`; absent. Needs a crashed lock holder plus two writers, so it is rare.
- confidence: high.

### x-duplicates-3: Copy to clipboard: a safe helper exists and nine places skip it
- kind: reliability + reduce.
- where: owner `renderer/components/context-menu/clipboard.ts:8` `copyText` (falls back when `navigator.clipboard` is missing). Direct `navigator.clipboard.writeText`: MarkdownContent.tsx:257 (code-block Copy), tool-views/ToolBody.tsx:249, SettingsPanel.tsx:1729 and :3045, UpdatePanel.tsx:217, EngineCard.tsx:240, marketplace/IntegrationDetailOverlay.tsx:187, ShareSheet.tsx:46 (its own private fallback), terminal-key-handler.ts:30.
- today: in the remote browser over plain http there is no `navigator.clipboard`. Those buttons throw or swallow and copy nothing. `state/slash-command-dispatcher.ts:302-306` records exactly this bug being fixed for `/copy` only.
- simpler: all call `copyText`; one `useCopied(ms)` hook replaces the seven `setCopied + setTimeout` pairs (only MarkdownContent clears its timer today).
- net: ~30 (ShareSheet fallback ~14, ~3 per site, minus ~12 for the hook). Estimate.
- user notices: Copy works from a phone/browser; "Copied" only when it did.
- disprove: looked for a global polyfill of `navigator.clipboard` in remote-shim: none found by grep. Not run in a browser.
- confidence: high for the code path, medium that every site is reachable remotely.

### x-duplicates-4: Relative-time formatters: five private copies of the shared one
- kind: reduce. `carried: 2026-11-18 dup-and-dead` (formatRelativeTime and timeAgo items).
- where: owner `renderer/utils/format-time.ts:88`. Copies: SessionCardDetails.tsx:17 (verbatim, shadows the owner's name); SettingsPanel.tsx:206 (stops at hours: "72h ago"); sync-additional-summary.ts:16 (never turns into a date: "400d ago"); office/OfficeView.tsx:548 and pages/PagesView.tsx:223 (identical to each other, "5 min ago", date after 30 days). Deliberate, keep: BuddyResumeList.tsx:316 (6-character rows), device-activity-label.ts:20 (spelled out), marketplace/CommentList.tsx:37 (days/weeks).
- simpler: one function, with a `style` only if Destin wants to keep "min ago" on Office/Pages.
- net: ~48 (56 removed, ~8 for the option). Measured from the blocks.
- user notices: wording/date changes on Office, Pages, Sync, remote-access rows. VISIBLE: needs Destin's OK. The SessionCardDetails copy alone is invisible (-12).
- disprove: compared bodies; outputs differ as described.
- confidence: high.

### x-duplicates-5: Registry "fetch JSON, cache to disk, serve stale" written four ways
- kind: reduce + reliability.
- where: skill-provider.ts:826 (featured), :843 (curated defaults), :870 (index), private readCache :~910; integration-installer.ts:60-72 with its own byte-identical readCache/writeCache :263-276; theme-marketplace-provider.ts:630 fetchRegistry.
- today: only the theme one has a timeout (5 s). The skill and integration fetches have none, so a stalled network waits for the runtime's default (minutes) before the stale cache is used.
- simpler: `cachedJson({url, file, ttl, timeoutMs, parse})` in one module; skill's ETag catalog stays where it is and only uses the read/write half.
- net: ~40. Estimate (featured 12->3, defaults 17->4, integrations 10+14->3, minus ~25 helper). Borderline on lines; justified by the missing timeout.
- could break: theme keeps an extra in-memory copy; keep it. Cache file formats differ (theme stores the bare index).
- user notices: marketplace shows cached content sooner on bad networks.
- disprove: rg for AbortSignal/signal in those three fetch calls: none in skill/integration.
- confidence: medium.

### x-duplicates-6: A second download-to-file in the prerequisite installer
- kind: reduce.
- where: prerequisite-installer.ts:601-690 `downloadFile` (node `https`, hand redirects, 60 s stall timeout; used for Git, Node, gh :222,:841,:887,:1115) vs `download-stream.ts:61` `fetchToFile` (resume, disk-full guard; models, engine, voice). Hygiene U5 merged three copies; this fourth was not in it.
- simpler: call fetchToFile with a stall-abort signal (~15 lines), delete the partial on failure. update-installer.ts:237 stays separate (URL validation on every redirect, cancel, progress: deliberate).
- net: ~60 (90-line function, minus ~30 of wrapper). Estimate.
- could break: `tests/prerequisite-download.test.ts` drives `https.get` and would be rewritten (check PR #865 first); proxy and redirect behaviour moves from `https` to `fetch`; this is first-run setup, where a break is costly.
- note: fetchToFile itself has no stall timeout; if anything, the 60 s rule should move INTO it.
- confidence: medium-low. Do only with a real install test.

### x-duplicates-7: ~20 private basename helpers
- kind: reduce / agent-friction. `carried: 2026-11-18 dup-and-dead "Seven basename helpers"` (there are more now).
- where: DeliverablesCard.tsx:104, ToolCard.tsx:53, tool-views/ToolBody.tsx:49, SessionContextPopup.tsx:80, SpecialistEnvelope.tsx:37, SpecialistsSection.tsx:35, hooks/useSpecialists.ts:486, QueuedMessagesStrip.tsx:98, AttachmentChip.tsx:85, InputBar.tsx:154, context-menu/compose-ref.ts:62, context-menu/build-menu.ts:128, buddy/BuddyResumeList.tsx:306, state/doc-comments-store.ts:102, project-view/ProjectView.tsx:123, project-view/tabs/FilesTab.tsx:77, main/artifacts/saved-folder-projects.ts:31. (SessionDrawer.tsx:1606 strips the extension: a different job.)
- today: they differ on trailing slash (blank vs whole path vs folder name) and on `\`.
- simpler: one `baseName` in shared (separator-agnostic, trailing-slash safe).
- net: ~40 (17 helpers of 2-4 lines, minus ~6). Low drift risk; do it only alongside other renderer work.
- confidence: high.

### x-duplicates-8: Frontmatter is parsed by five readers, and two disagree on rule `paths:`
- kind: reliability.
- where: harness/specialists/frontmatter.ts:16 (general parser); skill-scanner.ts:303 (handles `description: >`); command-scanner.ts:53 and project-context.ts:124 (do not: the description shows as `>` or `|`); project-context.ts:36 `parseRulePaths` vs harness/injection/path-triggers.ts:189 `readRule` (both read `paths:`); skills/skill-catalog.ts:69 (strip only, fine).
- today: `paths: ["src/**"]` (inline list) is accepted by parseRulePaths (test `project-context.test.ts` "parses an inline array"), so the Context screen shows the rule as scoped, but readRule's only opener is `^paths:\s*(#.*)?$`, so a native session never injects it and logs no warning.
- simpler: one `readRulePaths(frontmatter)` (path-triggers' careful YAML-scalar handling plus the inline form) used by both; one `readDescription` used by the three description readers.
- net: ~35. Estimate. Qualifies because it fixes a bug.
- user notices: inline-style rules start working in native chats.
- disprove: read readRule line by line; no inline branch. This workspace's own rules use the block form (rg), so it bites users' projects, not this one.
- confidence: high on the behaviour.

### x-duplicates-9: "One write at a time per key" chain written about six times
- kind: reduce.
- where: harness/tools/path-lock.ts:19 (cleanest), office/versions.ts:101, ipc/model.ts:24, prefs-service.ts:100, doc-comments/write-pipeline.ts:145 (never deletes its map entry: small leak); single-key forms harness/pdf-text.ts:84, claude-queue.ts:47, providers/chatgpt-auth.ts:1474.
- simpler: move `withPathLock` to a neutral module as `keyedQueue()`; each module makes its own instance (separate maps stay separate).
- net: ~30. Counted: 12+9+9+6 removed, ~6 added. Marginal; lowest priority.
- confidence: medium.

## Checked and dropped
- Byte formatting: one owner (`shared/format-bytes.ts`) with a guard test; remaining `formatSize` wrappers are one line.
- errorMessage / isPlainObject / sleep / pathExists copies: each replacement saves 0-3 lines; 79 inline `instanceof Error` expressions are already one line.
- JSON read with fallback (~98 inline sites): corrupt-file handling differs on purpose; a helper saves little and could erase the differences.
- Path containment (~8 named helpers, ~30 inline checks): each call is already one line; strict/inclusive and realpath/lexical differences are deliberate. Under 30 lines, no bug found (drive-root case already handled where a root can be a drive).
- Path normalisation (`canonicalize` in shared vs harness, `pathKey`, `toPosix`): differences documented and real.
- Version compare: `update-manifest-verify.compareVersions` (semver, updates), `shared/version-compare.isNewerVersion` (packages, "non-numeric = different"), browser-version (4-part Chrome). Under 30 lines.
- File-type / MIME tables: MIME maps are per-protocol allow-lists. FilepathToken.tsx:22 and ArtifactThumbnail.tsx:33 repeat categorization's image set: ~5 lines.
- `mapLimit` x3 (map-limit.ts, artifacts/folder-listing.ts:71, harness/session-store.ts:109): verbatim, ~24 lines, under threshold; delete the two copies if touching those files.
- LRU/bounded maps: 2-3 lines each inline; a class adds more than it removes.
- ~45 listener-set stores in the renderer: hand-rolled emit/subscribe is 3-5 lines; a createStore would save ~100 lines but touches 40 files with no bug found. Not worth it.
- Per-session cleanup: `session-cleanup.ts` is the owner; remaining `session-exit` listeners are per-module subscriptions, not copies.
- Retry/backoff: reconnecting-ws already shared by sync hub and presence; remote-shim and page sockets have different rules.
- Debounce/coalesce: debounced-json-writer, shareInFlight, watcher debounces do different things.
- git runners (git-exec, git-transport, plugin-installer runGit, prompt-assembly): deliberately different repos, env and error handling.
- id generation, diffing, fork/PR publishing, token estimate: single or trivially native.

## Comments
Judged ~50 comments read beside the duplicated code: about 55% keep, 30% shorten, 10% delete, 5% wrong.
- Keep: atomic-write.ts:27 (why the mode is applied after write); cas-write.ts:87 (why the break guard); git-exec.ts:27 (GIT_LITERAL_PATHSPECS).
- Shorten: skill-config-store.ts:182-195 (14 lines to say "temp name must be unique per writer"); index-store.ts lock takeover (~20 lines); session-cleanup.ts header (the ten-listener history).
- Delete: sync-additional-summary.ts:15 ("moved here ... line budget", a dead rule); format-time.ts:85 ("previously re-implemented five times"); format-bytes.ts:7 ("about twenty places each had their own copy").
- Wrong: claude-code-pages-mcp.ts:16 and claude-code-doc-comments-mcp.ts:288 ("same algorithm ... as the app"); atomic-write.ts:4 ("One shared helper now").

## Features that may cost more than they are worth
None found from this angle.

## Coverage
- Method: ripgrep by job name and by code shape over all of src/main, src/renderer, src/shared (tests and renderer/dev excluded), then read the blocks at each hit.
- Read fully: atomic-write.ts, debounced-json-writer.ts, session-cleanup.ts, download-stream.ts, map-limit.ts, share-in-flight.ts, path-lock.ts, format-bytes.ts, version-compare.ts.
- Read partly: every other file cited (the cited ranges and surroundings only).
- Not covered: Android/Kotlin, hook-scripts, scripts/, marketplace Worker; duplicated React components or CSS recipes (by look, not by job); SVG icon copies; duplication between the harness tools and Claude Code adapters (transcript reading, context discovery) beyond frontmatter. Name-based search misses copies with unrelated names. Nothing was executed.
