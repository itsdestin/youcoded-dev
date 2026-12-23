# Build Order & Release Flows

Release builds happen through GitHub Actions CI in the relevant sub-repo. Day-to-day iteration on desktop changes runs locally — see `docs/local-dev.md` and the **Local dev loop** section below.

## Build order dependencies

### React UI bundle is auto-rebuilt by Gradle
Located at `youcoded/scripts/build-web-ui.sh`. Runs `npm ci && npm run build` in `desktop/`, then copies `desktop/dist/renderer/` into `app/src/main/assets/web/`. The `bundleWebUi` task in `app/build.gradle.kts` invokes this script before `preBuild` whenever any input changes (`desktop/src/`, `package-lock.json`, `vite.config.ts`, etc.). Kotlin-only iterations are skipped as UP-TO-DATE.

If skipped (manual `-x bundleWebUi`, build break in `npm run build`, etc.), the Android app launches with a blank WebView — nothing under `assets/web/` is tracked (the April placeholder `index.html` was removed 2026-09-10), so the folder is simply empty.

The Android release workflow (`android-release.yml`) still invokes the script as an explicit pre-step. With the Gradle task in place that's redundant on cold-cache CI runs (Gradle re-runs the work) but harmless, and acts as a safety net if anyone disables the Gradle task.

### Desktop version comes from git tag, not package.json
CI extracts version from the `vX.Y.Z` tag and patches `package.json` before building (`desktop-release.yml`, step "Sync version from tag"). Local `package.json` version is not the source of truth.

### Android version is stamped in CI
`android-release.yml` stamps before building: `versionName` (written into `desktop/package.json`, where Gradle reads it) is the tag without its `v` (or the release-scoped beta version for a manual dispatch; see **Betas number themselves** below) and `versionCode` (in `app/build.gradle.kts`) is `100 + run_number`, monotonic across betas and releases because both come through that one workflow. Only the visible beta number resets; never reset `versionCode`. The hand-set values in the file only matter for local builds. Outputs are named `YouCoded-<version>.apk` / `.aab`.

### iPhone: the same tag uploads to TestFlight
`ios-testflight.yml` runs on the same `vX.Y.Z` tag, as its own workflow: no other release waits for it and it adds nothing to the GitHub Release. It stamps the tag's number (a build started by hand gets the next beta's number without `-beta.N`, because Apple takes plain numbers only) and uses its own run counter as the build number, so never rename that file. It only uploads: run `ios-beta.yml` to hand the build to outside testers. App Store submission is done by hand. Depth: `youcoded/docs/ios-runtime.md` → Signing, TestFlight and the two copies.

### Office add-on is fetched per platform at build time
`npm run build` starts with `node scripts/fetch-office.mjs --release --required`, which downloads every bundle `desktop/office-pin.json` pins for the build machine's OS into `desktop/office-build/<platform>-<arch>/` (the Mac runner gets both `darwin-x64` and `darwin-arm64`); `electron-builder.yml` packs `office-build/${platform}-${arch}` as the installer's `resources/office`. A platform with no pin (ARM Linux: upstream ships no converter) builds without Office and the app opens Office files with the default app. Bumping the add-on means: bump `version` in the add-on's own `PIN.json`, push a `vX.Y.Z` tag to `itsdestin/youcoded-office` (its CI builds all four platforms and smoke-tests each converter on its own OS before publishing the release with a `SHA256SUMS`), then set `version` and every platform's `url` and `sha256` in `desktop/office-pin.json` (all four: `linux-x64`, `darwin-x64`, `darwin-arm64`, `win32-x64`) and run `node scripts/fetch-office.mjs`. The current pin is the `version` in `desktop/office-pin.json` (v0.1.45 as of 2026-12-21). The Windows bundle ships the Visual C++ runtime DLLs beside `x2t.exe` (a clean Windows PC lacks them; add-on v0.1.40) and its CI fails if any DLL is unshipped. On Mac, `electron-builder.yml` re-signs only the converter (`x2t` and its dylibs) and `scripts/office-packaged-smoke.mjs` runs the packaged x2t in the Mac CI jobs. `desktop/office-addon/` is only the dev copy for this machine. Depth: `youcoded/docs/office.md`.

### One tag, all platforms
A single `vX.Y.Z` tag in youcoded triggers `android-release.yml`, `desktop-release.yml` and `ios-testflight.yml` (TestFlight only, see above). The first two upload artifacts (APK/AAB + Win/Mac/Linux installers) to the same GitHub Release.

## Release flows

### App (Desktop + Android)

The release procedure is `youcoded-admin/skills/release/SKILL.md`: review the app diff and readiness, prepare an isolated candidate, review its PR and candidate-specific checks where authorized, then obtain Destin's explicit go/no-go **to merge, push master and tag**. Tag the verified result on remote master. A candidate branch push solely for CI requires its own permission and is not release approval; when candidate CI cannot run, disclose that at go/no-go. Never commit or tag in a shared checkout to stage a release. `youcoded-core` is archived; it has no release steps.

