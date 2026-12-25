---
paths:
  - "**/desktop/src/main/engine/**"
  - "**/desktop/src/main/models/**"
  - "**/desktop/test-engine/**"
  - "**/desktop/scripts/generate-engine-pin.mjs"
  - "**/desktop/src/shared/engine-types.ts"
  - "**/desktop/src/main/providers/provider-registry.ts"
last_verified: 2026-12-21
verify:
  - path: youcoded/desktop/src/main/models/fit-estimator.ts
    contains: "Math.min[(]poolFree, input.availableBytes[)]"
  - test: youcoded/desktop/tests/quant-parser.test.ts
  - test: youcoded/desktop/tests/gpu-detector.test.ts
  - test: youcoded/desktop/tests/fit-estimator.test.ts
  - path: youcoded/desktop/src/main/engine/engine-supervisor.ts
    contains: "models-dir"
  - path: youcoded/desktop/src/main/engine/engine-pin.ts
    contains: "ARG_ALIASES"
  - path: youcoded/desktop/scripts/generate-engine-pin.mjs
  - path: youcoded/desktop/src/shared/engine-types.ts
  - path: youcoded/desktop/src/main/engine/model-presets.ts
    contains: "models.ini"
  - path: youcoded/desktop/src/main/models/model-downloader.ts
  - path: youcoded/desktop/src/main/models/gguf-header.ts
  - path: youcoded/desktop/src/main/engine/rocm-prereqs.ts
  - path: youcoded/docs/engine-dependencies.md
  - test: youcoded/desktop/tests/engine-supervisor.test.ts
  - test: youcoded/desktop/tests/engine-acquisition.test.ts
  - test: youcoded/desktop/tests/engine-manager.test.ts
  - test: youcoded/desktop/tests/model-downloader.test.ts
  - test: youcoded/desktop/tests/cache-scan.test.ts
  - test: youcoded/desktop/tests/model-presets.test.ts
  - test: youcoded/desktop/test-engine/probe-models.mjs
  - test: youcoded/desktop/test-engine/probe-download.mjs
  - test: youcoded/desktop/test-engine/probe-presets.mjs
  - test: youcoded/desktop/test-engine/probe-vision.mjs
---

# Local llama.cpp engine and model manager

**Read `youcoded/docs/engine-dependencies.md` first.** On an engine bump re-run the bump-gate probes `test-engine/README.md` names; new probes pass `--models-dir`.

## Engine (`src/main/engine/`)
- Models are found by `--models-dir`, not `LLAMA_CACHE`; the id is the filename minus `.gguf` (a vision model: its folder name).
- **A bad `models.ini` line kills EVERY local model at the next spawn.** Write it only through `model-presets.ts`. Context length and auto-sleep live in its `[*]`, never on the command line (args override every preset).
- The engine version is pinned in code (`engine-pin.ts`), never in synced config; `config.json`'s `engine` section is per machine.
- Install atomically (`.complete` last, then rename); write config only after a verify-boot.
- `baseUrl()` ends in `/v1`; `stop()` is single-flight; idle shutdown never fires mid-stream. Every `trackedFetch` caller reads or cancels the body, or `inFlight` sticks. Ports 9920 built, 9970 dev.

## Models (`src/main/models/`)
- Flat filenames are a probe-pinned contract, except a vision model in `<cacheDir>/<id>/` beside its `mmproj`. Never rename downloads without re-running both probes.
- The memory pool is the engine's first GPU device; on shared memory use the smaller of pool and free RAM, capped at physical. Working memory comes from the GGUF header.
- The quant list drops `mmproj` and drafter files (`mtp`, `draft`, `dspark`, `dflash`, `eagleN`) but returns the projector.
- Faster builds: CUDA on Windows/NVIDIA, ROCm on Windows and Linux/AMD; gfx target checked on Linux only. `rocm-prereqs.ts` picks the button, not whether to offer.
- Added folders are read from an in-memory index only `refreshFolders()` fills; polls and preset writes never touch a drive. A path with `#`, `;`, CR, LF, NUL or padding is never written, and no download targets a leftover mount point.
- `load-failure.ts` alone decides retries (only "engine busy", twice); SDK retries are off for `local-engine`.
- Context length, sleep time and prompt chunk size apply with `?reload=1` (no restart); every other engine-wide setting respawns and must null `supervisorBinary`.
- **Nothing is saved until the binary has dry-run the would-be section and command line** (`checkFlagsAgainstBinary`). It rejects unknown names and bad command-line values only: a preset VALUE such as `temp = abc` passes, so ranges are checked by the app (`REPLY_LIMITS`).
- The router rescans only on `GET /models?reload=1`: a WRITE, never a poll. `listModels()` is listing only; serving goes through `ensureServable` (fail open) and `refreshModels()` after download or delete. A cancelled download keeps its `.partial`.
