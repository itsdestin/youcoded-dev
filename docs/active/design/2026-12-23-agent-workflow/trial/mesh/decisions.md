# Mesh
Goal: your devices act as one YouCoded, all showing every chat and project, with no account. Replaces GitHub sync.
## everywhere | What applies to every part | current
- D14 | 2026-12-07 | mesh-sync.design-watching#W-13 | pic: none
  Every device can do the same things, phones included.
  > i want full parity
- D67 | 2026-11-14 | mesh-sync.questions-15#R-2 | pic: none
  People with one device see nothing extra.
  > users with only a single device should not cost anything
- D68 | 2026-12-09 | mesh-sync.built-screens#C-6 | pic: none
  Screens use only parts and styles the app already has.
  > unique styling for the error bar that we have not used and i have not approved elsewhere
- D38 | 2026-12-22 | mesh-sync.simplify#Q-25 | pic: none
  His words go in unchanged, typos aside.
  > if we need to shorten it, i want to do it
- D39 | 2026-12-25 | agent-workflow#L-decide/sync | pic: none
  "Enable sync", not "Turn on sync". (ticked)
- D20 | 2026-12-23 | mesh-sync.simplify#L-15/files | pic: none
  A project is "synced", not "shared".
  > when have we ever used the term "shared" for projects? do you mean synced?
- D69 | 2026-12-25 | agent-workflow#L-decide/chat | pic: none
  "Chat" does not have to replace "conversation" or "session".
  > no i dont like this
- D70 | 2026-12-25 | agent-workflow#L-decide/helper | pic: none
  "Helper", not "specialist" or "sub-agent". (ticked)
- D71 | 2026-12-25 | agent-workflow#L-decide/ask | pic: none
  Only yes-or-no popups may ask a question. (ticked)
- D72 | 2026-12-25 | agent-workflow#L-decide/caps | pic: none
  Only the first word of a label gets a capital. (ticked)
- D73 | 2026-12-25 | agent-workflow#L-decide/info | pic: none
  One short line if people need it to decide; extra goes behind an (i). (ticked)
## closing | Close a chat, or quit the app | built
- D1 | 2026-12-23 | mesh-sync.simplify#L-14/closed | pic: none
  Closing a chat on any device closes it on all of them, with no notice and no second step.
  > *intentionally* closing a chat is a single action that closes the chat's window on every connected device
- D74 | 2026-12-09 | mesh-sync.built-screens#C-5 | pic: none
  Every device is a window onto the same chats.
  > if the conversation closed on phone (intentionally), it should be closed in this window too?
- D2 | 2026-12-10 | chat:DECISIONS.md | pic: none
  The chat stays in Resume and is not deleted. A running reply ends on the device that runs it. Sleep or going offline is not closing. (no exact words found)
- D3 | 2026-11-09 | mesh-sync.questions-4#Q-6 | pic: none
  Quitting the app is not closing its chats: other devices keep them and offer to continue. The normal close window shows first.
  > it should show the normal close window/end sessions menu
  > the session should remain in the session list on all other network devices
- D75 | 2026-11-10 | mesh-sync.questions-5#S-1 | pic: none
  It quits at once when every finished reply has reached the other devices. It does not wait for a running reply. (approved)
- D76 | 2026-11-12 | mesh-sync.questions-9#Q-3 | pic: none
  Reaching our server or the super-host counts as sent. (picked)
- D77 | 2026-11-12 | mesh-sync.questions-9#Q-4 | pic: none
  Unsent project files get a few seconds to go first. (picked)
- D78 | 2026-11-10 | mesh-sync.questions-5#Q-5 | pic: none
  If something could not be sent, it still quits, and the close window says so.
  > offline - some chats may not have synced.
- D79 | 2026-11-13 | mesh-sync.questions-13#S-1 | pic: none
  That line depends on having other devices. (approved)
## deleting | Delete a chat everywhere | planned
- D80 | 2026-12-22 | mesh-sync.simplify#Q-6 | pic: none
  Comes right after the first release. (picked)
- D81 | 2026-11-14 | mesh-sync.questions-14#U-12 | pic: none
  Deleting a chat deletes it on every device, with 30 days in "Recently deleted" on each. (approved)
- D82 | 2026-11-13 | mesh-sync.questions-13#S-7 | pic: none
  It stops a reply running in that chat, on whichever device runs it. (approved)
- D83 | 2026-11-14 | mesh-sync.questions-15#C-6 | pic: none
  Deleting many chats at once is held for 24 hours on other devices, with Undo. (picked)
## moving | Move a chat, or continue it here | built
- D4 | 2026-11-07 | mesh-sync.questions#Q-15 | pic: none
  A chat runs on one device and never moves by itself, even if that device is off.
  > we should only switch hosts when directly approved by the user
- D5 | 2026-12-07 | mesh-sync.design-watching#W-3 | pic: none
  The device chip opens a menu. Pressing it moves nothing.
  > it should be a menu of my devices that lets me change and view what is hosted where
- D84 | 2026-12-07 | mesh-sync.design-watching#W-1 | pic: none
  Where the chip sits, on phone and computer.
  > directly to the right of the model chip
