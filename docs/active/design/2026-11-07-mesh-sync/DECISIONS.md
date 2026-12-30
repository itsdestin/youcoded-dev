---
status: active
---
# Mesh: what Destin has decided

Only what is true now. A part can be handed to one builder by itself. Where this file and any older doc or code differ, this file wins.

**Marks:** **[his words]** he typed it. **[picked]** he chose an option, answered yes/Holds, or said ok to a proposal. **[ticked]** he ticked a row in a list.
**Sources:** `deck#id, date` (`q5` = deck `mesh-sync.questions-5`; other names drop `mesh-sync.`; `simplify` is one deck over many rounds). `chat` = his message. Dates are 2026: a deck's submit day, or his local day for chat.
Lists headed **Not his decision, our default** are agent choices. Change them freely; never cite them as his.

## Goal and bar
- Your own devices act as one YouCoded; it feels like claude.ai with your devices as the server, nothing in the middle needed or trusted. **[picked]** q14#U-1, 11-14
- For every user and every mix of devices; his devices are only test cases. **[picked]** q2#S-1, 11-08
- The chat looks and types the same on every device. **[his words]** "i should barely even be able to tell if the conversation is running on this device or another." q1#Q-4, 11-07
- Done means: never lose a message, pick up anywhere, watch a reply live, the phone works with computers off. **[picked]** q1#Q-1, 11-07
- Simplest and most robust: prevent failures, do not patch around them. **[his words]** "simplify this branch and try to reduce the number of error cases we're working around by instead solidifying our underlying architecture" (chat, 12-25)
- One release for everyone, not staged. **[his words]** "this should not be staged or phased." (chat, 11-13)
- The Mesh stays apart from the main app until release. **[picked]** "Apart until release" agent-workflow#Q-merge, 12-25
- The release waits for the super-host. **[picked]** q14#Q-3, 11-14
- Release only when tested somewhere real on each system. **[picked]** q15#S-2, 11-15
- Test machines: Z13 (CachyOS), desktop (Linux), phone "in theory". **[his words]** q14#Q-7, 11-14. Sleep tests on the desktop. **[picked]** q15#S-1, 11-15
- No paid outside security check; Claude Opus and Gemini Neon each review independently. **[his words]** "we don't really have the funding for that." simplify#Q-8, 12-22
- Check against published standards and attack-test it (intercepting messages, injecting instructions). **[his words]** q14#U-17, 11-14
- Invisible machinery is built without waiting; every screen and sentence comes to him as pictures first; if something he decided can't work, stop and ask. **[picked]** q14#U-20, U-21, 11-14
- His own words are used exactly; only he shortens them. **[his words]** "if we need to shorten it, i want to do it." simplify#Q-25, 12-22
- Build from parts and patterns the app already has; no new styling. **[his words]** "we have clear precedents for how to do this" design-chats-2#S-2, 12-07
- Don't ask what is already decided. **[picked]** (chat, 12-06)

## Pairing, joining, removing
- No account. A device joins only by pairing with one already paired: scan a QR code or type a short code. **[picked]** q14#U-5, q12#Q-10, 11
- Typed code is 19 characters, letters and digits. **[picked]** q15#P-1, P-14, 11-15
- Both screens show a matching number; the joining device confirms it too. **[picked]** q15#P-2, 11-15; **[ticked]** simplify#L-1, 12-22
- A device is recognised by its key-made number, not the machine id. **[picked]** q15#P-11, 11-15
- Linux with no password safe: refuse to turn on and explain. **[picked]** q15#P-3, 11-15
- No fingerprint, PIN or password step to add, join or remove. **[his words]** "idk i still feel like this is too complicated", then, to dropping it, "okay that seems fine" (chat, 12-06); **[picked]** review-devices#R-5, R-8, 12-07
- Every paired device is fully trusted, including typing into chats that run commands; settings and (i) pages must explain the risk. **[his words]** "adequeately explain risks" q14#U-11, 11-14
- Pairing two groups joins every device of both. **[his words]** "pairing two sets of devices should pair all devices in both sets. it shouldn't lose devices randomly." simplify#Q-3, 12-22
- A device that follows a join does so by itself and shows a window with the names. **[picked]** simplify#Q-14, 12-22
- When both sides hold chats/projects: combine everything or cancel; both sides confirm; no data loss or duplicates. **[picked]** q11#Q-1, q15#P-12, 11
- Skip the combine screen when both are empty. **[ticked]** walkthrough-1, 12-13
- The counts screen still follows the number (the code-showing device presses yes twice). **[ticked]** simplify#L-2, 12-22
- Same project name on both: ask "Is this the same project?" **[picked]** q11#Q-2, 11-12
- Obvious differences in chat copies are settled quietly; only real ones listed, once. **[picked]** q12#Q-15, 11-13
- No "show the code on your other device" message. **[ticked]** simplify#L-2, 12-22
- The pairing code renews by itself; no "new code" button or screen. **[his words]** review-devices#R-3, 12-07
- Pairing screen: one device per line, the same window on the waiting screen with only the button changing. **[picked]** simplify#Q-13, Q-64, 12-23
- Removing a device frees its chats. **[picked]** q4#Q-9, 11-10
- A removed device is gone for good. **[picked]** "Gone for good" simplify#Q-12, 12-22
- Removing is one short popup that says its chats move. **[picked]** design-devices#C-7, 12-06; review-devices#R-8, 12-07
- Devices it added are listed, NOT ticked, with why you might remove them (lost or stolen). **[his words]** "i think we should default to not ticking them." design-devices#C-8, 12-06
- A removed device's unsent things are lost unless paired again; the window says so. **[picked]** q15#P-13, 11-15; **[ticked]** simplify#L-17, 12-23
- A stolen device counts as yours until removed. **[ticked]** simplify#L-2, 12-22
- Offer once to remove a device unseen for 30 days, as a popup. **[picked]** q7#Q-4, design-devices#C-9, review-devices#R-10, 11–12
- Other devices get an added/removed notice until Dismiss; a removed device says so, then "Not paired yet". **[picked]** review-devices#R-13, R-14, 12-07
- Away more than 90 days: that device must pair again; its chats and projects stay. **[his words]** (wording below) simplify#L-2, 12-22; Q-24 **[picked]**
- After key loss: a red box in the "This phone" spot with Pair again inside at the bottom, plus a popup on opening the app; the other devices' dots are red with his line. **[his words]** design-2#S-2, 12-13

