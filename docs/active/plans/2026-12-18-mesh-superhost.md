---
status: active
---
# Mesh super-host: build plan

Authority: `docs/active/design/2026-11-07-mesh-sync/DECISIONS.md` section 15 (and its "Round 2 answers"), the deck `mesh-sync.self-hosting.json` (before-build pages W-1 to W-5), pictures in `pictures-self-hosting/` (`cog-menu.png`, `confirm.png`, `quiet.png`, `warn.png`, `tag.png`) and `images-self-hosting/`. Research: `self-hosting-research.md`. Code roots (all under `youcoded/desktop/src/`): `main/mesh/`, `main/headless/`, `renderer/components/mesh/`, `renderer/dev/workbench/`, `shared/`.

Wording: user-facing name is "super-host" everywhere; never "always-on computer". The existing code word is "keeper" (roster, `KeeperPath`, `keepers()`); it stays internal.

## 1. What exists today (read from the branch)

- **Role marker.** `main/mesh/crypto/roster.ts`: a device signs its OWN `keeper` entry `{on}` (`makeKeeperEntry`, `readKeeper`); `RosterDevice.keeper`. `service.ts`: `keepers()`, `isKeeper()`, `setKeeper(on)`, `syncKeeperMarker()` (marker follows the `keeper` start option), `status().keeper / keepers / waitingForSuperHost`. A set can hold MANY keepers today.
- **Behaviour of a keeper.** Keeps every chat (no eviction; refuses to start without the chat store), speaks `keeper-path.ts` (offers over the relay, signed receipts), and `holding-policy.ts` + `reviewHolding()` make our server hold waiting data only while no keeper is reachable (grace times; user switch `#fallbackOff`). Other devices use `PathCarrier` (`direct/path-carrier.ts`) and show `waitingForSuperHost`.
- **Devices screen.** `main/mesh/devices-ui.ts` line ~110 builds each row with `alwaysOn: keepers.has(id)` (`shared/mesh-devices-types.ts`); `renderer/components/mesh/DevicesViews.tsx` draws the row line `Connected · Always on · <kind>` (`mesh-words.ts` `alwaysOn`); `DevicesFlow.tsx` holds the list, Remove and Add flows; `DeviceListBody` takes only `onRemove`/`onRepair`. No cog, no rename control, no Make super-host, no tag, no warning box. IPC lives in `main/ipc/mesh.ts` (`mesh:*` channels in `shared/backend-contract.ts`; answers `{on:false}` when the Mesh is off).
- **Rename.** `service.ts` ~3217 already writes `makeRenameEntry` (used for name clashes at pairing). No user-facing call exists.
- **Windowless start (test-only).** `main/headless/superhost-main.ts` (`start | pair | install-unit | uninstall-unit`; exit code 3 = refused on purpose), `superhost-cli.ts` (`runCli`, `superHostPaths`), `superhost-pair.ts` (`pairWithoutScreen`: code typed on the box, matching number approved on the screen device), `superhost-control.ts` (local socket), `superhost-unit.ts` (systemd USER unit, written but never enabled), `superhost-key.ts` (`superHostKeyGate`), `host-os.ts`. Boot goes through `headless-main.ts`/`headless-boot.ts`.
- **Test-only gates.** `main/mesh/config.ts`: `meshSwitch()` is off by default; test mode (`YOUCODED_MESH_TEST=1`) is refused in a packaged or `OFFICIAL_BUILD`. `boot-hook.ts` lines 193-196 and 245-248: `keeper: sw.testMode && YOUCODED_MESH_KEEPER === '1'`, `keeperPath`, the loopback control server and the super-host socket are all test-mode only. This is the "windowless start leaves test-only status" item.
- **Keep awake.** `main/mesh/awake.ts` (`ReplyAwake`, Electron `powerSaveBlocker`, only while a reply runs, 2 h cap). `battery.ts` is the PHONE battery exemption only. Nothing reads "plugged in".
- **Background + tray.** `main.ts` `window-all-closed` calls `app.quit()` (~line 2100). `buddy-tray.ts` (`createBuddyTray`) is a tray for the buddy feature only.
- **Updates.** `main/update-service.ts` (release check, download, signed manifest verify, `makeLaunchInstaller`, `update-exit.ts`, `linux-install-kind.ts` distinguishes AppImage vs native package at `/opt/YouCoded`). Has an auto-install setting (`UpdateAutoInstallState`) but no time window and no "reply running" guard.
- **Packaging.** `electron-builder.yml`: Linux native packages and AppImage, Windows nsis, Mac dmg. No ARM Linux target noted in the pieces read; confirm in Phase 5.
- **Mesh in the installed app.** `mesh-switch.json` decides whether the Mesh exists at all; a shipped build without it shows nothing. The super-host UI is part of the Mesh release gate (decision: "the first release waits for the super-host switch").
- **Workbench.** `renderer/dev/workbench/mesh-mock.ts` (fake Mesh state for Devices screens), `fake-party.ts`, scenarios in `scenarios.ts`. Existing tests: `tests/mesh-devices-screens.test.tsx`, `tests/mesh-device-menu.test.tsx`, `tests/mesh/superhost-*.test.ts`, `tests/mesh/gate-defaults.test.ts`.

