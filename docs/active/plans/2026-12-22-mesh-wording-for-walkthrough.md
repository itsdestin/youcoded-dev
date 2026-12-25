---
status: active
---
# New or changed words and behaviour to show Destin (after-build walkthrough, #64)
Collected as built; nothing here is approved until it is on the walkthrough.

## From before 2026-12-22
- "This chat moved to another device, so it can't take messages here." + Open chat
- "Can't tell if your message was sent. Check the chat before sending it again."; the not-sent sentence now stays
- "This device couldn't start this chat." / "Couldn't start this chat on this device." / "Couldn't bring the chat here."
- "Couldn't show the chat on the other device (open it from the Resume list)."
- "This conversation is not ready to send yet. Your message is still here." (new case)
- "Claude Code is not installed" + Install (new place)
- A leftover tab closes with no prompt; Rename window; "Catching up"; tray text; Resume's Skip switch shows the chat's own mode;
  a stopped message goes back to the box or stays "Paused"; phone channel `session:resume-mode`

## Super-host setup (terminal)
- All lines in `desktop/src/main/headless/superhost-*.ts`; asks before taking the role; waits up to 15 minutes for a slow start

## Move rebuild
- Proposed: "A message in this chat was never confirmed. Check or dismiss it, then move the chat." (today it reuses "still waiting to be sent")
- "That device did not answer" for a device that is on but silent
- Mode, model, effort and Fast don't respond during a move (no message yet: is that enough?)
- A resume just after launch can wait up to 10 s; a stale Resume or Try again opens the chat as a view

## Projects, Personal folder, tags
- The Personal folder keeps travelling between devices; hidden files in it (except `.gitignore`) don't, nor a top-level file named like an app folder
- Add/import project windows say "Sync is currently turned off..." to a Mesh user without GitHub: wrong for them, needs new words
- A project synced through GitHub continues by itself; a renamed repository still shows as two projects
- A chat can't bring its project when an unrelated folder is already in that place ("Is this the same project?" is decided but not built)
- A note cleared while the Mesh was off comes back

## Removed devices
- Its chats keep names and history and open on devices added later; a split with it shows both copies instead of "checking"
- No limit of 4 additions and 8 removals per device
- A project update that would leave under 1 GB free waits (not yet shown on any screen, being checked)
- "Not enough room": during ordinary syncing no screen shows it yet (needs a place and words); a first project copy now says it's out of space
- Files whose names Windows can't write are left out on that computer (needs a place and words)

## Release order
- The relay (wecoded-marketplace c9a2593: no lifetime limit on adding devices) must be live BEFORE the app that relies on it, or pairing fails after one device has added four

## Super-host screen
- "Catching up" (approved earlier) can't appear any more, because nothing sets it since every device keeps every chat: remove the words or give it a real meaning

## Added 2026-12-22 (evening): pairing now needs a yes on both devices

- The new device shows the number and asks its own person too, on every pairing. The look follows Q-13 on the deck.
- "Combine your devices?" shows the number as well.
- The device that is adding keeps showing the number while it waits.
- Super-host setup in a terminal (placeholder words): "Did the other device show 47 29? Type yes:" and "Cancelled."
- Test builds from before and after this change cannot pair with each other.
- Folders of a person's own called Leases, Devices, Tags, Handoffs or Conversations now sync and back up (told to Destin in chat).

## Added 2026-12-22 (night): from catching up with the cleaned-up app, and joining two groups

- Asking to Clear a chat twice: the main app's way is kept (the second is refused with "Clear is already running"; if a Clear can't be confirmed, later messages send normally). The Mesh branch used to join the two, and pause later messages until you decided.
- Pairing two groups: the other devices follow by themselves. Messages still to draw: devices that joined; devices that will also be removed; pair again (left out, or silent for more than 90 days); devices a removed one had invited.
- New device's number screen reads "Check that the other device shows this number."
- "Continue here" on a device that was offline beats newer work elsewhere: being rethought; a question for Destin if a safe rule exists.

## Changes from master's cleanup, to list in the after-build walkthrough
- A second /clear while one runs is refused with "Clear is already running" (it used to join the first).
- After an unconfirmed /clear, later messages send normally (they used to stay paused).
- Unsent words carried to a moved chat are added to the box (they used to replace what was in it).
- Chats opened without project files also get the notify tool.

