# models-providers: engine, models, providers, voice, first-run, prerequisite installer

Paths are under `youcoded/desktop/src/main/` unless said otherwise. Read-only; nothing run. Line numbers checked 2026-12-21.

## 1. Verdict
Healthy and careful: most 11-18 engine crash findings are fixed, D7 is done, D12 is mostly done. Cost now is agent friction: provider facts are hand-listed in many files that fall through silently for a new provider, `engine-manager.ts` (2,735 lines, ~44% comment lines) holds five concerns, and comments carry history. Real code removal available is modest (~200 lines); comments are the larger cut. Several first-run failure paths from the last review are still open.

### Direct answers
- **D7 (triple downloader): unified.** `download-stream.ts` `fetchToFile` serves models, engine and voice (`model-downloader.ts`, `engine-acquisition.ts:533`, `voice-assets.ts:323`), with `file-digest.ts`. U5 / hygiene code-contradictions #2 is closed except that only voice passes `errors.network` (engine and model downloads still show the raw fetch error). Two other downloaders remain and are different on purpose (no resume): `prerequisite-installer.ts:602` `downloadFile` and `update-installer.ts:233` `startDownload` (cancel, stall timer, single job).
- **D12 (manager vs supervisor): mostly done, small leftovers** (finding 4). The password bypass is gone (all calls use `authedFetch`/`trackedFetch`); the load probe uses `trackedFetch`; `/props` is deliberately untracked.
- **How many places know the providers: about 20 files.** See finding 1.
- **Model capabilities: four sources**: catalog flags (`providers/model-catalog.ts`), family regex table (`harness/known-models.ts`), thinking facts (`harness/reasoning/facts.ts`), provider-type sets (`harness/capability-profile.ts:286,485`, `:145`). Plus small name regexes (`harness-session.ts:1388`, `shared/gemma-terms.ts:24`). The precedence in `capability-profile.ts` `visionFor` is clear and documented; not a finding.
- **What a new direct-key provider touches:** `shared/provider-types.ts` union; `harness/capability-profile.ts` (ProfileProviderType, FRONTIER_PROVIDERS, VISION_PROVIDERS, imageLimitsFor, cloudVariant); `providers/provider-registry.ts` (remembers list :159, `languageModel` case, `testConnection` case); `providers/model-catalog.ts` (MODELSDEV_KEY :32, casts :409/:533, kind type :278); `providers/output-cap.ts:31`; `ipc/provider.ts:23` COUNTED; `harness/reasoning/{facts.ts:99,wire.ts:92}`; `harness/reasoning-history.ts:18-47`; `harness-session.ts:2340`; `shared/first-run-types.ts:58`; `first-run.ts:44,672`; renderer `ProvidersSection.tsx:451-456,550`, `first-run/recognise-key.ts:9-11`, `ProviderIcon.tsx`, `provider-brand.ts`, `error-card-copy.ts:28,42`; maybe `prompt-cache.ts`, `context-overflow.ts`, `cloud-context.ts`. Only the capability-profile union is compile-enforced; the rest hit a `default:` or a `Record<string,…>` and silently do nothing.

## 2. Findings

### models-providers-1 — One exhaustive provider table instead of parallel hand lists
- kind: agent-friction (small reduce)
- where: `providers/provider-registry.ts:159`, `ipc/provider.ts:23` (identical five-name list), `providers/model-catalog.ts:32`, `providers/output-cap.ts:31`, `first-run.ts:44` and `:672`, renderer `ProvidersSection.tsx:455`, `recognise-key.ts:11`
- today: each file keeps its own list of which types are keyed / direct / counted / named; a miss is silent (e.g. a new type shows no model count, forgets its key check).
- simpler: one `shared/` `Record<ProviderType, {label, usesKey, directKey, modelsDevKey}>` (Record forces every new type to be answered); derive the lists from it. Also fold `testConnection`'s anthropic/openai/google cases (`:681-708`, same shape) into `{url, headers}` rows. Keep behavioural capability in capability-profile.
- net: about -30 (estimate: ~7 lists of 1-4 lines plus ~28 lines of probe cases, minus a ~25-line table).
- break: subtle membership differences (OpenRouter is "counted" and "remembered" but not "direct-key"); each list must map to the right column. User notices nothing.
- why it is so: grew one provider at a time; the capability-profile type guard shows the team already hit this once (chatgpt, review R3-1).
- disprove attempt: checked for an existing table (`provider-brand.ts` covers brand/icon only). None.
- confidence: high that the lists exist; medium on line count.

