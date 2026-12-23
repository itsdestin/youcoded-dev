---
status: active
---
# Super-host, as built (#64)

Code: app repo, `scratch/64-superhost-live` up to `307e2a94e` (which includes `scratch/64-integrate` at `d50a3dda4`). Paths are Linux defaults under `desktop/src/main/`.
A super-host is one always-on computer per device set. It keeps every chat and copies every shared project.

## How each way starts

| Way | Starts | Data folder | Device key |
|---|---|---|---|
| Typed: `YouCoded.AppImage --super-host setup` (no screen needed) | At boot, unit `youcoded-superhost.service`, on its own AppImage copy, which updates itself | `~/.local/share/youcoded-superhost` | `mesh/super-host.key` (owner-only file); the windowless run cannot open the desktop password keeper |
| App: "Make super-host" on Linux, someone signed in | At sign-in (`~/.config/autostart/youcoded-super-host.desktop`), tray icon | `~/.config/youcoded` | Same kind of file; moved out of the password keeper when the role is turned on |
| App, after a restart, nobody signed in | Unit `youcoded-superhost-app.service` runs the windowless copy on the app's data (`mesh/boot-service.ts`) | the app's | the app's file |
| App on Windows or Mac | At sign-in only | the app's | OS keeper |

Both Linux ways need "running while signed out" (linger). A super-host turns it on, notes that it did
(`~/.config/youcoded-superhost-linger`), and turns it off again only if it did (`headless/superhost-linger.ts`).

All ways read the same `~/.claude`, `~/.youcoded` and `~/YouCoded`. Devices (the Mesh) is off by default in a release
build; `mesh-switch.json` in the data folder turns it on, and the typed setup writes it only in its own folder.

## Never two at once

- The app stops the app unit and holds the data folder's lock (`<data folder>/superhost`) before its Mesh starts.
  A unit started meanwhile finds the lock, exits and retries.
- The app unit is enabled, never started by the app, so quitting the app quits.
- With the typed unit enabled for the account, the app leaves its own Mesh off and removes its app unit.
  The app shows no explanation for this.

## What stops it

| Action | Effect |
|---|---|
| `--super-host stop` | Gives the role up, disables the unit, gives linger back |
| "Stop" in the app | Removes the app unit and its unpacked copy, gives linger back; the key returns to the keeper at the next start |
| Quit the app | Nothing runs until the next sign-in or restart |
| Sign out without restarting | Off until the next sign-in or restart |
| Role moved to another computer | No longer the super-host; a typed unit keeps running as an ordinary device |

## What it does

- **Projects** (`mesh/super-host-projects.ts`): asks each device that is on for its shared projects (answered to the
  super-host only) and copies what it lacks with the "copy this project" job: one at a time, room checked first,
  continues after a restart. A folder already there is never touched or joined:
  - super-host made in the app: the project waits and the app asks on that computer's screen;
  - typed super-host (nobody to ask): the project is copied beside it as "name 2", then 3. It therefore waits only
    for room. A plain file at the project's path, or a path inside another synced project, still waits.
  - Copying starts only after the sweep that finishes interrupted copies, so a restart does not make another. A typed
    super-host set up afresh over folders that are already there (a wiped data folder, or the same computer's app was
    super-host before) copies each project again beside the old folder, using that much more disk.
- **Try again** on a refused start after a restart: asking the super-host to be super-host again retries it.
- **Status** (set-wide setting `superHostStatus`): waiting projects with reason and source device, and "will not come
  back after a restart", reach every device as `superHostWaiting` / `superHostRestartRefused`. Read-only: another
  device cannot yet answer "same project" for the super-host.
- **Names:** a joining device whose name is listed is saved as "name 2", then 3, also when two groups join. Nothing is
  renamed later. Re-pairing a reinstalled computer whose old entry is still listed therefore gives "name 2".

## What was tested

Fresh Linux virtual machine (2 processors, 3.5 GB), test relay, a laptop test copy as the other device, build of
`d8e9996c2`:

| Case | Result |
|---|---|
| Role on in the app: unit enabled, key moved to the file | Pass |
| Shared project copied by the super-host on its own | Pass |
| Restart, nobody signs in: chat line and file edit arrive | Pass |
| Sign in and open the app: windowless copy stops, chats still arrive | Pass |
| Windowless copy started while the app is open | Refused, pass |
| Quit the app: nothing left running | Pass |
| Role off: unit removed, key back in the keeper | Pass |
| Typed setup, then the app opened: app's Mesh off, typed one keeps syncing | Pass |
| Typed super-host meets an existing project folder: left alone, named in `status` | Pass (before "name 2") |

Automated tests only (not run on a machine): linger given back, the status reaching other devices, numbered names,
removal of the unpacked copy, the changed terminal sentences, the typed super-host's "name 2" copy (including a stop as
the copy starts) and the retry.

Not tested: real hardware, a `.deb` or `.rpm` install, Windows, Mac, and the whole `tests/mesh` folder in one run.
