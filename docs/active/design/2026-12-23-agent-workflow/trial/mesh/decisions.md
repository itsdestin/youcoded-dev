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
  Approved row sync: “Enable sync”, not “Turn on sync”.
  Approved row sync: You changed it to “Enable” twice in Mesh. The app still says “Turn on sync”, so those places would change too.
- D20 | 2026-12-23 | mesh-sync.simplify#L-15/files | pic: none
  A project is "synced", not "shared".
  > when have we ever used the term "shared" for projects? do you mean synced?
- D69 | 2026-12-25 | agent-workflow#L-decide/chat | pic: none
  "Chat" does not have to replace "conversation" or "session".
  > no i dont like this
- D70 | 2026-12-25 | agent-workflow#L-decide/helper | pic: none
  "Helper", not "specialist" or "sub-agent". (ticked)
  Approved row helper: “Helper”, not “specialist” or “sub-agent”.
  Approved row helper: The app uses “helper” and “specialist”, and Mesh added “sub-agent”.
- D71 | 2026-12-25 | agent-workflow#L-decide/ask | pic: none
  Only yes-or-no popups may ask a question. (ticked)
  Approved row ask: Yes-or-no popups may ask a question. Everything else is a statement.
  Approved row ask: You wrote “Pair this device?” yourself. You also wrote “Enable cloud caching?” for a switch, which would become “Enable cloud caching”.
- D72 | 2026-12-25 | agent-workflow#L-decide/caps | pic: none
  Only the first word of a label gets a capital. (ticked)
  Approved row caps: Only the first word of a label gets a capital letter.
  Approved row caps: You approved this for the whole app, but sometimes type “Global Context”. Agents would follow the approved style unless you say to keep your capitals.
- D73 | 2026-12-25 | agent-workflow#L-decide/info | pic: none
  One short line if people need it to decide; extra goes behind an (i). (ticked)
  Approved row info: One short line if people need it to decide. Anything extra goes behind an (i).
  Approved row info: You have chosen each of these at different times.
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
  Question: What should closing the window do on a computer that is hosting chats?
  Approved proposal: Pick one.
  Approved option: Finish the reply, then quit
  Approved option pro: Closing still means closing; nothing lingers once the work is done.
  Approved option pro: An opt-in setting, Keep this computer available, adds running in the background and starting with the computer for people who want an always-ready host.
  Approved option con: Without the setting, a closed app is an offline host and other devices see Continue here.
- D75 | 2026-11-10 | mesh-sync.questions-5#S-1 | pic: none
  It quits at once when every finished reply has reached the other devices. It does not wait for a running reply. (approved)
  Approved headline: Closing the host: the normal close menu, then quit at once, as long as every finished reply has already reached your other devices.
  Approved change: Closing shows today's close menu, where you set flags or mark chats complete. A chat you mark complete closes on every device. A chat you do not mark stays in the list on your other devices with a notice that its host disconnected and an offer to host it there.
  Approved notice: The app does not wait for a reply that is still running. That half-finished reply is dropped, and whichever device hosts the chat next carries on from the last finished reply.
- D76 | 2026-11-12 | mesh-sync.questions-9#Q-3 | pic: none
  Reaching our server or the super-host counts as sent. (picked)
  Question: When you quit the host and none of your other devices is on, what counts as safely sent?
  Approved proposal: Pick one.
  Approved option: Reaching the relay or your super-host counts
  Approved option pro: Quitting is instant in the normal case. Your other devices collect the lines when they wake.
  Approved option pro: This is what the relay is for.
  Approved option con: For up to 48 hours those lines exist only on the device you just quit and on the relay, in locked form.
  Outdated: the 48 hours. Our server now holds messages up to 30 days (D247).
- D77 | 2026-11-12 | mesh-sync.questions-9#Q-4 | pic: none
  Unsent project files get a few seconds to go first.
  > kinda confused about this flow still. how would another device learn if it may not have newer files from the host? and how would we reconcile
  Question: Should quitting wait for unsent project file changes?
  Approved proposal: Pick one.
  Approved option: Send them first, for a few seconds at most, then quit and say so if anything is left
  Approved option pro: Chat and files nearly always match on your other devices.
  Approved option pro: Never hangs: after the short limit it quits and shows the same 'some chats may not have synced' line.
  Approved option con: Quitting can take a few seconds longer after a file edit.
- D78 | 2026-11-10 | mesh-sync.questions-5#Q-5 | pic: none
  If something could not be sent, it still quits, and the close window says so.
  > offline - some chats may not have synced.
  Question: You close the host while it is offline, so its finished replies cannot reach your other devices. What should happen?
  Approved proposal: The replies are safe on this computer either way. The question is only whether you are told.
  Approved option: Quit, and say so in the close menu
  Approved option pro: The close menu shows one line: 2 replies have not reached your other devices; they will go out when this computer is next on.
  Approved option pro: You are never stuck unable to close.
  Approved option con: Until this computer is next on, other devices show the chat without those replies, and say so.
- D79 | 2026-11-13 | mesh-sync.questions-13#S-1 | pic: none
  That line depends on having other devices. (approved)
  Approved headline: The quit warning depends on how many devices you have.
  Approved change: One device: never shown. Two or more devices: shown only when something has not left this device, which is rare with the relay or a super-host. Two or more devices with no relay, no super-host and the others off, where it would show on every quit: explained once, and after that the chat list's 'waiting' label carries it. 'Waiting' is the label already agreed in round 7 for a chat that has not reached your other devices.
  Approved notice: No means you want it shown every time in that last case, or something else; say which in the note.
## deleting | Delete a chat everywhere | planned
- D80 | 2026-12-22 | mesh-sync.simplify#Q-6 | pic: none
  Comes right after the first release. (picked)
  Question: Should deleting a chat everywhere, with 30 days in “Recently deleted”, be in the first release?
  Approved proposal: Leave it for right after the first release, designed on drawings.
  Approved option: After the first release
  Approved option pro: Release isn't delayed, and nothing you can do today is lost.
  Approved option pro: Deleting is hard to undo, so it gets proper design and testing.
  Approved option con: Until then chats can't be removed through the app.
- D81 | 2026-11-14 | mesh-sync.questions-14#U-12 | pic: none
  Deleting a chat deletes it on every device, with 30 days in "Recently deleted" on each. (approved)
  Approved headline: Deleting a chat deletes it on every device, with 30 days in Recently deleted on each. Deleting is new; it does not exist today.
  Approved change: A device that was off for weeks obeys the deletion when it returns and does not bring the chat back. Until the backup rebuild, a deleted chat still exists in the GitHub backup's history.
  Approved notice: Fails means delete should behave differently.
- D82 | 2026-11-13 | mesh-sync.questions-13#S-7 | pic: none
  It stops a reply running in that chat, on whichever device runs it. (approved)
  Approved headline: Deleting a chat stops a reply that is running in it, on whichever device hosts it.
  Approved change: You decided a deleted chat is deleted everywhere and can be brought back for 30 days. Today no chat can be deleted at all, so this is new. Whether to ask 'this chat is still working, delete anyway?' will be on the picture review for that screen.
  Approved notice: No means the reply should be left to finish first.
- D83 | 2026-11-14 | mesh-sync.questions-15#C-6 | pic: none
  Deleting many chats at once is held for 24 hours on other devices, with Undo. (picked)
  Question: Should deleting many chats at once wait a day before erasing on your other devices?
  Approved proposal: If you delete more than 5 chats within 10 minutes, or any chat used in the last 7 days, your other devices hold the deletion for 24 hours and show 'Phone deleted 212 chats. Undo?' before anything is erased. It changes how delete behaves.
  Approved option: A 24-hour hold with Undo
  Approved option pro: A mistake can be undone.
  Approved option con: Other devices keep the chats a day longer.
## moving | Move a chat to another device | built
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
  Approved row commands: Keep “2 commands running in the background will stop.” and “1 helper still working will stop.”
  Approved row commands: Moving away from this device.
- D88 | 2026-12-23 | mesh-sync.simplify#L-15/wait | pic: none
  It says "The switch waits for a running reply to end." (ticked)
  Approved row wait: Keep “The switch waits for a running reply to end.”
  Approved row wait: The move window.
- D10 | 2026-12-22 | mesh-sync.simplify#L-8/busy | pic: none
  The move then happens by itself. (ticked)
  Approved row busy: Other device still replying: the move waits, then happens
  Approved row busy: New. Today it refuses and you try again.
- D6 | 2026-12-23 | mesh-sync.simplify#L-15/refused | pic: none
  Project missing on the receiving device, in either direction: offer to sync it first.
  > i thought we had built an entire process/ui to sync projects first if not yet present?
- D8 | 2026-12-09 | mesh-sync.built-screens#B-9 | pic: none
  A missing model never blocks; offer another.
  > i should be allowed to just resume with a different model
- D9 | 2026-12-22 | mesh-sync.simplify#Q-17 | pic: images-simplify/r4-fail-signin.png
  Signed out: the chat stays, with Sign in and Send back, and starts by itself after signing in.
  > for "claude isn't signed in on this device", we should probably offer a signe in button?
  Question: A moved chat will not start. Where do you see that?
  Approved proposal: Say the reason, with Try again and Send back to Laptop.
  Approved option: Above message box
  Approved option pro: Stays until dealt with. You can still read the chat.
  Approved option con: Easy to overlook on a big screen.
- D92 | 2026-12-22 | mesh-sync.simplify#L-8/install | pic: none
  Claude Code missing: an Install button, before the move. (ticked)
  Approved row install: Checked before the move. The button exists today.
- D93 | 2026-12-22 | mesh-sync.simplify#L-8/checking | pic: none
  Devices still comparing the chat: the app retries by itself. (ticked)
  Approved row checking: Devices still comparing the chat: the app retries itself
  Approved row checking: New. Today you try again.
- D94 | 2026-12-22 | mesh-sync.simplify#L-8/space | pic: none
  No room, or chat too big: it says so and does not move. (ticked)
  Approved row space: No button: the app has no safe way to free space for you.
- D95 | 2026-12-22 | mesh-sync.simplify#L-1/unsent | pic: none
  No move while a message is unconfirmed; it says why. (ticked)
  Approved row unsent: A move is refused while a message isn’t confirmed as sent
  Approved row unsent: The app says why.
  Approved row unsent: It waits until it knows, so a chat may stay put until you sort that message out.
- D96 | 2026-12-22 | mesh-sync.simplify#L-1/mode | pic: none
  Mode and model are locked during a move. (ticked)
  Approved row mode: Mode and model can’t be changed while a chat is moving
  Approved row mode: For the few moments a move takes.
  Approved row mode: The controls refuse until the move ends.
- D97 | 2026-12-22 | mesh-sync.simplify#Q-27 | pic: images-simplify/r5-downloading.png
  Messages still arriving; it starts by itself after.
  > just "Downloading messages..."
- D98 | 2026-12-09 | mesh-sync.built-screens#C-4 | pic: none
  Continuing shows no loading bar.
  > "continuing" doesn't sound like it should be a process or verb that requires loading?
- D11 | 2026-12-22 | mesh-sync.simplify#Q-28 | pic: none
  Won't start, cause unknown: retry once, then the red error box with Report bug and Send back.
  > buttons should be in same row as text. simplify to "Chat failed" on narrow screens
  Approved headline: A chat that won’t start for an unknown reason: right?
  Approved proposal: The app retries once by itself. If that fails: the error box, with Report bug and Send back. Every sentence shown already exists. Sending the real reason is still to build.
## continuing | Continue a chat here that ran on another device | built
- D7 | 2026-12-11 | mesh-sync.project-copy-3#T-1 | pic: none
  That popup is titled "Continue on this device". Its two buttons; the first opens "Enable sync for this project?".
  > Enable sync for this project
  > Continue without project files
