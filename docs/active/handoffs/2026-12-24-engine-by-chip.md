---
status: active
---
# #338: our llama.cpp build on AMD Strix Halo (engine chosen by chip)

Approved to build. **Not approved to merge or release.** (Earlier test workspace `338-own-engine` is retired.)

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
4. Before merge, also:
   - Guess-ahead re-check: `~/local-ai-lab/investigation/app-engine/ga/run.sh` (12 prompts; ours, previous version, b13146), then `summ.py`. An earlier 3-prompt run hinted code -6% and rewrite -10% against our previous version. `raw/` holds one failed start; clear it first.
   - Compare memory use of our engine and b13146 with the same model and context (needed since the freeze, #389).
   - Say how #389 (memory protection) and this change fit together: both edit engine-manager and engine-supervisor.

## Trial already done (local build of the same source, not the published file)
Test copy, Qwen4 Q4, graphics clock pinned, two alternating rounds, b13146 / ours: opening read 18.5 / 13.3 s; 868-line file 34 / 20 s; longer replies about 51 / 56 tokens/s. All answers correct. Scripts and output: `~/local-ai-lab/investigation/app-engine/` (`fair.txt`).

## llama.cpp submissions (nothing posted)
- Destin wants the biggest speed gain first: `mmid-rows`. Draft, evidence and plain walkthrough: `~/local-ai-lab/investigation/pr-drafts/mmid-rows*`. Branch `pr-draft/mmid-rows-v2` @ d920c17ae on the fork.
- Still to do on that version: `~/local-ai-lab/investigation/pr-verify3/all.sh` (tests, accuracy, speed), then replace the older numbers (+18% / +13%) and clear the TODO lines. Then walk him through it; send only on his word.
- Others ready: test-nmse-inf, coopmat-16byte-stores-v2, moe-sum-fusion. mtp-cache-only waits for upstream #33921.
- No upstream issues or discussions. AI must not write review replies; Destin answers in his own words.
- Lab rules: `~/local-ai-lab/investigation/AGENT-RULES-20261221.md`.