1. Regenerate the landing-page demos with `bash scripts/ui-review/site-assets.sh <app-worktree>`; inspect the media output and include approved files in the candidate (the four ideas-wall pictures in `docs/gallery/` are not regenerated: Destin replaces them by hand, 2026-11-11). The site's loops come from the renderer and otherwise go stale. The live demo and its stills (`docs/site`, `docs/media/embed-*`) now rebuild themselves from the newest official release (`.github/workflows/site-deploy.yml`, "Website"; runs after a successful Desktop Release, on master pushes touching `docs/**`, and on dispatch; needs Pages source = GitHub Actions).
1a. **Refresh the built-in plugin pins.** From `youcoded/desktop`: `node scripts/refresh-bundled-plugin-pins.mjs`, then commit `src/shared/bundled-plugin-pins.ts` with the candidate. Built-in plugins (`src/shared/bundled-plugins.ts`) install only from the wecoded-marketplace commit written there, so a plugin fix reaches users only in the app release that pins it. `desktop-release.yml` runs the script with `--check` and fails the release if a built-in plugin changed after the pins were last refreshed. Users already on a newer plugin version keep it until a release pins a newer one.
2. Review one app CHANGELOG entry and check the candidate on desktop and Android. The **tag**, not locally edited version files, sets the shipped version: desktop CI patches `package.json`; Android CI stamps `versionName` and a monotonic `versionCode`. Local Gradle values are not Play release values.
3. After candidate review, explicit release go/no-go, and the authorized merge/push, tag `vX.Y.Z` on the verified app commit on remote master. Its two workflows must both pass: desktop waits for every OS before upload; Android uploads APK/AAB. They contribute to one GitHub Release, but the tag push alone does not prove the release finished.
4. Check the actual release assets, including `youcoded-release.json` and `youcoded-release.json.sig` — without both the in-app Update button refuses the release even if installers uploaded. **Verify contents, not just names:** download all release installers and the manifest/signature into an empty temporary directory, confirm the manifest version and every installer's SHA-256/byte size match the downloaded files, and verify the signature against `desktop/src/main/update-signing-key.ts` (helpers exported by `desktop/scripts/generate-release-manifest.mjs`). If `Sign release manifest` warned, diagnose it and get approval for manual signing: use a NEW EMPTY folder containing ONLY installers downloaded from that exact release, then from `youcoded/` run `node desktop/scripts/generate-release-manifest.mjs --dir <folder> --version vX.Y.Z --key ~/system/youcoded-release-signing/update-signing-key.private.pem --verify-with desktop/src/main/update-signing-key.ts`. Inspect the newly generated manifest before upload. If the release already has either manifest file, check what is there first; use `gh release upload vX.Y.Z <folder>/youcoded-release.json <folder>/youcoded-release.json.sig --clobber` only after confirming an intentional replacement of the pair. Never mix installers from another release into the signing folder.
5. The Connect 4 / Chess game rooms are Durable Objects inside the marketplace Worker (hosted PartyKit shut down 2026-10-23), so they ship with the Worker's CI deploy on marketplace master, not with a release tag. Verify that Worker deploy run if game-server changes are part of the release.
6. Arch Linux: `youcoded/packaging/aur/PKGBUILD` (AUR package `youcoded-bin`) hard-codes `pkgver` and checksums of the release's `.pacman` file. After a release, bump `pkgver`, run `updpkgsums`, regenerate `.SRCINFO` and publish it (never done by the tag workflows).

### Bug-fix releases (hotfixes)

