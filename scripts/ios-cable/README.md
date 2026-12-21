# iPhone cable tools (our copy only)

Drive the **cable copy** of the iPhone app on the plugged-in test iPhone from this laptop: install a fresh build,
take pictures, run JavaScript in the app's page, tap through screens. Built for card #89; Destin (2026-12-11):
"we should still retain those tools for our own use … most future development/updates/etc will be built
autonomously this way". The public App Store copy has none of this (`YOUCODED_IOS_TOOLS` unset → `PUBLIC_COPY`).

## Pieces

| File | Does |
|---|---|
| `ship.sh [run-id]` | Waits for the GitHub "iPhone cable copy" build, unlocks it, installs it, opens the app (~7-8 min) |
| `ask.sh '<json>' [name]` | One request to the app; prints the answer, saves `name.png` and a `name-s.png` thumbnail |
| `step.sh <js> [name]` | Runs JS on the page, then a picture |
| `click.sh "<label>" name` | Taps the first visible control whose label starts with the text, then a picture |
| `batch.sh plan sheet` | Taps through a plan (`label|name` lines, `@close`, `@reload`) and builds contact sheets |
| `realshot.sh file.png` | A true screen capture (shows blur), taken only after YouCoded answers, so never of another app |
| `controls.js` | Lists the controls actually visible and on top |
| `common.sh` | Settings: `CABLE_DIR` (default `~/.cache/youcoded-ios-cable`), `PMD3` |

Every script that waits must run in the background (`run_in_background`), never as a foreground `sleep`.

## How a build reaches the phone

`ship.sh` asks GitHub to run `.github/workflows/ios-cable.yml` on the app worktree's pushed branch, unless that commit
already has a build (the `ios-test-builds` environment, which allows work branches and holds a Developer key that cannot publish; the test phone's ID is its
`IOS_TEST_DEVICE_UDID` secret, never a variable: GitHub prints variables in the public log). The `.ipa` comes back encrypted; `ship.sh` unlocks it with
`~/.config/youcoded-dev/ios-cable.key` (private, mode 600). Build number = 100000 + run number (About shows it).

## How the app answers

The cable copy polls `Documents/Logs/dev-request.json` every 2 s **only while it is on screen**
(`ios/YouCoded/DevCable.swift`) and answers in `dev-done.json`, `dev-result.txt` and `dev-screen.png`.
Anything that sends the app to the background (a link opening the browser, the usage chip, an Apple pop-up)
stops the answers; bring it back with `$PMD3 developer dvt launch --kill-existing com.youcoded.app`
(the app takes ~25 s to boot). `evaluateJavaScript` cannot return a Promise.

## Setup on a new machine

`python3 -m venv ~/.local/share/youcoded-dev/pmd3 && ~/.local/share/youcoded-dev/pmd3/bin/pip install pymobiledevice3`;
`afcclient` and `usbmuxd` from the system (libimobiledevice). The phone needs Developer Mode on and this laptop trusted.

## Safety

- Commands that read phone files name **one exact file**. Never list or copy a whole folder: a sweep once printed
  the phone's Claude sign-in tokens into a conversation.
- Never print `ios-cable.key`, `.credentials.json` or the phone's hardware ID.
- Sending a message to Claude on the phone spends the owner's Claude plan: say so before doing it.
