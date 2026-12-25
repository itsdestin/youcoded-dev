---
status: active
---
# #338: our llama.cpp build on AMD Strix Halo (engine chosen by chip)

Approved to build. **Not approved to merge or release.** (Earlier test workspace `338-own-engine` is retired.)

## Where it is
- App branch `session/338-engine-by-chip` (youcoded), head `c8712b297`, pushed. Draft PR https://github.com/itsdestin/youcoded/pull/898
- Engine file: prerelease https://github.com/itsdestin/llama.cpp/releases/tag/yc-strix-halo-1
  (`llama-yc-strix-halo-1-bin-ubuntu-vulkan-x64.tar.gz`, sha256 `67c75d1285501d119eb2503612df6b0b3f24656e8042c9c648d8ad86a830e872`)
- Build workflow: fork branch `yc-release-build` @ `ba7b38a` (`yc-engine.yml`, tag-triggered; removes on that branch only
  the five upstream workflows that react to any tag). Run finished OK: https://github.com/itsdestin/llama.cpp/actions/runs/51702665702. Nothing else was triggered.

## What is built
- `OWN_ENGINE_ASSETS` (engine-pin.ts), `own-engine.ts`, changes in engine-manager/acquisition/supervisor/gpu-detector.
  Docs: app repo `docs/engine-dependencies.md` → "Our own build" (also how to rebuild and re-pin).
- Match: Linux x64, Vulkan backend, AMD, every KFD GPU node `gfx1151`, no NVIDIA. Unsure → standard. ROCm/CPU picks → standard.
- Fallback to standard: ours will not start, finds no graphics chip, or model processes die 3x in 5 min. Ours is given up only once the standard one has started here. Details and what does not count: `docs/engine-dependencies.md`.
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

## Checked (2026-12-25, app head `c8712b297`)
- `verify.sh --final`: FINAL PASS. Independent review, four rounds: every must-fix and should-fix resolved, "safe to merge from a code point of view". Android beyond GitHub's own checks not run.
- Published file: all nine `test-engine` probes pass. `probe-speed` fails with the 0.6B IQ1_S model on BOTH engines (27% ours, 33% b13146); it passes on both with Qwen3-0.6B Q4_K_M (97%) and Qwen3.5-4B Q8 (94%).
- Isolated app copy (`run-dev.sh`, profile `engchip`, offset 440): fresh install picked ours; a standard install updated itself to ours and kept the spare; ours broken on purpose moved to the standard engine in 0.3 s with a spare, about 9 s with a download (engine.log timestamps).
- Guess-ahead re-check, Qwen4 Q4, clock pinned at 1600 MHz, 12 prompts, two alternating rounds, published engine vs b13146 (round 1 / round 2, tokens/s): chat 57.0 vs 51.6 / 55.9 vs 49.9; code 68.3 vs 61.3 / 66.8 vs 51.3; rewrite 88.0 vs 75.8 / 85.5 vs 71.3. Round 1 had the matching machine load (19 and 19); round 2 did not. Against our previous version, round 1: -1%, -2%, +2% (the earlier -6%/-10% hint did not repeat).
- Memory, same model and 128k context: graphics memory after loading 28.9 GB ours, 30.0 GB b13146; after the 12 prompts 29.1 vs 30.4. Data: `~/local-ai-lab/investigation/app-engine/ga/raw/`.

## Next steps
1. Destin tries it in a test copy and approves. Nothing merges before that.
2. #389 (memory protection) edits the same files (engine-manager, engine-supervisor); whichever lands second rebases.

## Trial already done (local build of the same source, not the published file)
Test copy, Qwen4 Q4, graphics clock pinned, two alternating rounds, b13146 / ours: opening read 18.5 / 13.3 s; 868-line file 34 / 20 s; longer replies about 51 / 56 tokens/s. All answers correct. Scripts and output: `~/local-ai-lab/investigation/app-engine/` (`fair.txt`).

## llama.cpp submissions (nothing posted)
- Destin wants the biggest speed gain first: `mmid-rows`. Draft, evidence and plain walkthrough: `~/local-ai-lab/investigation/pr-drafts/mmid-rows*`. Branch `pr-draft/mmid-rows-v2` @ d920c17ae on the fork.
- Still to do on that version: `~/local-ai-lab/investigation/pr-verify3/all.sh` (tests, accuracy, speed), then replace the older numbers (+18% / +13%) and clear the TODO lines. Then walk him through it; send only on his word.
- Others ready: test-nmse-inf, coopmat-16byte-stores-v2, moe-sum-fusion. mtp-cache-only waits for upstream #33921.
- No upstream issues or discussions. AI must not write review replies; Destin answers in his own words.
- Lab rules: `~/local-ai-lab/investigation/AGENT-RULES-20261221.md`.
