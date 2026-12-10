---
status: shipped
card: 333
---
# External-drive models: build design

Task facts only. Approved design: `docs/archive/design/2026-12-07-external-drive-models/`. Engine facts: `youcoded/docs/engine-dependencies.md` -> "External model folders (card 333)".

## 1. Config shape (`config.json` -> `engine`, per-machine, never synced)
```
engine.modelFolders: [{ path: string, name: string, seen?: SeenModel[] }]   // order added
engine.downloadFolder: string | null                                      // null = This computer (cacheDir)
```
- `path` absolute, normalised (no trailing slash), unique, never equal to or inside `cacheDir`.
- `name` = drive label or folder name, computed ONCE at add time and refreshed on each connected scan (`driveNameFor`): `/run/media/<u>/<L>/..`, `/media/<u>/<L>/..`, `/Volumes/<L>/..` -> `L`; anything else -> the folder's basename; a bare drive root -> `Drive X:`.
- `seen` = the last good scan of that folder (rows as the Installed list shows them: id, sizeBytes, quant, parts, status, vision, files[]), capped at 500. It is what an unplugged drive keeps showing. Each field validated on read (`readEngineConfig`); anything malformed is dropped, as the per-model settings are.
- `downloadFolder` that matches no entry in `modelFolders` reads back as null.
- Writes: `updateModelFolders(home, fn)` inside `mutateJson` (one lock, merge in the lock).

## 2. Scan (`engine/model-folders.ts`, async only)
- `scanModelFolder(root)`: breadth-first, **depth <= 5**, **<= 4000 directories and <= 20000 entries** (then `truncated`), skips dot-directories, never follows links (`Dirent.isFile()/isDirectory()` are false for links - same rule as cache-scan), one `readdir` per directory then `stat` on the few `.gguf`-ish files, at most 4 directories in flight (kind to a slow drive).
- Per directory it reuses cache-scan's `foldOneDir` (exported) with `subdir = null`: groups split parts, counts `.partial`/manifest. **Helper files never become models**: names are filtered BEFORE folding with `isHelperGgufFile` (new export of quant-parser's `AUX_BASENAME_RE`, from card 334: mmproj, mtp, draft, drafter, dspark, dflash, eagle). Mmproj files are kept aside and paired.
- **Id** = filename minus `.gguf` (split set: its first part). Vision model in an added folder is therefore NOT named by its folder; the preset section decides the router id, so nothing depends on the engine's folder-naming rule.
- **Projector pairing** (same directory only): one model in the directory -> it gets the directory's projector (if several projectors, first by name). Several models -> a projector belongs to the model whose parsed base name (`parseGgufName(...).base`, case-folded) is a substring of the projector's name or vice versa; longest base wins; otherwise unpaired.
- Output: `ExternalModel { id, folder, dir, firstPath, sizeBytes, parts, partsPresent, complete, partial, hasManifest, projectorPath?, files: {path,name,sizeBytes}[] }`; `files` = every file a delete removes (all parts, partials, the manifest, the paired projector) and nothing else.
- Paths whose text contains `#`, `;`, CR or LF are NOT served (llama.cpp cuts a preset value at `#`/`;`, a line break breaks the file). They are listed in no way and counted in `skippedUnservable` on the folder info. Documented limitation.
- Collision: `mergeExternal(internalIds, folders)` walks folders in config order, then each folder's models by path; the first holder of an id wins (This computer first); losers are dropped from the list and from presets, never touched on disk.

## 3. Index and refresh (never on a poll)
`ModelFolderIndex` (in `model-folders.ts`, owned by EngineManager) holds per-folder `{connected, models, scannedAt}` in memory.
- `refresh()` is **single-flight**: a call during a scan joins it; a second request queued during one scan runs once more after. Per folder: `stat` the root; missing -> `connected:false`, keep old models; present -> scan, replace.
- Triggers: Settings opening the list (`installedModels`), `refreshModels()` (after download/delete/add/remove folder), `beforeSpawn` of the engine. **Not** the 10 s model poll: `listModels()` and `writeModelPresets()` read the in-memory index only (synchronous, no I/O), so a slow drive can never stall a poll or a preset write.
- After a connected scan whose result differs from `seen`, `seen` is persisted (async, `updateModelFolders`).

