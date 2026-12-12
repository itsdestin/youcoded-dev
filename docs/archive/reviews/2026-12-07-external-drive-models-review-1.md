---
status: shipped
card: 333
---
# Review 1 of the external-drive build design (fresh reviewer, read-only)

25 findings. Disposition for each (spec section 13 holds the resulting rules).

| # | Finding | Disposition |
|---|---|---|
| 1 | A projector shared by two quants of one model is deleted with one of them | **Accepted.** Every model whose name matches gets `mmproj =`; the projector is in a model's delete `files` only when no other model in that folder uses it. |
| 2 | An empty leftover mount point looks "connected" and would wipe `seen` | **Accepted.** A root with ZERO entries on the same device as its parent counts as not connected; `seen` is also only written for complete rows and never replaced by an empty scan of a non-empty memory. |
| 3 | Resume would start in the default folder, orphaning the `.partial` | **Accepted.** `download(repo, quant, targetDir?)`; resume passes the folder holding the manifest. |
| 4 | Remove folder during a download / loaded model | **Accepted.** Refused with an accurate message while a download targets the folder or one of its models is in use. |
| 5 | Backfill/repair/manifest-sweep would write into added folders | **Accepted (already so).** External rows come from `toInstalledRow`, which never writes; no backfill, sweep, heal or stamp touches an added folder. Test pins it. |
| 6 | Folder nesting / containing `cacheDir`, drive root, home | **Accepted.** `validateNewFolder`: realpath, refuse equal/inside/containing `cacheDir` or another added folder, refuse `/`, a drive root and the home folder; case-fold on Windows/macOS. |
| 7 | Downloading a model already installed elsewhere makes an invisible duplicate | **Accepted.** `download` refuses when the id is held in another folder (or the app's own folder) than the target. |
| 8 | Delete on a stale list; settings wiped though another copy remains | **Accepted.** Refresh that folder first; `lstat` each file (regular file, inside the folder root) before `rm`; settings pruned only when no other holder remains. |
| 9 | `ensureServable` never rewrites presets for a drive plugged in after boot | **Accepted.** `EngineManager.ensureServable` refreshes the index (capped) and rewrites the preset file when the id is external, then delegates. |
| 10 | Incomplete sets must never get a section | **Accepted.** Only `complete` models go to presets/listing; test added. |
| 11 | `isWritablePresetPath` too weak; mmproj-missing not probed | **Accepted.** Rejects leading/trailing whitespace and NUL; a bad `mmproj` drops only that key; probe extended with a missing mmproj. |
| 12 | Supervisor `listModels`/`preparePreset` have no handle on the index | **Accepted.** `externalModels` options on the supervisor (already designed in the build). |
| 13 | A hung drive stalls everything awaiting refresh | **Accepted.** Per-folder timeout (3 s) with a generation stamp (a late result is ignored), 2 directories in flight, callers (spawn, Settings) wait at most the cap and then use what is remembered. Limit: a kernel-hung mount still occupies a libuv thread; nothing can cancel that. |
| 14 | Persist race / constant rewrites | **Accepted.** `seen` persisted only from complete rows, only when changed, no-op if the folder was removed meanwhile; delete refreshes after removing. |
| 15 | memoryCheck / fit / header paths ignore external models | **Accepted.** `EngineManager.modelFileInfo(id)` (path, projector bytes) used by model-manager; async `stat`. |
| 16 | `refreshMtpModels` is cacheDir only and heavy on the drive | **Accepted.** External models use `firstPath`, only connected, header cache by mtime, whole external part capped at 5 s. |
| 17 | catalog vision union misses external | **Accepted.** |
| 18 | Downloader sync fs on a slow drive; mkdir on a vanished mount | **Partly.** Async preflight in `ModelManager.download` (root must be a directory, vision subfolder made async, which also spins the drive up) so the downloader's own sync steps hit a ready drive. The downloader's per-part sync calls are unchanged (already allowlisted; converting the downloader is out of scope). Reported as a remaining risk. |
| 19 | Settings open waits on a scan | **Accepted.** Wait at most 2.5 s; else show remembered rows. |
| 20 | In-flight reservation is global, not per volume | **Accepted.** Reservations carry their directory; only same-device reservations are subtracted. |
| 21 | Downloader map hygiene | **Accepted.** |
| 22 | `foldOneDir` has no file names | **Handled** in the scan (file lists derived by set key; a projector's own `.partial` is not a model file). |
| 23 | Settings keyed by id only | **Noted.** Kept on removal (re-adding the folder restores them); sections are only ever written for listed models, so no ghost rows. |
| 24 | Path identity on Windows/macOS; Windows drive label | **Accepted** for identity (case-fold + realpath). No Windows label lookup: a drive reads "Drive X:" unless the folder has its own name. |
| 25 | Tests per item | **Accepted.** |