## 2. Approved item to code map

| # | Approved item | Reuse | New / changed |
|---|---|---|---|
| 1 | One super-host per set; moving the role asks "Make super-host?" | `keeper` roster entry, `keepers()`, `isKeeper()` | Single-holder rule (see Q1 and Q2); `service.ts` `makeSuperHost()` / `turnOffSuperHost()`; `status().superHost` (id or null); confirm view in `DevicesFlow.tsx` + `DevicesViews.tsx` (picture `confirm.png`: names the device holding the role now, that it moves, that the old one stays paired and keeps its copy) |
| 2 | Cog on This device row: Rename + Make super-host; phone cog = Rename only | `makeRenameEntry`; `MeshDevicesUi` | `devices-ui.ts` verbs `renameThis(name)`, `makeSuperHost()`; new `mesh:rename-device`, `mesh:make-super-host`, `mesh:remove-super-host` channels in `backend-contract.ts` and `ipc/mesh.ts`; cog + menu in `DeviceListBody` (`DevicesViews.tsx`); phone decided by `platform` (a phone never gets the item: also refused in `service.ts` when platform is android/ios); words in `mesh-words.ts` |
| 3 | "Super-host" tag at the right of its card, before Remove; same on phone and computer | `alwaysOn` flag in `MeshDeviceRow` | Move text from the grey line into a tag at the right of the card; rename field to `superHost` or keep `alwaysOn` (decide in Phase 1); `DevicesViews.tsx` |
| 4 | Warning box inside the card after 1 h unreachable; clears itself | `waitingForSuperHost`, `device-seen.ts` (`seen.get`), `holding-policy.ts` | Row gets `unreachableMs`/`warn` computed in `devices-ui.ts` from last-seen and online; one-hour constant in `holding-policy.ts` or a new `super-host-policy.ts`; box component in `DevicesViews.tsx` (picture `warn.png`; says our server is holding chats until it is back; absent when our server help is switched off, see Q6) |
| 5 | Awake only while plugged in; laptop on battery sleeps | `awake.ts` pattern, Electron `powerSaveBlocker` | New `main/mesh/super-host-awake.ts`: holds `prevent-app-suspension` while role is on AND on AC power (`powerMonitor` `on-ac`/`on-battery`, `isOnBatteryPower()`); releases on battery or role off |
| 6 | Quiet update at about 3 am, never mid-reply | `update-service.ts`, `awake.ts` reply look (`anyReplyRunning`) | New `main/mesh/super-host-update.ts`: window 3:00 local, installs only when `anyReplyRunning()` is false (re-check each minute until 5 am, then next night); reuses the app's existing download/verify/install path; only when role is on |
| 7 | Close window keeps running with tray icon; starts at login | `buddy-tray.ts` (pattern), `superhost-unit.ts` (Linux user unit), `app.setLoginItemSettings` | New `main/super-host-background.ts`: while role on, `window-all-closed` does not quit; tray (menu: Open YouCoded, Quit); `main.ts` change guarded by one call (line budget); login item on Windows/Mac, autostart file or user unit on Linux |
| 8 | Linux with no password keeper: turning on is refused, with the reason | `superHostKeyGate`, `MeshKeyStoreRefused`, `safeStorageSealer` | Gate runs inside `makeSuperHost()` BEFORE writing anything; a refusal notice in the cog flow (wording via `mesh-words.ts`, shown with `<ErrorState>` style per workspace standard) |
| 9 | Privacy lines + turn-on window: three plain lines, Turn on / Cancel | `confirm.png`/Remove window pattern | Same confirm window as item 1 (first time: no current holder, shows three lines: reads everything, messages away from home pass through our server and are not kept, keeps a full copy) |
| 10 | Off by default; one-device users see nothing | `mesh-state` `inSet` | Cog is shown only when 2+ devices (the row list shows the cog on This device even for rename? see Q4) |
| 11 | Turning on: catch up in the background; row says catching up, then super-host | `status().storage`, replicator progress | New row state `catching-up` in `devices-ui.ts`; see Q7 |
| 12 | Switching off is done on that computer; no button on other devices | `setKeeper(false)` | A "Stop being super-host" item shown only in the This-device cog when this device holds the role (not in the picture list: Q3) |
| 13 | Off keeps it paired and keeps its copy; leaves none | `setKeeper(false)` | No data deleted; only marker withdrawn |
| 14 | Our server's help while unreachable: on, using existing switch | `#fallbackOff`, `holding-policy.ts` | No change |
| 15 | Route 1, monitor once | all of the above | Needs the Pi build (Phase 5) only |
| 16 | Route 2, Remote access over Tailscale | `remote-server.ts` and `REMOTE_*` channels | No change; the app must already be running on the Pi (so it needs the Pi build) |
| 17 | Route 3, `youcoded-superhost setup` over SSH | `superhost-cli.ts`, `superhost-pair.ts`, `superhost-control.ts`, `superhost-unit.ts` | New `setup` command (Phase 3) |
| 18 | Windowless start leaves test-only | `superhost-main.ts`, `boot-hook.ts`, `config.ts` | New non-test switch for the keeper options; see Phase 3 and Q5 |
| 19 | New chats prefer super-host (later) | n/a | NOT built. Leave one seam: `status().superHost` id |
| 20 | Pi (Linux ARM) build (later) | `electron-builder.yml`, `linux-install-kind.ts` | Phase 5 only |