### models-providers-2 — Dead Claude Code API-key path in setup
- kind: reduce
- where: `first-run.ts:626-650` `handleApiKeySubmit`; `prerequisite-installer.ts:1497-1514` `submitApiKey`; `ipc/first-run.ts:113-119` else branch
- today: the channel branches on `service`; without it, runs `claude auth set-key`. The only caller, `ApiKeySetup.tsx:59`, calls `onSubmit` only when `keyService` is set, and `FirstRunView.tsx:356` passes it through.
- simpler: require `service`; delete both functions.
- net: -45 (measured spans 25 + 18 + 2).
- break: tests mock these (`first-run-{box,chatgpt,node-on-demand}.test.ts`, `channel-table-families.test.ts`); judge against PR #865. A phone's page is the same bundle (`remote-shim.ts:3292`, Android-local only). User notices nothing.
- why: predates the four-service key screen (2026-09-14).
- disprove: searched src and app/ Kotlin for `submitApiKey`; no other caller. The old-remote-shim fixture's `submitApiKey` is a no-op stub. Not checked: whether an older released page sends a key with no service.
- confidence: medium-high.

### models-providers-3 — First-run repeats one finish sequence and one browser-sign-in flow
- kind: reduce
- where: the `advanceTo('LAUNCH_WIZARD') / updateState / emit('launch-wizard') / advanceTo('COMPLETE')` block at `first-run.ts:364, 492, 598, 636, 658 (finishNativeSetup), 819` plus `runStep` `:311`; `handleChatGptLogin` `:778-842` and `handleOpenRouterLogin` `:847-880`.
- simpler: call one `finishSetup()` everywhere; one `runBrowserSignIn(auth, {mode, words})` for the two near-identical flows (keeping ChatGPT's failed-row behaviour as a flag).
- net: -50 (estimate: 5 blocks x 3 lines; ~35 from merging two ~45-60 line bodies).
- break: the deliberate difference (ChatGPT marks the auth row failed, OpenRouter does not) must survive. The pairs are pinned by first-run tests. User notices nothing.
- disprove: read all sites; they are identical apart from log text and that flag. `LAUNCH_WIZARD` is still read by `FirstRunView.tsx:286` and saved state, so keep the step.
- confidence: high (blocks), medium (merge).

### models-providers-4 — D12 leftovers: manager still hand-builds engine calls
- kind: reduce  (carried: D12)
- where: `engine/engine-manager.ts:2610-2615` and `:2668` (two copies of `/models/unload`), `:945-946`, `:2060-2063`, `:2373`; supervisor already has `unloadModel` `:1578` and private `rootUrl()` `:558`.
- simpler: the two deletes call `this.supervisor.unloadModel(id)` (it has the same running guard and catch); give the supervisor a public `rootUrl`/`get(path)`; drop `?? this.opts.fetchImpl ?? fetch` after `authedFetch` (unreachable: every such line is after a supervisor check, and a plain fetch would be answered 401).
- net: -15 (two 8-line blocks to 2 lines).
- break: supervisor.unloadModel also nudges the poll (harmless). `:2026-2063` must stay untracked. User notices nothing.
- confidence: high.

### models-providers-5 — Inert "trained maximum" layer
- kind: reduce
- where: `engine/engine-manager.ts:2137-2157` `trainedContextFor` (always returns null), its uses `:2021, :2076`, the `trainedMax` parameter of `resolveEffectiveContext`/`clampContextWindow` `:106-118`, and the paragraphs about it `:2108-2116`.
- simpler: delete; `loaded ?? configured ?? 32768`. (Alternative: wire `GgufHeader.contextLength` in, which is a behaviour change and Destin's call.)
- net: -35 (measured: ~17 function+comment, ~10 paragraph, ~8 parameter/clamp).
- break: tests call both helpers with a trained value. User notices nothing.
- disprove: rg of src: only caller passes null. The family table's `maxContextWindow` clamp is separate and stays.
- confidence: high.

### models-providers-6 — Device list read from disk twice more than needed
- kind: reduce
- where: `engine/engine-manager.ts:171-181` `deviceNameOf`, `:760-767` `installedDevices`; `engine-acquisition.ts:183-189` already returns `devices` from the same marker on `installed()`.
- simpler: use `inst.devices` (`Array.isArray` check stays).
- net: -12; two synchronous reads gone on `status()` (and two rows of `main-blocking-calls.allowlist.json`).
- break: nothing seen; `installed()` re-reads the marker every call, so a backfilled list is still picked up. Callers that take an `inst` and hold it see the list as of that call.
- confidence: high.

### models-providers-7 — `engine-manager.ts` is five modules in one
- kind: agent-friction  (carried: audit D-series "structure"; not in D12)
- where: backend switch `:148-360, :2158-2400`; added model folders `:465-655, :2544-2585, :2675-2710`; settings-apply queue `:881-1330` (own state `:373-397`: two flags, deadline, two waiters, pollWakers, stopped); install/auto-update `:1405-1600`; model list/delete `:2400-2725`.
- simpler: move the settings-apply queue (own state, clear inputs: "is it busy", "write presets", "reload/restart") and the backend switch with its refusal wording into two modules. Only worth it for those two seams; do not split the rest.
- net: ~0.
- break: the `startsPending`/`swapGate` ordering must stay with install. Conflicts possible with in-flight engine work.
- confidence: medium.

### models-providers-8 — Comments: history and narration
- kind: comments
- where: `engine/` (manager 1,199 comment lines of 2,735; supervisor 691 of 1,684), `first-run.ts` 285/1,055, `prerequisite-installer.ts` 518/1,532, voice worker 314/797.
- net: roughly -800 to -1,100 across the area (estimate: ~3,900 comment lines in the 8 files measured; sample below says a quarter to a third can go by deleting or shortening). Basis is a 44-block random sample, so treat as order of magnitude.
- confidence: medium.

### models-providers-9 — Stale engine reaper can kill another copy's engine
- kind: reliability  (carried: r5-engine-firstrun "reaper"; REPORT round-5 #8)
- where: `engine/engine-supervisor.ts:955-964`. Any process on the port whose exe path contains `llama-server` is SIGKILLed, including another install's or the user's own llama-server.
- fix: record own engine pid in a per-profile pidfile and reap only that (or a per-install marker). Adds ~15 lines.
- confidence: high on code; rare in practice.

### models-providers-10 — Setup failure paths still open
- kind: reliability  (all carried: r5-engine-firstrun)
- engine install failure after "download a local model" is only logged; band can say done (`first-run.ts:768-770`, `first-run-local.ts` status has no engine error).
- Cancel then "Log in with Claude" again can run two installers: `handleOAuthLogin` `:504-570` has no single-flight and `installClaude` `prerequisite-installer.ts:1273` has none either (ensureNode not checked).
- `handleNativeApiKey` `:688-696` saves an Anthropic/OpenAI/Google key (overwriting an existing provider's) before testing it.
- `setupDownloadClaimed` `:746` never reset by `reset()`/`forceStep()`.
- `config.json` and `first-run-state.json` written in place (`:124-131`, `:1037`); an unreadable config is replaced by `{setup_completed:true}`.
- confidence: high on the code, not reproduced.

## 3. Checked and dropped
- Spawn with no `error` listener; `stop()` during start; warm-up bodies never read (in-flight leak): all fixed.
- `downloadFile` in prerequisite-installer as a fourth copy of D7: no resume, own stall/redirect rules; not the same job.
- `fetchToFile` has no stall timeout: global fetch has its own body timeout (not verified for voice's `net.fetch`); unproven, not reported.
- `/props` using untracked fetch: deliberate (idle clock).
- ChatGPT virtual provider row and `cached()` wrap condition: explained, still true.
- `curated-models.ts` duplicating `youcoded/curated-models.json` (11 rows, identical today): offline fallback, and the JSON is outside the build's `rootDir`.
- Model catalog cache written without tmp+rename: rebuildable, reads as corrupt then refetches.
- Manager pass-throughs (`unloadModel`, `inFlightFor`, `latestModels`...): ModelManager is meant to see only the manager.
- ProfileProviderType as a second union: compile-time equality guard keeps it honest.

## 4. Comments (44 random blocks read, seed 1)
Worth keeping about 50%, shorten about 35%, delete about 13%, wrong 1 in the sample (more found by search).
- Keep: `model-manager.ts:450` (unmounted drive is still a directory); `chatgpt-auth.ts:1450` (lock would recreate a deleted dir); `prerequisite-installer.ts:146` (tools dir separate so a Node reinstall cannot clobber it).
- Shorten: `engine-manager.ts:2024` (34 lines; keep "a model-named /props autoloads the model, so name it only when loaded" and the two slot field names); `voice-service.ts:45` (15 lines about type-only imports, keep 2); `provider-registry.ts:437` (OpenRouter plug-in history; keep "reasoning_details signatures survive tool loops; do not swap back").
- Delete: `first-run.ts:947` and `:324` banner rules; `prerequisite-installer.ts:706` "Detect Git."; `voice-worker.ts:297` restates the name.
- Wrong/stale: `provider-registry.ts:31-32` ("coming with the local engine, Plan B flips it ready"); `shared/provider-types.ts:127` ("'local' stays false until Plan B"); `model-catalog.ts:130` ("injected by ipc-handlers": it is `create-runtime.ts:234`); `first-run.ts:315` ("setup wizard ... writes setup_completed": only `markSetupCompleted` does). The status text "Launching setup wizard..." (7 places) names a wizard that no longer exists; wording is Destin's.

## 5. Features that may cost more than they are worth
None proposed. The ROCm/CUDA switch-and-verify block (~400 lines) is large for a niche, but removing it would take away faster local models on those cards.

## 6. Coverage
- Read fully or nearly: `download-stream.ts`, `file-digest.ts`, `provider-registry.ts`, `model-catalog.ts` (most), `provider-types.ts`, `curated-*.ts`, `first-run.ts`, `ipc/provider.ts` (top).
- Partly: `engine-manager.ts` (~45%), `engine-supervisor.ts` (~25%), `prerequisite-installer.ts` (~30%), `engine-acquisition.ts`, `capability-profile.ts`, `voice-assets.ts`, `voice-vocabulary.ts`, `model-manager.ts`/`model-downloader.ts` (small parts), `update-installer.ts` download only.
- Not read: `chatgpt-auth.ts`, `chatgpt-oauth.ts`, `chatgpt-model.ts`, `openrouter-*`, keychain/secret files, `voice-worker.ts` and `voice-service.ts` bodies (comment sample only), `model-presets.ts`, `model-folders.ts`, `gguf-header.ts`, `fit-estimator.ts`, `gpu-detector.ts`, `add-vision.ts`, `manifest-backfill.ts`, other `update-*.ts`. PR #865 only checked for which of this area's test files it removes or replaces.
