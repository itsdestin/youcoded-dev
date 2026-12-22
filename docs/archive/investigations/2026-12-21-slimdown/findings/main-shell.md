---
status: active
date: 2026-12-21
---
# main-shell: top-level desktop/src/main (not session/sync/engine/first-run/document)

Paths are relative to W/youcoded/desktop/src/main unless noted. Master at c8f6295d4. Read-only; nothing run.

## 1. Verdict

The area is sound but noisy: files are single-purpose and nearly all have one importer and a test, and the
risky parts (install, lock, quit, blocklist) are carefully guarded. The weight is elsewhere: comments
(main.ts 1,005 of 2,147 lines are comment lines; 31% across top-level files), a launch sequence written
twice (desktop and phone), old-data repairs that run on every launch, and a few dead ends a user can hit
(share links nothing can open). 242 flat files is NOT the problem; name prefixes already group them.

## 2. Findings (biggest first)

### main-shell-1: One-time repairs and migrations still run at every launch
- kind: reduce
- where: main.ts:1497-1518 (legacy core clone), 1582-1594 (permission overrides), 1921-1933 (in-space leases),
  1948-1955 (slug repair), 1963-1972 (symlink sweep); theme-watcher.ts:11-20 + theme-migration.ts;
  skill-config-store.ts:61-91,129-133 (v1→v2), 95-113 (dead favourite); ipc-handlers.ts:569-571
- today: see "Launch order" below. Biggest is conversations/slug-repair.ts (949) + slug-repair-state.ts (102),
  a data repair for a path-encoding bug fixed around 2026-08-12; main.ts:1945 says it cost 16-24 s of
  background work per launch before a cache was added.
- simpler: decide a support floor. Then delete theme-migration (April 2026; 37 + test), v1→v2 + legacy
  adapter (~60), dead favourite (~25), legacy lease sweep (~35), symlink sweep (64, marker-gated).
  Slug repair: run once per device behind a marker (as symlink-sweep does) before considering deletion;
  overlaps the sync reviewer.
- net: ~-260 without slug repair (measured function sizes, excl. tests); ~-1,300 with it.
- could break: a user upgrading from a very old version, or another device still running one that keeps
  syncing mis-filed data into the shared space (the reason slug repair may still be needed). v1.2.4 installs
  exist per CLAUDE.md, so legacy-cleanup.ts (43 lines) should STAY.
- user notices: nothing if the floor is right.
- why it is so: each was added as an upgrade path, none with a retirement date (hygiene audit 2026-12-09
  says the same: carried: hygiene README "Old 'move your data' steps from April still run on every launch").
- disproof tried: checked for markers (symlink sweep, permission override have them; others do not). Did NOT
  check which app versions are still in use (no analytics access).