## 3. Questions for the owner, and conflicts found

These need an answer before or during the phase noted. None blocks Phase 1.

- **Q1 (conflict, blocks Phase 2): moving the role.** Today a device can only sign its OWN `keeper` marker, and any number can. "Only one, moved by a confirm on the NEW device" means the old super-host may be asleep or gone and still believes it holds the role. Proposed rule: a new signed entry `super-host {to}` (a roster-level entry like `keeper`), newest wins by signed time then lower id (same tie rule already used for settings), every device honours only the newest; an old holder that sees a newer entry naming someone else stops acting as keeper by itself. The old `keeper` entry kind stays readable for mixed builds. Alternative: a `setting` control entry (see section 6). Recommendation: the roster entry, because the role must work before any chat exists and a `setting` entry is scoped to chats and personal records. Needs Destin's nod only on the visible effect: "if the old super-host was off during the move, it finds out when it next connects and quietly becomes an ordinary device".
- **Q2 (conflict): "Make super-host" is in the This device cog only, but the confirm names the current holder.** Fine on the new device; but if the old holder is unreachable the confirm cannot say it will be told. Proposed words: "The old one stops being the super-host next time it connects." Please approve the words.
- **Q3 (undecided): where "Stop being the super-host" lives.** DECISIONS say "switch it off on that computer" and "turning it off leaves none", but no picture shows the control. Proposed: a second item in the This-device cog menu on the holder ("Stop being super-host"), with the same small confirm. Alternative: the same menu item turns into a toggle. This is a visible item he has not drawn: it needs a picture before building.
- **Q4 (undecided): who sees the cog.** Rename is "new" and works only on This device (deck open item u2, undecided: Rename on any device or only here). Plan assumes only This device. Also: one-device users "see nothing extra": a lone device would still have a cog to rename it. Proposed: cog hidden until a second device is paired.
- **Q5 (conflict, blocks Phase 3): where the secret key lives on a box with no window.** `superhost-key.ts` says the key "arrives on stdin" and a Linux box truthfully declares no secret store, so a real start refuses today. The decision "refuse on Linux with no password keeper" is consistent, but a Pi started over SSH or by systemd has no desktop session, so no keeper (libsecret/KWallet) is unlocked: `youcoded-superhost setup` would refuse on a normal headless Pi. Options: (a) require a keeper and document installing one (gnome-keyring unlocked at login), pros none new, cons hard for a non-developer; (b) key kept in the user's own protected file, cons breaks the "refuse without a password keeper" rule he approved; (c) key derived from a password typed at start, cons nobody is there after a power cut. Design note O28 listed these and it was never decided. The Pi, and route 3, are blocked on this answer; routes 1 and 2 (a desktop session with a keeper) are not.
- **Q6 (undecided): the warning box when our server help is switched off.** Box text promises "our server is holding chats". With the switch off that is false. Proposed: different second line ("devices catch up when two are on together"). Needs his wording.
- **Q7 (undecided): the "catching up" state wording and whether it shows a progress count.** DECISIONS e6 says the row "says it is catching up, then Always on". But the tag is now "Super-host", not "Always on". Proposed: line reads "Catching up", then tag only. Confirm.
- **Q8 (conflict in wording): the grey line "Always on" in DevicesViews.** Old words (`mesh-words.ts` `alwaysOn`, approved earlier as "Always on") must go; the tag replaces them. Confirm the line is removed, not kept next to the tag.
- **Q9 (undecided): SSH setup on a Mac mini or Windows.** Deck c3b says Linux only first. Plan follows that. Windows/Mac get the monitor route only.
- **Q10 (undecided): does `setup` install Tailscale?** Deck u3 says not planned. Plan follows that.
- **Q11 (undecided): the installed app's Linux start path.** The test launcher runs `node superhost-main.js`; the shipped app is an Electron binary (`/opt/YouCoded/youcoded` or an AppImage) with no node on the box. Plan: add a `--super-host <command>` mode to the installed binary and make `setup`, the unit file and the login item call that (`youcoded-superhost` becomes a small shell wrapper installed beside the binary). Visible effect: none, but it decides how the unit file looks. Flagging so he is not surprised that a wrapper script is installed.
- **Q12 (undecided): how a phone-initiated "new chat runs on the super-host" fits.** E-1 e14 ("a phone-started chat runs there and the picker shows it first") was ticked, but DECISIONS section 15 "later direction (not built now)" says new chats prefer it later. The plan builds neither. Confirm "not in this build" covers e14.
- **Q13: 3 am local time.** Super-host's own clock; a box with a wrong clock updates at a wrong hour. The existing clock-wrong notice (S-6) already covers a wrong clock. Confirm no extra handling.