- D89 | 2026-12-10 | mesh-sync.project-copy#P-3 | pic: none
  The other device is off: the sync button is greyed, with the reason on hover, or press and hold on a phone. (approved)
  Approved headline: When the other device is off, the second button is greyed and the reason shows only in a hover hint (press-and-hold on a phone).
  Approved change: The greyed button gets the app's own hover hint: 'Phone is off. Turn it on to copy the project.' Nothing else changes; the main button still works.
  Approved notice: On a computer the reason appears after resting the pointer on the greyed button. On a phone a quick tap on it does nothing; pressing and holding shows the same hint, which is how every hint in the app works on a phone.
  Approved risk: A phone user who only taps may not find out why it is greyed. A tap could show the hint too, but that would be a second way of showing hints that no other control has.
- D90 | 2026-11-09 | mesh-sync.questions-4#Q-11 | pic: none
  Without its files, the assistant gets a note saying so.
  > attached at the end of the transcript or injected before the first response on a new device
  Question: How should a chat open on a device that does not have its folder?
  Approved proposal: Pick one. Where the folder is a synced project, each also offers to fetch it, with the storage confirmation you asked for.
  Approved option: Talk here; files stay there
  Approved option pro: The assistant has the whole chat and can answer, explain and plan, and is told plainly that the files are on another device.
  Approved option pro: A banner names that device. If it is online, the chat can simply run there and you type from here.
  Approved option con: It cannot read or change that folder's files from here, and says so when asked.
- D91 | 2026-11-09 | mesh-sync.questions-4#Q-12 | pic: none
  The chat keeps its settings.
  > we should default to using the exact existing model/provider/project/etc settings of a chat
- D99 | 2026-12-07 | mesh-sync.design-watching#W-10 | pic: none
  A half-finished reply is dropped without a notice.
  > automatically replace-in-place with the newer version of the chat and let the user continue
  Approved headline: Do these two notices read right? They use the same band.
  Approved change: Two sentences from your list, drawn in the band: one for a device that needs the app updated, one for a chat that carried on somewhere else while this device was off.
  Approved notice: The out-of-date one is your sentence. The other is yours too, with the device names filled in. The Update and Dismiss buttons are drafts: wording to confirm later.
  Approved risk: This shows the band only. Whichever place you pick above is where these go.
- D12 | 2026-12-07 | mesh-sync.design-chats-3#O-1 | pic: none
  Opening a chat whose device is off. The popup has Continue here and Cancel.
  > this should just be a normal "resume session" button, then offer a popup that explains "phone is offline"
- D100 | 2026-12-23 | mesh-sync.simplify#L-14/poptitle | pic: none
  Popup text: "Phone is offline", "Continuing here moves it to this device, and anything Phone has not sent yet shows up as a second version." (ticked)
  Approved row poptitle: Keep “Phone is offline” and “Continuing here moves it to this device, and anything Phone has not sent yet shows up as a second version.”
  Approved row poptitle: The window that opens before you continue here.
- D102 | 2026-12-23 | mesh-sync.simplify#L-13/limit | pic: none
  "Continue when it resets" moves with the chat. (ticked)
  Approved row limit: “Continue when it resets” moves with a chat, and stops on a device the chat was taken from
  Approved row limit: You see the same waiting line on the new device.
  Approved row limit: The wait travels with the chat.
- D103 | 2026-12-22 | chat:DECISIONS.md | pic: none
  "Continue this chat here?", its device removed: "The device this chat ran on was removed. Continuing here moves the chat to this device."
  > 3. ok
- D104 | 2026-11-12 | mesh-sync.questions-9#S-4 | pic: none
  Two devices take one chat at once: the first heard gets it, the other is told. (approved)
  Approved headline: If two devices take over the same chat at once, the first to be heard becomes the host and the second is told.
  Approved change: Whichever takeover reaches the relay, the super-host or the other device first wins. The second device shows 'Phone just took over this chat' and stays a watcher. If neither device can reach anything, this is the two-versions case you already decided.
  Approved notice: Nothing typed is lost: a message typed on the second device is sent to the new host.
- D105 | 2026-11-10 | mesh-sync.questions-5#Q-4 | pic: none
  With no connection at all, continuing is allowed, with a clear warning. (picked)
  Question: Your device cannot reach the host, a keeper, or the internet. Should Continue here still work?
  Approved proposal: This is the accidental split you already ruled on: when the devices next meet, warn and offer to archive the older one.
  Approved option: Allow it, with a clear warning
  Approved option pro: You can always keep working, on a plane or in a dead zone.
  Approved option pro: The notice says when this device last heard from the host, and that a second version may result.
  Approved option pro: If a split does happen it is caught and shown when the devices meet, never hidden.
  Approved option con: Rare splits remain possible.
  Outdated: the offer to archive the older one. A second version is now handled as D37 says.
## using | Start or use a chat on another device | current
- D106 | 2026-11-07 | mesh-sync.questions#Q-4 | pic: none
  A chat looks and types the same wherever it runs; a chip names its device.
  > i should barely even be able to tell if the conversation is running on this device or another
- D107 | 2026-12-09 | mesh-sync.built-screens#C-2p | pic: none
  The chip for the device in your hand.
  > on a phone, the line should say "This phone"
- D109 | 2026-12-25 | mesh-sync.simplify#Q-66 | pic: none
  A computer's terminal on a phone works as it does in Remote access.
  > i feel like the existing remote access approach is pretty decent?
- D110 | 2026-11-14 | mesh-sync.questions-15#C-8 | pic: none
  Typing in the terminal counts like typing in the chat.
  > why would stuff typed into terminal be any different from messages typed and sent in the chat window?
- D111 | 2026-12-23 | mesh-sync.simplify#Q-60 | pic: images-last-open/deck-models-host.png
  The model list shows the models of the device running the chat. (picked)
  Question: Which models the list shows
  Approved proposal: List the models of the device running the chat.
  Approved option: Laptop’s models
  Approved option pro: Every model listed can be picked.
  Approved option con: Your favourites and “add providers” aren’t there.
- D122 | 2026-11-13 | mesh-sync.questions-12#Q-3 | pic: none
  Permission requests can be answered from any device, "Always allow" included. (picked)
  Question: Can you approve the assistant's permission requests from a device that is only watching?
  Approved proposal: Under both options the request shows on every device where the chat is open, and disappears everywhere once answered.
  Approved option: Yes, from any of your devices
  Approved option pro: Work carries on while you are away from the host, which is the point of watching.
  Approved option pro: Same as today.
  Approved option con: Someone holding your unlocked phone could approve an action on your computer. They could already type into the chat.
- D123 | 2026-12-07 | mesh-sync.design-watching#W-12 | pic: none
  Which device answered.
  > it should just be a line added inside of an active/complete permission card when expanded
- D124 | 2026-11-14 | mesh-sync.questions-15#P-9 | pic: none
  No switch to keep a chat on one device.
  > from a ux/ui perspective, this would be fucking miserable
  Question: Should a chat be able to stay on one device only?
  Proposed before his pick: An optional switch per chat: never synced, never in a backup. It is a new feature with a real downside.
  Approved option: Do not add it
  Approved option pro: Simpler.
  Approved option con: No way to protect such a chat.
- D125 | 2026-12-22 | mesh-sync.simplify#L-10/pictures | pic: none
  Attached pictures show on every device.
  > this kinda seems like a core chat feature that should work across devices?
- D126 | 2026-12-22 | mesh-sync.simplify#Q-10 | pic: none
  Helpers' work downloads to a phone when you open the chat. (picked)
  Question: When should your phone download the helpers’ work?
  Approved proposal: The phone downloads them when you open the chat. This is an exception to “a phone syncs everything”.
  Approved option: When you open it
  Approved option pro: Saves gigabytes of space and mobile data.
  Approved option con: If the desktop is off, the phone can’t show the helpers’ steps.
- D130 | 2026-11-11 | mesh-sync.questions-6#Q-3 | pic: none
  A phone stays awake for each reply; staying on longer is a setting people turn on. (picked)
  Question: How should a phone-hosted chat behave when the screen is off?
  Approved proposal: Pick one. Google allows asking for a battery exemption only when the app's core function needs it.
  Approved option: Stay awake per reply, plus an opt-in setting to exempt the app from battery limits
  Approved option pro: Replies finish with the screen off, no permission needed.
  Approved option pro: Users who host from the phone can opt in once, with the battery cost explained.
  Approved option con: Opted-in phones use more battery when hosting.
  Approved option con: Still no promise in the deepest sleep without the opt-in.
- D131 | 2026-11-13 | mesh-sync.questions-13#Q-7 | pic: none
  A computer stays awake for a reply, 2 hours at most. (picked)
  Question: What is the longest a computer should hold itself awake for one reply?
  Proposed before his pick: Under every option closing a laptop lid still sleeps it, and the limit starts again with each reply.
  Approved option: 2 hours
  Approved option pro: Less battery risk.
  Approved option con: Very long tasks are cut off.
## antigravity | Antigravity chats on your other devices | current
- D16 | 2026-12-22 | mesh-sync.simplify#L-4/anti | pic: none
  Antigravity chats sync too.
  > antigravity chats should not stay on the device they were made on
- D127 | 2026-12-22 | mesh-sync.simplify#L-10/project | pic: none
  They need their project on the device first; there is no "without files" choice. (ticked)
  Approved row project: The project must be copied there first
  Approved row project: There is no chat-without-files choice for these chats.
- D128 | 2026-12-22 | mesh-sync.simplify#L-10/notice | pic: none
  The Google notice is accepted once on the receiving computer. (ticked)
  Approved row notice: The Google notice is accepted on the receiving device
  Approved row notice: Once, on that computer, before it can run the chat.
- D129 | 2026-12-22 | mesh-sync.simplify#L-10/phones | pic: none
  Phones running them is a later card.
  > need a follow up card to build out phone antigravity running/syncing
## offline | Use a chat whose device is off or can't be reached | current
- D112 | 2026-12-23 | mesh-sync.simplify#Q-61 | pic: images-last-open/deck-off-b.png
  That device is off: the model button is dimmed. (picked)
  Question: When the Laptop is off
  Approved proposal: Dim the model button. The line above the message box already says why.
  Approved option: Dimmed button
  Approved option pro: Nothing opens, nothing said twice.
  Approved option con: A dimmed button gives no reason when tapped.
- D113 | 2026-12-23 | mesh-sync.simplify#L-14/off | pic: none
  Bar above the message box: "Laptop is offline.", with Continue here. (ticked)
  Approved row off: Keep “Laptop is offline.”
  Approved row off: The bar when the other device is off.
- D114 | 2026-12-23 | mesh-sync.simplify#L-19/terminal | pic: none
  The terminal view shows the same bar. (ticked)
  Approved row terminal: With the Laptop off, the terminal view shows the same bar as the chat view: “Laptop is offline.” with Continue here
  Approved row terminal: Today it only says “This lives on Laptop.” and you have to switch back to the chat to carry on.
- D115 | 2026-12-23 | mesh-sync.simplify#L-14/chip | pic: none
  The device button below does not add "(offline)". (ticked)
  Approved row chip: Drop “(offline)” from the device button below
  Approved row chip: The bar above it already says so.
- D116 | 2026-11-13 | mesh-sync.questions-13#S-5 | pic: none
  The bar appears when you open or type in the chat, not the moment the device drops. (approved)
  Approved headline: The 'host is offline, continue here?' notice appears when you open or type in that chat, not the moment the host drops.
  Approved change: A computer going to sleep would otherwise raise a notice on your phone for every chat it hosts. The chat list still shows which chats' hosts are offline.
  Approved notice: No means you want to be told the moment it happens.