## 4. Unplugged detection
`connected` = root `stat` succeeds and is a directory (async, per refresh). Unplugged folders contribute NO served models (so no preset sections: the preset file only names models whose files exist, same ghost-row rule as today) but their `seen` rows stay in the Installed list with `folder.connected = false`. Plugging back in: next refresh (opening Settings, or any download/delete) turns them live and `refreshModels()` re-reads presets. While plugged in but the engine already running, a model on the drive is available after the next refresh; `ensureServable` (existing) covers a first send. If the drive disappears mid-chat the engine's own load error is shown by the existing error path.

## 5. Preset writing (`model-presets.ts` ONLY)
- `PresetFileInput.externalModels?: {id, path, mmproj?}[]`. After the internal sections, `renderPresetFile` writes for each external id not already written and passing `isWritableSectionName` and a new `isWritablePresetPath(path)` (no `#`, `;`, CR, LF, and absolute): `[id]`, `model = <path>`, optional `mmproj = <path>`, then that model's own settings entries (`modelSectionEntries`) and MTP entries. A model with an external section is never "held back" by `preserve` differently from internal ones (same rule).
- `model`/`mmproj` stay on the reserved list for the user's Advanced box; only the renderer writes them.
- `EngineSpawnConfig.externalModels` comes from the index; `preparePreset` drops `omitModelId` from them too, so the supervisor's retry-without-bad-section works for external sections.
- Probed (b10665, b12977): `model` path at any depth/with spaces; missing path not fatal; `mmproj = path` -> `--mmproj`, image input reported. `test-engine/probe-external-models.mjs`.