## Still to draw
- A watched chat's model list shows this device's models and favourites; picking one the other device lacks says "does not have that model". Decide what a watcher sees, and what "Manage models" does there.

## Privacy page: must change before release (his words needed)
- `docs/privacy.html:162` says Antigravity chats "stay on the computer where you had them, and neither the chats nor their names sync." Untrue once they sync between paired devices.
- `docs/privacy.html:60` ("YouCoded's servers never see it") needs wording for the Mesh relay, for every kind of chat.

## To point out in the walkthrough
- "(Not Available)" (approved on the talk-only-offer deck, B-1 and C-1) also shows with the Mesh off, replacing "Project folder not on this device" on the Resume card and in the floating buddy's Resume list.
- "Restore from backup" is hidden while the Mesh is off.
- Switching branches in a synced project that is also a git repository changes the files on the other devices too (files the branch lacks go to their trash).
- The older GitHub sync now also uploads a person's own folder called "Leases" (it used to be skipped by mistake).
- Attached files (any kind, up to 25 MB each) are copied to the person's other devices with the chat.
- Phone file screen: the X is now alone at the top right for every file, with the file's buttons in a row under the name (was one row). The conversation preview and the context editor share this.
- Words used only when a device's name or the free space isn't known, not yet approved: "Waiting", "This carries on by itself.", "Not enough room."
- Text in popups now takes the theme's colour everywhere (golden-sunbreak was unreadable; dark and midnight change slightly).
- Android app: Download button; messages "Saving <name> to this device…", "Saved to Downloads/<name>", "Couldn't download <name>."
- A big file that a second drive refuses for good (for example over 4 GB on an older stick format) shows "Waiting" and "This carries on by itself.", which is not true then: ask for a better sentence in the wording pass.

## New words waiting for Destin (next deck round)
- Moves: "<Device> couldn't start this chat." (on the device that asked); missing: the program on this computer won't stop (generic error now; suggestion "Couldn't stop the chat on this computer.").
- Super-host, on its own screen and seen from other devices: drawings in images-last-open/superhost-*.png; "already on <device>"; "<Device> won't start the super-host again after a restart."; command texts listed in 2026-12-23-mesh-super-host-as-built.md.
- Past chat on a phone that hasn't arrived: drawings images-last-open/past-chat-*.png.
- Mac network prompt (not added): "YouCoded uses your network to connect your own devices to each other directly."
- Defaults told to Destin in chat Dec 23: second device with a taken name becomes "name 2"; the network window appears only once there is a second device; an app super-host's key moves to an owner-only file on Linux; a screenless super-host copies a project whose name is taken as "<name> 2".

## Antigravity chats between devices