**A major or breaking bug fix can ship on its own, without the unreleased work on master** —
only with Destin's express consent; minor bugs ship with the next feature release (Destin,
2026-10-22, card #29). **Numbering (Destin, 2026-10-23):** the middle number is for BIG feature
releases from master (`1.4.0` → `1.5.0`). The last number is NOT reserved for hotfixes: it also
serves small releases from master (mostly fixes, speedups and very small features; `1.3.2` →
`1.3.3`), and urgent fixes shipped alone from the line's lane, the app branch `release/X.Y.x`,
bump it too (`1.4.0` → `1.4.1`). Beta builds preview the next LAST-number release
(`1.3.3` → `1.3.4-beta.N`; Destin, 2026-11-18, which replaced the 2026-10-22 next-middle-number rule),
and a lane fix takes the next last number, past which master's betas then move on their own. The procedure is `youcoded-admin/skills/hotfix/SKILL.md`: decide it is
a hotfix (no feature, setting or visible design change), fix master first where possible, copy the
fix onto the lane with `git cherry-pick -x`, put the changelog entry on BOTH branches (the in-app
"What's new" reads master's CHANGELOG), give it a short review, get Destin's go/no-go, then tag
`vX.Y.(Z+1)` on the lane. Same tag workflows, signing, manifest and asset verification as a
feature release.

- **Why the version scheme (option A over a fourth number):** the updater, website and build tools
  compare three whole numbers, so `1.3.21` would sort ABOVE `1.3.3` and strand everyone on it, and a
  four-part `1.3.2.1` is not a version npm/electron-builder accept. A for the middle number costs
  nothing; it is how VS Code (1.95.0 → 1.95.1), Firefox and Electron number theirs.
- **Why a lane:** compared 2026-10-22 against per-fix Git Flow hotfix branches (concurrent fixes
  collide), an always-shippable master behind feature switches (Chrome/GitHub style; every unfinished
  feature would need a switch first) and scheduled channels (Chrome/Firefox; overkill — the beta
  channel already covers it). The lane is the VS Code/Electron/Kubernetes model.
- **The lane is created lazily** at the line's newest release tag the first time a fix is needed
  (for 1.3 that is `v1.3.2`: 1.3.1 and 1.3.2 came from master before lanes existed).
- **Only the newest line gets fixes; the old lane freezes when `X.(Y+1).0` ships.** The website
  takes the newest-published official release, and GitHub's "latest" (what the in-app checker reads)
  follows publication too, so a later `1.3.4` would be offered over `1.4.0`.
- **Nothing in CI is master-only for this path:** `desktop-ci.yml` runs for PRs into any branch;
  both release workflows trigger on any `v*` tag; signing admits `v*` tags; Android's `versionCode`
  comes from the one release workflow's run number and keeps rising.
- **Auto-install shipped (card #183, youcoded#685):** `updates.autoInstall` defaults on; an update installs
  when a person quits, "Restart to update" does it at once, and a release without its signed manifest
  is not offered (the brake). Gradual rollout of new versions is still card #184.
<!-- verify: {"path": "youcoded/scripts/beta-version.mjs", "contains": "previews the next PATCH"} -->
<!-- verify: {"path": "youcoded-admin/skills/hotfix/SKILL.md", "contains": "release/X.Y.x"} -->

### Worker (wecoded-marketplace)
**The Cloudflare Worker auto-deploys on push to master — never tell Destin to run `wrangler deploy` manually.** `.github/workflows/worker-deploy.yml` runs on `push` to `master` (filtered to `worker/**` and the workflow file itself) plus `workflow_dispatch`. The job runs `npm ci` → `npm run typecheck` → `npm test` → `wrangler d1 migrations apply --remote` → `wrangler deploy` → `wrangler secret put` for every required secret. Cloudflare credentials live in repo secrets (`CF_API_TOKEN`, `CF_ACCOUNT_ID`); no local `wrangler login` needed.

**Worker PRs are tested BEFORE merge** by `.github/workflows/worker-ci.yml` (added 2026-07-23): `npm ci` → `npm run typecheck` → `npm test` on any PR touching `worker/**` or the workflow itself. Until then worker code had **no pre-merge check at all** — the tests lived only inside the deploy job above, so a broken PR merged green and first failed while deploying to production (verified: PRs #51–#55 all merged with an empty check rollup). It paid for itself immediately, catching three breaking dependency bumps at PR time.

To ship a worker change:
1. Open a PR from your feature branch to `master`. The `worker-ci` check runs — wait for it.
2. Merge (squash or merge-commit, doesn't matter).
3. CI does the rest. Smoke-test the live endpoints once Actions reports green.

If you need to flip a `[vars]` value (e.g. `CUTOVER_TIMESTAMP`), commit it to `wrangler.toml` and merge — same auto-deploy path. Wrangler `secret put` is for secrets only and lives in CI's `Push secrets` step (`MARKETPLACE_GH_CLIENT_ID`, `MARKETPLACE_GH_CLIENT_SECRET`, etc.). `KNOWN_DEV_DEVICES` — the analytics admin-device filter — is pushed from repo secret `MARKETPLACE_KNOWN_DEV_DEVICES` (comma-separated hashes; `youcoded-admin/skills/analytics/scripts/device-hash.mjs` prints a device's hash). Until 2026-09-13 it existed only as a test var, so production counts silently included Destin's devices. Adding a new secret means a Repo → Settings → Secrets entry plus a one-line addition to the workflow's `Push secrets` step.

**The catalog ingest is a SECOND workflow in that repo, and it is scheduled** (`catalog-ingest.yml`, hourly at :13, shipped 2026-08-30). It rebuilds what the app reads from four upstream sources and posts it to the Worker; `wecoded-marketplace/docs/catalog.md` is the reference. Two things a release-time reader needs:
- **`CATALOG_ENABLED` is a release-grade lever.** Set it to `"0"` in `wrangler.toml`, commit, merge: `GET /catalog` answers 503 and both apps fall back to `index.json` silently, with no user-visible error. That is the way to stop a bad catalog reaching every device within the hour, without shipping code under pressure.
- **A red run of that workflow IS the alarm** — `build.mjs` exits non-zero on any source erroring, being refused by the retire guard, or seeing zero rows, and GitHub emails the owner. There is no other alert. The gap it cannot cover: GitHub silently disables `schedule:` triggers after 60 days of repo inactivity, and a dead cron just freezes the catalog. `GET /admin/catalog/health` is the manual check. This is the repo's **first** scheduled workflow, so that rule has never applied here before.

## Local dev loop (desktop)

The supported way to iterate on desktop changes while the installed/built app stays open for real work:

```bash
bash scripts/run-dev.sh
```

- Launches a second Electron window labelled **YouCoded Dev**
- Shifts ports via `YOUCODED_PORT_OFFSET=50` (Vite 5173 → 5223, remote 9900 → 9950)
- Splits Electron `userData` via `YOUCODED_PROFILE=dev` so dev's localStorage / cookies / window bounds don't clobber the built app's
- Shares `~/.claude/` with the built app intentionally (plugins, settings, memory) so dev tests against real state — cross-process JSON writes are lock-guarded (`mutateFileUnderLock` / `casWrite`), so two writers is a normal state

First time only: `cd youcoded/desktop && npm ci` to install deps. After that `scripts/run-dev.sh` is a one-shot command.

See `docs/local-dev.md` for caveats (plugin install shares state with built app, OneDrive path warning, remote-access UI is read-only in dev).

## Beta builds (desktop) — a real installer from an untagged branch

`run-dev.sh` is for iterating. When you need a **real installed app** from unreleased code —
to dogfood master as a daily driver, or to exercise the install / first-run / sign-in flow on a
clean VM — dispatch **`desktop-test-build.yml`**. It's `workflow_dispatch`-only, runs `npm test`
plus a launch smoke test, and uploads Win `.exe` / macOS `.dmg` / Linux `.AppImage` + `.deb` +
`.rpm` + `.pacman` artifacts (**7-day retention** — re-dispatch after that, don't hunt for the
old run). The Linux glob mirrors `desktop-release.yml`'s as of youcoded#158; before that a beta
built the three native packages and discarded them at upload, which is why nothing but the
AppImage was testable pre-v1.3.
<!-- verify: {"path": "youcoded/.github/workflows/desktop-test-build.yml", "contains": "workflow_dispatch"} -->
<!-- verify: {"path": "youcoded/.github/workflows/desktop-test-build.yml", "contains": "\\*\\.pacman"} -->

```bash
# No version to type: blank `base` automatically selects the next small release's beta line.
# After 1.3.3: 1.3.4-beta.1, .2, ...; every official release restarts it (after 1.3.4: 1.3.5-beta.1).
# An explicit `base` must match the automatically selected prefix.
gh workflow run desktop-test-build.yml --repo itsdestin/youcoded --ref <branch>

gh run watch --repo itsdestin/youcoded $(gh run list --repo itsdestin/youcoded \
  --workflow=desktop-test-build.yml --limit 1 --json databaseId --jq '.[0].databaseId')

gh run download --repo itsdestin/youcoded <run-id> -n youcoded-desktop-windows -D ./beta
```

**Master's Windows tests red for someone else's reason? Add `-f skip_windows_tests=true`.** A failed
`npm test` skips every later step, so a red Windows test means no Windows installer at all; with the
switch only the Windows leg skips its tests (macOS and Linux still run them). On 2026-09-10 the
installer-icon test needed a throwaway branch with the step deleted before this existed.
<!-- verify: {"path": "youcoded/.github/workflows/desktop-test-build.yml", "contains": "skip_windows_tests"} -->

### Publishing a beta as a PUBLIC pre-release (what youcoded.ai serves)

Actions artifacts cannot be linked from the website: they need a GitHub login, they arrive
as a `.zip` rather than an installer, and they self-delete after 7 days. To make a beta
publicly downloadable, attach the same files to a **GitHub pre-release**. Done for
`1.3.0-beta.72` on 2026-09-03 (youcoded#413).

```bash
# Tag WITHOUT a leading `v`. desktop-release.yml and android-release.yml both trigger on
# `tags: ['v*']`, so a `v`-prefixed tag would fire a real release build off this tag.
# --target needs the FULL 40-char sha; a short sha is rejected with
#   HTTP 422: Release.target_commitish is invalid
gh release create 1.3.0-beta.72 --repo itsdestin/youcoded \
  --draft --prerelease --target <full-40-char-sha> \
  --title "1.3.0-beta.72 (pre-release)" --notes-file notes.md <files…>
gh release edit 1.3.0-beta.72 --repo itsdestin/youcoded --draft=false
```

Build first, upload second: `--draft` keeps it invisible while ~1 GB uploads, and a draft
creates no tag at all, so nothing can fire early.

**Attach the signed manifest too (2026-09-11).** A dispatch from `master` also runs a `sign` job: it
signs that beta's installers with `UPDATE_SIGNING_KEY` exactly as a tagged release is signed, fails
if the result does not verify against the public key built into the app, and uploads
`youcoded-release.json` + `.sig` as the `youcoded-release-manifest` artifact. A green `sign` job is
the proof the release key works before a release depends on it. Attach both files to the
pre-release so its downloads can be checked; the website ignores them, since it picks files by
extension. Branch dispatches skip the job and produce three artifacts, not four. The manifest
covers **desktop installers only** — the Android APK is not in it. Each workflow has its own
release-scoped beta counter, so desktop and Android numbers can differ; say so in the notes.
The beta.78 and beta.80 Windows installers were built with `skip_windows_tests=true`, so their
tests never ran on Windows.
<!-- verify: {"path": "youcoded/.github/workflows/desktop-test-build.yml", "contains": "youcoded-release-manifest"} -->

**A pre-release does not touch anyone's installed app.** The in-app update checker reads
`/releases/latest`, which by definition returns the newest *stable* release and skips
pre-releases — verified still returning `v1.2.4` after publishing. The same fact is why the
website had to move OFF `/releases/latest` to see betas at all (`docs/index.html` reads
the `/releases` list but, since 2026-10-21, filters out pre-releases and drafts, so a public pre-release is NOT served by the website; see `youcoded-admin/skills/release/SKILL.md`).

**Only an official release reaches an install that is not ON the beta channel, and no
published build had that channel until `1.3.0-beta.86` (2026-09-19).** The channel shipped
on 2026-09-13, after `1.3.0-beta.80` was built, so every published build before .86 asks
`/releases/latest` and can never be offered a beta — the beta testers on .72–.80 have to
reinstall from youcoded.ai once, and a pre-release cannot deliver a fix to them. **That is
what an official release is for, and 1.3.0 (2026-09-20) is the one that moves v1.2.4 users
and those testers forward.** Blank `base` now advances the beta line automatically to the next
small release (`1.3.3` → `1.3.4-beta`), so a beta is never offered a downgrade and the next
official release ends the run (it sorts above every beta of its own number).
<!-- verify: {"path": "youcoded/desktop/src/main/update-release-status.ts", "contains": "releases/latest"} -->

**Wait on the artifact, not on the run's status.** `gh run view --json status` was observed
returning `completed/success` for a run still `in_progress` (2026-09-03), and acting on it
produced `no valid artifacts found to download`. Poll for the thing you actually need:

```bash
until [ "$(gh api repos/itsdestin/youcoded/actions/runs/<id>/artifacts \
  --jq '.artifacts|length')" = 3 ]; do sleep 45; done
```

**Android needs its own dispatch.** `android-test-build.yml` produces a debug-signed APK (the
`.dev` test copy) — wrong for a public download. Dispatch `android-release.yml`
instead: it builds a properly signed release APK, and its "Create GitHub Release" step is
guarded by `if: startsWith(github.ref, 'refs/tags/')`, so a manual dispatch publishes nothing.
Leave `base` blank to select the next small release automatically; an explicit prefix must match
that `X.Y.(Z+1)-beta` line. It uses the same release-scoped policy as `desktop-test-build.yml`; the outputs are
named after the version.
<!-- verify: {"path": "youcoded/.github/workflows/android-release.yml", "contains": "refs/tags/"} -->

**`android-test-build.yml` stamps too, since 2026-09-13 — it was the last build path that did
not.** Its APKs used to inherit the hand-set `versionName` in `app/build.gradle.kts` (`1.2.4`, the
May release), so every dogfood build reported itself to analytics as a 1.2.4 build — a 1.3 beta
landing in your own version breakdown as last spring's release. It now takes the same `base` input
and uses the shared release-scoped beta resolver; the test build adds `-dev`
on top, e.g. `1.3.4-beta.1-dev` after official release 1.3.3. **`versionCode` is deliberately left alone**: these install as separate
apps, so Play never sees the number, and raising it would block installing a LOCAL build (still the
hand-set `20`) over a CI one, because Android refuses a lower `versionCode`.
<!-- verify: {"path": "youcoded/.github/workflows/android-test-build.yml", "contains": "Stamp dogfood version"} -->

Those APKs are still debug-signed, and Android's device id is scoped per signing key — so a dogfood
install fingerprints as a **different device** than the production app on the same phone. It counts
as an extra device in DAU/MAU and an extra "new install", and `KNOWN_DEV_DEVICES` only filters it if
that second hash is added separately.

**It replaces the installed app in place.** `electron-builder.yml` pins `appId: com.youcoded.desktop`
and `productName: YouCoded`, so NSIS upgrades over the existing install rather than sitting beside
it. `AppData/Roaming/youcoded` (window bounds, localStorage) carries over, and `~/.claude/` +
`~/.youcoded/` are shared as always — which is what makes it usable as a daily driver, and also
what makes rollback lossy. There is no side-by-side desktop equivalent of Android's `.dev`
suffix; if you want isolation, use a VM.

**On Linux "in place" depends on the format.** The AppImage is a loose file, so a beta lands *beside*
the release you already have and you roll back by launching the old file. `.deb` / `.rpm` / `.pacman`
install to a fixed `/opt/YouCoded` and replace a prior native install (but not an AppImage). Either
way `appId` is shared, so all of them read the same `~/.config/youcoded` — the code rolls back, the
state doesn't. Quit the running app before launching a beta: two instances on one userData contend
over the same LevelDB.
<!-- verify: {"path": "youcoded/desktop/electron-builder.yml", "contains": "appId: com.youcoded.desktop"} -->

**Betas number themselves, resetting after EVERY official release.** All three beta build paths
use `youcoded/scripts/beta-version.mjs` through `.github/actions/beta-version`. Blank `base`
selects the next patch after the highest published official release: `1.3.3` →
`1.3.4-beta.1`, `.2`, …; release `1.3.4` → `1.3.5-beta.1`. WHY (Destin, 2026-11-18: "the beta should
just always be a smaller .1 increment increase"): every release so far came from master, and when
betas were numbered as the next MINOR (`1.4.0-beta`, rule of 2026-10-22) a small master release
(`1.3.4`) sorted BELOW its own beta, so beta testers were never offered it. A big release (`1.4.0`)
still sorts above every `1.3.x` beta. If a lane fix (`release/X.Y.x`) ever ships a number a beta
already holds, testers dip to it until the next beta, which is numbered past it.
Explicit prefixes must match that line: reusing a future-version prefix across releases could
otherwise duplicate a beta version when its counter resets.

The number is the workflow's lifetime run number minus its last run number from before the
publication of the **latest** official release, so each release restarts the count at 1 and a
beta built after a release can never repeat an earlier beta's version (its prefix is new).
Each workflow counts separately; failed/cancelled attempts
reserve numbers, while reruns keep the original version because resolution uses the original
run's creation time. Drafts and prereleases do not reset it. A workflow introduced after a
release counts from its first run. **Preserve workflow run records:** every resolution checks
that the retained run count matches the lifetime counter and fails if records were deleted.
Otherwise a shifted baseline could reuse another build's version, even for queued first
attempts. Expiring logs/artifacts is fine. Desktop resolves once for all installers and their
signed manifest. Android's internal `versionCode` remains monotonic.
<!-- verify: {"path": "youcoded/scripts/beta-version.mjs", "contains": "resolveBetaVersion"} -->

**How the app orders versions (2026-09-11).** One `compareVersions` (`update-manifest-verify.ts`)
serves both the update check (`update-release-status.ts`) and the install gate, and it orders the
semver way: X.Y.Z first, then a full release above every pre-release of it, then pre-release parts
left to right, numbers as numbers — `1.2.4` < `1.3.0-beta.77` < `1.3.0-beta.78` < `1.3.0`. **So a beta
is offered the full release it leads up to, and the gate installs it.** Before this the two halves
disagreed and both were wrong: the check read `1.3.0-beta.76` as `[1,3,0,76]`, above `1.3.0`, and the
gate dropped the suffix and refused `1.3.0` as not newer. **Every beta published before the fix —
1.3.0-beta.76 and earlier — still behaves that way and will never offer 1.3.0 on its own**; those
testers reinstall from the website once. The pill also waits until the release carries this
computer's installer, because one tag starts the Android and desktop workflows separately and the
release can exist for a while with only some of its files. v1.2.4 IS offered 1.3.0, but its Update
button predates the allow-listed download host, fails, and offers "Open in browser instead".
<!-- verify: {"test": "youcoded/desktop/tests/update-release-status.test.ts"} -->
<!-- verify: {"path": "youcoded/desktop/src/main/update-release-status.ts", "contains": "readReleaseStatus"} -->

**Which releases the check can SEE is a separate question from how it orders them (2026-09-13).**
GitHub's `/releases/latest` returns the newest *stable* release and omits pre-releases entirely, so
ordering alone never got a beta tester another beta — `1.3.0-beta.78` sorted above `.77` correctly
and was never fetched. The check now picks its endpoint from the install's channel: off the beta
channel it reads `/releases/latest` exactly as before, on it reads the `/releases` listing and
`selectRelease` (`update-release-status.ts`) takes the highest **version** carrying this computer's
installer, skipping drafts. Highest-version rather than newest-published means re-publishing an old
tag cannot walk anyone backwards, and — because `compareVersions` already sorts `1.3.0` above every
`1.3.0-beta.N` — the full release ends a beta run with no special case.
<!-- verify: {"path": "youcoded/desktop/src/main/update-release-status.ts", "contains": "selectRelease"} -->
<!-- verify: {"test": "youcoded/desktop/tests/update-release-status.test.ts"} -->

**The channel is opt-in, and "never chosen" is not the same as "off"** (`update-settings.ts`,
`~/.youcoded/config.json` → `updates.betaChannel`). An install that has never been asked inherits
the answer its own build implies: a `1.3.0-beta.77` build checks the beta channel, a `1.3.0` build
does not. That default is the whole point — a flat `false` would strand exactly the people already
running betas, who are the ones the channel exists for. An explicit choice wins in both directions,
and turning it off while on a beta is safe: the next stable release still sorts above every beta of
its line. Settings → Help & feedback → **Get beta builds** (under "Help build YouCoded"), and the same switch under the release
notes in the version pill's update popup (Destin moved it out of About on 2026-09-13: the rows it now
sits with are the ones for people helping with the app rather than only using it). The settings screen is desktop only (the get/set channel and auto-install calls are also allowed over the phone door, `main/ipc/update.ts`),
because Android has no in-app updater. Changing it re-checks immediately rather than leaving the 30-minute cache showing an
answer computed against the other channel.
<!-- verify: {"path": "youcoded/desktop/src/main/update-settings.ts", "contains": "resolveBetaChannel"} -->

**The `base` prefix is still load-bearing — read this before changing it.** A beta must sort above
the release it is ahead of, so `scripts/beta-version.mjs` accepts only the next patch after the
latest official release (`1.3.4-beta` after 1.3.3) and throws on anything else: `1.3.1-beta` sorts *below* the
released `1.3.1`, so it would show "update available" and offer to downgrade itself. Leave `base` blank.
<!-- verify: {"path": "youcoded/.github/workflows/desktop-test-build.yml", "contains": "Stamp beta version"} -->

**Why the version step exists at all:** only `desktop-release.yml` patches `package.json` (from the
tag). Without the `Stamp beta version` step a test build inherits the *last released* version and
reports it in About, in analytics (`analytics-service.ts` sends `app.getVersion()`), and in bug
reports — a dogfood build is then indistinguishable from the real release, and it pollutes your own
version breakdown. Both `__APP_VERSION__` (Vite reads `pkg.version`) and `app.getVersion()` derive
from that one file, so stamping it fixes every surface at once.

**How you know you're on one:** the build step sets `YOUCODED_BUILD_CHANNEL=BETA`, Vite bakes it in
as `__BUILD_CHANNEL__`, and Settings → About reads `YouCoded v1.3.0-beta (BETA)`. Release builds set
no channel and render unchanged. Format lives in `desktop/src/shared/version-line.ts` (pinned by
`desktop/tests/version-line.test.ts`).
<!-- verify: {"test": "youcoded/desktop/tests/version-line.test.ts"} -->

**Rolling back.** Reinstall the last release's installer from its GitHub release
(`YouCoded.Setup.<version>.exe` up to 1.3.0-beta.76, `YouCoded-Installer-<version>.exe` after
the installer rename). That reverts the *code* only — it does **not** un-migrate
`~/.claude/` or `~/.youcoded/` state that the newer build may have already rewritten. Snapshot both
before installing a beta that's far ahead of your release (there's precedent: the 776 MB
`claude-snapshot.tar.gz` taken 2026-07-12 before the two-device dogfood).

**Every app, installer, tray and Android launcher icon is generated — never hand-edit one.** The
source is `youcoded/scripts/icons/brand-icons.html` (the glass icon from brand rounds 11–31,
`docs/archive/design/2026-10-01-brand-identity-v2/DECISIONS.md`); `node scripts/build-icons.mjs` from
`youcoded/` screenshots it in headless Chrome and writes the desktop PNG/ICO/ICNS files, the Mac
Liquid Glass package `desktop/assets/icon.icon/`, the tray icons (one-colour `-macTemplate` pair on
macOS) and the Android `mipmap-*` layers (needs Chrome, `rsvg-convert`, `magick`, Python with
Pillow). `--themes <wecoded-themes checkout>` also writes each marketplace theme's icon set into
`themes/<slug>/assets/app-icon/`; `--site docs/brand` writes only the website's per-theme icons
(header, footer, browser tab; `youcoded/docs/brand/`). Sizes up to 48px come from a separate drawing with bigger eyes.
Linux packaging reads the generated `desktop/assets/icons/` set (16, 24, 32, 48, 64, 96, 128,
256 and 512px, plus the existing 1024px path for compatibility) through `linux.icon: icons`;
a lone 1024px PNG installs into a directory absent from the standard hicolor index. `node scripts/build-icons.mjs --linux-only` regenerates just
this set without changing Windows, macOS or Android assets. Personal icon-theme overrides
still take precedence; installers do not delete them.
**The Mac build needs Xcode 26+**: electron-builder compiles `icon.icon` with `actool`
(`mac.icon` in `electron-builder.yml`). `desktop/tests/app-icons.test.ts` pins which file each
platform reads, because electron-builder and Android both fall back to a default icon silently.
The RUNNING app swaps window, taskbar, Dock and tray icons per theme (`window:set-icon` in
`desktop/src/main/ipc/window.ts` → `applyThemeIcons` in `theme-icon-swap.ts`). The Windows taskbar
button follows YouCoded's shortcuts, not the window, so `windows-taskbar-icon.ts` re-points them;
a PINNED button changes only at the next Windows sign-in. Also:
on macOS 26 the Dock follows the user's icon look (`app-icon.ts` → `chooseDockIcon`, the setting read
in `mac-icon-look.ts`), and "no theme icon" hands the Dock back to the bundled Liquid Glass icon by
passing `null` — never a flat file. `desktop/tests/app-icon-runtime.test.ts` pins that.
<!-- verify: {"path": "youcoded/scripts/build-icons.mjs", "contains": "brand-icons.html"} -->
<!-- verify: {"test": "youcoded/desktop/tests/app-icons.test.ts"} -->
<!-- verify: {"test": "youcoded/desktop/tests/app-icon-runtime.test.ts"} -->

**macOS ships two dmgs, and the x64 one is built on an arm64 runner.** `electron-builder.yml`
targets both `x64` and `arm64`, but both workflows run on `macos-latest` (Apple Silicon) and cut
both dmgs from a single `node_modules` with `npmRebuild: false`. Any dependency that ships its
binaries as **per-platform `optionalDependencies`** therefore installs arm64-only, and the x64 dmg
gets binaries it cannot execute. Both workflows carry an `Add darwin-x64 binaries for the x64 dmg`
step that force-installs the missing variants; **when you add a dependency with per-platform
optional deps, add it there too.** Caught 2026-07-19 when `1.3.0-beta.6` died at launch on an Intel
VM with `Could not find @vscode/ripgrep-darwin-x64` (youcoded#189); `@napi-rs/canvas` (via
`pdfjs-dist`) was a second, latent instance that would have shown up only as broken PDF rendering.
`node-pty` and `koffi` vendor every arch in-package and need no help.
<!-- verify: {"path": "youcoded/.github/workflows/desktop-release.yml", "contains": "darwin-x64 binaries"} -->
<!-- verify: {"path": "youcoded/.github/workflows/desktop-test-build.yml", "contains": "darwin-x64 binaries"} -->

To check a dmg before handing it to a tester, extract it and confirm the arch **and the
signature**:

```bash
7z x -y YouCoded-Installer-<version>-x64.dmg -o/tmp/dmgcheck >/dev/null
find /tmp/dmgcheck -type d -name '*-darwin-*'        # expect darwin-x64 in the -x64 dmg (the Apple Silicon one is -arm64)
file "$(find /tmp/dmgcheck -path '*MacOS/YouCoded')" # expect Mach-O 64-bit x86_64
ls -d /tmp/dmgcheck/*/YouCoded.app/Contents/_CodeSignature   # MUST exist — see below
```

**A missing `_CodeSignature` means the dmg cannot be opened by anyone.** macOS then rejects
the app as *broken* rather than *unverified*, which removes the "Open Anyway" button from
System Settings and leaves a user no way in at all. This is not hypothetical: electron-builder
≤ 26.8.1 ad-hoc signed automatically when it found no certificate, 26.15.3 silently dropped
that fallback, and the 2026-07-23 Dependabot bump shipped six weeks of unopenable macOS
builds with every check green. Both mac workflows now run
`desktop/scripts/verify-mac-signature.sh`, which asks `codesign --verify --deep --strict` for
a verdict and compares the signing identifier to the bundle's own `CFBundleIdentifier`, and
`mac.forceCodeSigning` makes electron-builder itself fail when it cannot sign — so CI
catches it first; this recipe is the manual counterpart for a dmg already in hand (on a Mac,
run the same `codesign --verify --deep --strict` on the extracted `.app`).
Historical postmortem: `docs/archive/investigations/2026-09-03-macos-beta72-unopenable-postmortem.md` (superseded; current signing guidance below).
<!-- verify: {"path": "youcoded/desktop/electron-builder.yml", "contains": "identity: '-'"} -->
<!-- verify: {"path": "youcoded/desktop/electron-builder.yml", "contains": "forceCodeSigning: true"} -->
<!-- verify: {"path": "youcoded/desktop/scripts/verify-mac-signature.sh", "contains": "--verify --deep --strict --verbose=2"} -->
<!-- verify: {"path": "youcoded/.github/workflows/desktop-release.yml", "contains": "verify-mac-signature.sh"} -->
<!-- verify: {"path": "youcoded/.github/workflows/desktop-test-build.yml", "contains": "verify-mac-signature.sh"} -->
<!-- verify: {"test": "youcoded/desktop/tests/verify-mac-signature.test.ts"} -->

### macOS Developer ID signing and notarization

**Enabled on master by app PR #655 (`7c0a46e1c`); release intentionally deferred.**
The protected `macos-signing` environment supplies future trusted Mac builds. Candidate
run `39292665007` produced **1.3.2-beta.3** Intel and Apple Silicon installers: both
apps and both final DMGs were accepted by Apple with no reported issues. Staples,
expected-team signatures, Gatekeeper and apps mounted from the final DMGs passed.
Final integration included current master and passed PR/full-platform CI before merge.
Temporary branch access and source exceptions are removed. Public **1.3.1** installers
remain unchanged until a separately approved release.

- Publisher: **Destin's Adventures, LLC**, Team ID `C2PSZTNNA4`. The initial Developer ID
  Application certificate expires **2027-11-18 14:26:15 UTC**; renew before that date.
- Protected environment deployment rules admit **branch `master` and tags `v*` only**.
  Secrets are `MAC_CSC_LINK` (base64 PKCS#12 signing identity), `MAC_CSC_KEY_PASSWORD`,
  and `APPLE_API_KEY_BASE64` (base64 API private key). Nonsecret environment variables
  are `APPLE_TEAM_ID`, `APPLE_API_KEY_ID`, `APPLE_API_ISSUER`. Never print private
  material or place it in checkout/artifact folders. The first Linux/OpenSSL 3
  export (PBES2/AES-256, SHA-256 MAC) decrypted on Linux but macOS `security import`
  rejected it. The retry container uses explicit `-keypbe PBE-SHA1-3DES
  -certpbe PBE-SHA1-3DES -macalg sha1` for importer compatibility; native import
  succeeded in the retry. These options wrap the transport file, not app signatures.
- **electron-builder 26.15.3 keychain compatibility:** `patch-mac-signing-keychain.mjs`
  applies upstream #10066/#10101's three-line correction: partition-list access uses
  the generated keychain password, not the certificate password. Source-shape checks
  fail on drift, and temp+rename avoids changing shared dependency inodes. Both signed
  workflows run it, followed by `check-mac-signing-keychain.mjs`, before the full tests.
  The preflight finds the expected team, signs a disposable copy of `/usr/bin/true`,
  verifies it, and removes complete/partial keychains and temporary files. It never
  signs the system executable itself. API credentials remain build-step-only.
  `temp-file` is declared at its already-locked 3.4.0 version as a direct build dependency;
  electron-builder is not upgraded. Regression tests exercise its actual module with
  native commands replaced and include the real temporary-directory implementation.
- The base `desktop/electron-builder.yml` intentionally stays ad-hoc for ordinary CI,
  development and untrusted branches. The `electron-builder.mac-sign.yml` overlay
  replaces `identity: '-'` with the Developer ID identity, requires signing, enables
  hardened runtime and notarization, and signs the DMG. Both packaging workflows select
  it only on the trusted Mac leg (release: master/v*; beta: master).
- Only the native preflight and signed-build steps receive certificate credentials;
  the API private key is signed-build-only. The build step decodes that API key into
  a mode-0600 runner-temp file, exports **APPLE_API_KEY as a file path**, builds,
  then runs `node scripts/notarize-mac-installers.mjs release` to submit, staple and
  validate final DMGs. Exit trapping and an always-run cleanup remove the API file.
  The app is notarized/stapled by electron-builder before the DMG is made; the final
  DMG receives its own ticket before artifact upload or release-manifest hashing.
  The helper mounts each final image read-only and runs the strict app verifier
  against the contained app, then detaches it even when app verification fails.
- `SIGN_MACOS=true APPLE_TEAM_ID=C2PSZTNNA4 bash scripts/verify-mac-signature.sh`
  (from `desktop/`, on macOS) additionally requires Developer ID authority, the expected
  team, hardened runtime, timestamp, a valid staple and Gatekeeper acceptance. Office
  converter signatures are inspected independently because they live under Resources.
  Credential-free builds retain the existing seal/identifier/Office verification.

Linux tests use stand-ins for Apple tools and prove failure handling/configuration only.
Real Mac CI passed 20,609 tests (90 skipped), both architectures' packaged Office open/save/
PDF export, and the arm64 app launch smoke test. Existing Intel Tahoe VM also passed
quarantined installation/normal Open confirmation and visibly reached fresh onboarding
with Gatekeeper enabled; old guest app/profiles were backed up and restored. Download
used private HTTP plus an explicit quarantine mark, not Safari. Pristine-OS/browser
journey, Apple Silicon GUI installation and authenticated chat remain unverified. Signing/notarization are not Mac App Store submission and do not
publish a release. Task history and submission IDs: `docs/archive/plans/2026-10-19-apple-signing.md`.

### Windows signing

Since 2026-10-01 the Windows installer of a `v*` release and of every **master** beta is
signed with Azure Artifact Signing; every other Windows build (desktop-ci, local, other
branches, forks) stays unsigned. The certificate is Destin's own (individual validation —
Microsoft refuses organisations under three years old), so the publisher reads
**"Destin Moss"**; the company can take over around 2029-09. Account facts and the
decision live in the brain (`~/system/legal/playbooks.md` → Azure Artifact Signing).

How it fits together (`desktop/electron-builder.win-sign.yml` explains each choice):

- The base `electron-builder.yml` has no Windows signing. The overlay
  `electron-builder.win-sign.yml` extends it, adds `win.azureSignOptions` (account
  `destinmoss`, profile `youcoded-public`, endpoint `https://wus3.codesigning.azure.net`)
  and `win.forceCodeSigning`. Workflows select it with
  `npm run build -- --config electron-builder.win-sign.yml`.
- GitHub signs in to Azure with **no stored password**: the Windows leg runs in the
  `windows-signing` GitHub environment, and Azure's app registration
  `youcoded-github-signing` trusts exactly the subject
  `repo:itsdestin/youcoded:environment:windows-signing`. The environment's variables
  `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` are IDs, not secrets.
  Its deployment rule admits only `master` and `v*` tags.
- After the build, Windows' own `Get-AuthenticodeSignature` must report **Valid** for the
  installer and `win-unpacked/YouCoded.exe`, or the leg fails — and a failed leg withholds
  the whole release, as with the Mac check.
- The in-app updater is unaffected: it trusts the signed release manifest, whose hashes are
  taken from the already-signed installers.

Pinned by `desktop/tests/windows-signing-config.test.ts`. SmartScreen reputation builds per
certificate with downloads, so the blue warning fades over weeks rather than vanishing.

**What users see is checked in a clean guest, not here.** CI proves the signature is valid; only
a real first launch shows the SmartScreen / Gatekeeper wall. After any signing change:
`scripts/vm/vm.sh win start && scripts/vm/vm.sh win load beta` (`mac` too; a signed beta needs a master dispatch) puts the newest beta in the guest's Downloads with the internet mark — see
`docs/vm-testing.md` → Quick loop.

## Local verification (typecheck + CI-style build)

When you need to confirm something compiles or passes tests — not just runs:

```bash
# Desktop
cd youcoded/desktop && npm ci && npm test && npm run build

# Android
cd youcoded && ./gradlew assembleDebug && ./gradlew test

# Build Android React UI from desktop source (required before APK)
cd youcoded && ./scripts/build-web-ui.sh
```

**Never run the desktop build and any Gradle build CONCURRENTLY (same checkout/worktree).** Gradle's `bundleWebUi` task shells to `scripts/build-web-ui.sh`, which runs `npm ci` inside `desktop/` — wiping and reinstalling `node_modules` out from under a desktop build reading it (symptom: `'vite' is not recognized` mid-build even though tests ran fine moments earlier). Run them sequentially; observed 2026-07-09 during the accounts Phase 2 verification pass.

## Verify behavior under R8 minification (dev/release parity)

**One copy to test (Destin, 2026-11-10: "a single way to test the app").** There are two Android build types: `debug` (the one test copy, "YouCoded Dev", `com.youcoded.app.dev`) and `release`. The Dev copy is shrunk by R8 with the release's own rules, and `android-test-build.yml` hands over only that file plus `mapping.txt` (to decode a shrunk build's crash report). It stays debuggable so the page can be inspected, which means R8 keeps debug information and skips some optimisations: close to the release, not byte-identical. The CI test build and a build made on this computer are signed with different debug keys; `bash scripts/android-install-test-copy.sh <run-id> | --build <branch> [--launch]` does the whole install: it refuses any file that is not `com.youcoded.app.dev`, re-signs with `~/.android/debug.keystore` when the phone's copy needs it (so its data is kept), and never uninstalls.

Plain debug builds used to skip R8, which hid a class of bug (string-based reflection, annotation introspection, anything that depends on stable symbol names): it works in dev and silently dies in release. The 2026-04-30 PluginInstaller reflection footgun (commit `912f5ca7`) shipped this way: every dev test passed, every release user couldn't install plugins. See `docs/PITFALLS.md -> Build-Type Parity (Android)`. Because the Dev copy is now shrunk too, building it is the parity check:

```bash
cd youcoded && ./gradlew :app:assembleDebug
```

Build it before tagging if you've touched code that involves reflection, annotation processing, or other R8-sensitive patterns. `android-ci.yml` is a reusable workflow called from `desktop-ci.yml` (the PR/master/nightly entry point); it builds `assembleDebug` (the R8-shrunk Dev copy) for every non-docs-only PR and master push (a diff entirely under `docs/` skips it), so most regressions get caught at PR time. (`android-test-build.yml` is `workflow_dispatch` only — a manual beta build, not a push trigger.) Both youcoded CI workflows moved from a branch-name allowlist to `pull_request` on 2026-07-23; see `docs/archive/specs/2026-07-23-dependabot-design.md` §4.1 for why.
