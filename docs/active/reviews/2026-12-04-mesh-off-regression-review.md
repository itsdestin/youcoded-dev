# Mesh-off regression review (read-only), 2026-12-04

Branch `session/64-mesh-sync-build` @ `258c2f6f7`, code outside `desktop/src/main/mesh/`. Method: read every hunk of the 28 changed
files, traced callers, ran `tests/mesh/home-guard.test.ts`, `peer-channels-parity.test.ts` (6 pass). Not run: Android (no device or Gradle run).

## Verdict

**Desktop, Mesh off: nothing a user sees or does changes, and nothing Mesh runs.** Startup does two extra tiny things (below, class C).
**Android is different: it changes for every existing phone user, Mesh on or off.** The saved-API-keys secret moves to a new vault, and
three real risks exist (B1 silent loss on a flaky first launch, A1 no more fallback so a bad Keystore now means no saved keys or a
"could not start" screen, A2 backup rules). None is certain to hit anyone; B1 is the one I would fix before release.

## Class A: changes behaviour for existing users today (Android only)

**A1. The plain-file fallback is gone, so a phone with a broken Keystore behaves differently.**
`SecretVault.kt:55-63`, `AndroidKeystoreWrapper.kt`, `BackendService.kt:189-192`.
- Before: if the Keystore failed, the secret lived in a plain preferences file and saved API keys still worked.
- Now: a Keystore error that is a `GeneralSecurityException` gives word `unavailable`, no key is sent, and the backend reports secret storage not available. Saved API keys cannot be read or saved until the Keystore works (nothing on disk is deleted). Phones where this is permanent (some budget or heavily modified devices) lose the feature outright.
- Worse: only `GeneralSecurityException` is caught. A `ProviderException`/`KeyStoreException` (a runtime exception, which flaky StrongBox hardware is known to throw for anything other than the "StrongBox unavailable" subtype, `create()` line ~39 and `wrap`/`unwrap`) or an `IOException` (disk full, `Files.move`, `readBytes`) escapes `open()`. `runLoop` catches it and shows the Failed screen "The assistant could not start" with Retry, and Retry fails the same way. So one device quirk can stop the whole phone app, not just saved keys. Also the backend process is already started (`pb.start()` at line 186) before `open()` runs; it exits on empty stdin, harmless but untidy.
- Likelihood: low, but unbounded in impact on the affected phone.
- Smallest fix: in `SecretVault.open()` catch `Exception` (not only `KeystoreUnavailable`) and return `Opened(null, UNAVAILABLE)`; in `AndroidKeystoreWrapper` catch `ProviderException` and `IOException` and rethrow as `KeystoreUnavailable`; call `open()` before `pb.start()`. Decide deliberately whether "unavailable" should fall back to the old plain behaviour for non-Mesh features (hand over a plain-file key with word `basic_text` so saved API keys keep working and Mesh still refuses). That keeps the old promise to existing users.

**A2. Backup/transfer rules (probably no change, one thing to confirm).** `AndroidManifest.xml:36-37`, `backup_rules.xml`, `data_extraction_rules.xml`.
`allowBackup="false"` was already set and is kept. The new rules exclude everything, so they can only be stricter than before; nothing new can enter a backup. The one open question: on Android 12+ some phones historically still ran phone-to-phone transfer despite `allowBackup=false`. If so, a transfer used to copy the app's data (chats, settings; the secret was useless there because the Keystore key does not move) and now copies nothing. I could not verify that behaviour here. Smallest check: do one device-to-device transfer on an Android 12+ phone with the old and new builds.

## Class B: risk only at update time (migration)

Walk of `SecretVault.open()` (first launch after update: no blob, no marker, legacy key present):
- Crash before `Files.move`: legacy untouched, blob only a `.tmp` file; next start redoes it. Safe.
- Crash after move, before `onLegacyMigrated`: next start unwraps the blob (same secret), old preference copy is left behind and never removed (C4). No loss.
- Keystore unavailable at first launch: nothing written, legacy kept, retried next start. Safe (but see A1 for the exception types that crash instead).
- Keystore key later gone or invalidated: blob cannot open, `secret.lost` marker written first, a new secret minted. Old saved API keys are sealed with the old secret and become unreadable (Keystore loss makes that unavoidable); user must re-enter them. This is a loss, but the old code (encrypted prefs under the same Keystore master key) lost it too, so not a new regression; it is visible as "enter your key again", not silent corruption.
- StrongBox absent: handled (falls back to normal Keystore). StrongBox flaky: see A1.
- Direct boot/locked device: the backend service is not direct-boot-aware and the key has no unlock requirement; no case found.
- Restored onto a new phone: blob is in `noBackupFilesDir` and excluded; a new phone starts clean. Fine.
- Downgrade then upgrade: Android refuses a downgrade without uninstalling (which wipes everything), so not reachable for release builds. If a sideloaded debug downgrade happens, old code mints a new key (the legacy copy was deleted), so keys saved by the newer build become unreadable. Ignore.