- confidence: medium (the list is certain; which are safe to delete needs Destin's support floor).

### main-shell-2: The launch sequence exists twice, in main.ts and headless/headless-boot.ts
- kind: agent-friction
- where: main.ts:315-352,1420-1600,1760-1975 vs headless/headless-boot.ts:95-390; late "is auth still there"
  wizard logic main.ts:1098-1180 vs headless-boot.ts ~290-345
- today: the phone backend repeats skill migration/repair/bundled install, off-switch, settings chores, MCP
  reconcile, announcements, lease sweeps, sync start, slug repair, tag/search/outbox start, and the late
  first-run check, in slightly different order. A new launch step must be added in both; nothing pins it.
  Desktop launch is also spread over module scope, whenReady, createWindow, registerIpcHandlers,
  createRuntime.
- simpler: one `launch-chores.ts` with the ordered shared steps and one `lateFirstRunState()` factory; each
  boot file passes its differences (dev-profile skip, phone flags). Not a split for length.
- net: about -100 (estimate: the shared block is ~25 statements plus ~70 lines of late-auth on each side).
- could break: launch ordering is load-bearing (install-hooks → hook relay → legacy cleanup → reconcile);
  perf-lab parses the perfMark names.
- user notices: nothing.
- disproof tried: read both; differences are real (GPU, buddy, theme protocol are desktop-only), but the
  shared run is the same calls with the same WHY comments copied.
- confidence: medium.

### main-shell-3: "Share" makes a link and QR code that nothing anywhere can open
- kind: reduce (user-visible; Destin's call)
- where: skill-share.ts; skill-provider.ts:729-790; renderer/components/ShareSheet.tsx:97-131
- today: ShareSheet shows a `youcoded://skill|plugin/...` QR and Copy button. No
  setAsDefaultProtocolClient / open-url handler in desktop, no `youcoded` scheme in
  AndroidManifest.xml, and no renderer caller of `skills.importFromLink` (rg over renderer: only shim/mock).
- simpler: drop the link/QR half of ShareSheet (keep Publish), skill-share.ts, generateShareLink,
  importFromLink and their channels; or build the import box.
- net: about -130 (estimate: 19 + ~60 provider + ~35 ShareSheet + channel rows).
- user notices: the QR/link disappears (it does not work today).
- carried: review 2026-11-18 big-skill-provider "[LOW] Share links" (covered plugin links only; prompt links
  also have no entry point).
- disproof tried: searched desktop/src, app/ manifest and Kotlin, ios/ for the scheme and the import call.
- confidence: high that no in-app path opens them.

### main-shell-4: Most marketplace downloads have no time limit
- kind: reliability
- where: skill-provider.ts:831,847,881,898; theme-marketplace-provider.ts:184,216;
  integration-installer.ts:64; marketplace-file-reader.ts:143; announcement-service.ts:96; git-snapshot.ts:37;
  renderer/state/marketplace-api-client.ts:18
- today: bare `fetch`. A stalled server holds the call until Node's own ~300 s header/body timeout, so the
  stale-cache fallback below each one is not reached for minutes; a theme install can sit "installing".
- simpler: `signal: AbortSignal.timeout(n)` at each (the codebase already does this 26 times in 19 files;
  no helper needed).
- net: ~0.
- could break: a very slow link now falls back to cache / fails a large download; use longer limits for assets.
- user notices: fewer endless spinners.
- carried: review 2026-11-18 REPORT round 6 #6 (r6-marketplace-ui), still open.
- confidence: high.

### main-shell-5: Every launch deletes the integrations cache it is about to rely on
- kind: reliability
- where: ipc-handlers.ts:569-571; integration-installer.ts:56-83
- today: `invalidateCatalogCache()` runs at every registration to pick up April 2026 schema fields, so the
  24 h cache never survives a restart and, opened offline after a restart, the stale fallback is gone too:
  listCatalog returns an empty list.
- simpler: delete the call (and the method if unused elsewhere).
- net: -8 (measured).
- could break: nothing; the old schema cache is long gone.
- user notices: integrations still listed offline.
- disproof tried: only caller of the method is this line; readCache(Infinity) reads the same file it deletes.
- confidence: high.

### main-shell-6: Dead and UI-less code in the skill/settings layer
- kind: reduce
- where: skill-config-store.ts getPackagesWithStatus (~336-350), recordPluginInstall (~421-433),
  reload (~441-444); ipc-handlers.ts:1118 `defaultsPrefPath` (declared, never used); channels
  skills install-many / create-prompt / delete-prompt / get-override / set-override and
  marketplace:invalidate-cache (ipc/skills.ts:80-91, ipc/marketplace.ts:32) with skill-provider
  installMany, invalidateCache
- today: the three store methods have no caller in src or tests. The channels have no renderer caller.
- simpler: delete. Overrides are still APPLIED at skill-provider.ts:189, so keep the stored data.
- net: -45 for the dead methods (measured); about -80 more for the channels (estimate: method + table row +
  preload + shim + type per channel). Owner: IPC reviewer for the channel half.
- could break: an older cached web page on a phone calling one of the channels (tests/fixtures/old-remote-shim
  lists get-override); device-table.ts lists some.
- confidence: high (methods), medium (channels).

### main-shell-7: A file that cannot be read is replaced with an empty one
- kind: reliability
- where: saved-folders.ts:31-38 + folders-service.ts:45-48 (carried: review 2026-11-18 r5-project-watcher,
  still open); first-run.ts:124-131 markSetupCompleted (any read/parse error → `{}` → writes only
  `setup_completed` into toolkit-state/config.json, which also holds the backup settings, non-atomically);
  sync-state.ts:529 has the same `|| {}` shape
- today: rare trigger (locked/corrupt file), but the loss is silent. skill-config-store.ts:151-160 already has
  the right rule: ENOENT = empty, any other error = do not write.
- simpler: one `readJsonForUpdate()` beside atomic-write.ts that returns "missing" vs "unreadable"; use it in
  every read-modify-write.
- net: ~+10.
- user notices: nothing normally.
- confidence: medium (code path certain; not reproduced; sync/first-run reviewers may also hold it).

### main-shell-8: Settings stores and atomic-write copies
- kind: agent-friction
- Settings/preference files (who reads):
  ~/.claude: youcoded-defaults.json (prefs-service; ALSO read directly by dev-tools.ts:821 and written by
  migrate-permission-overrides), youcoded-model.json (ipc/model), youcoded-model-modes.json (ipc/modes),
  youcoded-appearance.json (ipc/appearance, office/theme-fonts), youcoded-favorites.json (prefs-service:
  game favourites + incognito), youcoded-performance.json (performance-config), youcoded-skills.json
  (skill-config-store: skills, chips, theme favourites, packages), youcoded-folders.json (saved-folders;
  import-project), youcoded-analytics.json (analytics-service), integrations.json (integration-installer),
  youcoded-remote*.json (remote-config), toolkit-state/config.json + config.local.json (sync-state,
  sync-service, first-run), settings.json (Claude Code's; claude-settings only).
  ~/.youcoded/config.json (NativeHome: updates, naming, engine, native context).
  userData: buddy-positions, kwin-helper, marketplace-auth, voice-vocabulary, browser preferences.
  About 18 stores; most have exactly one owner module, which is fine.
- the friction: ~15 hand-written temp+rename writers in this area beside atomic-write.ts (announcement,
  changelog, github-client, marketplace-auth-store, plugin-blocklist, saved-folders, skill-config-store,
  integration-installer, claude-code-registry, folder-usage, welcome-back, logger, update-service x2,
  scan-cache, sync-service), and plain non-atomic writes for favourites, analytics, performance, first-run,
  remote config, registry caches. carried: review 2026-11-18 dup-and-dead "about 40 copies" (hygiene audit
  counted 7).
- simpler: route writers through atomicWrite (add a sync twin). Do NOT merge the stores: moving saved data
  adds migrations.
- net: about -60 (estimate: ~4-6 lines per copy).
- Caches with an age limit: JSON+fetchedAt written separately in skill-provider, integration-installer,
  models/curated-catalog, providers/model-catalog, harness/search/search-chain (5); plus theme registry
  (15 min in memory, disk copy undated), changelog (keyed on app version), announcement, blocklist. A single
  small `cachedJson(url, file, ttl, timeout)` would fit skill-provider(featured, defaults, index),
  integration, curated and search (~-60, estimate) and fixes finding 4 at the same time; the catalog
  (ETag) and model-catalog (partial failure) are different enough to leave.
- confidence: high on the inventory, medium on value.

### main-shell-9: Folders are not worth it now
- kind: agent-friction
- 242 files include few tests; prefixes already group them (claude-* 22, remote-* 14, session-* 13,
  update-* 10, theme-* 8, buddy-* 6). Moving would touch ~120 path references in .claude/rules + MAP, many
  test imports, and collide with PR #865 and five in-flight branches. If ever done, only after #865, and only
  whole families with no outside importers: remote/ (3.4k lines), update/ (3.3k). net 0. confidence medium.

## Launch order (desktop), for the lead
bootstrap.ts (thread pool, compile cache) → main.ts module scope: EPIPE guard, unhandled-rejection log,
crash capture, PATH repair, SessionManager/HookRelay/RemoteConfig/SkillProvider/RemoteServer built;
ensureMigrated (seed, first run only); off-switch now + hourly; repairPackageVersions then bundled plugins;
GPU switches; protocol schemes → whenReady: recorder, rotate log, report crashes, heartbeat, GPU list,
first-run detect, install hooks (skipped in dev), hook relay, browser support, legacy core delete*, settings
chores, MCP reconcile, announcements, permission-override reset* (packaged), remote server, menu off, theme
protocol, office, marketplace/social/arcade/voice, welcome-back → createWindow (lease client + expired-lease
sweep, ChatGPT account, runtime, IPC: orphan status-file delete, appearance default, integrations cache
delete*, update check, status poller) → buddy helper → GitHub client, sync service, sync spaces, device
registry + legacy lease sweep*, conversation store + slug repair*, symlink sweep*, tags, search index,
outbox. (* = cleanup/migration for old versions.)

## 3. Checked and dropped
- "Files nobody imports": only preload, bootstrap (entry) and session-discovery-worker (loaded by path).
- Two Buddy strategies / interface: already deleted; comments only.
- presence-socket vs sync-hub-socket duplication: already share reconnecting-ws.ts.
- launch-settings-chores' two cycles and locked retry: order reason documented and holds.
- repairPackageVersions before bundled reconcile: ordering comment holds.
- owned-lock.ts and atomic-write.ts: justified, small.
- kde-dbus / kwin-helper / buddy-work-area size: outside-system quirks with measurements.
- catalog fetch + index.json fallback: deliberate outage fallback.
- update-service HTTP via https.get rather than fetch: has its own timeouts; not worth changing.
- Todoist Install always fails (integration-installer.ts:133, `api-key` stub): real, but already card #244.
- Buddy hides for good if one of its windows crashes (buddy-window-manager.ts:1219,1302,1319): real,
  carried: review 2026-11-18 r5-voice-kwin.

## 4. Comments
Sample: roughly 150 read across main.ts, skill-provider, skill-config-store, buddy-window-manager,
atomic-write, owned-lock, prefs-service, announcement, social/presence. Judged by eye, not tallied:
keep ~45%, shorten ~35%, delete ~15%, wrong ~5%.
Keep: atomic-write.ts:10-13 (tmp name per call); main.ts:142-146 area EPIPE/unhandled-rejection reason
(shorten but keep); skill-config-store.ts:146-150 (never overwrite a file we could not read).
Shorten: main.ts createAppWindow glass explanation (15 lines → 3); skill-provider.ts repairPackageVersions
header (25 lines → 5); plugin bundled "Finding F3" block (20 lines → 4).
Delete: "Fix (Track B final review, Finding F9)" labels; main.ts "Named 'accounts', not 'auth-store'...";
buddy size comment "mascot and chat used to be hardcoded here".
Wrong: main.ts:895 "Our buddy windows are the two BuddyWindowManager owns" (isBuddyWindow checks three);
main.ts:146 "all 46 import declarations" (95 import lines); main.ts:1612 "the five game/favorites/home-path
ipcMain.handle registrations above" (none there); skill-provider.ts:1304 "THREE bundled ids" (the list is longer);
window-broadcast.ts / window-hardening.ts cite a line budget that no longer exists.

## 5. Features that may cost more than they are worth
- Share link/QR (finding 3): user loses a QR code that does nothing.
- Hitch recorder stack (hitch-* + stall-profiler + perf-marks, ~1,100 lines, always on, read only by the
  perf lab). Users lose nothing; Destin loses field freeze records, which card 378 work appears to use. Keep
  for now.

## 6. Coverage
Fully: main.ts (most; a few truncated stretches skimmed), legacy-cleanup, migrate-permission-overrides,
theme-migration, retention-default, disable-prompt-suggestion, launch-settings-chores, tui default,
bundled-plugin-sync, atomic-write, owned-lock, skill-config-store, marketplace-api-handlers,
install-reconcile, changelog-service, announcement-service, dev-mount-probe, no-folder, report-failure,
ipc/dev.
Partly: skill-provider, plugin-installer, theme-marketplace-provider, integration-installer, prefs-service,
analytics-service, social-handlers, presence-socket, reconnecting-ws, buddy-window-manager, update-service,
plugin-blocklist, headless-boot (non-comment lines only).
Not read: kwin-helper, buddy-work-area, window-registry, update-installer/exit/staging/verify, hitch-*,
crash-diagnostics, github-*, claude-* (bridge, queue, MCP generators), remote-* (server, download, devices),
dev-tools, hook-reconciler, mcp-reconciler, preload, ipc-handlers beyond the parts above, and all tests.