- D117 | 2026-11-13 | mesh-sync.questions-12#Q-4 | pic: none
  A message that could not go stays in the box, marked "Not sent. Desktop went offline". (picked)
  Question: What happens to a message typed on a watching device when the host drops before receiving it?
  Approved proposal: Under both options the message is never thrown away.
  Approved option: It stays in the box, marked 'Not sent. Desktop went offline', with the Continue here offer
  Approved option pro: You see at once that it did not go, and decide: wait, or continue here and send it.
  Approved option pro: Nothing arrives late by surprise.
  Approved option con: One more decision at an awkward moment.
- D118 | 2026-12-23 | mesh-sync.simplify#L-13/maybe | pic: none
  A message that may have arrived says "Unconfirmed". (ticked)
  Approved row maybe: A message that may already have arrived still says “Unconfirmed”
  Approved row maybe: So it isn’t sent twice by accident.
  Approved row maybe: No change.
- D119 | 2026-12-23 | mesh-sync.simplify#L-19/confirm | pic: none
  If it did arrive, the messages waiting behind it go by themselves. (ticked)
  Approved row confirm: If Check Delivery finds a message did arrive, the messages waiting behind it go by themselves
  Approved row confirm: Today they stay stopped until you press Dismiss.
- D120 | 2026-12-23 | mesh-sync.simplify#L-14/connect | pic: none
  "Connecting to Phone…" shows while connecting. (ticked)
  Approved row connect: Keep “Connecting to Phone…”
  Approved row connect: Shown for a moment while connecting.
- D121 | 2026-12-23 | mesh-sync.simplify#L-14/update | pic: none
  This app is too old: "Update YouCoded to keep using this chat." (ticked)
  Approved row update: Keep “Update YouCoded to keep using this chat.”
  Approved row update: When this app is older than the other one.
- D13 | 2026-12-23 | mesh-sync.simplify#Q-59 | pic: images-last-open/deck-unsent-c.png
  Messages left unsent when a chat moves keep their usual rows, labelled "Not sent". (picked)
  Question: How the waiting messages look here
  Approved proposal: Say “Not sent”. Pick how much else changes.
  Approved option: One word
  Approved option pro: Nothing new to learn, and you can still edit.
  Approved option pro: One line each on a phone.
  Approved option con: Drops your words “Send here” and “Discard”.
  Approved option con: A phone cuts long messages short.
- D101 | 2026-12-23 | mesh-sync.simplify#L-13/send | pic: none
  Sending one puts it in the chat where it runs now. (ticked)
  Approved row send: Sending a not-sent message puts it in the chat where it runs now
  Approved row send: The chat doesn’t come back to this device.
  Approved row send: It goes to the running device.
## starting | Start a new chat on a device you choose | current
- D15 | 2026-12-25 | mesh-sync.simplify#Q-65 | pic: images-runson/deck-a.png
  New chat: a "Runs on" box, starting on this device, hidden with one device. The open list's corners match the box.
  > inside container doesn't feel like it matches outside container
  Question: How do you pick which device a new chat runs on?
  Approved proposal: A “Runs on” choice at the top, because the folders and models below it are that device’s own. It starts on this device and is hidden if you have only one.
  Approved option: A box, like the others
  Approved option pro: Matches Project folder and Model.
  Approved option pro: Easy to tap; long names fit.
  Approved option con: Makes the form one box taller.
- D108 | 2026-11-13 | mesh-sync.questions-12#S-3 | pic: none
  Devices that are off are greyed there, with "offline". (approved)
  Approved headline: A new chat can be started only on a device that is on. Devices that are off or asleep are shown greyed, with 'offline'.
  Approved change: You decided a chat can be started on one device to run on another. Nothing in the design can wake a sleeping device, so the picker would list every device and grey out the ones that cannot be reached. A super-host is always available.
  Approved notice: No means you want something else, for example queuing the chat to start when that device wakes; say so in the note.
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
  Approved row resume: Keep “This chat isn't on this device yet.”
  Approved row resume: In the list of past chats.
- D136 | 2026-12-07 | mesh-sync.design-chats-2#D-1 | pic: none
  Downloads use the normal loading bar with a clear end.
  > a standard youcoded loading bar with our spinner and the mb/mb in line with the bar
- D137 | 2026-12-23 | mesh-sync.simplify#L-13/search | pic: none
  Search finds words only in chats that ran on this computer, for the first release. (ticked)
  Approved row search: Searching past chats finds a chat’s words only if the chat has run on this computer
  Approved row search: Suggested for the first release; searching the rest comes later.
  Approved row search: No change in this release.
## versions | Open a chat's second version | built
- D138 | 2026-11-07 | mesh-sync.questions#Q-6 | pic: none
  Accidental second versions are prevented.
  > our system should really eliminate the case where a user somehow accidentally ends up with two different copies
- D139 | 2026-12-22 | mesh-sync.simplify#Q-18 | pic: none
  The button, a split arrow, on the Resume card.
  > it should be a button in the top near tag/complete
  Question: Which button should open a chat’s second version?
  Approved proposal: A small button on that chat in Resume. It opens a popup saying what happened, with “Read it”.
  Approved option: Corner icon
  Approved option pro: Exactly where you marked. The card stays the same height.
  Approved option con: An icon alone may not say what it is; a computer names it on hover.
- D37 | 2026-12-22 | mesh-sync.simplify#Q-29 | pic: images-simplify/r6-popup.png
  Its popup: "Second version", Read it, Resume conversation, Delete. ("An": typo.)
  > An copy of this conversation was continued differently on another device. You may read the outdated copy here.
  Approved headline: Does the second-version popup look right?
  Approved proposal: Says where you continued and whose messages were set aside. Sending the date to the screen is still to build.
- D140 | 2026-12-23 | mesh-sync.simplify#Q-35 | pic: none
  Several: "Other versions", "Copies of this conversation were continued differently on other devices. You may read the outdated copies here." (approved)
  Approved headline: Three versions: the title and sentence are our plural drafts. Click any words to rewrite them.
  Approved screen: images-simplify/words-r6-three.html
- D141 | 2026-12-22 | chat:DECISIONS.md | pic: none
  Resume conversation makes it a separate chat.
  > basically just creates a new conversation with (version 2) appended to the name
- D142 | 2026-12-23 | mesh-sync.simplify#Q-36 | pic: images-simplify/r6-read.png
  Reading is read-only and closes with the ✕; Delete and Resume conversation sit at the bottom. (approved)
  Approved headline: Reading an old version: are the two buttons right?
  Approved proposal: “Delete” and “Resume conversation” sit at the bottom.
- D143 | 2026-12-23 | mesh-sync.simplify#Q-37 | pic: none
  Delete asks: "Delete this version?", "It will be deleted from all of your devices. This can't be undone. The original conversation isn't affected." (approved)
  Approved headline: “Are you sure?”: the title and sentence are our draft, not yours. Click them to rewrite.
  Approved screen: images-simplify/words-r6-delete.html
- D144 | 2026-12-23 | mesh-sync.simplify#L-19/comeback | pic: none
  A deleted version that comes back is not explained. (ticked)
  Approved row comeback: A deleted second version that comes back, or its tab closing, stays unexplained
  Approved row comeback: It comes back when newer words were written in it elsewhere. Explaining it needs a new sentence.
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
  Approved headline: The copy carries on when you leave or close the chat. Reopening it shows the strip again.
  Approved change: Leaving does not stop the copy. Reopening the chat shows the strip at the point it has reached. Only Stop, or no space, ends it.
  Approved notice: If the whole app is closed, the copy waits and carries on when the app is open again.
  Approved risk: A copy you forgot about keeps using mobile data on a phone until it ends or you press Stop.
- D147 | 2026-12-10 | mesh-sync.project-copy#E-9 | pic: none
  It is the existing sync, history included.
  > this should literally be the same as enabling the existing sycn feature for a project
- D148 | 2026-11-12 | mesh-sync.questions-9#Q-2 | pic: none
  A project is listed on every device and downloaded only where you enable sync. (picked)
  Question: Should every project download to every device by itself, or only when you turn it on there?
  Approved proposal: Under both options every project is listed on every device, and a chat can be opened talk-only without its folder.
  Approved option: Listed everywhere; downloaded when you turn sync on for it on that device
  Approved option pro: Matches your round 5 wording. A phone does not fill up with a 5 GB project it never uses.
  Approved option pro: Turning it on happens once, from the Continue here notice or the project list, and it stays in sync from then on.
  Approved option con: The first time you host a project chat on a device, you wait for the download.
  Approved option con: If the only device holding the project is off, it cannot be fetched until that device is on.
- D23 | 2026-12-25 | mesh-sync.simplify#Q-67 | pic: images-other-projects/list-a-pc.png
  Projects on other devices sit among yours, with a grey chip.
  > we should move the status chip to the top line in-line with names, then the file/chat counts under
  Question: How should a project that is only on another device look in the list?
  Approved proposal: List it, with the device that has it where the folder would be.
  Approved option: Mixed in
  Approved option text: Among your projects, with the same small device label as the Resume list.
  Approved option pro: One list; search finds everything.
  Approved option con: Only the missing folder and counts say it is not here.
- D149 | 2026-12-25 | mesh-sync.simplify#L-20/press | pic: none
  Pressing one opens "Enable sync for this project?" at once. (ticked)
  Approved row press: Pressing one opens the “Enable sync for this project?” window you approved, at once
  Approved row press: It downloads only when you turn sync on there. Cancel leaves you where you were.
  Approved row press: No page in between: its files are not here to look at.
- D150 | 2026-12-25 | mesh-sync.simplify#L-20/off | pic: none
  Its device is off: the download button there is greyed. (ticked)
  Approved row off: Device off: the window opens with the download button greyed
  Approved row off: Hovering or holding it will show “Living room Mac mini is off. Turn it on to copy the project.”
  Approved row off: Same rule here. The row already says “(offline)”.
- D151 | 2026-12-25 | mesh-sync.simplify#L-20/downloading | pic: none
  Its row while it downloads; to be redrawn.
  > we can clean this up significantly. look for exisitng similar ui elsewhere
- D152 | 2026-12-25 | mesh-sync.simplify#L-20/stop | pic: none
  Stop puts the row back as it was. (ticked)
  Approved row stop: “Stop” puts the row back as it was
  Approved row stop: The line “Copy stopped. Nothing was kept. The project is still on Laptop.” is not shown here.
  Approved row stop: The row simply returns to naming Laptop.
- D153 | 2026-12-25 | mesh-sync.simplify#L-20/done | pic: none
  When finished it is an ordinary project marked "Synced". (ticked)
  Approved row done: When it finishes, it becomes an ordinary project marked “Synced”
  Approved row done: The line “Tax return 2026 sync is complete. The assistant may now access this project’s files.” is not shown here.
  Approved row done: The row changes, and nothing else announces it.
- D154 | 2026-12-25 | mesh-sync.simplify#L-20/silent | pic: none
  Nothing announces a project waiting elsewhere. (ticked)
  Approved row silent: Nothing announces that a project is waiting elsewhere
  Approved row silent: No pop-up or one-time hint. You see it when you open Projects.
  Approved row silent: It is listed, and nothing more.
- D155 | 2026-12-25 | mesh-sync.simplify#Q-68 | pic: none
  A device with no projects of its own; to be redrawn.
  > show the projects page with the unsynced project selected, and then new copy that basically says (this project is not synced, enable? or create a new project?)
- D164 | 2026-12-22 | mesh-sync.simplify#Q-19 | pic: images-simplify/r5-move.png
  Moving a folder into sync: this title, both folder paths bold.
  > Move files and enable sync?
