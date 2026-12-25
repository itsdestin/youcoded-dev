---
status: active
---
# #338: our llama.cpp build on AMD Strix Halo (engine chosen by chip)

Approved to build. **Not approved to merge or release.** Don't touch `session/338-own-engine` (a test window runs from it).

## Where it is
- App branch `session/338-engine-by-chip` (youcoded), head `db9f9031a`, pushed. Draft PR https://github.com/itsdestin/youcoded/pull/898
- Engine file: prerelease https://github.com/itsdestin/llama.cpp/releases/tag/yc-strix-halo-1
  (`llama-yc-strix-halo-1-bin-ubuntu-vulkan-x64.tar.gz`, sha256 `67c75d1285501d119eb2503612df6b0b3f24656e8042c9c648d8ad86a830e872`)
- Build workflow: fork branch `yc-release-build` @ `ba7b38a` (`yc-engine.yml`, tag-triggered; removes on that branch only
  the five upstream workflows that react to any tag). Run finished OK: https://github.com/itsdestin/llama.cpp/actions/runs/51702665702. Nothing else was triggered.

## What is built
- `OWN_ENGINE_ASSETS` (engine-pin.ts), `own-engine.ts`, changes in engine-manager/acquisition/supervisor/gpu-detector.
  Docs: app repo `docs/engine-dependencies.md` → "Our own build" (also how to rebuild and re-pin).
- Match: Linux x64, Vulkan backend, AMD, every KFD GPU node `gfx1151`, no NVIDIA. Unsure → standard. ROCm/CPU picks → standard.
- Fallback to standard: fails to start (install or later) or finds no graphics chip; model processes die 3× in 5 min
  (not counting out-of-memory or bad model files); wrong checksum/HTTP 4xx twice. Network failures never count.
  Remembered in `<userData>/engine/own-engine-failures.json` per version of ours.
- One standard Vulkan install is kept beside ours as the spare.
- `--cache-disk` and `--service-sock` (only in ours) are refused in a model's extra options.

## What users see (Strix Halo only; no new screens or copy)
- Engine version reads `yc-strix-halo-1` instead of `b13146` (engine card, build row).
- Existing installs: the engine downloads by itself at next launch (~30 MB). Until then the card says
  "A newer engine (yc-strix-halo-1) is available" with Update.
- After a fallback: version returns to `b13146`, no update notice, no error line. If no spare is on disk, the standard
  engine downloads by itself (progress shows on the card; a first install's bar can restart).
- A model that crashes ours can fail that message; later ones use the standard engine.
- A bumped standard pin no longer moves these users (they stay on ours).

## Checked
- Published file vs upstream b13146: same highest GLIBC (2.34) and GLIBCXX (3.4.30), same layout; checksum matches.
- `--help`: only additions (8 aliases added to `ARG_ALIASES`), nothing renamed.
- Unit tests for the above; typecheck, lint, knip clean. Last quick `verify.sh` passed (after fixing one load-sensitive test).

## Not verified
- None of the nine `test-engine` probes has run against the published file (models SSD dropped out after the
  2026-12-24 18:50 out-of-memory freeze). `probe-presets.mjs` was edited and has not been run on either engine.
- No isolated app copy: fresh install picking ours, and a broken copy falling back, are untested for real.
- That a signal-killed model process is reported with a non-zero status by the router (assumed for the crash count).
- `verify.sh --final` was stopped partway (static checks had passed; no verdict). Android not run. No independent code review.

## Next steps
1. When the SSD is back: run the nine probes against the downloaded release file (`lab.sh gpu`, small model).
2. `run-dev.sh` with own `--profile`, `--offset` (not 340), `--label`: fresh install picks ours; break a copy of ours,
   confirm the standard engine answers; close it.
3. Independent code review of the diff, then `verify.sh --final`; report to Destin before any merge.