## 4. Phases

Each phase is built and tested on its own and lands behind the Mesh gate (a shipped build with the Mesh off shows and does nothing). Order: screens, backend, CLI/setup, awake/updates/background, Pi.

### Phase 1: Screens in the UI workbench (no backend)

**Build.**
- `renderer/dev/workbench/mesh-mock.ts`: new fake states: this device = computer/phone; second device holds the role; role holder unreachable 30 min / 61 min; catching up; refusal for no password keeper.
- `shared/mesh-devices-types.ts`: `superHost: boolean` per row (replaces or sits beside `alwaysOn`), `unreachableMs: number | null`, `canBeSuperHost: boolean` (per this device), `state` additions; contract only, mocked.
- `DevicesViews.tsx`: cog on This device row, menu (Rename; Make super-host; per Q3 Stop being super-host), rename field, tag on the right before Remove, warning box inside the card, confirm window (first-time three lines variant and move variant), catching-up line, refusal notice. `DevicesFlow.tsx`: views `rename`, `super-confirm`. `mesh-words.ts`: all copy; drop the old "Always on" line (Q8).
- Match the five approved pictures exactly (phone left, computer right) in all themes the deck images cover (light, midnight; add halftone dimension as for the devices deck). Use existing parts only: the app's small menu, the Remove window layout, the callout box used for failure notices.