## stopping | Check, stop or restart a project's syncing | current
- D156 | 2026-12-23 | mesh-sync.simplify#Q-54 | pic: images-synced/deck-box-a.png
  The box behind "Synced": small, with "Stop syncing" and a filled "Sync now". (picked)
  Question: The box behind “Synced”
  Approved proposal: The app’s own two buttons, side by side, in a small box.
  Approved option: A: small box
  Approved option pro: Smallest box. The usual button is filled, on the right.
  Approved option con: “Stop syncing” sits close to “Sync now”.
- D157 | 2026-12-23 | mesh-sync.simplify#L-12/twice | pic: none
  A failure shows Try again; a second in a row adds Report bug and Diagnose. (ticked)
  Approved row twice: A second failure in a row adds Report bug and Diagnose
  Approved row twice: The first shows Try again only, when the cause is unknown.
- D158 | 2026-12-23 | mesh-sync.simplify#L-12/offstop | pic: none
  With sync off in Settings the box has no Stop syncing. (ticked)
  Approved row offstop: With sync off in Settings, the box has no “Stop syncing”
  Approved row offstop: Turn sync on first to stop one project.
- D159 | 2026-12-23 | mesh-sync.simplify#Q-56 | pic: none
  It asks first: "The folder stays on all your devices but stops syncing. You can't undo this here." (approved)
  Approved headline: The check before “Stop syncing”. Right as it is? Click any words to change them.
  Approved screen: images-synced/words/confirm.html
  Outdated: "You can’t undo this here." A stopped project can sync again (D24).
- D24 | 2026-12-25 | mesh-sync.simplify#Q-70 | pic: none
  A stopped project can sync again, on all devices. (picked)
  Question: Should a project you stopped syncing be able to sync again?
  Approved proposal: Let it be turned back on, because stopping should be a safe thing to press.
  Approved option: It can be turned back on
  Approved option pro: A mistaken press is easy to fix.
  Approved option pro: “Is this the same project?” still protects your files.
  Approved option con: It starts again on all your devices, not only one.
  Approved option con: You’d need to change “You can’t undo this here.”
  Approved option con: About 3 hours more work, plus a review.
- D160 | 2026-12-25 | mesh-sync.simplify#L-20/stopped | pic: none
  Stopping takes it off the list on devices that don't have it. (ticked)
  Approved row stopped: “Stop syncing” takes it off the list on devices that don’t have it
  Approved row stopped: Devices that hold a copy keep their project.
  Approved row stopped: The row disappears there.
- D22 | 2026-12-22 | mesh-sync.simplify#L-5/needs | pic: none
  Sync problems fix themselves; anything shown must be something a person can act on.
  > most of this seems like it should auto resolve
- D161 | 2026-11-13 | mesh-sync.questions-13#S-10 | pic: none
  An edit beats a deletion; two different edits keep both files. (approved)
  Approved headline: Which copy keeps the file's name follows one fixed rule on every device, and an edit beats a deletion.
  Approved change: Today the copy arriving from GitHub keeps the name and this device's becomes 'name (from Device, date)'. Without GitHub in the middle, each device would see the other as the arriving one and they would never agree. So a fixed rule picks the same winner everywhere. You still get both copies. One real change: if one device edited a file and another deleted it, the edited file is kept; today the deletion wins.
  Approved notice: No means you want deletions to keep winning, or something else; say which in the note.
- D162 | 2026-11-13 | mesh-sync.questions-12#Q-5 | pic: none
  Two devices may work in one project at once, with no notice.
  > shouldn't git resolve any encountered duplication or nah? how will users notice duplicate file versions?
  Question: Should two different devices be allowed to host chats in the same project at the same time?
  Proposed before his pick: Under every option, one device running several chats in a project is unchanged.
  Approved option: Allow it with no notice
  Approved option pro: Simplest.
  Approved option con: Duplicate files appear with no explanation.
- D163 | 2026-12-23 | mesh-sync.simplify#L-19/branch | pic: none
  Switching branches changes the files on your other devices too. (ticked)
  Approved row branch: Switching branches in a synced code project also changes the files on your other devices
  Approved row branch: Files the new branch lacks go to their trash.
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
  Settled: 2026-12-25, mesh-sync.simplify#L-22, ticked: Opened from Projects or a chat, one other device has the files. “Your laptop” is shown as the device’s own name.
  Settled: 2026-12-25, mesh-sync.simplify#L-22, ticked: These slips of typing are fixed, nothing else. “after” → “After”; “transfered” → “transferred”; “Enabling sync to access” → “Enable sync to access”; straight quote marks → curly ones.
  Settled: 2026-12-25, mesh-sync.simplify#L-22, ticked: x is “passwords and keys”; y is “installed packages”. Your two placeholders, filled with real examples. Change either.
- D165 | 2026-12-10 | mesh-sync.project-copy#Q-4 | pic: none
  One card shows the space needed against the space free. (picked)
  Question: How should the confirmation show what is missing, why it is needed, and the space it takes against the space free?
  Approved option: One card
  Approved option text: Short lines, then a block with the size needed, the space free and a bar. Pro: shortest, familiar from other downloads, buttons where you expect them. Con: three lines of text before the size, so the size is the last thing you read.
- D166 | 2026-12-25 | mesh-sync.simplify#L-20/nosize | pic: none
  No size box until the size is known; the button stays greyed. (ticked)
  Approved row nosize: Until the size arrives, the window has no size box
  Approved row nosize: The download button stays greyed, with no words saying why, until the other device answers.
  Approved row nosize: The size box appears when the number does.
- D167 | 2026-12-23 | mesh-sync.simplify#L-19/space | pic: none
  Not enough room: the free space shows once; the red box says "Not enough room." (ticked)
  Approved row space: When there isn't room to copy a project, show the free space only once
  Approved row space: Today the size bar and the red box both say it. The red box would say “Not enough room.”
- D168 | 2026-12-10 | mesh-sync.project-copy#P-8 | pic: none
  Same name already here: "Is this the same project?" (approved)
  Approved headline: If this device already has a project with the same name, the app asks: 'Is this the same project?'
  Approved change: The question you already decided for pairing, now also asked here. Same project: combined, no file replaced. Different or not sure: both kept, the copy renamed, for example 'website (from Phone)'.
  Approved notice: You see it only when a project with that name already exists on this device.
  Approved risk: Some people will not know the answer, so 'not sure' keeps both and loses nothing.
## downloading | While a project downloads, and when it is done | current
- D169 | 2026-12-10 | mesh-sync.project-copy-2#Q-2 | pic: none
  In a chat, a strip above the message box shows the bar, the sizes and Stop.
  > remove the bottom "you can keep chatting" line
  Question: Which strip should show the copy while it runs?
  Proposed before his pick: A strip that shows the bar and sizes with a Stop button, drawn three ways.
  Approved option: Two lines
  Approved option text: Title and sizes, the bar, then a plain sentence, with Stop at the right. Pro: tells you what to expect. Con: about twice as tall as the slim one.
- D170 | 2026-12-10 | mesh-sync.project-copy#P-7 | pic: none
  An interrupted copy carries on from where it was.
  > shouldnt fully restart the download from scratch
- D171 | 2026-12-10 | mesh-sync.project-copy-2#Q-3 | pic: none
  The other device is off: the strip says it is waiting. (picked)
  Question: Which strip should show that the copy is waiting for the other device?
  Proposed before his pick: The same strip with a resting dot instead of the spinner, the bar kept where it got to, and Stop still there.
  Approved option: Two lines
  Approved option text: Adds: the device is off, this carries on by itself, you can keep chatting. Pro: no doubt about what happens next. Con: taller, and a long sentence on a phone.
- D172 | 2026-12-11 | mesh-sync.project-copy-3#W-4/c1 | pic: none
  A second copy says "Waiting for its turn" and starts by itself. (ticked)
  Approved row c1: If another copy is already running, this one shows 'Waiting for its turn' and starts by itself.
  Approved row c1: So two copies never fight over the connection.
- D173 | 2026-12-10 | mesh-sync.project-copy-2#S-5 | pic: none
  Stop leaves one grey line. (approved)
  Approved headline: If you press Stop, one grey line says so. If there is no space, a red notice offers Try again.
  Approved change: Stop returns you to a normal chat with one grey line; nothing half-copied is kept. No space shows the app's red notice box with Try again. An interrupted copy (the other device off) is not here: it waits and carries on by itself.
  Approved notice: The chat keeps working either way, without the project's files.
  Approved risk: None beyond the wording, which is placeholder.
- D174 | 2026-12-10 | mesh-sync.project-copy-2#S-4 | pic: none
  When done, one line without a bar; the chat then uses the files by itself.
  > Project name sync is complete. The assistant may now access this project's files
  Approved headline: When it finishes the chat switches by itself, and if the assistant is mid-reply the switch waits for the reply to end.
  Approved change: The bar reaches 100% and says the project is here; a moment later the strip goes (shown on the phone slide; on the computer the chat is simply the plain one). If the assistant is still replying, the strip says its files switch on when the reply ends.
  Approved notice: Nothing for you to press. The assistant simply starts seeing the files from the next reply.
  Approved risk: The strip disappears by itself, so a very short glance could miss that the copy finished.
- D175 | 2026-12-23 | mesh-sync.simplify#L-15/late | pic: none
  That line shows only once the files can be used; nothing is added under it.
  > what?
## files | Open big files, get deleted ones back | built
- D21 | 2026-12-23 | mesh-sync.simplify#L-18/fifty | pic: none
  Files over 50 MB travel between devices. (ticked)
  Approved row fifty: Drop “files over 50 MB” from “Secret files, files over 50 MB, and files the project can rebuild stay on the other device.”
  Approved row fifty: Big files now travel between paired devices. Only the old GitHub backup still skips them.
- D176 | 2026-12-23 | mesh-sync.simplify#L-9/computers | pic: none
  Computers get everything by themselves. (ticked)
  Approved row computers: Nothing to tap there.
- D177 | 2026-12-23 | mesh-sync.simplify#L-9/tap | pic: none
  On a phone a tap downloads a big file at once, on mobile data too; the size shows first. (ticked)
  Approved row tap: A tap downloads straight away, on mobile data too
  Approved row tap: The size is shown first.
- D178 | 2026-12-23 | mesh-sync.simplify#Q-47 | pic: images-bigfiles-3/phone-not-here.png
  Not here: one round button in the same place everywhere, with the size. (approved)
  Approved headline: A file that isn’t on this device
  Approved proposal: One round button in the same place everywhere, with the size beside or under it. A computer shows this only after you stop a download.
- D179 | 2026-12-23 | mesh-sync.simplify#Q-48 | pic: images-bigfiles-3/phone-downloading.png
  Downloading: the button becomes a ring with stop inside. (approved)
  Approved headline: The same file, downloading
  Approved proposal: The button becomes a ring with stop inside. Nothing else moves.
- D180 | 2026-12-23 | mesh-sync.simplify#Q-49 | pic: none
  Opening one uses the usual file screen.
  > x should be at the top right. like every single other page in the app
  Question: Opening a file that isn’t here
  Proposed before his pick: Either stay where you are, or open the usual file screen.
  Approved option: The usual file screen
  Approved option pro: The reason stays on screen.
  Approved option con: A nearly empty screen, and one more step to close it.
- D181 | 2026-12-23 | mesh-sync.simplify#L-9/open | pic: none
  It opens when done if you are still looking. (ticked)
  Approved row open: The file opens when it’s done
  Approved row open: Only if you are still looking at it.
- D182 | 2026-12-23 | mesh-sync.simplify#L-9/stop | pic: none
  A stopped download stays stopped until tapped. (ticked)
  Approved row stop: A download you stop stays stopped
  Approved row stop: Until you tap it again.
- D183 | 2026-12-23 | mesh-sync.simplify#L-9/room | pic: none
  "Not enough room" carries on by itself once there is space. (ticked)
  Approved row room: “Not enough room” carries on by itself
  Approved row room: As soon as there is space.