What a person gets:
- Move and Continue here, as for other chats. The receiving computer needs Antigravity installed, signed in, its notice accepted, and the project (no "Continue without project files": Antigravity can't work without them).
- Google's own memory of the chat stays behind. The new computer's Antigravity is told our saved copy: the first request and the newest 200,000 characters (about 70 pages, was about 20). Not the contents of files it read or command output.
- "Resume conversation" on a second version works the same way.
- A phone reads and watches these chats; it is never offered Move, Continue here or Resume conversation for them.

Draft words:
- "Antigravity is not installed" + "Install Antigravity" (or "Open install page") on the computer that lacks it
- "Antigravity is not signed in" + "Sign in with Google" on the computer that lacks it
- "Start a new Antigravity chat here/there once, to accept its notice."

Privacy page (changed, needs his yes): "Antigravity chats are the exception: GitHub sync never takes them, neither the chats nor their names."

Seven things only he can check, with two computers signed in to Antigravity, in a test copy of the app:
1. On computer A, start an Antigravity chat in a shared project. Tell it a made-up code word and have it read a file.
2. Move it to B. Ask for the code word, then ask it to edit that file. The edit should land in B's copy of the project.
3. Add a second code word on B, move back to A, and ask for both.
4. Turn A off and use "Continue here" on B.
5. Sign Antigravity out on B and try to move there: it should refuse with the reason, and the chat stays on A.
6. Move a long chat and watch how much of the Antigravity plan limit it uses (not measured).
7. Start a long-running command in a chat, then move it: the command should stop on the old computer (unproven).

## Added Dec 23, from the two-computer run (for the next deck round)

- **A project that keeps failing to save on this computer shows nothing** (only the log). Needs a visible state and words on the project's row; Destin writes or approves them.
- **Delete this version:** the approved window says "It will be deleted from all of your devices." Not reached: GitHub backup history of the older sync, Google's own memory of an Antigravity chat on that computer, a chat file with a part the app can't read. Ask whether the words change.
- **A deleted version that comes back** because newer words were written in it on another device: nothing says why. Same for a tab that closes because its version was deleted.
- **Unsent message on the computer that continued the chat** says "Queued" with "Interrupt and Send Now" though it never sends by itself (Q-59 on the present deck).
- **A chat that couldn't start on the other computer:** the sender's tab stays readable but is not live until Try again there.
- **Move to a device that lacks the chat's model** is refused with the existing sentence; no model choice from there.
- **To ask (ordinary chats, an older fault):** a message shown "Unconfirmed" that Check Delivery later finds did arrive leaves the messages behind it stopped; Dismiss lets them go. Should they go by themselves after a confirmed delivery too? (claude-queue.ts confirm() versus dismiss())
- **No longer true, needs his words:** "files over 50 MB … stay on the other device" (words:239, 295); "are not kept" on the super-host screen with cloud caching on (words:92); privacy page "never see it" (privacy.html:60). See wording-audit.md, D.

## Added 2026-12-24 (for the wording round; nothing changed yet)

| Where | Words today | What is wrong |
|---|---|---|
| Remove project box, plain folder; also a synced folder outside YouCoded Projects | "The folder and its files stay where they are. Add it back any time with Add a project." | Does not say that syncing stops on this device, or that other devices still list it |
| Add a project, when device sync holds or once held the folder or name | "Unable to add this project." | Gives no reason and no way out |
| Copying a project, when the other device stopped or removed it (DRAFT sentence) | "The other device will not share this project's location, so it cannot be copied. Nothing was copied." | Not the true reason in that case |
| Stop syncing confirmation | "You can't undo this here." | Untrue if a stopped project may be switched on again (Destin's decision open) |
| Devices row of a device with a newer app | "Update YouCoded to keep using this chat." | "this chat" reads oddly on a device row |
| A project whose copy is gone on another device | none | No approved sentence is true; proposal needed, with the approved "Sync problem" mark |
| A file whose name Windows can't use | none: the file is silently missing on Windows | Proposal needed |
| "Is this the same project?" | Names the project and the other device only | Does not say WHICH folder on this device it found, so an old copy can't be told from the right one |
| Large file being replaced after a broken connection | none, for up to about 45 seconds | The older file shows with nothing saying a newer one is coming; maybe no words needed |
| A moved chat that starts although some of its attached files never came | none, only a log line | Nobody is told which files are missing. Nearest approved: "That file isn't on this device." (one tapped file) |
| Resume pressed on a chat another device has, from a phone or browser on Remote access (a chat reference card, its preview, or a list opened before the chat moved) | none | The Resume list opens without that chat, or nothing visible happens at all, and nothing says why. Code: openWhereItRuns in mesh/resume-elsewhere.ts |
| Remove project window, project already stopped, or no other device | "stops syncing" / "Remove from all devices" | Untrue or without effect in those two cases |

## Added 2026-12-25

- **DRAFT, new sentence:** "Unable to turn on sync." with Try again, in the Enable sync window when turning a stopped project back on fails. The window's own Enable sync button is hidden while it shows.
- **Approved words in a new place:** a project waiting for a device that is off shows the chip "Waiting"; opened, it says "<device> is off. This carries on by itself when it is back on." with Stop syncing. In the New chat project list, its dot reads "Waiting for <device>".
- **DRAFT, other device's name:** "Not enough room. <free> free on <device>." when a chat is moved to a device without room. On the full device itself the approved line "Not enough room. <free> free on this device." is reused.
- **DRAFT, half of the approved pairing-code sentence used alone:** "This device is offline right now." when the system itself reports no network: bar above the message box, popup title, inside a waiting project's box, above the device lists, and when something that needs another device is pressed.
- **DRAFT:** "Not sent. This device is offline right now." and, when YouCoded's server can't be reached, "Not sent."
- **Approved words in a new place:** "Waiting" on that bar and in the project list when YouCoded's server can't be reached; "This chat runs on <device>." as a popup title when nothing else is known.
- **No words yet:** devices that can't be picked because YouCoded's server can't be reached are grey without a reason.
