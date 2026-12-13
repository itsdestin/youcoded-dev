# stale-files audit (app repo at dc756d92e)

Scope: all 159 non-media files in age.tsv with age >= 150 days (read/checked each group; for the 34 old src/shared TS files I ran an import check: every one has >=1 production importer, none dead). Media: filename `git grep` over all 244 images/video under docs/, desktop/assets, desktop/resources. knip.txt: all 124 unique unused exports checked by script (word search over desktop/src, tests, scripts, app, ../scripts); ~25 read by hand. Not checked: Kotlin file Theme.kt only confirmed existing and imported (fine).

Verdict on the 159 old files: ~145 fine (still used, accurate), 4 DEAD/STALE items below, rest fine-but-suspicious. Old age mostly just means "stable" (attention fixtures, artifacts canonicalize, connect-four, theme-migration are all live). Note ages cap at 268 days = repo start; 2026-04 files are mostly "created once".

| # | class | conf | path:line | what's wrong | evidence | fix |
|---|---|---|---|---|---|---|
| 1 | DEAD | High | `.superpowers/brainstorm/*` (26 tracked files, 124K) | Junk: server pid files, `.server.log` ("owner process exited"), `.server-stopped`, `.events`, mockup HTML from March 2026 brainstorm sessions. | `.gitignore:63` lists `.superpowers/` but files were committed earlier (last commit 2026-04-07 "sanitize paths"), so ignore has no effect. `git ls-files .superpowers` = 26. Only ref: `.gitignore`, and docs/native-runtime.md:860 (see #2). | `git rm -r --cached .superpowers` (ignore rule already exists). |
| 2 | STALE | High | `docs/native-runtime.md:860` | Points readers at "build ledger `.superpowers/sdd/progress.md`"; that path is not in the repo (dir is git-ignored, only `brainstorm/` is tracked). | `ls .superpowers` shows only `brainstorm`; `git ls-files .superpowers/sdd` empty. | Drop the pointer. |
| 3 | DEAD | High | `docs/assets/*` (6 files, 4.7 MB: halftone-wallpaper.jpg 3.5 MB, golden-sunbreak-wallpaper.jpg 1.4 MB, strawberry-kitty-wallpaper.webp, 3 svg) | Nothing references them; landing page now uses `docs/wall/*.webp`. Only commit touching them is the 2026-04-15 initial site. | `git grep -F <each basename>` outside docs/assets: 0 hits for all 6, incl. docs/index.html (uses `wall/golden-sunbreak.webp` at :84). Also none in workspace repo (only archived design copies). | Delete folder (or confirm no external hotlink: site is GitHub Pages so raw URLs `itsdestin.github.io/youcoded/assets/...` could be hotlinked; Medium on that). |
| 4 | DEAD | High | `desktop/cdp-watch.mjs` | One-off CDP debug script at desktop root; a "WebSocket url" watcher. Only its own usage line mentions it. Last commit 2026-04-26 ("echo-driven submit + worker test harnesses"). Also a dev-tool that attaches CDP, which the live-app-safety rule forbids against the live app. | `git grep cdp-watch` -> only itself. | Delete. |
| 5 | DEAD | High | `desktop/test-conpty/check-slug.mjs:1-12` | Verifies a **local copy** of `projectSlug` (`cwd.replace(/[\\/:]/g,'-')`) against 3 hardcoded Windows paths; tests no app code, nothing runs it. | `git grep check-slug` -> 0 refs. | Delete (a real slug test lives in app tests if needed). |
| 6 | DEAD | Medium | `desktop/test-conpty/test-spinner-bytes.mjs` | April-2026 diagnostic for CC 2.1.119 spinner bytes; not referenced anywhere (docs reference the sibling scripts, not this one). | `git grep test-spinner-bytes` -> 0. | Delete or move under an `archive/` note. |
| 7 | DUPLICATE / STALE | High | `desktop/test-conpty/test-attention-states.mjs:76-80`, `test-attention-false-match.mjs:~79`, `test-spinner-fullcapture.mjs` vs `desktop/src/shared/attention-classifier.ts:109` | These probes hand-copy ("port of attention-classifier.ts") the spinner regex instead of importing it. test-attention-states.mjs:80 has `/([…])\s+[A-Za-z]+…/` (no `^`, no multi-word); production is `/^([…])\s+[A-Za-z][A-Za-z +\-]*…/`. `docs/chat-reducer.md:72,135` tell people to re-run these on every CC bump to validate the classifier, but they validate the old copy. | the two regex lines quoted; production classifier last changed 2026-10-01, probes 2026-04-26. | Import the real classifier (or built dist) in the probes; fix docs to match. Same class as drift: "mirrored constant in a script". |
| 8 | STALE | High | `desktop/src/renderer/state/marketplace-constants.ts:1-7` | Header says constants are shared by "RatingSubmitModal and ReportReviewButton"; `RatingSubmitModal` no longer exists, and `REVIEW_TEXT_MAX` (the review one) is unused. File exists only for `REPORT_REASON_MAX`. | `ls components/marketplace | grep -i rating` empty; `rg -w REVIEW_TEXT_MAX` -> definition only; sole importer ReportReviewButton.tsx:30 imports REPORT_REASON_MAX. | Remove REVIEW_TEXT_MAX, fix header (knip does not catch it as dead file). |
| 9 | DEAD | High | `desktop/src/renderer/components/ModelPickerPopup.tsx:54-55` `ModelInfoTooltip` (~50 line portal tooltip + `MODEL_INFO` table :31-52) | Exported component never rendered; MODEL_INFO only used by it. Only mention is an archived 2026-07 plan. | `rg -nw ModelInfoTooltip` -> def + archive/plans only. | Delete component + table. |
| 10 | DEAD | High | `desktop/src/renderer/app-version.ts:22` `BUILD_CHANNEL`; `project-view/icons.tsx:34` `GitBranchIcon` | Exported, zero uses anywhere (also `__BUILD_CHANNEL__` define only feeds it). | `rg -nw BUILD_CHANNEL`, `rg -nw GitBranchIcon` -> definitions only. | Delete (check vite define for `__BUILD_CHANNEL__`). |
| 11 | CONTRADICTION (minor) | Medium | `desktop/knip-baseline.json` vs knip text output | Ratchet ceilings say exports 124 / types 176; the knip.txt text report lists 73 exports / 89 types. Same run ended "knip-ratchet: could not parse knip --reporter json output", i.e. the ratchet failed in this environment. The `"//"` field is also a dated diary ("2026-09-21: exports 136→135...") | knip.txt tail; baseline file line 2. | Check ratchet parsing (JSON followed by text breaks parse); trim diary. |
| 12 | fine but suspicious | Medium | `desktop/dev-assets/fake-installer.{exe,dmg,AppImage}` (3 x 1 MB zero-filled) | Used (`update-service.ts:685`), but three 1 MB binaries of zeros committed; could be generated at run time with `Buffer.alloc`. | update-service.ts:685 `copyFile(srcPath…)`. | Optional: generate in code, delete binaries. |
| 13 | fine but suspicious | Medium | `desktop/assets/icon-preview.html` | Static dev mockup of logo options (`.option` svg boxes); no reference in app, builder, scripts or docs. Not packaged intentionally? `electron-builder.yml:201` packs `assets/**/*` so it ships inside the installer. | `git grep icon-preview` -> 0. | Delete. |
| 14 | fine but suspicious | Medium | `desktop/test-conpty/test-claude-control-bridge.mjs`, `probe-queue-*.mjs` | Zero / 1 references; one-off probes (Oct-Nov 2026). Newer, so not "stale", just undocumented. | `git grep` counts 0/1/1. | Add to cc-dependencies table or delete. |
| 15 | fine but suspicious | Medium | `desktop/test-engine/eval-guidance/draft-v3.md` (+draft, draft-v2, tightened) | Test inputs for harness eval plans (referenced by plans, so used) but draft-v3 contains a verbatim copy of the owner's personal global rule ("the user is NOT a software developer…") in a public repo. | eval-plans/claude-md-guidance-v3.json references it. | Confirm intended; otherwise sanitize. |
| 16 | DUPLICATE | High | `desktop/LICENSE` vs `LICENSE` | Byte-identical copies (`diff -q` silent). | diff. | Keep only if electron-builder needs it. |

## Root / loose files (all USED)
- announcements.txt: fetched at runtime by `announcement-service.ts:31` (raw URL) — must stay at root.
- curated-models.json: `models/curated-catalog.ts:10`, test-engine/services-watch.mjs:49, docs/provider-dependencies.md:211.
- search-chain.json: `harness/search/search-chain.ts:20`.
- desktop/test-engine: wired into CI (`services-watch.yml`, `chatgpt-route-watch.yml`) and docs/engine-dependencies.md. Used.
- desktop/test-conpty: heavily used (3 CI drift workflows, cc-dependencies.md) except items #5–7, #14. `snapshots/cc-2.1.119.json` and `cc-2.1.143.json` are old-CC pins (kept for diffing; the folder `.gitignore` lists them — yet they are tracked, so ignore line is ineffective/misleading).
- desktop/test-search: probes cited by docs/provider-dependencies.md and src backends. Used.
- desktop/dev-assets: used (#12). desktop/assets/icon-preview.html: unused (#13). desktop/welcome-mascot.svg used by App.tsx.

## knip.txt groups (124 unique exports + 176 types in JSON; text shows 73 / 89)
Checked all exports by script (word search outside the defining file, split prod vs test):
- Truly dead (0 refs anywhere): 4 — ModelInfoTooltip, BUILD_CHANNEL, GitBranchIcon, REVIEW_TEXT_MAX (items 8–10).
- Exported only for tests: 11 — buildReducedOverrides (theme-engine.ts:602), resolveUnderAlternateCwd (guards.ts:127), userInstructionsPath, hasPluginManifest, WRAP_UP_TIMEOUT_MS, planFilenameSlug, helperPluginId (kwin-helper.ts:693), fileMd5, LIVE_MTIME_MS, VOICE_RUNTIMES, boundsFor. Legit pattern; low value.
- Used inside own file only (export keyword unnecessary): ~83, e.g. applyPromptCache (prompt-cache.ts:38 used :107), allCwds, detectOmissionPlaceholder, describePosition, backgroundTargetLabel, capContentMatches, hasNestedBrace, npmTarballUrl, shell-registry timing constants, chatgpt-auth constants (CALLBACK_*, REFRESH_MARGIN_MS), voice-worker helpers, 8 icons in project-view/icons.tsx, 4 in marketplace/type-icons.tsx. Harmless; clutters the public surface.
- Barrel re-exports in `components/ui/index.ts` (FIELD*, DIALOG_WIDTHS + ~42 type re-exports) and `shared/types.ts` (~19 types incl. PackageComponent, FeaturedRail, IntegrationKind, DragDroppedPayload): intentional public type surface; not dead code, ~60 of the 89 types.
- Workbench-only fixtures (fake-party defaultPickColumn/passivePickColumn, marketplace catalog CATALOG_META/STANDALONE_ENTRIES, artifacts STUDENT_ECON): dev tooling, low risk. (Word-matches for 26 other names were false positives from common words like FIELD/EDGE/MAX_CHARS; I did not individually confirm those 26 as used, treat as Medium.)

## .gitignore gaps
- `.superpowers/` ignored but 26 files tracked (committed before the rule): ignoring does not untrack. (#1)
- `*.log` ignored yet `.server.log` tracked (same cause). `desktop/test-conpty/.gitignore` ignores cc-2.1.119.json/cc-2.1.143.json that are tracked.
- No other tracked-but-ignored files (`git ls-files -ci --exclude-standard` minus .superpowers = none). No stray .env/.bak/.DS_Store tracked.
- `.superpowers/` rule has no explanatory comment; the neighbouring comment about superpowers (line 34) concerns worktrees only.

## Unreferenced media
- docs/assets/* (4.7 MB) — #3.
- desktop/assets/icons/*.png: look unreferenced by name but are consumed as a directory by electron-builder Linux icon set (`electron-builder.yml:86`) — fine.
- docs/media/*.webm/*.webp, docs/mascots/*, docs/brand/*-128/-32.png, docs/icons/*: no literal filename hits, but docs/index.html builds names from templates (`media/…--<theme>.webm`) so I could NOT prove them dead; not reported. docs/mascots/*.rig.svg (7 files, youcoded.rig.svg 111 KB) and docs/brand/*-32.png have zero literal refs: Medium suspicion only.
- docs/site (20 MB, 200 files) is a committed built copy of the demo; the CI job (site-deploy.yml:68) says it replaces it on publish ("committed docs/site is only the fallback"). It is the biggest stale-risk blob; every release rebuild commit churns it.

## Patterns
- One-off diagnostics from April 2026 were committed to `test-conpty/` and cited in docs as live verification steps even though they test a hand-copied regex.
- Ignore rules added after files were already tracked (`.superpowers`, test-conpty snapshots) — never `git rm --cached`.
- Exports left behind after a component was deleted (RatingSubmitModal, ModelInfoTooltip) with stale header comments.
- Old age is mostly benign: of 159 old files only ~12 problems.

## Tooling ideas
- CI check `git ls-files -ci --exclude-standard` must be empty.
- knip ratchet: fix the parse failure (JSON + trailing text), and add `ignoreExportsUsedInFile` so ~83 "exported but internal" stop being noise.
- Script scanning for scripts/probes in desktop/ with zero references from package.json, workflows, docs.
- Lint: probe scripts must import shared constants, not redefine regexes (ast-grep on `SPINNER_RE =` outside `shared/`).
- Doc-reference check: backtick paths in docs/*.md must exist (would catch `.superpowers/sdd/progress.md`).