- D184 | 2026-12-23 | mesh-sync.simplify#Q-52 | pic: none
  "Desktop is off. This carries on by itself when it is back on." and "Not enough room. 20 MB free on this device." (approved)
  Approved headline: Our two sentences. Click any words to rewrite them.
  Approved screen: images-bigfiles-3/words/say.html
- D185 | 2026-12-23 | mesh-sync.simplify#L-13/waiting | pic: none
  No device named: just "Waiting". (ticked)
  Approved row waiting: A big file waiting on an unnamed device just says “Waiting”
  Approved row waiting: Normally it says “Waiting for Laptop”.
  Approved row waiting: No change.
- D186 | 2026-12-23 | mesh-sync.simplify#Q-43 | pic: none
  No total still to come, anywhere.
  > a user would read a as an error
- D187 | 2026-12-23 | mesh-sync.simplify#L-11/video | pic: none
  A video says "Video", with a film icon. (ticked)
  Approved row video: A video says “Video”, with a film icon
  Approved row video: Today it says “Code”.
- D188 | 2026-12-23 | mesh-sync.simplify#L-11/wait | pic: none
  Copy path and comments wait until the file is here. (ticked)
  Approved row wait: With no extra screen, there is nowhere to reach them.
- D189 | 2026-12-23 | mesh-sync.simplify#Q-58 | pic: none
  The Android app gets a Download button that saves to Downloads. (picked)
  Question: A Download button in the Android app?
  Approved proposal: Add Download, saving to the phone’s Downloads folder.
  Approved option: Add the button
  Approved option text: Download saves the file to the phone’s Downloads.
  Approved option pro: Any file can be used in other apps.
  Approved option con: Small addition; needs a try on a real phone.
- D190 | 2026-12-13 | mesh-sync.design-2#S-3 | pic: none
  Files that sync removed: a row in Backup & sync.
  > match the styling of "sync log" under history and have it say "restore deleted files"
  Question: How should a phone get back files that sync removed?
  Approved option: A row in Backup & sync, by project
  Approved option text: Next to the other backup settings. Files are grouped by project.
  Approved option risk: Backup & sync is already a long screen.
## pairing | Pair devices | built
- D191 | 2026-11-14 | mesh-sync.questions-14#U-5 | pic: none
  No account. A device joins by pairing with one you have. (approved)
  Approved headline: No account. A device joins only by pairing with one already in your set: scan a QR code or type a short code.
  Approved change: The device you already have shows the new one's name and asks 'Add this device?' before anything is shared. Adding or removing needs that device's own fingerprint, PIN or password. Pairing never deletes anything; two devices that both hold chats are combined.
  Approved notice: Fails means joining should work some other way.
  Outdated: needing a fingerprint, PIN or password (D30), and the words "Add this device?" (D26).
- D192 | 2026-11-13 | mesh-sync.questions-12#Q-10 | pic: none
  Scan a QR code, or type a code. (picked)
  Question: How should a new device be paired with one you already have?
  Approved proposal: Under every option the device you already have shows the new device's name and asks 'Add this device?' before anything is shared.
  Approved option: Scan a QR code, or type a short code when there is no camera
  Approved option pro: Phone to computer is one scan.
  Approved option pro: Two computers still work by typing the code.
  Approved option pro: The code expires after a few minutes.
  Approved option con: Two paths to build and explain.
  Outdated: the words "Add this device?" (D26).
- D193 | 2026-11-14 | mesh-sync.questions-15#P-14 | pic: none
  The typed code has 19 characters. (picked)
  Question: How long should the whole pairing code be?
  Approved proposal: Keep the long code for now, because typing is the rare fallback and it cannot be spoiled. Choose the short one if 19 characters feels like too much on a phone.
  Approved option: 19 characters
  Approved option pro: A stranger cannot spoil your pairing.
  Approved option pro: Already built and tested.
  Approved option con: Long to type on a phone.
  Approved option con: Easy to mistype.
- D27 | 2026-12-23 | mesh-sync.simplify#Q-62 | pic: none
  Beside the code; both ways show at once.
  > open youcoded, then Settings > Devices > Join. Scan or type the code below. Codes reset in (xm)
- D194 | 2026-12-07 | mesh-sync.review-devices#R-3 | pic: none
  An expired code.
  > it should just reset automatically without a "get a new code" button/screen
- D195 | 2026-12-07 | mesh-sync.review-devices#R-4 | pic: none
  Joining opens the camera, with a link to type instead. (approved)
  Approved headline: Joining opens the camera first, with a link to type the code instead.
  Approved change: The new device points its camera at the code, or types it.
  Approved notice: No camera? You go straight to typing.
  Approved risk: Scanning is untested on a real camera. If it fails, you type the code.
- D196 | 2026-12-23 | mesh-sync.simplify#L-16/scan | pic: none
  Camera screen: "Join your devices", "On a device you already use, open Settings > Devices > Add a device. Point this camera at the code.", "Type a code instead". (ticked)
  Approved row scan: Keep “Join your devices”, “On a device you already use, open Settings > Devices > Add a device. Point this camera at the code.” and “Type a code instead”
  Approved row scan: The camera screen on the new device.
- D197 | 2026-12-23 | mesh-sync.simplify#L-16/type | pic: none
  Typing screen: "Type the code", "The code is on your other device, under Settings > Devices > Add a device." (ticked)
  Approved row type: Keep “Type the code” and “The code is on your other device, under Settings > Devices > Add a device.”
  Approved row type: Typing instead of scanning.
- D198 | 2026-12-23 | mesh-sync.simplify#L-16/conn | pic: none
  Then "Connecting to the other device". (ticked)
  Approved row conn: Keep “Connecting to the other device”
  Approved row conn: While the two find each other.
- D26 | 2026-12-22 | mesh-sync.simplify#Q-13 | pic: images-simplify/r4-pair.png
  Both devices show this screen, with the same words while waiting. (Double "should": typo.)
  > Pair this device?
  > Pair (bold *Device name*)? It should should show this number:
  > This will unify additional paired devices into a network consisting of:
  Question: How should the pairing screen say who ends up together?
  Proposed before his pick: List them under the number, on both screens. The new device now confirms too.
  Approved option: One per line
  Approved option pro: Easy to check name by name. Marks the super-host.
  Approved option con: Taller: on a computer you scroll to see the last line.
- D199 | 2026-12-22 | mesh-sync.simplify#L-1/match | pic: none
  Both devices confirm the number. (ticked)
  Approved row match: The new device also asks “do both screens show 123 456?”
  Approved row match: One extra tap when pairing.
  Approved row match: It waits for your yes. This closes a gap the security check found.
- D30 | 2026-12-06 | chat:design.md | pic: none
  No fingerprint, PIN or password to add or remove a device. (no exact words found)
  Settled: 2026-12-07, mesh-sync.review-devices#R-5, approved: The same number shows on both. You say yes with one tap on Add this device. No fingerprint, PIN or password step, as you decided.
  Settled: 2026-12-07, mesh-sync.review-devices#R-8, approved: Remove, then one confirm. No lock step, as you decided.
- D206 | 2026-11-14 | mesh-sync.questions-15#P-3 | pic: none
  Linux without a password safe: it refuses and explains. (picked)
  Question: On a Linux computer with no built-in password safe, should the feature refuse to turn on, or just warn?
  Approved proposal: The feature refuses to turn on and explains how to set a password safe up. It decides who can and cannot use the feature.
  Approved option: Refuse and explain
  Approved option pro: No weakly protected keys ever exist.
  Approved option pro: Recommended: these keys are far more powerful than a sign-in.
  Approved option con: A Linux user without a password safe cannot use the feature until they set one up.
## joined | After pairing: combine two sets, stay paired | built
- D25 | 2026-12-22 | mesh-sync.simplify#Q-3 | pic: none
  Joining two groups joins every device; the others follow by themselves.
  > pairing two sets of devices should pair all devices in both sets
- D29 | 2026-12-22 | mesh-sync.simplify#Q-23 | pic: images-simplify/r5-paired.png
  A device that followed shows this, then the names.
  > just keep "this phone is now paired with:"
  Approved headline: Does the “paired” window look right?
  Approved proposal: A window with the names. The title, first sentence and “Done” are my words.
- D200 | 2026-11-12 | mesh-sync.questions-11#Q-1 | pic: none
  Both sides hold chats: combine everything, or cancel.
  > need to be weary of potential data loss or duplication
  Question: What should pairing offer when both devices already hold their own chats and projects?
  Approved proposal: Under every option, pairing first shows what each device holds, for example 'This device: 212 chats, 4 projects. Desktop: 630 chats, 9 projects', and Cancel is always there. Nothing is ever deleted by pairing.
  Approved option: Combine everything, or cancel
  Approved option pro: One clear choice. After pairing, both devices list everything, as the design promises.
  Approved option pro: Because projects download only when turned on per device, combining adds list entries, not gigabytes.
  Approved option con: No way to keep some chats on one device only. That would need a separate 'private to this device' feature.
- D28 | 2026-12-23 | mesh-sync.simplify#Q-63 | pic: none
  "Combine your devices?" shows the two counts, with no sentence above.
  > remove the notihing is deleted line
- D201 | 2026-12-07 | mesh-sync.review-devices#R-6 | pic: none
  Nor any extra text under them.
  > everything below the device groups is just confusing and wasting space
  Approved headline: When both sides hold chats, a Combine screen says what happens to them.
  Approved change: Clearer, as you asked: Both sides already hold chats and projects. Combining puts them together. Nothing is deleted. Joining or combining is one confirm, no lock step.
  Approved notice: Then: A chat on both shows once. A chat that differs keeps both versions.
  Approved risk: Keeping both versions can leave two copies of a chat to tidy.
- D202 | 2026-12-12 | mesh-sync.walkthrough-1#W-2/d | pic: none
  It is skipped when neither device has anything. (ticked)
  Approved row d: Combine your devices? is skipped when neither device has anything.
  Approved row d: Before, it said both held chats while both were empty.
  Approved row d: It is skipped when both are empty.
- D203 | 2026-11-12 | mesh-sync.questions-11#Q-2 | pic: none
  A project name on both sides: ask "Is this the same project?" (picked)
  Question: What should happen when both devices have a project with the same name?
  Approved proposal: Under every option no file is overwritten.
  Approved option: Ask for each clash: 'Is this the same project?'
  Approved option pro: Same project: combined into one; a file that differs keeps both copies, as today.
  Approved option pro: Different projects: both kept, one renamed, for example 'Website (from Laptop)'.
  Approved option pro: Only the clashes are asked about, usually none or a few.
  Approved option con: A question during pairing that some users will not know how to answer. 'Not sure' would keep both, renamed.
- D204 | 2026-12-13 | mesh-sync.design-2#S-1 | pic: none
  A phone asks once, in a popup after pairing, to keep syncing when closed. (picked)
  Question: Where should a phone offer to keep syncing when the app is closed?
  Approved option: Asks once after pairing
  Approved option text: A small window the first time this phone is paired. Turn on, or Not now.
  Approved option risk: If you press Not now you need to find the setting yourself later.
- D205 | 2026-12-23 | mesh-sync.simplify#L-16/bg | pic: none
  It says "Keep syncing when the app is closed", "Allow YouCoded to keep running so your devices stay up to date." (ticked)
  Approved row bg: Keep “Keep syncing when the app is closed” and “Allow YouCoded to keep running so your devices stay up to date.”
  Approved row bg: Asked once on a phone, after pairing. The phone cuts the title off, as pictured; a shorter one would fit.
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
  Approved headline: Devices has its own row in Settings (computer)
  Approved change: New screen, built.
  Approved notice: You open Settings.
  Settled: 2026-12-23, mesh-sync.simplify#Q-62, his words, so its own row stands: "open youcoded, then Settings > Devices > Join."