**Tests.** Extend `tests/mesh-devices-screens.test.tsx` and `tests/mesh-device-menu.test.tsx`: cog menu items by platform (phone: Rename only), tag position, box appears only at or after the one-hour value, box absent before it, confirm text names the current holder. Add shoot screen names for the new states; run `node scripts/shoot/shoot.mjs` and compare with `pictures-self-hosting/*`. Add `screen=` to the new `<Dialog>`s. `verify.sh`.

**Desktop/Android parity.** One renderer serves both; check the phone width (390 px) of the cog menu, the tag and the box. Android shares `mesh-mock` only in the workbench. The Android backend (`BackendService.kt`, headless) must report `canBeSuperHost: false`; plumbed in Phase 2.

**Risks.** Row height grows with the box and the tag: long device names must wrap, not push Remove off. A cog is a new tap target beside Remove (keep 44 px on phone). Mock-only code must not ship (workbench is dev-only: confirm `mock-only.ts` guard).

**User notices.** Nothing yet: workbench only. He sees the screens in the workbench and then the after-walkthrough.

### Phase 2: Backend: one holder, rename, make and stop

**Build.**
- `crypto/roster.ts`: new `super-host` entry (Q1) with a strict reader, newest-wins fold, `RosterDevice.superHost`; old `keeper` entries still read (mixed builds). `service.ts`: `superHostId()`, `makeSuperHost()` (gate check, write entry, start keeper behaviours at runtime), `stopSuperHost()`, `renameThisDevice()`; `keepers()` returns at most one id.
- Runtime switching: today `keeper` is a start option read once (`MeshServiceOptions.keeper`, `boot-hook.ts` 194). It must become a live setting persisted next to `mesh-switch.json` (e.g. `<userData>/mesh/super-host.json`) and read at start, with a method to toggle without restart (starts `KeeperPath`, holds chats, publishes marker). Test-only env gates stay for the old rigs.
- Role rules: never on a phone/iPhone (platform check inside the service, not only the UI); refuses with named reasons `phone`, `no-secret-store`, `no-chat-store`, `not-in-set`.
- `devices-ui.ts` + `ipc/mesh.ts` + `backend-contract.ts`: the three verbs; rows carry `superHost`, `unreachableMs`, `catchingUp`; one-hour constant. Remote-shim parity for the browser view (`remote-shim.ts` channel list) and the preload/Android bridge (`shared/` contract parity test).
- Fold the old moved-away holder: when a newer entry names someone else, `service.ts` drops keeper behaviour and `syncKeeperMarker()` stops re-asserting.
- Replace `alwaysOn` plumbing with `superHost` end to end; keep `holding-policy.ts` as is (it reads `keepers()`, now at most one).

**Tests.** `tests/mesh/`: new `superhost-one-holder.test.ts` using `service-world.ts` (A on, B makes itself holder: A stops; A offline during the move then reconnects; two devices race: newest wins on every device; entry from a removed device is ignored; unknown/malformed entries refused); rename (name clash handling already tested for pairing, add user rename, 120-character limit); refusal tests per named reason; existing `superhost-headless/away/keeps-current/review` and `path-carrier-keeper` tests must pass unchanged; IPC parity test (`ipc` parity guard) for the new channels.

**Parity.** Android runs the same TypeScript backend headless: the verbs exist but `makeSuperHost` returns `phone`; contract test must pass on both bridges. Roster entry is a wire change: older builds must treat the new kind as unknown and keep working (existing "unknown kind kept and relayed" rule; add a test with an older reader).

**Risks.** A wire change in the roster is hard to undo; get Q1 settled first. Two devices that both believe they hold the role for a moment (offline): both keep full copies, which is harmless, but both would answer relay offers, so receipts must be tolerated twice (check `keeper-path.ts` handles two keepers: it was built for several). Our server's holding switch flips only on the newest holder's presence.

**User notices.** On two paired computers: Make super-host works, the tag appears on the right card on every device within seconds; Rename works; a phone offers only Rename. A refused turn-on explains why. Nothing else changes for one-device users. Phone and screens identical.