- D85 | 2026-12-07 | mesh-sync.design-watching-2#T-4 | pic: none
  Picking a device asks first, either direction.
  > a confirmation popup that explains consequences of moving, if any (active commands, files, etc that may be lost
- D86 | 2026-12-09 | mesh-sync.built-screens#B-5 | pic: none
  That popup leaves out that "always allow" choices will be asked again.
  > literally nobody cares about that
- D87 | 2026-12-23 | mesh-sync.simplify#L-15/commands | pic: none
  It says "2 commands running in the background will stop." and "1 helper still working will stop." (ticked)
- D88 | 2026-12-23 | mesh-sync.simplify#L-15/wait | pic: none
  It says "The switch waits for a running reply to end." (ticked)
- D10 | 2026-12-22 | mesh-sync.simplify#L-8/busy | pic: none
  The move then happens by itself. (ticked)
- D6 | 2026-12-23 | mesh-sync.simplify#L-15/refused | pic: none
  Project missing on the receiving device, in either direction: offer to sync it first.
  > i thought we had built an entire process/ui to sync projects first if not yet present?
- D7 | 2026-12-11 | mesh-sync.project-copy-3#T-1 | pic: none
  That popup is titled "Continue on this device". Its two buttons; the first opens "Enable sync for this project?".
  > Enable sync for this project
  > Continue without project files
- D89 | 2026-12-10 | mesh-sync.project-copy#P-3 | pic: none
  The other device is off: the sync button is greyed, with the reason on hover, or press and hold on a phone. (approved)
- D90 | 2026-11-09 | mesh-sync.questions-4#Q-11 | pic: none
  Without its files, the assistant gets a note saying so.
  > attached at the end of the transcript or injected before the first response on a new device
- D91 | 2026-11-09 | mesh-sync.questions-4#Q-12 | pic: none
  The chat keeps its settings.
  > we should default to using the exact existing model/provider/project/etc settings of a chat
- D8 | 2026-12-09 | mesh-sync.built-screens#B-9 | pic: none
  A missing model never blocks; offer another.
  > i should be allowed to just resume with a different model
- D9 | 2026-12-22 | mesh-sync.simplify#Q-17 | pic: images-simplify/r4-fail-signin.png
  Signed out: the chat stays, with Sign in and Send back, and starts by itself after signing in.
  > for "claude isn't signed in on this device", we should probably offer a signe in button?
- D92 | 2026-12-22 | mesh-sync.simplify#L-8/install | pic: none
  Claude Code missing: an Install button, before the move. (ticked)
- D93 | 2026-12-22 | mesh-sync.simplify#L-8/checking | pic: none
  Devices still comparing the chat: the app retries by itself. (ticked)
- D94 | 2026-12-22 | mesh-sync.simplify#L-8/space | pic: none
  No room, or chat too big: it says so and does not move. (ticked)
- D95 | 2026-12-22 | mesh-sync.simplify#L-1/unsent | pic: none
  No move while a message is unconfirmed; it says why. (ticked)
- D96 | 2026-12-22 | mesh-sync.simplify#L-1/mode | pic: none
  Mode and model are locked during a move. (ticked)
- D97 | 2026-12-22 | mesh-sync.simplify#Q-27 | pic: images-simplify/r5-downloading.png
  Messages still arriving; it starts by itself after.
  > just "Downloading messages..."
- D98 | 2026-12-09 | mesh-sync.built-screens#C-4 | pic: none
  Continuing shows no loading bar.
  > "continuing" doesn't sound like it should be a process or verb that requires loading?
- D99 | 2026-12-07 | mesh-sync.design-watching#W-10 | pic: none
  A half-finished reply is dropped without a notice.
  > automatically replace-in-place with the newer version of the chat and let the user continue
- D11 | 2026-12-22 | mesh-sync.simplify#Q-28 | pic: none
  Won't start, cause unknown: retry once, then the red error box with Report bug and Send back.
  > buttons should be in same row as text. simplify to "Chat failed" on narrow screens
- D12 | 2026-12-07 | mesh-sync.design-chats-3#O-1 | pic: none
  Opening a chat whose device is off. The popup has Continue here and Cancel.
  > this should just be a normal "resume session" button, then offer a popup that explains "phone is offline"
- D100 | 2026-12-23 | mesh-sync.simplify#L-14/poptitle | pic: none
  Popup text: "Phone is offline", "Continuing here moves it to this device, and anything Phone has not sent yet shows up as a second version." (ticked)
- D13 | 2026-12-23 | mesh-sync.simplify#Q-59 | pic: images-last-open/deck-unsent-c.png
  Messages left unsent when a chat moves keep their usual rows, labelled "Not sent". (picked)
- D101 | 2026-12-23 | mesh-sync.simplify#L-13/send | pic: none
  Sending one puts it in the chat where it runs now. (ticked)
- D102 | 2026-12-23 | mesh-sync.simplify#L-13/limit | pic: none
  "Continue when it resets" moves with the chat. (ticked)
- D103 | 2026-12-22 | chat:DECISIONS.md | pic: none
  "Continue this chat here?", its device removed: "The device this chat ran on was removed. Continuing here moves the chat to this device."
  > 3. ok
- D104 | 2026-11-12 | mesh-sync.questions-9#S-4 | pic: none
  Two devices take one chat at once: the first heard gets it, the other is told. (approved)
- D105 | 2026-11-10 | mesh-sync.questions-5#Q-4 | pic: none
  With no connection at all, continuing is allowed, with a clear warning. (picked)
## using | Start or use a chat on another device | current
- D106 | 2026-11-07 | mesh-sync.questions#Q-4 | pic: none
  A chat looks and types the same wherever it runs; a chip names its device.
  > i should barely even be able to tell if the conversation is running on this device or another
- D107 | 2026-12-09 | mesh-sync.built-screens#C-2p | pic: none
  The chip for the device in your hand.
  > on a phone, the line should say "This phone"
- D15 | 2026-12-25 | mesh-sync.simplify#Q-65 | pic: images-runson/deck-a.png
  New chat: a "Runs on" box, starting on this device, hidden with one device. The open list's corners match the box.
  > inside container doesn't feel like it matches outside container
- D108 | 2026-11-13 | mesh-sync.questions-12#S-3 | pic: none
  Devices that are off are greyed there, with "offline". (approved)
- D109 | 2026-12-25 | mesh-sync.simplify#Q-66 | pic: none
  A computer's terminal on a phone works as it does in Remote access.
  > i feel like the existing remote access approach is pretty decent?
- D110 | 2026-11-14 | mesh-sync.questions-15#C-8 | pic: none
  Typing in the terminal counts like typing in the chat.
  > why would stuff typed into terminal be any different from messages typed and sent in the chat window?
- D111 | 2026-12-23 | mesh-sync.simplify#Q-60 | pic: images-last-open/deck-models-host.png
  The model list shows the models of the device running the chat. (picked)
- D112 | 2026-12-23 | mesh-sync.simplify#Q-61 | pic: images-last-open/deck-off-b.png
  That device is off: the model button is dimmed. (picked)
- D113 | 2026-12-23 | mesh-sync.simplify#L-14/off | pic: none
  Bar above the message box: "Laptop is offline.", with Continue here. (ticked)
- D114 | 2026-12-23 | mesh-sync.simplify#L-19/terminal | pic: none
  The terminal view shows the same bar. (ticked)
- D115 | 2026-12-23 | mesh-sync.simplify#L-14/chip | pic: none
  The device button below does not add "(offline)". (ticked)
- D116 | 2026-11-13 | mesh-sync.questions-13#S-5 | pic: none
  The bar appears when you open or type in the chat, not the moment the device drops. (approved)
- D117 | 2026-11-13 | mesh-sync.questions-12#Q-4 | pic: none
  A message that could not go stays in the box, marked "Not sent. Desktop went offline". (picked)
- D118 | 2026-12-23 | mesh-sync.simplify#L-13/maybe | pic: none
  A message that may have arrived says "Unconfirmed". (ticked)
- D119 | 2026-12-23 | mesh-sync.simplify#L-19/confirm | pic: none
  If it did arrive, the messages waiting behind it go by themselves. (ticked)
- D120 | 2026-12-23 | mesh-sync.simplify#L-14/connect | pic: none
  "Connecting to Phone…" shows while connecting. (ticked)
- D121 | 2026-12-23 | mesh-sync.simplify#L-14/update | pic: none
  This app is too old: "Update YouCoded to keep using this chat." (ticked)
- D122 | 2026-11-13 | mesh-sync.questions-12#Q-3 | pic: none
  Permission requests can be answered from any device, "Always allow" included. (picked)
- D123 | 2026-12-07 | mesh-sync.design-watching#W-12 | pic: none
  Which device answered.
  > it should just be a line added inside of an active/complete permission card when expanded
- D124 | 2026-11-14 | mesh-sync.questions-15#P-9 | pic: none
  No switch to keep a chat on one device.
  > from a ux/ui perspective, this would be fucking miserable
- D125 | 2026-12-22 | mesh-sync.simplify#L-10/pictures | pic: none
  Attached pictures show on every device.
  > this kinda seems like a core chat feature that should work across devices?
- D126 | 2026-12-22 | mesh-sync.simplify#Q-10 | pic: none
  Helpers' work downloads to a phone when you open the chat. (picked)
- D16 | 2026-12-22 | mesh-sync.simplify#L-4/anti | pic: none
  Antigravity chats sync too.
  > antigravity chats should not stay on the device they were made on
- D127 | 2026-12-22 | mesh-sync.simplify#L-10/project | pic: none
  They need their project on the device first; there is no "without files" choice. (ticked)
- D128 | 2026-12-22 | mesh-sync.simplify#L-10/notice | pic: none
  The Google notice is accepted once on the receiving computer. (ticked)
- D129 | 2026-12-22 | mesh-sync.simplify#L-10/phones | pic: none
  Phones running them is a later card.
  > need a follow up card to build out phone antigravity running/syncing
- D130 | 2026-11-11 | mesh-sync.questions-6#Q-3 | pic: none
  A phone stays awake for each reply; staying on longer is a setting people turn on. (picked)
- D131 | 2026-11-13 | mesh-sync.questions-13#Q-7 | pic: none
  A computer stays awake for a reply, 2 hours at most. (picked)
## resume | The Resume list | built
- D132 | 2026-12-06 | mesh-sync.design-chats#C-1 | pic: none
  One row per chat. The model shows only in the opened card.
  > instead show the device name next to a monitor icon styled kinda like the folder
- D133 | 2026-12-07 | mesh-sync.design-chats-2#D-2 | pic: none
  Cards stay easy to scan.
  > you're amking resume cards way too busy and difficult to glance through
- D134 | 2026-12-10 | mesh-sync.talk-only-offer#B-1 | pic: none
  Project not on this device: no other warning.
  > it should just show as a (Not Available) next to the project folder name on the session card
- D135 | 2026-12-23 | mesh-sync.simplify#L-14/resume | pic: none
  A chat still to arrive: "This chat isn't on this device yet." (ticked)
- D136 | 2026-12-07 | mesh-sync.design-chats-2#D-1 | pic: none
  Downloads use the normal loading bar with a clear end.
  > a standard youcoded loading bar with our spinner and the mb/mb in line with the bar
- D137 | 2026-12-23 | mesh-sync.simplify#L-13/search | pic: none
  Search finds words only in chats that ran on this computer, for the first release. (ticked)
## versions | Open a chat's second version | built
- D138 | 2026-11-07 | mesh-sync.questions#Q-6 | pic: none
  Accidental second versions are prevented.
  > our system should really eliminate the case where a user somehow accidentally ends up with two different copies
- D139 | 2026-12-22 | mesh-sync.simplify#Q-18 | pic: none
  The button, a split arrow, on the Resume card.
  > it should be a button in the top near tag/complete
- D37 | 2026-12-22 | mesh-sync.simplify#Q-29 | pic: images-simplify/r6-popup.png
  Its popup: "Second version", Read it, Resume conversation, Delete. ("An": typo.)
  > An copy of this conversation was continued differently on another device. You may read the outdated copy here.
- D140 | 2026-12-23 | mesh-sync.simplify#Q-35 | pic: none
  Several: "Other versions", "Copies of this conversation were continued differently on other devices. You may read the outdated copies here." (approved)
- D141 | 2026-12-22 | chat:DECISIONS.md | pic: none
  Resume conversation makes it a separate chat.
  > basically just creates a new conversation with (version 2) appended to the name
- D142 | 2026-12-23 | mesh-sync.simplify#Q-36 | pic: images-simplify/r6-read.png
  Reading is read-only and closes with the ✕; Delete and Resume conversation sit at the bottom. (approved)
- D143 | 2026-12-23 | mesh-sync.simplify#Q-37 | pic: none
  Delete asks: "Delete this version?", "This can't be undone. The original conversation isn't affected." (approved)
- D144 | 2026-12-23 | mesh-sync.simplify#L-19/comeback | pic: none
  A deleted version that comes back is not explained. (ticked)
- D145 | 2026-11-07 | mesh-sync.questions-2#Q-12 | pic: none
  Copies made on purpose are equals.
  > both should be treated as equals IFF forked manually/intentionally
- D146 | 2026-12-22 | chat:DECISIONS.md | pic: none
  "Continue this chat here?" for a chat continued on two devices at once: "Continuing here moves it to this device, and anything different on another device stays as a second version." Continue here, Cancel.
  > 3. ok
## projects | See, sync and stop syncing projects | current
- D17 | 2026-12-10 | mesh-sync.project-copy-2#S-6 | pic: none
  Enabling sync keeps the project in sync from then on.
  > this should actually enable sync for the project going forward
- D147 | 2026-12-10 | mesh-sync.project-copy#E-9 | pic: none
  It is the existing sync, history included.
  > this should literally be the same as enabling the existing sycn feature for a project
- D148 | 2026-11-12 | mesh-sync.questions-9#Q-2 | pic: none
  A project is listed on every device and downloaded only where you enable sync. (picked)
- D23 | 2026-12-25 | mesh-sync.simplify#Q-67 | pic: images-other-projects/list-a-pc.png
  Projects on other devices sit among yours, with a grey chip.
  > we should move the status chip to the top line in-line with names, then the file/chat counts under
- D149 | 2026-12-25 | mesh-sync.simplify#L-20/press | pic: none
  Pressing one opens "Enable sync for this project?" at once. (ticked)
- D150 | 2026-12-25 | mesh-sync.simplify#L-20/off | pic: none
  Its device is off: the download button there is greyed. (ticked)
- D151 | 2026-12-25 | mesh-sync.simplify#L-20/downloading | pic: none
  Its row while it downloads; to be redrawn.
  > we can clean this up significantly. look for exisitng similar ui elsewhere
- D152 | 2026-12-25 | mesh-sync.simplify#L-20/stop | pic: none
  Stop puts the row back as it was. (ticked)
- D153 | 2026-12-25 | mesh-sync.simplify#L-20/done | pic: none
  When finished it is an ordinary project marked "Synced". (ticked)
- D154 | 2026-12-25 | mesh-sync.simplify#L-20/silent | pic: none
  Nothing announces a project waiting elsewhere. (ticked)
- D155 | 2026-12-25 | mesh-sync.simplify#Q-68 | pic: none
  A device with no projects of its own; to be redrawn.
  > show the projects page with the unsynced project selected, and then new copy that basically says (this project is not synced, enable? or create a new project?)
- D156 | 2026-12-23 | mesh-sync.simplify#Q-54 | pic: images-synced/deck-box-a.png
  The box behind "Synced": small, with "Stop syncing" and a filled "Sync now". (picked)
- D157 | 2026-12-23 | mesh-sync.simplify#L-12/twice | pic: none
  A failure shows Try again; a second in a row adds Report bug and Diagnose. (ticked)
- D158 | 2026-12-23 | mesh-sync.simplify#L-12/offstop | pic: none
  With sync off in Settings the box has no Stop syncing. (ticked)
- D159 | 2026-12-23 | mesh-sync.simplify#Q-56 | pic: none
  It asks first: "The folder stays on all your devices but stops syncing." (approved)
- D24 | 2026-12-25 | mesh-sync.simplify#Q-70 | pic: none
  A stopped project can sync again, on all devices. (picked)
- D160 | 2026-12-25 | mesh-sync.simplify#L-20/stopped | pic: none
  Stopping takes it off the list on devices that don't have it. (ticked)
- D22 | 2026-12-22 | mesh-sync.simplify#L-5/needs | pic: none
  Sync problems fix themselves; anything shown must be something a person can act on.
  > most of this seems like it should auto resolve
- D161 | 2026-11-13 | mesh-sync.questions-13#S-10 | pic: none
  An edit beats a deletion; two different edits keep both files. (approved)
- D162 | 2026-11-13 | mesh-sync.questions-12#Q-5 | pic: none
  Two devices may work in one project at once, with no notice. (picked)
- D163 | 2026-12-23 | mesh-sync.simplify#L-19/branch | pic: none
  Switching branches changes the files on your other devices too. (ticked)
- D164 | 2026-12-22 | mesh-sync.simplify#Q-19 | pic: images-simplify/r5-move.png
  Moving a folder into sync: this title, both folder paths bold.
  > Move files and enable sync?
## copying | Download a project to this device | current
- D18 | 2026-12-11 | mesh-sync.project-copy-3#T-2 | pic: none
  The window's title and main button.
  > Enable sync for this project?
  > Enable sync and download
- D19 | 2026-12-25 | mesh-sync.simplify#Q-69 | pic: none
  Its first sentence, then its last paragraph (x and y are placeholders).
  > Files for "[project name]" are stored only on your laptop. Enabling sync to access project files on this device.
  > after downloading, changes to the project's files will automatically sync across your devices.
  > Sensitive files like x, and rebuildable files like y, are not transfered between devices
  Unsettled: 2026-12-11, mesh-sync.project-copy-3#T-2: "This chat's project folder is on Desktop, but is not stored on this device." The newer words answered for Projects only; a chat can open the window too. "Enabling" may be a typo for "Enable".
- D165 | 2026-12-10 | mesh-sync.project-copy#Q-4 | pic: none
  One card shows the space needed against the space free. (picked)
- D166 | 2026-12-25 | mesh-sync.simplify#L-20/nosize | pic: none
  No size box until the size is known; the button stays greyed. (ticked)
- D167 | 2026-12-23 | mesh-sync.simplify#L-19/space | pic: none
  Not enough room: the free space shows once; the red box says "Not enough room." (ticked)
- D168 | 2026-12-10 | mesh-sync.project-copy#P-8 | pic: none
  Same name already here: "Is this the same project?" (approved)
- D169 | 2026-12-10 | mesh-sync.project-copy-2#Q-2 | pic: none
  In a chat, a strip above the message box shows the bar, the sizes and Stop.
  > remove the bottom "you can keep chatting" line
- D170 | 2026-12-10 | mesh-sync.project-copy#P-7 | pic: none
  An interrupted copy carries on from where it was.
  > shouldnt fully restart the download from scratch
- D171 | 2026-12-10 | mesh-sync.project-copy-2#Q-3 | pic: none
  The other device is off: the strip says it is waiting. (picked)
- D172 | 2026-12-11 | mesh-sync.project-copy-3#W-4/c1 | pic: none
  A second copy says "Waiting for its turn" and starts by itself. (ticked)
- D173 | 2026-12-10 | mesh-sync.project-copy-2#S-5 | pic: none
  Stop leaves one grey line. (approved)
- D174 | 2026-12-10 | mesh-sync.project-copy-2#S-4 | pic: none
  When done, one line without a bar; the chat then uses the files by itself.
  > Project name sync is complete. The assistant may now access this project's files
- D175 | 2026-12-23 | mesh-sync.simplify#L-15/late | pic: none
  That line shows only once the files can be used; nothing is added under it.
  > what?
## files | Open big files, get deleted ones back | built
- D21 | 2026-12-23 | mesh-sync.simplify#L-18/fifty | pic: none
  Files over 50 MB travel between devices. (ticked)
- D176 | 2026-12-23 | mesh-sync.simplify#L-9/computers | pic: none
  Computers get everything by themselves. (ticked)
- D177 | 2026-12-23 | mesh-sync.simplify#L-9/tap | pic: none
  On a phone a tap downloads a big file at once, on mobile data too; the size shows first. (ticked)
- D178 | 2026-12-23 | mesh-sync.simplify#Q-47 | pic: images-bigfiles-3/phone-not-here.png
  Not here: one round button in the same place everywhere, with the size. (approved)
- D179 | 2026-12-23 | mesh-sync.simplify#Q-48 | pic: images-bigfiles-3/phone-downloading.png
  Downloading: the button becomes a ring with stop inside. (approved)
- D180 | 2026-12-23 | mesh-sync.simplify#Q-49 | pic: none
  Opening one uses the usual file screen.
  > x should be at the top right. like every single other page in the app
- D181 | 2026-12-23 | mesh-sync.simplify#L-9/open | pic: none
  It opens when done if you are still looking. (ticked)
- D182 | 2026-12-23 | mesh-sync.simplify#L-9/stop | pic: none
  A stopped download stays stopped until tapped. (ticked)
- D183 | 2026-12-23 | mesh-sync.simplify#L-9/room | pic: none
  "Not enough room" carries on by itself once there is space. (ticked)
- D184 | 2026-12-23 | mesh-sync.simplify#Q-52 | pic: none
  "Desktop is off. This carries on by itself when it is back on." and "Not enough room. 20 MB free on this device." (approved)
- D185 | 2026-12-23 | mesh-sync.simplify#L-13/waiting | pic: none
  No device named: just "Waiting". (ticked)
- D186 | 2026-12-23 | mesh-sync.simplify#Q-43 | pic: none
  No total still to come, anywhere.
  > a user would read a as an error
- D187 | 2026-12-23 | mesh-sync.simplify#L-11/video | pic: none
  A video says "Video", with a film icon. (ticked)
- D188 | 2026-12-23 | mesh-sync.simplify#L-11/wait | pic: none
  Copy path and comments wait until the file is here. (ticked)
- D189 | 2026-12-23 | mesh-sync.simplify#Q-58 | pic: none
  The Android app gets a Download button that saves to Downloads. (picked)
- D190 | 2026-12-13 | mesh-sync.design-2#S-3 | pic: none
  Files that sync removed: a row in Backup & sync.
  > match the styling of "sync log" under history and have it say "restore deleted files"
## pairing | Pair devices | built
- D191 | 2026-11-14 | mesh-sync.questions-14#U-5 | pic: none
  No account. A device joins by pairing with one you have. (approved)
- D192 | 2026-11-13 | mesh-sync.questions-12#Q-10 | pic: none
  Scan a QR code, or type a code. (picked)
- D193 | 2026-11-14 | mesh-sync.questions-15#P-14 | pic: none
  The typed code has 19 characters. (picked)
- D27 | 2026-12-23 | mesh-sync.simplify#Q-62 | pic: none
  Beside the code; both ways show at once.
  > open youcoded, then Settings > Devices > Join. Scan or type the code below. Codes reset in (xm)
- D194 | 2026-12-07 | mesh-sync.review-devices#R-3 | pic: none
  An expired code.
  > it should just reset automatically without a "get a new code" button/screen
- D195 | 2026-12-07 | mesh-sync.review-devices#R-4 | pic: none
  Joining opens the camera, with a link to type instead. (approved)
- D196 | 2026-12-23 | mesh-sync.simplify#L-16/scan | pic: none
  Camera screen: "Join your devices", "On a device you already use, open Settings > Devices > Add a device. Point this camera at the code.", "Type a code instead". (ticked)
- D197 | 2026-12-23 | mesh-sync.simplify#L-16/type | pic: none
  Typing screen: "Type the code", "The code is on your other device, under Settings > Devices > Add a device." (ticked)
- D198 | 2026-12-23 | mesh-sync.simplify#L-16/conn | pic: none
  Then "Connecting to the other device". (ticked)
- D26 | 2026-12-22 | mesh-sync.simplify#Q-13 | pic: images-simplify/r4-pair.png
  Both devices show this screen, with the same words while waiting. (Double "should": typo.)
  > Pair this device?
  > Pair (bold *Device name*)? It should should show this number:
  > This will unify additional paired devices into a network consisting of:
- D199 | 2026-12-22 | mesh-sync.simplify#L-1/match | pic: none
  Both devices confirm the number. (ticked)
- D25 | 2026-12-22 | mesh-sync.simplify#Q-3 | pic: none
  Joining two groups joins every device; the others follow by themselves.
  > pairing two sets of devices should pair all devices in both sets
- D29 | 2026-12-22 | mesh-sync.simplify#Q-23 | pic: images-simplify/r5-paired.png
  A device that followed shows this, then the names.
  > just keep "this phone is now paired with:"
- D200 | 2026-11-12 | mesh-sync.questions-11#Q-1 | pic: none
  Both sides hold chats: combine everything, or cancel.
  > need to be weary of potential data loss or duplication
- D28 | 2026-12-23 | mesh-sync.simplify#Q-63 | pic: none
  "Combine your devices?" shows the two counts, with no sentence above.
  > remove the notihing is deleted line
- D201 | 2026-12-07 | mesh-sync.review-devices#R-6 | pic: none
  Nor any extra text under them.
  > everything below the device groups is just confusing and wasting space
- D202 | 2026-12-12 | mesh-sync.walkthrough-1#W-2/d | pic: none
  It is skipped when neither device has anything. (ticked)
- D203 | 2026-11-12 | mesh-sync.questions-11#Q-2 | pic: none
  A project name on both sides: ask "Is this the same project?" (picked)
- D204 | 2026-12-13 | mesh-sync.design-2#S-1 | pic: none
  A phone asks once, in a popup after pairing, to keep syncing when closed. (picked)
- D205 | 2026-12-23 | mesh-sync.simplify#L-16/bg | pic: none
  It says "Keep syncing when the app is closed", "Allow YouCoded to keep running so your devices stay up to date." (ticked)
- D30 | 2026-12-06 | chat:design.md | pic: none
  No fingerprint, PIN or password to add or remove a device. (no exact words found)
  Unsettled: 2026-12-05, mesh-sync.design-devices#B-6: he approved a screen where adding or removing needs the device's own unlock.
- D206 | 2026-11-14 | mesh-sync.questions-15#P-3 | pic: none
  Linux without a password safe: it refuses and explains. (picked)
- D207 | 2026-12-22 | mesh-sync.simplify#L-2 | pic: images-simplify/r4-away.png
  Away over 90 days: "Pair this phone again", with Pair again and Later.
  > disconnected from a paired network for (more than 30 days? or whatever threshold is).
  > You must pair it again to access new chats and files on your other devices. Existing chats and projects remain on this device.
- D208 | 2026-12-13 | mesh-sync.design-2#S-2 | pic: none
  A phone that lost its key also gets a window with Pair again.
  > also the popup on opening the app
## devices | The Devices page in Settings | built
- D209 | 2026-12-09 | mesh-sync.built-screens#A-1 | pic: none
  Devices has its own row in Settings, under Backup & sync. (approved)
  Unsettled: 2026-12-13, mesh-sync.design-2#S-6: "devices should become a "pair devices" row inside the backup and sync panel that opens this secondary page? idk"
- D210 | 2026-12-07 | mesh-sync.review-devices#R-2 | pic: none
  This device first, then the others, then Add a device and Join.
  > change "your other devices" to "paired devices" and make the "join another set of devices" button look like an actual button
- D211 | 2026-12-05 | mesh-sync.design-devices#C-1 | pic: none
  Devices are listed as rows. (picked)
- D31 | 2026-12-23 | mesh-sync.simplify#L-17/wifi | pic: none
  Every switch sits below the lists of devices, "Connect directly on home wifi" included.
  > these toggle should all be below the lists of devices
- D212 | 2026-12-23 | mesh-sync.simplify#L-17/wifidrop | pic: none
  That switch has no line under it. (ticked)
- D32 | 2026-12-22 | mesh-sync.simplify#Q-25 | pic: none
  Switch "Enable cloud caching", on to start. Its description:
  > Temporarily hold your encrypted messages on youcoded's server if any of your devices are offline, so they can catch up later. All content is deleted immediately upon confirmation of delivery to all devices.
  Unsettled: 2026-12-22, mesh-sync.simplify#Q-15: "Enable cloud caching?" The question mark goes by his tick of 2026-12-25. The deck also says a message a device never collects is deleted after 30 days, not on delivery.
- D213 | 2026-12-22 | mesh-sync.simplify#L-4/hold | pic: none
  It counts for all your devices; press it on one. (ticked)
- D33 | 2026-12-22 | mesh-sync.simplify#Q-11 | pic: none
  Switch "Save old chats in full", computers only, on for the super-host.
  > any computer with the "keep old chats" enabled should.
  Unsettled: 2026-12-22, mesh-sync.simplify#Q-16: "this needs work. copy is ass." The name shown since is not his.
- D214 | 2026-12-23 | mesh-sync.simplify#Q-39 | pic: none
  It shows the space really used on this computer. (picked)
- D34 | 2026-12-13 | mesh-sync.design-2#S-4 | pic: none
  A connected device says how it is connected, not "Online".
  > "Direct local connection", "connected via youcoded mesh relay"
  Unsettled: 2026-12-22, mesh-sync.simplify#Q-25: "youcoded's server", where he had written "relay" before.
- D36 | 2026-12-17 | mesh-sync.self-hosting#S-1 | pic: none
  The cog opens a small menu; on a phone, Rename only. Only this device can be renamed.
  > a little settings cog or something on the 'this device' row that lets me promote this device to superhost or rename it
- D215 | 2026-12-17 | mesh-sync.self-hosting#S-4 | pic: none
  Where the tag sits.
  > a "super-host" tag. on the righthand side of the card
- D216 | 2026-12-23 | mesh-sync.simplify#L-17/unpaired | pic: none
  Nothing paired: no sentence, just the buttons. (ticked)
- D35 | 2026-12-05 | mesh-sync.design-devices#C-8 | pic: none
  Remove asks in a short window. Devices it added are listed, with a line on why.
  > i think we should default to not ticking them
  > if your laptop was lost or stolen, you may want to review these devices added by laptop
- D217 | 2026-12-23 | mesh-sync.simplify#L-17/remove | pic: none
  It says "Laptop stops getting new chats. Chats that run on it move to your other devices." and "Anything it had not sent is lost unless you add it again." (ticked)
- D218 | 2026-12-22 | mesh-sync.simplify#Q-12 | pic: none
  A removed device is out for good unless paired again. (picked)
- D219 | 2026-12-07 | mesh-sync.review-devices#R-14 | pic: none
  It says it was removed, then shows as not paired. (approved)
- D220 | 2026-12-07 | mesh-sync.review-devices#R-13 | pic: none
  Other devices get a notice of each device added or removed, until Dismiss. (approved)
- D221 | 2026-12-23 | mesh-sync.simplify#L-17/stale | pic: none
  Unseen for a month, one popup: "Not on for 34 days", "Remove it from your devices?" (ticked)
- D222 | 2026-12-13 | mesh-sync.design-2#S-2 | pic: none
  A phone that must pair again: a red box in place of its own row. Other devices get red dots.
  > this, but red with the "pair again" button inside it at the bottom.
  > make dots red with "Unavailable - please re-pair your device."
- D223 | 2026-12-23 | mesh-sync.simplify#L-17/clock | pic: none
  Clocks differ: a notice and a box on top: "Clocks don't match", "Laptop's clock is about 5 minutes behind this device's, so direct connections at home are paused. Turn on automatic date and time on both devices." (ticked)
- D224 | 2026-12-23 | mesh-sync.simplify#L-17/ask | pic: none
  Before the computer's own network question: "Allow YouCoded on your network?", "Your computer is about to ask whether YouCoded may find other devices on your network. Choose Allow, so your devices can connect directly on your wifi." (ticked)
- D225 | 2026-12-07 | mesh-sync.design-chats-3#S-2 | pic: none
  The (i) is its own page, with a back arrow in the title. (approved)
- D226 | 2026-11-14 | mesh-sync.questions-14#U-11 | pic: none
  Every paired device is fully trusted, and the (i) says what that risks.
  > adequeately explain risks
## superhost | Keep one computer always on as the super-host | built
- D227 | 2026-12-17 | mesh-sync.self-hosting#Q-4 | pic: none
  One at most. Choosing another moves the role, after a confirm.
  > no reason to have multiple always-on once you have the first already
- D228 | 2026-12-17 | mesh-sync.self-hosting#Q-1 | pic: none
  It is the normal app with a switch, off to start.
  > basically the full youcoded app with the switch
- D229 | 2026-12-17 | mesh-sync.self-hosting#S-2 | pic: none
  Turning it on shows a small window first. (picked)
- D230 | 2026-12-17 | mesh-sync.self-hosting#Q-5 | pic: none
  That window and its page say messages pass through our server away from home. (picked)
- D231 | 2026-12-23 | mesh-sync.simplify#L-18/kept | pic: none
  The line reads "Messages sent while you are away from home pass through our server." (ticked)
- D232 | 2026-12-17 | mesh-sync.self-hosting#Q-3 | pic: none
  It stays awake while plugged in. (picked)
- D233 | 2026-12-18 | mesh-sync.self-hosting#W-4/c5 | pic: none
  It updates itself at 3 am, never during a reply. (ticked)
- D234 | 2026-12-17 | mesh-sync.self-hosting#Q-7 | pic: none
  It is switched off only on that computer. (picked)
- D235 | 2026-12-18 | mesh-sync.self-hosting#E-1/e8 | pic: none
  Switched off, it stays paired and keeps its copy. (ticked)
- D236 | 2026-12-18 | mesh-sync.self-hosting#E-1/e4 | pic: none
  Closing the window keeps it running, with a small icon to quit. (ticked)
- D237 | 2026-12-18 | mesh-sync.self-hosting#E-1/e5 | pic: none
  It starts when you log in. (ticked)
- D238 | 2026-12-17 | mesh-sync.self-hosting#S-5 | pic: none
  Unreachable for an hour: a box that clears by itself.
  > warning box inside the row/cards
- D239 | 2026-12-23 | mesh-sync.simplify#L-17/host | pic: none
  It says "Not reachable since 5:59 AM", "Our server is holding your chats until the super-host is back. Check that it is on and online." (ticked)
- D240 | 2026-12-18 | mesh-sync.self-hosting#Q-1 | pic: none
  With no monitor: plug one in once, use Remote access, or set it up over SSH. (picked)
- D241 | 2026-12-18 | mesh-sync.self-hosting#W-4/c3 | pic: none
  The setup command is "youcoded-superhost setup". (ticked)
- D242 | 2026-12-18 | mesh-sync.self-hosting#R-1 | pic: none
  A Raspberry Pi version follows right after the first release. (approved)
- D243 | 2026-12-17 | mesh-sync.self-hosting#Q-8 | pic: none
  Your own routes from outside, such as Tailscale, come later. (picked)
## server | What our server does and says | built
- D244 | 2026-11-14 | mesh-sync.questions-14#U-6 | pic: none
  Only your devices can read what syncs; keys never leave them. (approved)
- D245 | 2026-11-14 | mesh-sync.questions-15#P-4 | pic: none
  Say "end-to-end encrypted", with a few short, honest caveats.
  > with a handful of honest (but much more clear/concise) caveats
- D246 | 2026-11-14 | mesh-sync.questions-14#U-7 | pic: none
  Three routes, none required: same wifi, your super-host, our server. (approved)
- D247 | 2026-11-14 | mesh-sync.questions-14#U-8 | pic: none
  It holds up to 30 days and 1 GB, then lets the oldest chats go. (approved)
- D248 | 2026-11-13 | mesh-sync.questions-13#Q-4 | pic: none
  It erases everything after 90 days with no device connecting. (picked)
- D249 | 2026-11-14 | mesh-sync.questions-15#R-3 | pic: none
  When full, it says so only where it matters.
  > when it is actually directly impacting a chat that a user is trying to resume
- D250 | 2026-11-13 | mesh-sync.questions-12#Q-11 | pic: none
  No sign-in at launch. (picked)
- D251 | 2026-11-13 | mesh-sync.questions-12#Q-13 | pic: none
  With a super-host, it steps in only while that is unreachable. (picked)
- D252 | 2026-11-11 | mesh-sync.questions-7#Q-8 | pic: none
  What it costs people.
  > for the time being it's just going to be free for everyone at our current fixed limits
## backup | Backup & sync after the switch | current
- D41 | 2026-11-13 | mesh-sync.questions-13#Q-1 | pic: none
  GitHub stops syncing at the update, whether or not a second device is paired.
  > it should switch to github 1-way backup
- D253 | 2026-11-13 | mesh-sync.questions-13#Q-2 | pic: none
  Everyone gets one-way backup to any of the three.
  > all cross-device live syncing happens through the new system
- D254 | 2026-11-14 | mesh-sync.questions-14#U-18 | pic: none
  Daily Google Drive and iCloud backups keep including chats. (approved)
- D255 | 2026-12-22 | mesh-sync.simplify#L-10/backup | pic: none
  Antigravity chats are left out of the GitHub sync and daily backups. (ticked)
- D256 | 2026-12-12 | mesh-sync.walkthrough-1#Q-1 | pic: none
  "Restore from backup" sits in Backup & sync.
  > the post-mesh goal is for all of google drive, github, and icloud to be treated as equals?
  Unsettled: 2026-11-14, mesh-sync.questions-14#U-14: he approved leaving the backup rebuild out of this build. Whether Drive and iCloud restore wait is not said.
- D257 | 2026-12-12 | mesh-sync.walkthrough-1#Q-2 | pic: images-walkthrough-1/q-status-pill.png
  The last upload shows as a tinted pill. (picked)
- D258 | 2026-12-12 | mesh-sync.walkthrough-1#Q-3 | pic: none
  The switch-over sorts itself out without a notice.
  > a user really shouldnt have to think about this
- D259 | 2026-11-12 | mesh-sync.questions-10#Q-4 | pic: none
  The later rebuild: a switch for each kind of content.
  > switches for individual/specific projects
- D260 | 2026-11-12 | mesh-sync.questions-10#Q-5 | pic: none
  In it, unlocked backup is the starting choice.
  > with honest warnings and confirmation
- D261 | 2026-11-12 | mesh-sync.questions-11#Q-3 | pic: none
  In it, any one device backs up for all. (picked)
## remote | One Remote access for all devices | planned
- D262 | 2026-12-19 | mesh-sync.remote#Q-1 | pic: none
  Comes right after the first release; today's stays as it is until then. (picked)
- D263 | 2026-12-12 | mesh-sync.walkthrough-1#W-1/r4 | pic: none
  Remote access is not hidden by Devices.
  > i do still want users to be able to access their youcoded from a browser/safari
- D264 | 2026-12-19 | mesh-sync.remote#U-1 | pic: none
  One YouCoded from anywhere, with every chat, never choosing a device. (approved)
- D265 | 2026-12-19 | mesh-sync.remote#U-5 | pic: none
  Settings has one Remote access place. (approved)
- D266 | 2026-12-19 | mesh-sync.remote#Q-3 | pic: none
  The super-host answers, or any device that is on. (picked)
- D267 | 2026-12-19 | mesh-sync.remote#Q-6 | pic: none
  If that device goes off, the visit moves to another by itself. (picked)
- D268 | 2026-12-19 | mesh-sync.remote#Q-4 | pic: none
  A plain browser must work. (picked)
- D269 | 2026-12-19 | mesh-sync.remote#Q-7 | pic: none
  A visit cannot add, remove or promote devices. (picked)
- D270 | 2026-12-19 | mesh-sync.remote#Q-2 | pic: none
  Tailscale or our server: undecided.
  > need to disucss further later
- D271 | 2026-12-19 | mesh-sync.remote#Q-5 | pic: none
  How a browser proves it is you: undecided.
  > this would require a much more thoughtful discussion
## release | What ships first, and how | current
- D40 | 2026-12-25 | agent-workflow#P-mesh | pic: none
  Nothing of Mesh goes into the app before then.
  > maintain mesh as its own branch until it is ready to fully replace/remove github sync
- D272 | 2026-11-14 | mesh-sync.questions-14#U-13 | pic: none
  One release for everyone. (approved)
- D42 | 2026-12-22 | mesh-sync.simplify#Q-7 | pic: none
  Home wifi syncing is in the first release. (picked)
- D273 | 2026-12-22 | mesh-sync.simplify#Q-4 | pic: none
  Phones keep every chat in the first release. (picked)
- D274 | 2026-12-18 | mesh-sync.self-hosting#R-1 | pic: none
  It waits for the super-host switch. (approved)
- D275 | 2026-12-22 | chat:DECISIONS.md | pic: none
  Antigravity chats are in it, built last, existing chats included; held back if the two-computer test fails.
  > 1. yes 2. yes
- D276 | 2026-11-14 | mesh-sync.questions-15#S-2 | pic: none
  Each system is tested somewhere real first. (picked)
- D277 | 2026-12-22 | mesh-sync.simplify#Q-8 | pic: none
  Security check, with no paid outside expert.
  > u can use both claude opus and gemini neon (via antigravity cli) to conduct an independent non-claude security review
- D278 | 2026-11-14 | mesh-sync.questions-14#U-17 | pic: none
  That check also attacks the system.
  > check it against standards and also do basic whitehat styling pen-testing on the system
- D279 | 2026-11-14 | mesh-sync.questions-15#R-1 | pic: none
  Paying for the server.
  > not going to pay just yet
- D280 | 2026-11-14 | mesh-sync.questions-14#U-14 | pic: none
  Not in this build: alerts across devices, syncing the assistant's setup, word-by-word Claude Code chats. (approved)