- D210 | 2026-12-07 | mesh-sync.review-devices#R-2 | pic: none
  This device first, then the others, then Add a device and Join.
  > change "your other devices" to "paired devices" and make the "join another set of devices" button look like an actual button
  Approved headline: The device list shows this device first, then your others, with Add a device and Join another set of devices.
  Approved change: One plain row per device: online or last on, Always on for the ones that stay on, and Remove.
  Approved notice: Phones and tablets both read Android device, because the app cannot tell them apart.
  Approved risk: Someone with a tablet may wonder why it says Android device.
- D211 | 2026-12-05 | mesh-sync.design-devices#C-1 | pic: none
  Devices are listed as rows. (picked)
  Question: Which layout should the list of your devices use?
  Approved option: Plain rows
  Approved option text: One quiet row per device, like Remote access. Shortest. Online, kind and Remove on the row.
- D31 | 2026-12-23 | mesh-sync.simplify#L-17/wifi | pic: none
  Every switch sits below the lists of devices, "Connect directly on home wifi" included.
  > these toggle should all be below the lists of devices
- D212 | 2026-12-23 | mesh-sync.simplify#L-17/wifidrop | pic: none
  That switch has no line under it. (ticked)
  Approved row wifidrop: Drop “Devices on the same wifi talk to each other directly, without the relay.”
  Approved row wifidrop: The title says it, and “relay” means nothing to most people.
- D34 | 2026-12-13 | mesh-sync.design-2#S-4 | pic: none
  A connected device says how it is connected, not "Online".
  > "Direct local connection", "connected via youcoded mesh relay"
  Unsettled: 2026-12-22, mesh-sync.simplify#Q-25: "youcoded's server", where he had written "relay" before.
- D215 | 2026-12-17 | mesh-sync.self-hosting#S-4 | pic: none
  Where the tag sits.
  > a "super-host" tag. on the righthand side of the card
  Question: How should the always-on computer look in your device list?
  Approved option: A small tag by the name
  Approved option text: A quiet tag, Always on, next to the name.
  Approved option risk: A new tag beside the status dot.
- D216 | 2026-12-23 | mesh-sync.simplify#L-17/unpaired | pic: none
  Nothing paired: no sentence, just the buttons. (ticked)
  Approved row unpaired: Drop “This device is not paired with any other yet.”
  Approved row unpaired: With nothing paired, the button below already says what to do.
- D223 | 2026-12-23 | mesh-sync.simplify#L-17/clock | pic: none
  Clocks differ: a notice and a box on top: "Clocks don't match", "Laptop's clock is about 5 minutes behind this device's, so direct connections at home are paused. Turn on automatic date and time on both devices." (ticked)
  Approved row clock: Keep “Clocks don't match” and “Laptop's clock is about 5 minutes behind this device's, so direct connections at home are paused. Turn on automatic date and time on both devices.”
  Approved row clock: When two clocks disagree.
- D224 | 2026-12-23 | mesh-sync.simplify#L-17/ask | pic: none
  Before the computer's own network question: "Allow YouCoded on your network?", "Your computer is about to ask whether YouCoded may find other devices on your network. Choose Allow, so your devices can connect directly on your wifi." (ticked)
  Approved row ask: Keep “Allow YouCoded on your network?” and “Your computer is about to ask whether YouCoded may find other devices on your network. Choose Allow, so your devices can connect directly on your wifi.”
  Approved row ask: Shown just before the computer's own question.
- D225 | 2026-12-07 | mesh-sync.design-chats-3#S-2 | pic: none
  The (i) is its own page, with a back arrow in the title. (approved)
  Approved headline: The (i) page: its own page, back arrow in the title, same as Backup & sync. Right?
  Approved change: The (i) opens a page titled "About Sync between devices". Overview, what it can see, what it costs, other ways. The arrow beside the title goes back. No Back button.
  Approved notice: Exactly Backup & sync's explainer: the popup's (i) button, its labelled cards and its back arrow. The words are a draft.
  Approved risk: The popup grows tall while the page is open, as Backup & sync's does.
- D226 | 2026-11-14 | mesh-sync.questions-14#U-11 | pic: none
  Every paired device is fully trusted, and the (i) says what that risks.
  > adequeately explain risks
  Approved headline: Every paired device is fully trusted: it can type into chats on your other devices, where the assistant can run commands.
  Approved change: That is what the feature is. The guard rails are: the unlock before adding or removing a device, the 'Laptop was added by Phone' notice on the others, and removing a device locks it out of everything new. A removed or stolen device keeps what it already held.
  Approved notice: Fails means you want extra limits on what one device may do to another.
  Outdated: the unlock before adding or removing a device (D30).
## removing | Rename, remove or re-pair a device | built
- D36 | 2026-12-17 | mesh-sync.self-hosting#S-1 | pic: none
  The cog opens a small menu; on a phone, Rename only. Only this device can be renamed.
  > a little settings cog or something on the 'this device' row that lets me promote this device to superhost or rename it
- D35 | 2026-12-05 | mesh-sync.design-devices#C-8 | pic: none
  Remove asks in a short window. Devices it added are listed, with a line on why.
  > i think we should default to not ticking them
  > if your laptop was lost or stolen, you may want to review these devices added by laptop
  Question: When you remove a device, what should happen to the devices it added?
  Approved option: A: list them, ticked
  Approved option text: The popup lists them, ticked to remove too. Untick any you want to keep.
- D217 | 2026-12-23 | mesh-sync.simplify#L-17/remove | pic: none
  It says "Laptop stops getting new chats. Chats that run on it move to your other devices." and "Anything it had not sent is lost unless you add it again." (ticked)
  Approved row remove: Keep “Laptop stops getting new chats. Chats that run on it move to your other devices.” and “Anything it had not sent is lost unless you add it again.”
  Approved row remove: The Remove window.
- D218 | 2026-12-22 | mesh-sync.simplify#Q-12 | pic: none
  A removed device is out for good unless paired again.
  > i still feel like this is much more complicated than it needs to be? but your explanations have also been quite bad tbh.
  Question: Which should the app protect?
  Approved proposal: Removed means gone for good.
  Approved option: Gone for good
  Approved option pro: A thief with the stolen laptop can’t get back in.
  Approved option pro: No new screens.
  Approved option con: At worst the thief could make you pair your other devices again. Chats stay.
  Approved option con: Two devices that remove each other while apart are both removed.
- D219 | 2026-12-07 | mesh-sync.review-devices#R-14 | pic: none
  It says it was removed, then shows as not paired. (approved)
  Approved headline: A removed device says so, then shows Not paired yet, and can join again.
  Approved change: It reads: This device was removed from your devices by Phone. With no known name it stops at devices. It keeps its chats.
  Approved notice: Join brings it back as a new device, after the usual Add this device and matching number.
- D220 | 2026-12-07 | mesh-sync.review-devices#R-13 | pic: none
  Other devices get a notice of each device added or removed, until Dismiss. (approved)
  Approved headline: Your other devices get a notice when one is added or removed. It stays until you tap Dismiss.
  Approved change: Laptop was added by Phone. Tablet was removed by Phone. Several at once read: Laptop and Home server were added by Phone.
  Approved notice: Never shown on the device that did it. A device that was off sees it when next on.
  Approved risk: After time away, two or three notices can stack.
- D221 | 2026-12-23 | mesh-sync.simplify#L-17/stale | pic: none
  Unseen for a month, one popup: "Not on for 34 days", "Remove it from your devices?" (ticked)
  Approved row stale: Keep “Not on for 34 days” and “Remove it from your devices?”
  Approved row stale: A device not on for a month.
- D222 | 2026-12-13 | mesh-sync.design-2#S-2 | pic: none
  A phone that must pair again: a red box in place of its own row. Other devices get red dots.
  > this, but red with the "pair again" button inside it at the bottom.
  > make dots red with "Unavailable - please re-pair your device."
## storing | Choose what our server and your computers store | built
- D32 | 2026-12-22 | mesh-sync.simplify#Q-25 | pic: none
  Switch "Enable cloud caching", on to start. Its description:
  > Temporarily hold your encrypted messages on youcoded's server if any of your devices are offline, so they can catch up later. All content is deleted immediately upon confirmation of delivery to all devices.
  Settled: 2026-12-25, agent-workflow#L-decide/ask, ticked, so the title has no question mark: Yes-or-no popups may ask a question. Everything else is a statement. You wrote “Pair this device?” yourself. You also wrote “Enable cloud caching?” for a switch, which would become “Enable cloud caching”.
  Unsettled: the deck also says a message a device never collects is deleted after 30 days, not on delivery.
- D213 | 2026-12-22 | mesh-sync.simplify#L-4/hold | pic: none
  It counts for all your devices; press it on one. (ticked)
  Approved row hold: The server switch counts for all your devices
  Approved row hold: Press it on one. Today only hidden code can do this; making it reach every device is still to build.
- D33 | 2026-12-22 | mesh-sync.simplify#Q-11 | pic: none
  Switch "Save old chats in full", computers only, on for the super-host.
  > any computer with the "keep old chats" enabled should.
  Question: Who should keep a spare copy of old helpers’ work?
  Approved proposal: Your super-host quietly keeps a copy.
  Approved option: The super-host
  Approved option pro: One spare copy, with nothing to do.
  Approved option con: About 20 GB there for you today. Without a super-host there is no spare.
  Unsettled: 2026-12-22, mesh-sync.simplify#Q-16: "this needs work. copy is ass." The name shown since is not his.
- D214 | 2026-12-23 | mesh-sync.simplify#Q-39 | pic: none
  It shows the space really used on this computer. (picked)
  Question: What should “Save old chats in full” say about space?
  Approved proposal: Say how much this computer really stores, or give no figure. The words are yours to write, in the note.
  Approved option: Their real figure
  Approved option pro: True for each person, and shows what is stored on this computer now.
  Approved option con: Right after switching on it reads small, then grows. It has to be built.
## superhost | Keep one computer always on as the super-host | built
- D227 | 2026-12-17 | mesh-sync.self-hosting#Q-4 | pic: none
  One at most. Choosing another moves the role, after a confirm.
  > no reason to have multiple always-on once you have the first already
  Question: May you have more than one always-on computer?
  Proposed before his pick: Pick how many.
  Approved option: Only one
  Approved option pro: Simple to explain.
  Approved option con: Turning on a second must move or refuse.
  Approved option con: No spare if it breaks.
- D228 | 2026-12-17 | mesh-sync.self-hosting#Q-1 | pic: none
  It is the normal app with a switch, off to start.
  > basically the full youcoded app with the switch
- D229 | 2026-12-17 | mesh-sync.self-hosting#S-2 | pic: none
  Turning it on shows a small window first. (picked)
  Question: What should you be told when you turn it on?
  Approved option: A small window
  Approved option text: Pressing the switch opens a window with three short lines, then Turn on or Cancel.
- D230 | 2026-12-17 | mesh-sync.self-hosting#Q-5 | pic: none
  That window and its page say messages pass through our server away from home. (picked)
  Question: How plainly should we say that away from home, messages still pass through our server?
  Approved proposal: Pick where we say it. Saying it nowhere is not offered.
  Approved option: When you turn it on, and on its own page
  Approved option pro: Honest at the moment you choose.
  Approved option pro: Nobody learns it later by surprise.
  Approved option con: One more sentence in the window.
- D231 | 2026-12-23 | mesh-sync.simplify#L-18/kept | pic: none
  The line reads "Messages sent while you are away from home pass through our server." (ticked)
  Approved row kept: Drop “and are not kept” from “Messages sent while you are away from home pass through our server and are not kept.”
  Approved row kept: With cloud caching on, our server holds a locked copy. You asked for “without being kept” before caching existed.