### Phase 3: Windowless start in the app, CLI and `youcoded-superhost setup`

**Build.**
- `config.ts` / `boot-hook.ts`: split the keeper options out of test mode: honoured when the persisted super-host file (Phase 2) says on, or `--super-host` was passed to the installed binary. The test-only controls (loopback `test-control`, the insecure key file) stay test-only. The local control socket (`superhost-control.ts`) becomes a normal, permission-restricted (0600, owner-only) socket the CLI uses, not test-only.
- `superhost-main.ts` becomes the installed entry (Electron `--super-host start|pair|setup|status|install-unit|uninstall-unit`; Q11), plus a shell wrapper `youcoded-superhost` installed with the Linux packages (`electron-builder.yml` `extraFiles`, like the metainfo file).
- `superhost-cli.ts`: new `setup`: (1) refuse early if the key gate fails (Q5), (2) start the windowless instance if not running (or use the running one), (3) run `pairWithoutScreen` with the same prompts, the code shown on the phone (Add a device) and the matching number, (4) when paired, call `makeSuperHost` over the socket, (5) enable start at login (`installUnit` plus `systemctl --user enable --now` and `loginctl enable-linger` hint, the one place the CLI is allowed to run `systemctl`, because the person asked for setup), (6) print a short success line and what to do on failure. Idempotent: running again on a set-up box says so.
- Exit codes: keep 3 = refused on purpose (no retry loop in the unit).
- `superhost-unit.ts`: unit calls the installed binary; remove the `node` path dependency; keep `RestartPreventExitStatus=3`.

**Tests.** `tests/mesh/superhost-headless.test.ts` additions: setup happy path with fake IO and fake systemd runner; wrong code three times; approval timeout; box already in a set; key gate refusal prints reason and creates nothing; idempotent rerun; socket permissions; pair prompt never echoes the code; unit text escaping (already tested) still passes with the new binary path. Real-machine run on Destin's CachyOS desktop (headless instance with its own profile and `--profile`, never his live app) pairing with the dev phone/app, then reboot test for start-at-login.

**Parity.** Linux only for `setup` (Q9). The Make super-host button and the Mesh itself work the same on Windows/Mac. Android never runs these commands. Windows/Mac login item is Phase 4.

**Risks.** The key (Q5) is the largest open risk: on a Pi over SSH without a keeper, setup refuses. A control socket that any local user could write would let that user add devices, so owner-only permission and a token check are required. `loginctl enable-linger` changes system state: print and ask in the CLI, do not do it silently. Running setup while the full desktop app is already running with the same data folder would corrupt it: use a separate `youcoded-superhost` data folder (as `superHostPaths` does) and refuse when the desktop app's folder is chosen.

**User notices.** Someone with SSH and a Linux box types one command, types a code from their phone, approves a number on the phone, and the box is a super-host that survives reboots. Nobody else sees any change. A person in the normal app sees no new screen.

### Phase 4: Stay awake, background, tray, login, quiet updates

**Build.** `super-host-awake.ts` (plugged-in rule, item 5), `super-host-background.ts` (keep running on window close with a tray icon, tray menu Open / Quit; start at login on Windows `app.setLoginItemSettings`, Mac login item, Linux autostart/unit; `main.ts` single guarded call for `window-all-closed`), `super-host-update.ts` (3 am, no reply running, reuses `update-service.ts`; installs and relaunches in the background; the relaunch comes back up headless when no window was open). Turn on/off wires all three.

**Tests.** Pure-state tests like `awake.test.ts`: plugged-in hold, battery release, role off release, reply-running blocks update, clock window (3:00 local, daylight-saving day, machine asleep at 3 am and wakes at 3:40: runs then), no update during the 2 h reply cap. Quit semantics test: window close with role on does not call `app.quit()`; tray Quit does the normal teardown. Real run on a laptop: plug and unplug.

**Parity.** Electron only; Android stays as today (battery exemption exists). Tray on Linux needs StatusNotifier (the buddy tray already handles Linux, `bounds()` null); a Linux desktop with no tray host would leave a running app with no visible icon: fall back to not hiding (quit as today) and say so.