Not his decision, our default:
- If two devices remove each other while apart, both are removed (it was in the "Gone for good" option's downsides, not asked alone).

## Devices page and super-host
**Devices page**
- "Devices" is its own row in Settings under Backup & sync, plain rows, this device first. **[picked]** design-devices#D-1, C-1; review-devices#R-1, R-2
- Say "paired devices"; the join button looks like a real button. **[his words]** review-devices#R-2, 12-07
- Every switch sits below the device lists. **[his words]** "these toggle should all be below the lists of devices" simplify#L-17, 12-23
- Add a device shows code and QR together; joining opens the camera with a link to type instead. **[picked]** design-devices#C-2, C-3, 12-06
- Phone says "This phone". **[his words]** built-screens#C-2p, 12-09
- Status words: "Connected", "Direct local connection", "Connected via YouCoded mesh relay". **[his words]** design-2#S-4, 12-13
- Direct home-wifi syncing is in the first release, with a switch. **[picked]** simplify#Q-7, 12-22
- A small window of ours comes before the Windows/Mac network prompt. **[picked]** design-2#S-5, 12-13
- Wrong clock: a notice that stays and a box at the top of Devices. **[his words]** "a+b" design-2#S-6, 12-13

**Super-host**
- The name on screen is "super-host". **[his words]** self-hosting#Q-4, 12-18
- A full YouCoded at home that holds everything and can read it; the normal app with a switch, not a separate program. **[his words]** "i expect the raspberry pi version to be basically the full youcoded app with the switch" self-hosting#Q-1, 12-18
- Only one. A second one takes the role after a confirm that names the current holder. **[his words]** "no reason to have multiple always-on once you have the first already." self-hosting#Q-4; **[ticked]** #E-1, 12-18
- Off until switched on. **[ticked]** self-hosting#E-1, W-4, 12-18
- Switching on shows a small window: it can read everything; away from home messages pass through our server; then Turn on or Cancel. **[picked]** self-hosting#Q-5, S-2, 12-18; "and are not kept" is dropped **[ticked]** simplify#L-18, 12-23
- Stays awake while plugged in; a laptop on battery sleeps. **[picked]** self-hosting#Q-3, 12-18
- Keeps running with nobody logged in. **[his words]** "i think keeping the super-host running is fine" (chat, 12-19)
- Closing the window keeps it running with a small icon; starts at login; catches up in the background first; warnings clear by themselves. **[ticked]** self-hosting#E-1, 12-18
- Updates itself at night (3 am its own time), never mid-reply. **[picked]** self-hosting#Q-6; **[ticked]** #W-4
- Switched off only on that computer; Remove locks a device out; no button on other devices. Off keeps it paired with its copy. **[picked]** self-hosting#Q-7; **[ticked]** #E-1
- Our server stands in only while it is down, with a switch to turn that off. **[picked]** q12#Q-13, 11-13; **[ticked]** self-hosting#L-1
- First release reaches it away from home through our server only. **[picked]** self-hosting#Q-8, 12-18
- Its row has a "super-host" tag at the right of the card. **[his words]** self-hosting#S-4, 12-18
- Unreachable for an hour: a warning box inside its own card. **[his words]** self-hosting#S-5; **[picked]** round 2 #S-5, 12-18
- A settings cog on the "This device" row: Rename and (computers) Make super-host; a phone has Rename only. **[his words]** self-hosting#S-1; **[picked]** 12-18
- Rename is for this device only. **[ticked]** self-hosting#W-4, 12-18
- A phone sees it like a computer; a phone-started chat runs there and the picker shows it first. **[ticked]** self-hosting#E-1, 12-18
- Screenless setup: plug in a monitor once, Remote access (Tailscale), or one command over SSH that pairs and switches it on. Not "appears in your Devices list". **[picked]** self-hosting#Q-1 round 3, 12-18
- The command is `youcoded-superhost setup`; it does not install Tailscale; no SSH route for a Mac mini at first. **[ticked]** self-hosting#W-4, 12-18
- Linux ARM (Raspberry Pi) version follows right after the first release. **[picked]** self-hosting#R-1, 12-18

Not his decision, our default:
- The super-host's key goes in the password keeper if unlocked, else a file only that account can read (no refusal; he did not object). Setup prints a safety tip.
- Stop being super-host lives in the cog menu (he did not object).

## Which device runs a chat, watching, typing, approving
- One chat list everywhere. Each chat runs on exactly one device; others watch live and type into it. **[picked]** q14#U-2, 11-14
- Only you change which device runs it. **[his words]** "we shouldn't freely switch" q1#Q-15, 11-07; **[picked]** q14#U-3
- Word by word when connected. **[picked]** q1#Q-14, 11-07
- Full parity: anything a chat can do on its own device works from another, image paste included. **[his words]** "i want full parity" design-watching#W-13, 12-07
- The paperclip on a watching computer uploads to the device running the chat, like a phone. **[picked]** q15#C-4, 11-15
- Typing in a terminal on a watching device counts like typing in the chat. **[his words]** "why would stuff typed into terminal be any different" q15#C-8, 11-15
- A computer's terminal on a phone refits to the phone's width, as Remote access does (readable, no sideways scroll). **[his words]** "i feel like the existing remote access approach is pretty decent?" simplify#Q-66, 12-25
- Any paired device can answer permission requests; they look identical everywhere. **[picked]** q12#Q-3; design-watching#W-11
- "Always allow" from any device; no per-chat switch for letting other devices type; one tap on a phone. **[picked]** q15#P-6, P-7, P-8, 11-15
- An "Always allow" counts only on the computer that ran the chat; each computer asks for itself. **[picked]** simplify#Q-83, 12-27
- Who approved: only a line inside the expanded permission card. **[his words]** "this should not be a separate notice." design-watching#W-12, 12-07
- No switch to keep a chat on one device. **[his words]** "this would be fucking miserable" q15#P-9, 11-15
- Chip directly right of the model chip, phone and computer. **[his words]** design-watching#W-1, W-2, 12-07
- The chip opens a plain menu of devices (no counts). **[picked]** "Devices only" design-watching-2#T-3, 12-07. Fix the row highlight's corner margins. **[his words]** #T-3b
- The model list on a chat running elsewhere shows that device's models; with it off, the model button is dimmed. **[picked]** simplify#Q-60, Q-61, 12-23
- Offline bar sits above the message box, in the app's existing style. **[picked]** design-watching#W-6–W-9, 12-07. Terminal view shows the same bar. **[ticked]** simplify#L-19
- The offline offer appears when you open or type in the chat, not the moment it drops. **[picked]** q13#S-5, 11-14
- Unsent messages show as today's rows with the label "Not sent", pencil, bin and send arrow. **[picked]** "One word" simplify#Q-59, 12-23
- Sending a not-sent message puts it in the chat where it runs now. A message that may have arrived says "Unconfirmed". After a delivery check finds one arrived, those behind it go by themselves. **[ticked]** simplify#L-13, L-19, 12-23
- New chats start only on a device that is on; off ones are greyed with "offline". A phone can start a chat that runs on a computer. **[picked]** q12#S-3, q4#Q-15
- New chat has a "Runs on" box; the open list's corners match it. **[picked]** simplify#Q-65, 12-25; **[ticked]** #L-23. Hidden with one device; starts on this device (approved picture).
- A computer stays awake until the reply ends, 2 hours at most; a phone stays awake per reply, plus an opt-in battery exemption. No permanent keep-awake. **[picked]** q4#Q-5, q13#Q-7, q6#Q-3, q1#Q-10
- A limit reset ("Continue when it resets") moves with the chat and stops on the device it left. **[ticked]** simplify#L-13, 12-23

Not his decision, our default:
- Interrupt and Send Now is not offered on not-sent rows (not in the question's text).
- A chat that is not running although nobody closed it starts again by itself when needed.

## Moving and continuing
- Only one device may write a chat at a time, handed over on a move, so copies can't split. **[picked]** "okay yeah build the proper fix" (chat, 12-13)
- The device running the chat hands it over itself, after any reply finishes and the new device says it is ready. **[picked]** "Rebuild it now" simplify#Q-1, 12-22 (he asked for a design debate first)
- Picking a device opens a confirm that says what is lost (commands, files). Never an instant switch. **[his words]** design-watching#W-3, design-watching-2#T-4, 12-07
- Continue here asks first, with Cancel, from the bar, the device menu and Resume. **[ticked]** walkthrough-1, 12-13
- No warning that "always allow" will be asked again. **[his words]** "literally nobody cares about that." built-screens#B-5, 12-09
- Moving is not a blocking or "loading" step. **[his words]** "this seems blocking?" built-screens#B-12, 12-09
- The window says "The switch waits for a running reply to end." and warns that specialists and background commands will stop. **[ticked]** simplify#L-15, 12-23
- A cut-off reply is dropped and the newer chat replaces it in place, no warning. **[picked]** "Drop the half reply" q1#Q-9; **[his words]** "like nothing happened" design-watching#W-10
- A reply ending in an error is not finished. **[picked]** q15#C-2, 11-15
- A takeover is a divider in the chat that the assistant can also read. **[his words]** "yes the takeover should be a divider and a message/notification readable by the model" (chat, 11-10). Files a dropped reply already changed stay changed, and the note says so. **[picked]** q14#U-9
- Tell the assistant it is on several devices. **[his words]** "we'd need to make the agent aware of its multi-device harness environment." (chat, 11-05). Notes about a new device are added at the end; nothing earlier is cut or edited. **[his words]** q4#Q-11, 11-10
- A moved message you had stopped stays in the chat. **[picked]** (chat, 12-17)
- Permission setting moves with the chat, Skip permissions included, no prompt. **[his words]** "keep its permission settings" (chat, 12-18); **[picked]** 12-19
- A reopened chat always comes back with the permissions it had. **[his words]** "yes always reopen with same ermissions settings" (chat, 12-21)
- Effort and Fast are per chat and move with it; new chats take your latest choice. **[picked]** (chat, 12-18)
- Keep the chat's exact model, provider and settings. Ask only when the sign-in or project is missing. **[his words]** "we should default to using the exact existing model/provider/project/etc settings of a chat." q4#Q-12, q5#S-2
- A missing model lets you resume with another; nothing is a dead end. **[his words]** "i should be allowed to just resume with a different model." built-screens#B-9, B-11, 12-09
- A project that isn't synced there opens the enable-sync window, in both directions (also when sending a chat away); no refusal text. **[his words]** "i thought we had built an entire process/ui to sync projects first" simplify#L-15, 12-23
- A signed-out device offers Sign in, one check for every way in. A project copy runs even signed out; the chat moves only if signed in. **[ticked]** walkthrough-1, 12-13
- Offline: Continue here still works, with a clear warning. **[picked]** q5#Q-4
- A device that knows it is behind says so: "Desktop has 120 newer lines and is offline", also as a mark in the chat list **[yes]** q7#Q-1; for project files "Desktop has newer files and is offline" **[yes]** q10#Q-2, 11-12.
- Each device keeps replaced versions of a project file for 30 days. **[picked]** q5#Q-6.
- After the update a one-time message names the devices that still have to be updated. **[yes]** q14#U-13.
- When this device knows it is behind and you continue anyway, it is named as a new version. **[picked]** q7#Q-2, 11-11
- Two devices claim at once: the first heard wins, the other is told. **[picked]** q9#S-4
- While devices haven't agreed who runs a chat, show "checking" and allow Continue here after a short wait. **[picked]** q15#C-9
- A moved chat opens as soon as it belongs to the new device. **[picked]** "A: open it right away" simplify#Q-75, 12-25
- No full-screen "Initializing session" page. **[his words]** "completely remove the full-screen \"initilializing session\" page" (chat, 12-25, on the polish branch). **Conflict:** earlier that day Q-75 said the moved chat shows "Initializing session..." while it starts, and #L-24 asked for a spinner beside it. The later word wins: open the chat and start it quietly.
- A chat that needs a newer app can be read and watched but not continued until updated; the higher minimum wins. **[picked]** q12#Q-12, q15#C-17
- Devices show a cut-off or offline device as readable; being stored there never reads as a block. **[his words]** "why can i not open my conversation without the phone?" built-screens#D-2

Not his decision, our default:
- A move is refused while a message isn't confirmed sent (he ticked "unless you object"; keep unless he says otherwise).
- Mode and model are locked while a chat moves (same row list, **[ticked]** simplify#L-1).

## Closing, quitting, reopening
- Closing a chat on any device closes it on every device; no "mark complete" needed. It stays in Resume. **[his words]** "simply entering the session dropdown and closing a conversation should move it  out of active sessions on every device." (chat, 12-09)
- Sleep, going offline or quitting the app does not close a chat. Closing from a watching device ends the running reply. **[picked]** "okay that sounds better" (chat, 12-09)
- Chats close only when you close them on purpose; chats open at quit reopen next launch. **[his words]** "a chat only ever \"closes\" when the single chat is closed intentionally." (chat, 12-23)
- No "welcome back" screen or "resume on launch" menus. **[his words]** as above. Resume itself behaves as today: "just skip the screen first." (chat, 12-23)
- Reopened chats list at once, without popping in or loading screens. **[his words]** (chat, 12-23)
- No "Phone no longer has this chat open" bar. **[his words]** "when would this warning show? what is the point?" simplify#L-14, 12-23
- Quitting: the normal close menu, then quit at once when every finished reply reached another device, our server or the super-host; don't wait for more. **[picked]** q5#S-1, q9#Q-3, q15#C-14
- Unsent project files are sent first for a few seconds, then quit and say so. **[picked]** q9#Q-4
- "some chats may not have synced" never shows with one device; otherwise only when something has not left; with no server it is explained once, then the list's "waiting" label carries it. **[picked]** q13#S-1, 11-14

## Resume list
- One list, one row per chat: monitor icon and device name (styled like the folder); model only in the opened card. **[his words]** design-chats#C-1; **[picked]** design-chats-2#L-1
- A chat without its project shows "(Not Available)" beside the project name; no other warning. **[his words]** talk-only-offer#B-1, C-1, 12-10
- Device off: a normal Resume session button, then a popup explaining what differs, with Continue here or Cancel. **[his words]** design-chats-3#O-1, 12-07. On a phone the in-chat notice is a thin strip, button at right. **[picked]** #O-2
- Cards stay glanceable. **[his words]** "you're amking resume cards way too busy" design-chats-2#D-2
- Downloading chat: one line, the app's standard bar with spinner and MB/MB, 100% obvious. **[his words]** design-chats-2#D-1; **[picked]** design-chats-3#D-1
- Search finds a chat's words only if it has run on this computer (first release). **[ticked]** simplify#L-13

## Versions
- Accidental second versions should be impossible; if one happens, reconcile without the user where possible. **[his words]** "this shouldn't really ever be possible." q1#Q-6, 11-07
- Forks you make on purpose are equals. **[his words]** q2#Q-12, 11-08
- Truly different copies are both kept, never guessed; when neither can prove itself, keep both and ask nothing. **[picked]** q14#U-10, q17#R-2
- A second version has a split-arrow button at the Resume card's top, beside tag and complete. **[picked]** simplify#Q-18, 12-23
- It opens a popup with Read it; the read view is read-only, closes with ✕, and has Delete and Resume conversation at the bottom. **[picked]** simplify#L-3, Q-34, Q-36, 12-23
- Resume conversation makes a separate new chat named with "(version 2)" and removes it from the original's versions; versions never swap. **[his words]** "bascially turns them into two entirely separate conversations." (chat, 12-22)
- Delete removes a version so it stops cluttering. **[his words]** (chat, 12-22)
- Deleting a chat before hearing of its second version leaves the second, labelled. **[picked]** q15#C-10
- A reason is shown only when the app knows it. **[ticked]** simplify#L-3

## Deleting (after the first release)
- Delete everywhere with 30 days in "Recently deleted", and the button for it, come right after the first release. **[picked]** simplify#Q-6, 12-22
- Deletes on every device, stops a running reply, and an away device does not bring it back. **[picked]** q12#Q-2, q14#U-12, q13#S-7
- Deleting many at once (more than 5 in 10 minutes, or any used in the last 7 days): 24-hour hold with Undo on other devices. **[picked]** q15#C-6
- (Deleting a second version is in the first release: see Versions.)

## Projects and files
- Files that change how the assistant behaves (a project's CLAUDE.md, assistant or editor settings) sync like any other file; nothing is held for approval. **[his words]** "yes they should sync" (chat, 12-25). The held-files line approved 12-12 is dropped. Secrets, keys and a device's own private settings file stay behind.
**Turning sync on**
- A project is listed everywhere and downloads to a device only when you turn sync on there. **[picked]** q9#Q-2, 11-12
- This is the normal project sync, ongoing, history (git) included, not a one-time copy. **[his words]** "this should literally be the same as enabling the existing sycn feature for a project." project-copy#E-9; project-copy-2#S-6
- A chat whose project isn't here offers two ways; the main button is Continue without project files. **[his words]** project-copy-3#T-1, 12-12
- With the other device off, the download button is greyed; the reason is a hover hint (press-and-hold on phone). **[his words]** "this should be a hover tooltip over the button." talk-only-offer#A-2
- One confirm card: what is missing, why, space needed against free. **[picked]** project-copy#Q-4; q2#Q-11
- A chat in an ordinary folder is talk-only elsewhere, and the running device offers to make the folder a project. **[picked]** q14#Q-1, 11-14
- A talk-only chat has no tools (no web either), no /clear or /resume, no add-ons; "Trust this folder?" once per device. **[picked]** talk-only-offer#E-1. The missing-project note is added at the end; files can be used again, with a note, when it moves to a device that has them. **[picked]** q5#S-3, q12#S-4
- Same name already here: ask if it is the same project; never overwrite. **[picked]** project-copy#P-8; **[ticked]** project-copy-3#W-4
- The project goes to the same place inside your home location; you are not asked where. **[picked]** project-copy-3#W-3

**While downloading**
- The chat stays usable. Progress is a strip above the message box; no "you can keep chatting" line. **[his words]** project-copy-2#Q-2
- Finished: one line, no bar; the chat switches by itself after any running reply. **[picked]** project-copy#Q-6; project-copy-2#S-4
- It resumes where it stopped (phone off, app restarted); it carries on when the chat is closed. **[his words]** "shouldnt fully restart the download from scratch" project-copy#P-7; **[picked]** project-copy-2#S-6
- A second copy waits its turn and starts itself. **[ticked]** project-copy-3#W-4
- From the Projects page the progress is a ring, in the list and on the page. **[picked]** simplify#Q-73, 12-25. Leaving Projects doesn't stop it; Stop puts the row back; a waiting one says "Waiting". **[ticked]** #L-20, L-25
- Stop: one grey line in the chat; no room: red notice with Try again. **[picked]** project-copy-2#S-5

**Projects page**
- Projects on other devices are mixed into the list. **[picked]** simplify#Q-67, 12-25
- Every row: name left, chip at the right edge; next line folder left, file/chat counts right, directly under the chip. **[his words]** "every project should have a chip." simplify#Q-74, Q-71, 12-25
- Every chip has a status dot, never a device icon. **[his words]** simplify#Q-71
- Projects only here say "Only on this device"; elsewhere "Only on Laptop". **[his words]** simplify#Q-74; **[ticked]** #L-26
- One you stopped says "Sync paused" everywhere. **[his words]** "change to \"Sync paused\"" simplify#L-26, 12-25
- "Turn on sync" is "Enable sync" everywhere. **[ticked]** simplify#L-25
- Sorted by last use anywhere; rows hold still while open. **[ticked]** simplify#L-25. Pressing a not-here project opens the enable-sync window at once; no size box until known; nothing announces it. **[ticked]** #L-20
- A device with no projects of its own shows the other device's project page with a message in the page, not a card. **[picked]** simplify#Q-72, 12-25
- No buddy character on welcome screens, the taken-over screen, the no-projects card or the tour (the floating buddy stays). Centre that card, text left, no separate "projects" line. **[ticked]** and **[his words]** simplify#L-24, 12-25
- One label per project; it turns red "Sync problem" only when you must act or a file isn't getting across; smaller notices sit inside it; no orange mark. **[picked]** simplify#Q-77, 12-25
- A synced project whose folder is gone from here is one row, "Only on Laptop". **[picked]** simplify#Q-76, 12-25
- Its files come back only when you press a button, never by themselves; a second button finds a folder you moved. The word is "Restore". **[picked]** A; **[his words]** ""get the files back" makes us sound like we're a bunch of braindead chimps. "restore" is fine." simplify#Q-78, 12-27
- That page drops the description, counts, file tabs and "New conversation". **[ticked with a note]** simplify#L-33. No special case for an unplugged drive: he questioned it ("confused why we built this error case"); it is not built, such a folder is simply missing.
- That page is one compact card: name and chip, then a row with the missing folder, where it was, and both buttons at its end; the chats follow below. **[picked]** B "folder row", simplify#Q-86, 12-27 (picture images-r18/b.png). While the other device is off, Restore is greyed.
- Several files Windows can't name: one sentence, one button, a window with old and new names side by side, all renamed at once. **[picked]** A, simplify#Q-79, 12-27
- A chat in the home folder that moves runs in the new computer's own home folder. The home folder is never a synced or syncable project. Later, with "My YouCoded": home is not offered by default, only if you add it to your projects. **[his words]** simplify#Q-81, 12-27
- Claude's own notes about a project travel with a synced project, before the release. **[picked]** simplify#Q-82, 12-27
- A project's git history is copied once, as built. He found the question confusing (simplify#Q-84), so this is our default, not his pick.
- A stopped project can sync again, on all devices; "You can't undo this here." is removed. **[picked]** simplify#Q-70; **[ticked]** #L-21
- With Sync off in Settings the box has no Stop syncing; a second failure adds Report bug and Diagnose. **[ticked]** simplify#L-12
- Stop syncing takes it off devices with no copy; devices with a copy keep it. **[ticked]** simplify#L-20

**Rules for files**
- Not synced: passwords, keys, sign-in files; rebuildable parts (installed packages, build output); computer clutter; the project's ignore list; names some computers can't hold. Large files and documents do sync. **[ticked]** simplify#L-22, 12-25
- No 50 MB limit between paired devices (only the old GitHub backup skips big files). **[ticked]** simplify#L-18, 12-23
- Two devices may work in one project at once, silently. **[picked]** q12#Q-5
- Edit beats deletion; a clash keeps two files; renamed-and-edited gives two files; histories with nothing in common are not combined. **[picked]** q13#S-10, S-11; q15#F-3
- A change travels after about 2 seconds. **[picked]** q11#Q-4
- A deleted file goes to the device's trash. **[picked]** project-copy-3#Q-4. Where there is none (phones), "Restore deleted files" in Backup & sync, grouped by project, styled like Sync log. **[his words]** design-2#S-3
- A hand-made duplicate of a synced project does not sync. **[picked]** project-copy-3#Q-6
- Switching branches changes files on all devices. **[ticked]** simplify#L-19
- A synced project takes about 3 times its size per device: shrink it before release, without slowing the main work. **[picked]** "Shrink first" project-copy-3#Q-2
- A name Windows can't use: one sentence with a suggested new name. **[ticked]** simplify#L-29
- Files that change how the assistant or editor behaves sync like any other (his "yes they should sync", 12-25, above). The strip and line approved 12-12 (project-copy-3#W-2, T-9) are dropped.

Not his decision, our default:
- "sync is complete" shows only once the files can really be used (he only rejected the other line with "what?").
- The downloading-project list's two-holder row names the one that is on (**[ticked]** #L-20, keep).

## Attachments, large files, specialists' work
- A picture in a chat travels with the chat and shows on every device; only the scratch copy stays. **[picked]** q15#C-1; **[his words]** "this kinda seems like a core chat feature that should work across devices?" simplify#L-10, 12-22
- Files over about 10 MB: a phone downloads on tap; computers get everything by themselves. **[picked]** (chat, 12-22); **[ticked]** simplify#L-9
- A tap downloads at once, also on mobile data, size shown first; it opens when done if you're still looking; "Not enough room" retries itself; a stopped download stays stopped. **[ticked]** simplify#L-9, 12-23
- File not here: one round button with the size; downloading: a ring with stop inside. Opening it uses the usual file screen, ✕ top right. **[picked]** simplify#Q-47, Q-48, Q-49, Q-53; **[his words]** "x should be at the top right." 
- Videos say "Video"; copy path and comments wait until the file is here. **[ticked]** simplify#L-11
- No total still to come, anywhere. **[picked]** (his note: "just unclear and confusing.") simplify#Q-43
- The Android app has a Download button saving to Downloads. **[picked]** simplify#Q-58
- Specialists' transcripts travel with their chat. **[his words]** "syncing a conversation without its help transcripts would directly lead to significant lost work/effort." q6#Q-1
- A phone downloads them when the chat is opened. **[picked]** simplify#Q-10, 12-22
- For old chats, the super-host and any computer with the switch on keep a copy; computers only; off elsewhere; no phone switch. **[his words]** "any computer with the \"keep old chats\" enabled should." simplify#Q-11; **[ticked]** #L-4
- The switch is a row in Devices; its size line shows this computer's real figure. **[picked]** simplify#Q-16, Q-39
- Say "specialists", not "helpers" or "sub-agents". **[his words]** "i prefer specialists i think" (chat, 12-25)

## What syncs (settings, tags, names)
- Anything a person would expect to be the same on all their devices syncs, not only files and messages. **[his words]** "most things that a user would kinda intuitively assume sync across devices should be included in sync. this includes pages, status bar chip settings, quick chip settings, tags and such, etc. not JUST files and messages." (chat, 12-25) When unsure, it syncs; what stays per device needs a reason a person would agree with (this screen's size, this computer's hardware, sign-ins and keys).
- Everything: chat names, tag names and colours, each chat's effort and permission setting, project names, notes, read/unread, deleted chats. The newer change wins. **[picked]** "yes to syncing everything" (chat, 12-18). Check it against the code with an independent reviewer.
- The theme and look sync only when a single switch is on, off by default. **[his words]** "i think we should just have a single "sync theme across devices?" toggle that defaults to being off." (chat, 12-25)
- An automation runs on one device each time, picked automatically from the devices that are on, the super-host first (self-hosting#Q-4, E-1). It belongs to no device and can be seen, edited and run from any (pages-finish-step4-done#Q-phones). **[his words]** "effectively we need a system that kinda automatically determines which devices are online and picks a single device to run the automation each time" (chat, 12-25). Missed and overlapping runs follow each automation's own setting; a cut-off run picks up where it stopped. Design and all quotes: `docs/active/plans/2026-12-25-mesh-automations.md`.
- Held back: archived chats, unsent drafts; list order stays as is. Same message.
- Phones keep every chat in the first release. **[picked]** simplify#Q-4, 12-22
- A phone syncs on mobile data too (specialists' work and big files wait as above). **[picked]** q12#Q-8
- Skills, plugins and connected tools are a separate card. **[picked]** q8#Q-2

## Antigravity
- Antigravity chats sync like the others. **[his words]** "antigravity chats should not stay on the device they were made on." simplify#L-4, 12-22
- In the first release, built last, held back if the two-computer test fails; existing chats sync too (privacy page corrected first). **[picked]** "1. yes 2. yes" (chat, 12-22)
- The receiving computer accepts Google's notice once; the project must be copied there first (no chat-without-files choice); old GitHub sync and daily backup still leave these chats out. **[ticked]** simplify#L-10
- Phones read, type and approve; running them on a phone is a follow-up card. **[his words]** simplify#L-10

Not his decision, our default:
- How much of the chat Google's AI gets after a move (about 20 pages today; more only if a real test allows). He answered "what"; explain by what he sees if asked.

## Server and privacy
- Everything synced is encrypted end to end; keys never leave your devices. **[picked]** q14#U-6
- Three paths, none required: home wifi, your super-host, our server. **[picked]** q14#U-7
- Our server is on by default once two devices pair, with a line saying so and a switch. No sign-in at launch. **[picked]** q13#Q-3, q12#Q-11
- A one-device user costs and uses nothing. **[his words]** "users with only a single device should not cost anything or use our worker" q15#R-2
- It is a waiting room, not a backup: a message goes once every device has it, else after 30 days; 1 GB per paired set, oldest chats let go; all erased after 90 days with no device. **[picked]** q10#Q-1, q12#S-1, q7#Q-3, q13#Q-4
- Project file changes wait there too, inside the same 1 GB: "everything waiting on it: chat lines, helper files and project file changes". A large project or very large helper files reach a new device only while a device that has them is on. **[yes]** q9#S-3, 11-12; files travel "through the same keepers" and arrive with the chat at a takeover **[picked]** q5#Q-6. (Changed without asking him on 12-11, found 12-26, being put right.)
- Say nothing about a full server unless it blocks a chat you're resuming. **[his words]** q15#R-3
- One switch counts for all devices. **[ticked]** simplify#L-4. Turning it off stops new storing; what waits stays until delivered or expired. **[picked]** #Q-25 (the approved card text does not say it)
- The switch sits under the devices; title and description are his (below). **[picked]** simplify#Q-15; **[his words]** #Q-25
- No home-made copy of our server; self-hosting means a super-host. **[picked]** q8#Q-4
- Free for everyone at fixed limits for now. **[his words]** "it's just going to be free for everyone at our current fixed limits" q7#Q-8
- "End-to-end encrypted" may be used from launch, with a few short honest caveats. **[his words]** q15#P-4; **[picked]** q13#Q-6. Never claim the server sees nothing (it sees devices, counts, sizes, timing). **[picked]** q14#U-16
- A test server may go online once a separate reviewer checked it (tell him after). **[picked]** q14#Q-5. The live one needs his yes.

## Backup and leaving GitHub sync
- On update, a device leaves GitHub two-way sync for good; GitHub is upload-only backup. Old and new never sync together. **[picked]** q13#Q-1, q14#U-13
- One backup feature (Google Drive, iCloud or GitHub), same contents and restore. **[picked]** q10#Q-3. All users move to one-way backup. **[his words]** q13#Q-2
- Switches per kind and per project; unlocked by default with honest warnings and a confirm; as often as plausible; any one device backs up for all. **[picked]** q10#Q-4, Q-5, Q-6, q11#Q-3, S-2
- The daily Drive and iCloud backups keep including chats. **[picked]** q14#U-18
- Keep GitHub's one-time "restore to a new device" until the new backup exists. **[picked]** q12#Q-14
- One Restore from backup place in Backup & sync for any provider. **[picked]** walkthrough-1#Q-1. Backup status is the "pill" design: last upload time, amber after 48 hours, red Failed with Try again. **[picked]** #Q-2
- No notice while the switch-over retries itself. **[his words]** "a user really shouldnt have to think about this" walkthrough-1#Q-3
- Projects created after the switch are still backed up. **[ticked]** walkthrough-1, 12-13

Not his decision, our default:
- The notice when the user must act on a switch-over is the existing backup sign-in notice; hiding restore on iPhone.

## Remote access
- Today's Remote access stays, unchanged and shown as today, through the first release. **[picked]** "after" remote#Q-1, 12-19
- Later: one YouCoded opened from anywhere showing every chat from every device; read, watch, type, continue. **[his words]** "i should be able to access my full list of chats and whatever via remote access into my youcoded without having to think about specific devices" (chat, 12-19); **[picked]** remote#U-1–U-5
- Later: device picked automatically (super-host first); a plain browser with nothing installed works; if that device goes off, the visit moves and carries on; one Remote access place in Settings instead of two. **[picked]** remote#Q-3, Q-4, Q-6, U-5
- A visit may not add, remove or rename devices or make a super-host. **[picked]** remote#Q-7
- Until discussed: Tailscale only, password and 90-day remembered devices as today. **[his words]** "we shouldn't let this derail finishing the mesh work." remote#Q-2
- A visit should do about everything the desktop can, including choosing files from either the host or your own device (project locations: host only). **[his words]** "i should be able to choose from EITHER the host computer files OR the remote client files." (chat, 12-22; this was for Remote access work, not the Mesh)
- Fix the narrow terminal left on the computer by Remote access. **[picked]** (chat, 12-25)

## Phones
- A phone is an equal host, not a remote control; in a pocket it shows offline and catches up when opened. **[picked]** q14#U-4, q13#S-6
- Same files, tools, projects as a computer; never design around a lesser phone. **[his words]** "the phone app should be near full-parity with the desktop" q1#Q-1
- A real gap gets one central list and a plain line. **[his words]** "x is not currently supported from a remote client." q4#Q-14
- After pairing, ask once (phone only) about keeping syncing when closed. **[picked]** design-2#S-1
- Projects list and page on a phone work as on a computer; the chip keeps the corner, the bin sits left of it. **[ticked]** simplify#L-21, L-25, L-26
- Card #387 holds running Antigravity on phones.

## Failure messages
- Fix the cause or fix it automatically; otherwise offer the action. **[his words]** "try to auto resolve where possible/just eliminate the error, or offer proactive solutions otherwise." simplify#Q-17
- An unknown cause is a bug: retry once by itself, then the red box with Report bug and Send back. **[his words]** "offering a \"didn't start\" message to a user as though that's something we expected but didnt actually fix is just bad practice" simplify#Q-28; **[picked]** round 5
- A moved chat that can't start stays there with why. **[picked]** simplify#Q-9. Signed out: Send back and Sign in, then it starts by itself. Downloading: starts by itself. **[picked]** #Q-26, Q-27
- Box buttons share the text's row; narrow screens say "Chat failed". **[his words]** simplify#Q-28
- Other causes: Claude Code missing → Install; project folder missing → copy here or chat without files; model not set up → choose another; other device replying → move waits then happens; still comparing → retries itself; off → Continue here; no room/too big → say so, no move; usage limit or no internet → chat starts, Claude's own message; unknown device/date → "This chat went two different ways. The other version is kept." **[ticked]** simplify#L-8
- No "Needs you" list of stuck files. **[his words]** "none of it appears to be actionable" simplify#L-5, Q-20
- A chat whose newest messages exist nowhere offers "Continue in a new chat". **[picked]** q17#R-1. "Start this chat over" is out of the first release. **[ticked]** simplify#L-1
- A lost message is never silent. **[picked]** q14#U-9

## After the first release
- Delete a chat everywhere. simplify#Q-6
- Unified Remote access. remote#Q-1
- Raspberry Pi version (right after). self-hosting#R-1
- Drive/iCloud restore. **[his words]** "drive/icloud restore can come later." (chat, 12-13)
- Backup rebuild, encrypted backups, hosted backups, storage work. q4#Q-3, q11#Q-5
- Cross-device alerts (card 232), assistant setup sync, word-by-word Claude Code. **[picked]** q14#U-14, q5#S-6
- Your own routes to the super-host (Tailscale, tunnel, router). self-hosting#Q-8
- New chats and automations prefer the super-host. **[ticked]** self-hosting#E-1
- Searching chats that never ran here. simplify#L-13
- A full versions management view. **[his words]** q5#N-10
- A Duplicate button for chats. **[picked]** after the release, simplify#Q-85, 12-27

## Open
1. "Enable cloud caching?": keep the question mark? He typed it (simplify#Q-15, Q-25), ticked a row turning it into a statement (agent-workflow#L-decide, 12-25), later that day said of other toggles "i like the question for some of these toggles". The app has the "?". Leave it until he answers.
2. (Settled 12-25: files that change how the assistant behaves sync like any other file. See Projects and files.)
3. (Settled 12-27: simplify#Q-78. See Projects and files.)
4. (Settled 12-27: simplify#Q-86. See Projects and files.)
5. (Settled 12-27: simplify#Q-79. See Projects and files.)
6. (Dropped 12-27: simplify#Q-80, "i think this doesnt really matter". Nothing is built for it; "No folder" is to be replaced, card 57.)
7. (Settled 12-27: simplify#Q-81. See Projects and files.)
8. Super-host row after catching up: approved list says "Always on" (self-hosting#E-1), the tag is "super-host". Which words?
9. The phone cuts off the title "Keep syncing when the app is closed" (noted on simplify#L-16).
10. Remote access later: Tailscale or a route through our server; password or approving each browser. "idk yet." remote#Q-2, Q-5.
11. Paying for our server: when and how, after real costs. q15#R-1.
12. Raspberry Pi Office editing: check our converter builds for Linux ARM before the Pi phase; bring back only if it can't.

## Exact words
Titles, buttons and sentences he wrote or approved, final version. [Brackets] are buttons. Device names are examples.

| Where | Words | Source |
|---|---|---|
| Settings switch (off by default) | "Sync theme across devices?" (capital corrected) | chat, 12-25 |
| Pairing window (both screens) | "Pair this device?" · "Pair **Device name**? It should show this number:" · "This will unify additional paired devices into a network consisting of:" · the list · no line under it | simplify#Q-13, Q-22, Q-64 |
| Paired window | "New devices paired" · "This phone is now paired with:" (computer: "computer") · [Done] | simplify#Q-23 |
| Add a device (capitals corrected from his) | "Open YouCoded, then Settings > Devices > Join. Scan or type the code below. Codes reset in 4m." No separate "or type this code" line | simplify#Q-62 |
| Combine window | no sentence above the two counts | simplify#Q-63 |
| Away 90 days | "Pair this phone again" · "This phone was disconnected from a paired network for more than 90 days. You must pair it again to access new chats and files on your other devices. Existing chats and projects remain on this device." (computer: "computer") · [Pair again] [Later] | simplify#L-2, Q-24 |
| Key lost | "Unavailable - please re-pair your device." · [Pair again] · popup also [Later] | design-2#S-2 |
| Keep syncing (phone popup) | "Keep syncing when the app is closed" · "Allow YouCoded to keep running so your devices stay up to date." · [Turn on] [Not now] | design-2#S-1, simplify#L-16 |
| Device status | "Connected" · "Direct local connection" · "Connected via YouCoded mesh relay" | design-2#S-4 |
| Cloud caching | "Enable cloud caching?" (see Open 1) · "Temporarily hold your encrypted messages on YouCoded's server if any of your devices are offline, so they can catch up later. All content is deleted immediately upon confirmation of delivery to all devices." | simplify#Q-25 |
| Old chats switch | approved "Keep helpers’ work from old chats", with his word: helpers → specialists | agent-workflow#Q-oldchats; chat 12-25 |
| Devices page | "Not reachable since <time>" · "Our server is holding your chats until the super-host is back. Check that it is on and online." · "Connect directly on home wifi" · "Allow YouCoded on your network?" · "Your computer is about to ask whether YouCoded may find other devices on your network. Choose Allow, so your devices can connect directly on your wifi." · tag "super-host" | simplify#L-17; self-hosting#S-4 |
| Remove window | "Laptop stops getting new chats. Chats that run on it move to your other devices." · "Anything it had not sent is lost unless you add it again." | simplify#L-17 |
| Stale device popup | "Not on for 34 days" · "Remove it from your devices?" | simplify#L-17 |
| Clocks | "Clocks don't match" · "Laptop's clock is about 5 minutes behind this device's, so direct connections at home are paused. Turn on automatic date and time on both devices." | simplify#L-17 |
| Joining | "Join your devices" · "On a device you already use, open Settings > Devices > Add a device. Point this camera at the code." · "Type a code instead" · "Type the code" · "The code is on your other device, under Settings > Devices > Add a device." · "Connecting to the other device" | simplify#L-16 |
| Device offline | "Laptop is offline." [Continue here] (chat and terminal) · popup "Phone is offline" · "Continuing here moves it to this device, and anything Phone has not sent yet shows up as a second version." | simplify#L-14, L-19 |
| Continue popup | "Continue this chat here?" · "The device this chat ran on was removed. Continuing here moves the chat to this device." or "This chat was continued on two devices at once. Continuing here moves it to this device, and anything different on another device stays as a second version." · [Continue here] [Cancel] | chat 12-22 |
| Other chat bars | "Update YouCoded to keep using this chat." · "Connecting to Phone…" · "This chat isn't on this device yet." | simplify#L-14 |
| Move window | "The switch waits for a running reply to end." · "2 helpers still working on Phone will stop." · "2 commands running in the background will stop." · "1 helper still working will stop." (helper(s) → specialist(s), chat 12-25) | simplify#L-15 |
| Runs on | "Runs on" · "This chat may already have started on Laptop. Check there before starting another." | simplify#Q-65, L-23 |
| Unsent | "Not sent" | simplify#Q-59 |
| Move-folder window | today's window, title "Move files and enable sync?"; both folder paths bold, "move" not | simplify#Q-19, Q-31 |
| Signed out after a move | "Claude isn’t signed in on this computer." (phone: "phone") · [Send back to Laptop] [Sign in] | simplify#Q-26 |
| Downloading chat | "Downloading messages..." | simplify#Q-27 |
| Chat won't start | "This device couldn’t start this chat." · [Send back to Laptop] [Report bug] · narrow: "Chat failed" | simplify#Q-28 |
| One other version | "Second version" · "A copy of this conversation was continued differently on another device. You may read the outdated copy here." · [Read it] [Resume conversation] [Delete] | simplify#Q-29, Q-34, Q-38 |
| Several versions | "Other versions" · "Copies of this conversation were continued differently on other devices. You may read the outdated copies here." | simplify#Q-35 |
| Delete a version | "Delete this version?" · "This can’t be undone. The original conversation isn’t affected." | simplify#Q-37, L-18 |
| Project offer popup (his retype) | title "Continue on this device" · main [Continue without project files] · [Enable sync for this project] | project-copy-3#T-1 |
| Enable-sync window | "Enable sync for this project?" · "Files for “[project name]” are stored only on your laptop." · "Enable sync to access project files on this device." (laptop = that device's name; sending a chat away names the receiving device) · "After downloading, changes to the project’s files will automatically sync across your devices." · "Sensitive files like passwords and keys, and rebuildable files like installed packages, are not transferred between devices." · [Enable sync and download] | project-copy-3#T-2; simplify#Q-69, L-22 |
| Sync finished (in chat) | "Project name sync is complete. The assistant may now access this project's files." | project-copy-2#S-4 |
| No projects here | "This project is not synced to this device. Enable sync, or create a new project." | simplify#Q-72 |
| Project chips | "Only on this device" · "Only on Laptop" · "Sync paused" · "Sync problem" · "Synced" · button "Enable sync" | simplify#L-25, L-26, Q-77 |
| Folder gone | "Folder missing" · [Locate folder] · [Restore] · under the greyed Restore: "Laptop is off" | simplify#L-34, Q-78 |
| Synced box | [Stop syncing] outlined red · [Sync now] filled · check popup: [Stop syncing “name”] [Cancel], "The folder stays on all your devices but stops syncing." | simplify#Q-54, Q-56, L-21 |
| Paused texts | "Sync paused. Each device keeps its copy." · "A different project is at this project’s location now, so this one isn’t syncing." · "This folder came with its own hidden sync data that YouCoded did not create, so it isn’t syncing." | simplify#L-32 |
| Windows name | "Windows can’t save “What? notes.md”. Rename it to “What notes.md” to sync it there." | simplify#L-29 |
| Big files | "Waiting for <device>" or "Waiting" · "<device> is off. This carries on by itself when it is back on." · "Not enough room. 20 MB free on this device." · "Video" | simplify#Q-42, Q-52, L-11, L-13 |
| Android | "Download" | simplify#Q-58 |
| Backup | "Restore deleted files" · "Choose a backup to restore" · "Choose how “Recipes” works" | design-2#S-3; simplify#L-27 |

## Walkthrough answers, 12-29 (simplify deck, After build)
- First setup has a way to join before any assistant. It is called "join an existing network". **[his words]** simplify#Q-88
- "Synced" once every device that is on has the change and it is held for the others; the box names who still lacks it. **[picked]** #Q-91
- iPhone: project names only in this release; opening files is a follow-up work card. **[picked]** "with clear card for a follow up" #Q-89
- The project box names the files that are not syncing; its look must improve. **[picked]** "we can improve this ui." #Q-92
- Two names that differ only in capitals: the release WAITS until one button fixes it. A warning line alone is not enough. **[picked]** #Q-87
- An automation's time counts in the zone of the device the change is made on. **[picked]** #Q-93
- macOS 13 or newer stays. **[picked]** #Q-90
- "You can rename them on Laptop." stays. **[picked]** #Q-94
- The server starts with the low daily limit. **[picked]** #Q-95
- NO bare lines of text on cards, anywhere. **[his words]** "why do you keep adding lines... you keep adding bare lines of warning text on these cards despite my explicit instruction otherwise" (Resume cards) #L-38; "i dont like having this much bare text" (phone Resume rows) #L-37
- Rejected, to be redone in the app's own existing styling **[his words]** #L-38: the "Also update YouCoded" strip ("doesn't match the existing styling of any other warning"); Earlier versions ("look at these rows and buttons"); Close window ("4 lines of bare text in a single card"); Rename files ("look at all this plaintext and deadspace").
- Rejected as not understandable **[his words]** #L-38: "Turned off here because your other devices still run it." and the clock sentences ("what the fuck could this possibly mean"); "Our server is full..." ("miserable copy").
- Everything else on the three pages was ticked as fine. **[ticked]** #L-36, #L-37, #L-38

## The redone screens, 12-29 (simplify deck, L-40 and L-41)
- Approved as shown: chat cards without warning lines, one-line phone rows, update strip, rename window, the box behind the sync label, "stored on Phone, which is offline", Earlier versions, Close window, and all seven new wordings. **[ticked]**
- Rule for EVERY error text: **[his words]** "these errors should focus solely on what an error means for a user and how they fixes, in the most basic and concise terms". Said about "Sync stopped for this project and cannot start by itself." ("why would it start by itself? why cannot start by itself?"). No inner workings, no reasons nobody asked for.

## Answers in chat, 12-30

- Destin, to "Are the 19 error texts fine, and this sentence? “This project isn't syncing: folders “Docs” and “docs” clash.”": "1. ok".
- Destin, to "May the app skip “Trust this folder?” when you move a chat and already trust the project on the other device?": "2. ok". Built only when the person pressed "Enable sync and download", the app created the folder itself, and the source device says the project is trusted there; otherwise the question appears as before.
- Destin, on the Claude sign-in for the test copy on the Windows PC: "i'm already signed in on my main youcoded app. can u not reuse that".
- Phones: "not home but will do it when back". Polish final: "not quite".
- Destin, 12-30, asked whether a trial join with polish may start on the laptop: "yes i think we should just start the process of merging with Polish. most of whats left is kinir iteration, and a lot of it will depend on stuff being fully folded in (things like automations and pages and such meshing properly eill be refined, if they haven't been already)". Server on and release still wait for a separate word.
- Destin, 12-30, on tests with real Claude: "we should be using hailu exclusively as our test model to save usage" (Haiku only).