- D240 | 2026-12-18 | mesh-sync.self-hosting#Q-1 | pic: none
  With no monitor: plug one in once, use Remote access, or set it up over SSH. (picked)
  Question: Which ways should you be able to switch on the super-host on a Raspberry Pi or Mac mini with no monitor?
  Proposed before his pick: Pick every way you want supported. Pairing is always the normal Add a device, approved on your phone.
  Approved option: a. Plug in a monitor once
  Approved option pro: Nothing new to build.
  Approved option pro: You set it up on the Pi itself, like on any computer.
  Approved option con: You need a spare monitor, keyboard and mouse once.
  Approved option con: Needs the Raspberry Pi version of the app (a new build, tested on a real Pi).
  Approved option: b. Open its screen from your phone or computer (Remote access)
  Approved option pro: No monitor after the first start.
  Approved option pro: Already built and working today.
  Approved option con: Needs Tailscale on the Pi and your device. Same wifi alone fails: it listens only on Tailscale, since the plain link carries your password.
  Approved option con: No-Tailscale means building our own encryption and undoing your Tailscale-only decision: big work.
  Approved option con: The Mesh cannot carry the screen: it moves chats and files, and exists only after pairing.
  Approved option con: The app must already be running, so the first start still needs a monitor or SSH.
  Approved option: d. Command-line setup over SSH
  Approved option pro: No monitor and no Tailscale: you SSH in, type the code shown on your phone, approve on the phone.
  Approved option pro: The pieces exist: start, pair and start-at-login are written and tested.
  Approved option con: Medium building: one setup command that joins the steps, plus moving the windowless start out of testing and into the installed app.
  Approved option con: Only for people comfortable in a terminal, so not the everyday path.
  Approved option con: Linux only, and needs the Raspberry Pi version of the app.
- D241 | 2026-12-18 | mesh-sync.self-hosting#W-4/c3 | pic: none
  The setup command is "youcoded-superhost setup". (ticked)
  Approved row c3: The setup command is called youcoded-superhost setup.
  Approved row c3: I picked the name; say if you want another.
- D242 | 2026-12-18 | mesh-sync.self-hosting#R-1 | pic: none
  A Raspberry Pi version follows right after the first release. (approved)
  Approved headline: The release waits for the super-host switch in the normal app. A Raspberry Pi version follows right after.
  Approved change: Today YouCoded is built for Windows, Mac and ordinary Linux computers, not for Raspberry Pi. A Pi version needs one more build and a test on a real Pi, so the release does not wait for it. A Mac mini uses the normal Mac app.
  Approved notice: Fails means the release should also wait for the Raspberry Pi version.
- D243 | 2026-12-17 | mesh-sync.self-hosting#Q-8 | pic: none
  Your own routes from outside, such as Tailscale, come later. (picked)
  Question: Should the first release reach it only through our server, with your own routes added later?
  Approved proposal: Pick whether to release without them.
  Approved option: Our server first, your own routes later
  Approved option pro: Works with no setup.
  Approved option pro: The comparison is done with real use behind it.
  Approved option con: Away from home, traffic still goes through our server.
## superhost-running | A super-host day to day: awake, updates, off, unreachable | built
- D232 | 2026-12-17 | mesh-sync.self-hosting#Q-3 | pic: none
  It stays awake while plugged in. (picked)
  Question: When the always-on switch is on, should the computer stop itself from going to sleep?
  Approved proposal: This switch is one you turn on yourself, so it does not undo your rule for everyone else. Pick what it does.
  Approved option: Awake while plugged in
  Approved option pro: Works on a desktop all day.
  Approved option pro: A laptop on battery still sleeps, so it never drains in a bag.
  Approved option con: A laptop with its lid shut may still sleep, depending on the computer.
- D233 | 2026-12-18 | mesh-sync.self-hosting#W-4/c5 | pic: none
  It updates itself at 3 am, never during a reply. (ticked)
  Approved row c5: Nightly update runs at 3 am the super-host's own time, only when no reply is running.
  Approved row c5: Quietest hour for most homes.
- D234 | 2026-12-17 | mesh-sync.self-hosting#Q-7 | pic: none
  It is switched off only on that computer. (picked)
  Question: How do you stop a computer from being the always-on one?
  Approved proposal: Pick the controls.
  Approved option: Switch it off on that computer; Remove locks it out
  Approved option pro: Two clear actions that already mean different things.
  Approved option pro: No new control.
  Approved option con: To stop it from your phone you must remove it.
- D235 | 2026-12-18 | mesh-sync.self-hosting#E-1/e8 | pic: none
  Switched off, it stays paired and keeps its copy. (ticked)
  Approved row e8: Switching it off on that computer keeps it paired and keeps its copy.
  Approved row e8: Removing it is the way to lock it out.
- D236 | 2026-12-18 | mesh-sync.self-hosting#E-1/e4 | pic: none
  Closing the window keeps it running, with a small icon to quit. (ticked)
  Approved row e4: Closing the YouCoded window on the super-host keeps it running in the background, with a small icon. Quitting for real is in the icon's menu.
  Approved row e4: Today closing the window quits the app, which would silently stop it.
- D237 | 2026-12-18 | mesh-sync.self-hosting#E-1/e5 | pic: none
  It starts when you log in. (ticked)
  Approved row e5: It starts when you log in to the computer. If you log out, it stops.
  Approved row e5: Matches how the app starts today.
- D238 | 2026-12-17 | mesh-sync.self-hosting#S-5 | pic: none
  Unreachable for an hour: a box that clears by itself.
  > warning box inside the row/cards
- D239 | 2026-12-23 | mesh-sync.simplify#L-17/host | pic: none
  It says "Not reachable since 5:59 AM", "Our server is holding your chats until the super-host is back. Check that it is on and online." (ticked)
  Approved row host: Keep “Not reachable since 5:59 AM” and “Our server is holding your chats until the super-host is back. Check that it is on and online.”
  Approved row host: When the super-host can't be reached.
## server | What our server does and says | built
- D244 | 2026-11-14 | mesh-sync.questions-14#U-6 | pic: none
  Only your devices can read what syncs; keys never leave them. (approved)
  Approved headline: Everything that syncs is locked so only your devices can read it. The keys never leave your devices: not GitHub, not our server.
  Approved change: Our relay passes and holds locked data it cannot open. If every device you own is lost and you have no cloud backup, nobody can recover the chats, including us.
  Approved notice: Fails means there should be some recovery path through us, or a key stored somewhere.
- D245 | 2026-11-14 | mesh-sync.questions-15#P-4 | pic: none
  Say "end-to-end encrypted", with a few short, honest caveats.
  > with a handful of honest (but much more clear/concise) caveats
- D246 | 2026-11-14 | mesh-sync.questions-14#U-7 | pic: none
  Three routes, none required: same wifi, your super-host, our server.
  > does "straight over the same wifi" mean we're basically getting tailscale-backed live syncing for free as an alternative option?
  Approved headline: Three paths, none required: straight over the same wifi, through your own always-on device, or through our relay.
  Approved change: Your own always-on device (the super-host) is a full YouCoded with no window on a computer at home; it holds everything and can read it. Our relay is on from the first pairing with a switch to turn it off. With neither, devices catch each other up whenever two are on together.
  Approved notice: Fails means one of these is wrong or one should be required.
  Outdated: that the super-host is a YouCoded with no window. It is the normal app with a switch (D228).
- D247 | 2026-11-14 | mesh-sync.questions-14#U-8 | pic: none
  It holds up to 30 days and 1 GB, then lets the oldest chats go. (approved)
  Approved headline: The relay is a waiting room, not a backup: up to 30 days and 1 GB, then it lets the oldest chats go.
  Approved change: It holds a chat's waiting lines until every device has them or 30 days pass. When full it lets go of whole chats, least recently used first, and the app says so. What it lets go still exists on the device that wrote it. Free, no sign-in.
  Approved notice: Fails means the relay should be treated as storage you can rely on.
- D248 | 2026-11-13 | mesh-sync.questions-13#Q-4 | pic: none
  It erases everything after 90 days with no device connecting. (picked)
  Question: When should the relay erase what it holds for devices that have stopped connecting?
  Approved proposal: Under every option nothing on your devices is touched, and devices that come back later simply register again and catch each other up directly.
  Approved option: After 90 days with no device connecting
  Approved option pro: Keeps the relay tidy and holds less about people who have left.
  Approved option con: Someone away for more than three months finds their devices have to re-register with the relay, which happens by itself.
- D249 | 2026-11-14 | mesh-sync.questions-15#R-3 | pic: none
  When full, it says so only where it matters.
  > when it is actually directly impacting a chat that a user is trying to resume
- D250 | 2026-11-13 | mesh-sync.questions-12#Q-11 | pic: none
  No sign-in at launch. (picked)
  Question: Should the relay need a sign-in?
  Approved proposal: Under both options the relay still cannot read contents.
  Approved option: No sign-in at launch; 1 GB per paired set; sign-in added only if abuse appears
  Approved option pro: Nothing stands between a new user and syncing.
  Approved option pro: Keeps the promise that no account is needed.
  Approved option con: Abuse is possible until we step in. Adding a sign-in later is a change existing users will notice.
- D251 | 2026-11-13 | mesh-sync.questions-12#Q-13 | pic: none
  With a super-host, it steps in only while that is unreachable. (picked)
  Question: Should our relay stand in when a user's super-host is down?
  Approved proposal: Under both options the user can turn the relay off entirely.
  Approved option: Yes: the relay holds waiting data only while the super-host cannot be reached
  Approved option pro: An outage at home does not stop sync.
  Approved option pro: Load on our relay stays near zero in normal times.
  Approved option con: Locked data from a self-hosting user sits on our server during outages, which some chose a super-host to avoid. It would be a switch they can turn off.
- D252 | 2026-11-11 | mesh-sync.questions-7#Q-8 | pic: none
  What it costs people.
  > for the time being it's just going to be free for everyone at our current fixed limits
  Question: What principle should guide paying for our relay later?
  Proposed before his pick: This records a principle only. Self-hosting stays free and equal under every option.
  Approved option: Leave it open
  Approved option pro: No commitment before real costs are measured.
  Approved option con: The limits may get designed without knowing which of them a paid tier would change.
## backup | Backup & sync after the switch | current
- D41 | 2026-11-13 | mesh-sync.questions-13#Q-1 | pic: none
  GitHub stops syncing at the update, whether or not a second device is paired.
  > it should switch to github 1-way backup
  Question: Should a device leave GitHub chat sync when it is updated, or when it is paired with another device?
  Proposed before his pick: Under both options no single device ever runs both systems, each device does one last ordinary GitHub sync before it stops, and a one-time message explains what to do.
  Approved option: When it is updated
  Approved option pro: Matches your words exactly: updated means switched.
  Approved option con: Devices you have not yet updated or paired go quiet toward the updated ones, possibly for days.
  Approved option con: More chats end up as two versions.
  Unsettled: D258 says the switch-over needs no notice; whether that covers this one-time message is not said.
- D253 | 2026-11-13 | mesh-sync.questions-13#Q-2 | pic: none
  Everyone gets one-way backup to any of the three.
  > all cross-device live syncing happens through the new system
- D254 | 2026-11-14 | mesh-sync.questions-14#U-18 | pic: none
  Daily Google Drive and iCloud backups keep including chats. (approved)
  Approved headline: After the switch, the daily Google Drive and iCloud backups must keep including your chats, not just GitHub's.
  Approved change: The design spells out the upload-only path for GitHub only. Chats move to a new place on disk at the switch, so unless I build it, Drive and iCloud daily backups would quietly stop containing new chats. I will make all three keep carrying them. (Restoring from Drive or iCloud still arrives with the backup rebuild, as decided.)
  Approved notice: Fails means Drive and iCloud may stop carrying chats until the backup rebuild.