**Risks.** "Closing the window keeps it running" silently changes what close means on that computer only: the first time, show a one-line notice ("YouCoded keeps running in the background; quit from the tray icon"). Quiet update can fail and leave an old version: it must report through the existing update status, never loop. A login item/autostart on a computer where the person later switches it off must be removed when the role is turned off. Keep-awake on a desktop that is plugged in but the person wants screen off: only system sleep is blocked (`prevent-app-suspension`), never the display.

**User notices.** On the super-host: closing the window leaves a tray icon; the computer does not fall asleep while plugged in; around 3 am it may restart on a new version; after login it comes back by itself. On other devices: no change.

### Phase 5 (later, after release): Raspberry Pi (Linux ARM) build

**Build.** `electron-builder.yml` arm64 Linux targets (deb and AppImage), CI job on an arm64 runner, `linux-install-kind.ts` and `update-service.ts` asset selection for arm64, Office conversion disabled on arm64 (no converter exists), native modules rebuilt for arm64, a Pi 5 test run. Route 1 and 2 then work; route 3 works with Q5 settled.

**Tests.** Real Raspberry Pi 5 (Destin owns one): install, first run with monitor, route 3, reboot, 3 am update, Tailscale route 2. CI smoke test of the arm64 package.

**Parity.** Linux only. Windows/Mac/Android unaffected.

**Risks.** Native module and PTY builds for arm64; no secret service by default on Raspberry Pi OS Lite (Q5); an SD card dying: the role keeps the only full copy of "recent" phone chats? No: computers keep everything, so a Pi failure loses nothing beyond what the other devices hold.

**User notices.** A new download for the Pi; the same app and the same screens.

## 5. Order, size and testing cadence

Phase 1 before any backend (approved UI first). Phase 2 needs Q1 answered. Phase 3 needs Q5 and Q11. Phase 4 can run in parallel with Phase 3 after Phase 2. Each phase ends with `bash scripts/verify.sh`, the matching existing mesh suites, and a before/after deck row per request. Android: JVM tests (`./gradlew test -x bundleWebUi ...`) after Phase 2's contract change, if the SDK is present.

## 6. Dependencies on in-flight mesh work

- **One-writer chat moves** (`docs/active/plans/2026-12-16-mesh-one-writer.md`; phases A-C built, D (races, restarts, simulation) remains). The super-host is a chat host like any device, and a new-chat preference is NOT built here, so no new host selection is added. Dependencies: (a) Phase 2's "old holder stops being keeper" must not interrupt a sealed handover: a role move does not move chats, and a chat the old holder still holds stays there. (b) A super-host that updates or restarts at 3 am during Phase 4 must go through the same "no reply running" and held-sends rules the one-writer plan uses (seal before exit). Do not land Phase 4's nightly restart before one-writer Phase D passes. (c) No new screens or sentences from one-writer: no overlap with this plan.
- **Settings and records sync** (`control/settings.ts` `SETTING_FIELDS`, scopes `chat`, `tag-def`, `project`; entries kind `setting` already exists in `control/entries.ts`; personal records log under reserved `rec:<kind>:<id>` keys). This plan does NOT put the role in it (Q1: the role is a device statement, not a chat or record). If the owner prefers it there: a new scope and field would be added to the closed list, with merge `newest`. Other touch: the "our server's help" switch (`#fallbackOff`) is currently per device; if settings sync later moves it to a shared setting, the warning box text (Q6) reads it from there. The device Rename is a roster entry, not a record; keep it out of the records log.
- **Mesh release gate.** The whole feature is invisible while the Mesh switch is off (`config.ts`); the shipped-build rule (no test mode) must still hold after Phase 3 (guard test in `tests/mesh/gate-defaults.test.ts` extended: with the Mesh on, no test-only door opens in a shipped build).

## 7. Checks (from the deck, all on except the stranger test)

Fresh code review of the final change; every approved row traced to what was built (table in section 2 is the starting list); a fresh grader compares built screens with the five approved pictures; the done gate (`review-cards.py walkthrough-check`) before the after-walkthrough; the context-free stranger test is skipped unless he switches it on.