## 6. Download target
- `ModelManager` keeps a `Map<dir, ModelDownloader>`; `cancel(id)` asks all. Target dir = `downloadFolder` if set else `cacheDir`.
- Before starting: target folder must be connected (async `stat`) else throw `The folder "<name>" isn't connected. Plug it in or choose another download folder.` (specific, accurate: nothing invented). The renderer ALSO shows the notice before the click (see section 8).
- Free space: `freeBytesNear(target)` already walks to an existing ancestor; it is called with the TARGET dir (so the drive's free space), via async `fs.promises.statfs` (replacing the `statfsSync` there; the blocking-call allowlist may only shrink). `bytesOnDiskFor` and `downloadDirFor` use the target dir.
- A vision download to a folder still lands in `<folder>/<id>/` beside its projector; the scan reads it (id = filename).
- After success: `engine.refreshModels()` (already wired) rescans the index first.
- `resume` looks up the model's manifest in the folder that holds it (index lookup by id -> `dir`).
- "Add vision" and the move-into-folder repair stay for the app's own folder only; the row for an external model offers no "Add vision" (status `vision:'none'`/`ready` only).

## 7. Delete
- `deleteModel(id)`: if `id` is held in the index by an added folder (and not the app's own folder): unload + `waitUntilReleased` (as today), then remove exactly `model.files` with `fs.promises.rm` (retries), then `rmdir` the model's own directory only when it is now empty and is not the folder root, then drop its `seen` row and settings, `refreshModels()`. Never recursive. A folder that is not connected refuses with an accurate message.
- The popup gets its file list from the row (`files`, sizes), computed by the same scan, so what is listed is what is removed.
- The app's own folder keeps `deleteModel`'s existing branch byte for byte.

## 8. IPC and renderer
- New channels (`backend-contract.ts`, `preload.ts`, `remote-shim.ts`, `models-channel-types.ts`, `ipc/models.ts`, `mock-shim.ts`): `models:folders` (read; phone allowed), `models:add-folder {path}`, `models:remove-folder {path}`, `models:set-download-folder {path|null}` (the three writes are refused for remote/phone like `models:set-settings`; main also re-checks).
- `ModelFolderInfo { path, name, builtIn, connected, modelCount, isDownloadTarget }`; This computer first, then added in order.
- `InstalledLocalModel` gains optional `folder?: {path, name, connected}` and `files?: {name, sizeBytes}[]`; absent `folder` = app's own folder (older mains behave as today).
- UI: new `ModelFoldersCard` (own file, `components/`), rendered in `LocalModelsSection` above `LocalModelBrowser`'s Models card; exactly the approved arrangement (name, path, "N models", pill, Remove, full-width Add model folder, "Default download location" label + `Select`). Hidden controls on phone: Add, Remove, Select (the rows stay). Uses `window.claude.dialog.openFolder()` to pick. `LocalModelRow`: external + disconnected = dimmed, warning `Pill` "<name> not connected", no buttons; external + connected: Delete opens a destructive `Dialog` ("Delete this model from <name>?", folder path line, files with sizes, Keep, "Delete <total>"); own-folder rows unchanged. When the default folder is disconnected a `Callout` in the Models card names it, with a `Select` of the other folders. Remove the workbench mockup, `?edm=` switch and lazy import.
- Lists: folder list is short (user-added); Installed is the existing list. No new unbounded list.
- Errors: `ErrorState`/`plainMessage` with the main-process message; never an invented cause.

## 9. Phone
Same `models:folders` and Installed data; Add/Remove/Select absent; dimmed rows and pills show. Write channels refuse remote callers.

## 10. Performance
No sync fs added. Scan async, bounded, single-flight, not on poll paths. `writeModelPresets` and `preparePreset` read only memory. Header reads for MTP use the existing cache and only for connected external models. `statfsSync` replaced by async.

## 11. Failure states
Drive vanishes mid-scan -> folder marked disconnected, old rows kept. Unreadable subfolder -> skipped. Truncated scan -> rows found so far (never deletes anything). Bad config entries dropped. Preset path unwritable chars -> model not served. Add of a nonexistent/not-directory path -> error naming the path. Add of an existing folder -> accurate refusal. Remove of the download target -> download target resets to This computer.

## 12. Tests
`model-folders.test.ts` (scan depth/links/helpers/pairing/collision/limits/name), `model-presets.test.ts` (external sections, unsafe paths), `engine-config.test.ts` (round-trip, validation), `engine-manager.test.ts` (installed rows incl. away rows, delete scope, folder add/remove), `model-manager.test.ts` (target, unplugged refusal, free space on target), channel/parity tests, `LocalModelsSection`/`ModelFoldersCard` component tests (phone hides controls, popup content, dimmed row), `main-blocking-calls` stays green. Each new guard is broken once and watched failing.

## 13. Rules added by review 1 (see `reviews/2026-12-07-external-drive-models-review-1.md`)
- Projector: every model whose name matches gets `mmproj =`; a projector is in a model's delete `files` only if no other model in that folder uses it.
- Not connected = root missing/not a directory, OR root with zero entries on the same device as its parent (leftover mount point). `seen` is written only from complete rows, only when changed, never for a removed folder.
- Index refresh: per-folder timeout 3 s with a generation stamp, 2 directories in flight; spawn and Settings wait at most the cap (5 s / 2.5 s) then use the last known state.
- `download(repo, quant, targetDir?)`; resume passes the manifest's folder. Refuse when the id is already held in a different folder. Async preflight (root is a directory; vision subfolder created async). Reservations are per device.
- Add folder: realpath; refuse equal/inside/containing the own folder or another added folder, `/`, a drive root, the home folder; case-folded on Windows/macOS.
- Remove folder refused while a download targets it or one of its models is in use.
- Delete: refresh that folder, `lstat` each file (regular, inside the folder root) before removing; settings pruned only if no other holder remains.
- `ensureServable` for an external id refreshes the index (capped) and rewrites presets first. Only complete models get sections. `isWritablePresetPath` also rejects leading/trailing space and NUL; a bad `mmproj` drops only that key.
- Folder `name` is computed at add time and not refreshed.
- External rows are built by `toInstalledRow`: nothing in an added folder is ever written by the Installed list (no backfill, sweep, heal or stamp).