- D255 | 2026-12-22 | mesh-sync.simplify#L-10/backup | pic: none
  Antigravity chats are left out of the GitHub sync and daily backups. (ticked)
  Approved row backup: The old GitHub sync and daily backup still leave them out
  Approved row backup: They travel only between your paired devices.
- D256 | 2026-12-12 | mesh-sync.walkthrough-1#Q-1 | pic: none
  "Restore from backup" sits in Backup & sync.
  > the post-mesh goal is for all of google drive, github, and icloud to be treated as equals?
  Question: Where should Restore from GitHub live on a new device?
  Approved proposal: One button, shown on computers and Android only. On iPhone it does not appear, because that app cannot use GitHub backup yet, so there is no dead button.
  Approved option: Inside Backup & sync
  Approved option pro: Always findable, where the GitHub backup lives
  Approved option pro: Works on a device that is already paired
  Approved option con: A brand new device may not think to look there
  Record: 2026-12-13, card 353, an agent's note and not his exact words: "Drive/iCloud restore can come later."
- D257 | 2026-12-12 | mesh-sync.walkthrough-1#Q-2 | pic: images-walkthrough-1/q-status-pill.png
  The last upload shows as a tinted pill. (picked)
  Question: How should the GitHub backup show when it last uploaded?
  Proposed before his pick: Show the time of the last upload. After 48 hours it turns amber. If an upload fails, the app's usual red notice appears with Try again.
  Approved option: A tinted pill
  Approved option pro: Colour stands out at a glance
  Approved option con: A second look beside the app's other status lines
  Approved option con: Less room for the time on a phone
- D258 | 2026-12-12 | mesh-sync.walkthrough-1#Q-3 | pic: none
  The switch-over sorts itself out without a notice.
  > a user really shouldnt have to think about this
## backup-later | The later backup rebuild | planned
- D259 | 2026-11-12 | mesh-sync.questions-10#Q-4 | pic: none
  The later rebuild: a switch for each kind of content.
  > switches for individual/specific projects
  Question: What should a backup contain?
  Approved proposal: Under every option secrets and rebuilt folders are skipped, as today.
  Approved option: Everything, with a switch for each kind: chats, projects, the assistant's setup
  Approved option pro: A full restore gives a lost user everything back.
  Approved option pro: Your round 4 wish is met: chats can be switched off.
  Approved option pro: Large projects can be left out to save cloud space.
  Approved option con: Three switches to understand in place of none.
- D260 | 2026-11-12 | mesh-sync.questions-10#Q-5 | pic: none
  In it, unlocked backup is the starting choice.
  > with honest warnings and confirmation
  Question: When a user sets up a backup, which choice is already selected: locked with a passphrase, or not locked?
  Proposed before his pick: Under both options the user can change the choice at setup, and the passphrase is never stored on any server.
  Approved option: Not locked is selected; the user can switch it on
  Approved option pro: Nobody loses a backup to a forgotten passphrase unless they chose the lock.
  Approved option pro: Files stay readable on the cloud's website, as today.
  Approved option con: Most users keep whatever is selected, so most backups stay readable by whoever gets into the account.
- D261 | 2026-11-12 | mesh-sync.questions-11#Q-3 | pic: none
  In it, any one device backs up for all. (picked)
  Question: Which of your devices should send the backup to your cloud?
  Approved proposal: Under both options a device that is your only device must have at least one cloud that works on it.
  Approved option: Any one of your devices that can reach your cloud backs up for all of them
  Approved option pro: An Android phone is covered by iCloud if you own a Mac: the Mac does the uploading.
  Approved option pro: One backup of everything, not one per device, so restore is simpler and uses less cloud space.
  Approved option pro: A super-host does it at all hours.
  Approved option con: The backup is only as fresh as the last time a capable device was on. The screen must say which device last backed up and when.
  Approved option con: A phone set to keep only recent chats cannot be the one backing up everything; a computer or super-host has to.
## remote | One Remote access for all devices | planned
- D262 | 2026-12-19 | mesh-sync.remote#Q-1 | pic: none
  Comes right after the first release; today's stays as it is until then. (picked)
  Question: Does this ship in the first Mesh release?
  Approved proposal: Pick when it ships. Today's Remote access keeps working either way.
  Approved option: Right after the first release
  Approved option pro: The release is not delayed.
  Approved option pro: Today's Remote access keeps working meanwhile.
  Approved option con: For a while a visit still shows one device only.
- D263 | 2026-12-12 | mesh-sync.walkthrough-1#W-1/r4 | pic: none
  Remote access is not hidden by Devices.
  > i do still want users to be able to access their youcoded from a browser/safari
- D264 | 2026-12-19 | mesh-sync.remote#U-1 | pic: none
  One YouCoded from anywhere, with every chat, never choosing a device. (approved)
  Approved headline: You want to open ONE YouCoded from anywhere and see every chat from every device, never choosing a device.
  Approved change: Today a visit shows one computer's app, so you must know which computer's address to open. Only that computer's own chats are listed. Chats on your other devices are not.
  Approved notice: Fails means a visit may still be tied to one device.
- D265 | 2026-12-19 | mesh-sync.remote#U-5 | pic: none
  Settings has one Remote access place. (approved)
  Approved headline: Settings has ONE simple Remote access place, not Remote access and Devices as two puzzles.
  Approved change: Today Remote access is its own Settings page (Tailscale, password, paired phones) and Devices is another. You noted their relation was to be talked through later.
  Approved notice: Fails means they stay two separate places.
- D266 | 2026-12-19 | mesh-sync.remote#Q-3 | pic: none
  The super-host answers, or any device that is on. (picked)
  Question: Which device should answer your visit?
  Approved proposal: Pick who answers. In every case the visit lists chats from all your devices and a chat keeps running on the device that hosts it.
  Approved option: The super-host if you have one, otherwise any device that is on, chosen automatically
  Approved option pro: Nothing to pick.
  Approved option pro: The always-on device answers when it exists.
  Approved option con: A device must be reachable; if none is, the visit cannot open.
- D267 | 2026-12-19 | mesh-sync.remote#Q-6 | pic: none
  If that device goes off, the visit moves to another by itself. (picked)
  Question: When the device you are connected through goes off in the middle of a chat, what should happen?
  Approved proposal: Pick what you see. Typing stays safe in all of them: nothing is sent twice.
  Approved option: The visit moves to another device by itself and carries on
  Approved option pro: No lost screen when a laptop closes.
  Approved option con: Needs another device to be on, and a quick re-check of the chat.
- D268 | 2026-12-19 | mesh-sync.remote#Q-4 | pic: none
  A plain browser must work. (picked)
  Question: Must a plain browser with nothing installed still work?
  Approved proposal: Pick whether the plain browser is a must.
  Approved option: Yes, a plain browser must work
  Approved option pro: Any device with a browser can use it.
  Approved option pro: Keeps what you have.
  Approved option con: Limits some designs, and the page must be served by whatever answers.
- D269 | 2026-12-19 | mesh-sync.remote#Q-7 | pic: none
  A visit cannot add, remove or promote devices. (picked)
  Question: May a visit add or remove devices, or make one the super-host?
  Approved proposal: Pick what a visit may do about devices. Reading, watching and chatting stay allowed.
  Approved option: Refused, as today
  Approved option pro: A password alone can never lock you out or add a device.
  Approved option con: You need a device in hand to manage devices.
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
  Approved headline: One release for everyone. When a device updates, GitHub two-way sync stops there for good and GitHub becomes upload-only backup.
  Approved change: Old and new sync never run together on a device. Devices that update at different times stop exchanging new chats and file changes until all are updated and paired; nothing is lost, and a one-time message names the devices still to update. Existing chats need no moving.
  Approved notice: Fails means the switch should happen differently.
  Unsettled: D258 says the switch-over needs no notice; whether that covers this one-time message is not said.
- D42 | 2026-12-22 | mesh-sync.simplify#Q-7 | pic: none
  Home wifi syncing is in the first release. (picked)
  Question: Should syncing directly over your home wifi wait until after the first release?
  Proposed before his pick: Leave it out of the first release and add it later.
  Approved option: Include it now
  Approved option pro: What you approved: faster at home and works without internet.
  Approved option con: Much more to test on every system, which delays release.
- D273 | 2026-12-22 | mesh-sync.simplify#Q-4 | pic: none
  Phones keep every chat in the first release. (picked)
  Question: In the first release, should a phone keep every chat, or only recent ones?
  Approved proposal: Every device keeps every conversation for now; a space-saving choice comes later, with its own screen. Helpers' records for old chats still download only when opened. This changes your choice that phones keep recent chats.
  Approved option: Every chat, for now
  Approved option pro: Any chat opens, even with your computers off.
  Approved option pro: Nothing is ever removed from a phone.
  Approved option con: Uses more phone space, about 10 GB for you today, and it keeps growing.
- D274 | 2026-12-18 | mesh-sync.self-hosting#R-1 | pic: none
  It waits for the super-host switch. (approved)
  Approved headline: The release waits for the super-host switch in the normal app. A Raspberry Pi version follows right after.
  Approved change: Today YouCoded is built for Windows, Mac and ordinary Linux computers, not for Raspberry Pi. A Pi version needs one more build and a test on a real Pi, so the release does not wait for it. A Mac mini uses the normal Mac app.
  Approved notice: Fails means the release should also wait for the Raspberry Pi version.
- D275 | 2026-12-22 | chat:DECISIONS.md | pic: none
  Antigravity chats are in it, built last, existing chats included; held back if the two-computer test fails.
  > 1. yes 2. yes
- D276 | 2026-11-14 | mesh-sync.questions-15#S-2 | pic: none
  Each system is tested somewhere real first. (picked)
  Question: What must be true before release, given Windows and Mac are untested?
  Approved proposal: Label every Windows or Mac claim 'unproven' in the design and the release notes until tested.
  Approved option: Release only when tested somewhere real for each system
  Approved option pro: No surprise for those users.
  Approved option con: Needs a Windows and Mac test device, or a helper.
- D277 | 2026-12-22 | mesh-sync.simplify#Q-8 | pic: none
  Security check, with no paid outside expert.
  > u can use both claude opus and gemini neon (via antigravity cli) to conduct an independent non-claude security review
- D278 | 2026-11-14 | mesh-sync.questions-14#U-17 | pic: none
  That check also attacks the system.
  > check it against standards and also do basic whitehat styling pen-testing on the system
  Approved headline: 'Extensive audits of our own' means fresh AI reviewers that did not write the code check it against published security standards before release.
  Approved change: Before the release, the pairing, key and relay code is audited against published standards by separate sessions that did not write it, with every finding written down and closed. No paid outside security firm is hired. On that basis the app may say 'end-to-end encrypted' from launch.
  Approved notice: Fails means you intended a human or outside audit, or a different bar for using the phrase.
- D279 | 2026-11-14 | mesh-sync.questions-15#R-1 | pic: none
  Paying for the server.
  > not going to pay just yet
- D280 | 2026-11-14 | mesh-sync.questions-14#U-14 | pic: none
  Not in this build: alerts across devices, syncing the assistant's setup, word-by-word Claude Code chats, the backup rebuild. Undo history does not travel between devices either. (approved)
  Approved headline: Not part of this build: alerts across devices, syncing the assistant's setup, word-by-word Claude Code chats, and the backup rebuild.
  Approved change: Those are cards 242 and 248, separate streaming work, and the backup rebuild that follows the mesh with its own design. Undo history also does not travel.
  Approved notice: Fails means one of these should be pulled into this build.