**B1. Silent loss of the old secret if the old preferences cannot be read on that one first launch.** `SecretKeyStore.kt:22-24` + `SecretVault.kt:62-64`.
`legacy()` swallows every exception and `PairedDeviceStore.prefs()` itself silently falls back to the plain `remote_devices` file when `EncryptedSharedPreferences` throws (a transient Keystore hiccup, for example). In that case `legacy()` returns null (the plain file has no secret), `open()` treats the phone as a fresh install, mints a NEW secret and commits it. The next start finds the blob and never looks at the old encrypted preference again. Result: every saved API key (sealed with the old secret) is permanently unreadable, and the user sees a plain "enter your key again" with no hint why. Before this change a hiccup was recoverable on the next start because the key stayed in the encrypted preference.
- Likelihood: low (needs an Keystore/ESP failure on exactly the first launch after the update), but it hits the whole fleet once and is unrecoverable.
- Smallest fix: read the encrypted preference directly (not via the fallback). If building it throws, return `Opened(null, UNAVAILABLE)` without minting, so the next start retries. Only mint when the encrypted preference built fine and has no key. (Needs a one-line decision about phones where it never builds; with A1's fix they simply get the `basic_text` path.) Add a unit test: legacy throws, no blob, expect no blob created.

## Class C: inert but worth tightening

- C1. Startup with Mesh off (desktop `main.ts:1944`, phone `headless-boot.ts:339`): one dynamic import of `mesh/boot-hook` (loads only `config`, `official-build`, `logger`; `keystore`, `service`, crypto load only after the switch says yes) and ONE async read of `<userData>/mesh-switch.json` (missing, so off). On the phone the boot `await`s it before opening the door: a few milliseconds. `e.safeStorage` is only a property read of Electron's object; no keychain call, no prompt (the sealer is built only after the switch, `boot-hook.ts:41-44`). Optional: make the headless call `void`, like desktop, so it can never delay the door.
- C2. The switch is fail-closed. `mesh/config.ts`: needs `{"enabled":true}` in `mesh-switch.json`, or `YOUCODED_MESH=1`, which is ignored when packaged OR when `OFFICIAL_BUILD` is true; both release workflows stamp it (`desktop-release.yml:78`, `android-release.yml:99`). Test mode needs the same plus `YOUCODED_MESH_TEST=1`. Off means: no file or folder created (the module only reads), no timer, socket, listener, relay connection, or chat-folder watcher (`chatRoots` only in test mode with two more variables). Proven by reading `boot-hook.ts` and `config.ts`: returns null right after the switch check.
- C3. `publish.ts:85`: the `toMesh` leg runs after the phones' leg, inside its own try/catch, so it cannot throw into or reorder the other legs. With nothing listening it builds one small object and loops over an empty set (`app-bridge.ts notifyPublish` copies the empty set to an array each event; negligible). `ipc-handlers.ts` binds closures only; `mesh-host-app.ts` and `app-bridge.ts` import only types from mesh, no runtime code.
- C4. Leftover old preference copy of the secret if a crash lands between the blob move and `onLegacyMigrated` (see B); also never retried. Make `open()` call `onLegacyMigrated()` whenever a blob opens and legacy still has a value.
- C5. `logger.ts`: log path is now computed per call (`os.homedir()` is a cheap env/pwd lookup; `path.resolve` runs only if `VITEST` is set). The redirect to `/tmp` triggers only when env var `VITEST` is set and HOME is outside the temp folder. A real user would have to have `VITEST` exported in their environment; absurdly unlikely, and the result would just be a log in /tmp. Fine, optionally also require `NODE_ENV==='test'`.
- C6. `acknowledgeLoss()` has no caller yet (pair-again flow unbuilt), so once `key_lost` is recorded the word stays `key_lost` forever on that phone. For non-Mesh features this changes nothing: a fresh secret is handed over and `electron-headless.safeStorage` uses it; `key_lost` only feeds `hostSecretStoreBackend()`, read by the Mesh.
- C7. Peer door: `ctx.peer` is set in exactly one place, `mesh-host-app.ts:28`. `remote-server.ts:1162` builds its context from literal fields and never from message data, so a phone or browser cannot set it; with `peer` unset the new line at `channel-table.ts:210` is skipped and phone behaviour is unchanged. Three channels gained `peerAllowed`/`scope:'session'` markers (`permission:respond`, `session:claude-control`, `session:open`); markers do nothing for non-peer callers. Note `session:open` for peers deliberately omits `audienceId` (`mesh-host-app.ts:31`) so a peer is not registered as a phone.
- C8. `electron-headless.ts`: new `holdSecretStoreBackend`/`hostSecretStoreBackend`; `safeStorage.getSelectedStorageBackend` still hard-codes `'android_keystore'`, so no other feature sees a different answer. `headless-main.ts` reads one extra optional field (`keyStore`); an older Kotlin sending none maps to `unknown`, which only Mesh refuses.

## Class D: fine

- Dependency: `@noble/curves` 2.4.0 added to `dependencies` (so it ships), MIT, about 1.7 MB unpacked, used only inside `mesh/crypto` (never imported at startup). Its dependency `@noble/hashes` moved 2.2.0 to 2.4.0 and changed from dev-only to shipped (about 0.8 MB, MIT); it is also required by an existing dev package (`^2.2.0` at lock line 5733, `^1.8.0 || ^2.0.0` at 1496), so a minor bump of a test-time dependency; run the full suite once to confirm nothing there changed.
- `knip.jsonc` (`bwrap` ignore, one file-scoped ignore for the verbatim protocol copy), `.gitleaksignore` (four known public test vectors, pinned by commit and line), `tests/claude-settings.test.ts` (one allowlist row): tooling only, no runtime effect.
- Phone-to-backend message: with Mesh off, the stdin line now carries an extra `keyStore` field and `key` is unchanged in format (64 hex), absent only on `unavailable`.

## What I did not cover

- Android code was read, not built or run (no device; the Android unit tests `SecretVaultTest`, `BackupRulesTest` were read-skimmed only, not executed). The A2 transfer behaviour and the exception types a real Keystore/StrongBox throws (A1) are from platform knowledge, not observed on a phone.
- Inside `desktop/src/main/mesh/` (excluded as instructed); `mesh/watch/policy.ts` beyond its import lines; `shared/mesh-protocol.ts` contents (279 lines, only confirmed that no non-mesh file imports it).
- I did not run the full desktop suite, `tsc`, knip or `verify.sh`; did not look at the Worker or iOS host.
