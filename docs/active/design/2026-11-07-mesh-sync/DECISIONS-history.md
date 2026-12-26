---
status: superseded
---
> Old log: partly wrong, kept for sources only. What is true now is in DECISIONS.md.
# Mesh: what Destin has decided (read this first)

Built 2026-12-12 from all 29 answered decks, his chat messages to the build session, and old-session notes. His own words win. Later answers beat earlier ones. If a line here and an older doc disagree, this file wins.

Source key: `qN` = deck `mesh-sync.questions-N`. Other decks by name (`devices` = design-devices, `chats`, `chats-2`, `chats-3`, `watching`, `watching-2`, `review-devices`, `built` = built-screens, `talk` = talk-only-offer, `copy`, `copy-2`, `copy-3` = project-copy decks). `q1` = the first deck "questions". "Chat" = his message in the build session. "Notes" = the old session's own summaries (not his words; weaker).

## 1. The goal
- Feels like claude.ai, except your own devices are the server. Nothing in the middle is needed or trusted. [q14 U-1]
- It is for every user and any mix of devices. His devices are only test cases. [q1 Q-2; q2 S-1]
- The chat looks and types the same on every device. Only a chip names the device it runs on. "I should barely even be able to tell." [q1 Q-4]
- Done means: never lose a message, pick up on any device, watch a reply live, phone works when computers are off. [q1 Q-1]
- Bar for the build: no lost messages, no quiet wrong answers, loud failures are OK. [notes, relayed 2026-12-04]

## 2. Phone parity (he has said this "a million times")
- Phone is at full parity with the desktop: same files, tools, projects. Never say "the phone lacks X". [q1 Q-1, Q-11; q2 Q-7 "assume parity"]
- Anything doable in a chat on its own device must work the same from another paired device. Image paste included. [watching W-13; notes 2026-12-07]
- Where a gap is unavoidable, one central list plus a friendly line like "x is not currently supported from a remote client". [q4 Q-14]
- The phone is an equal host, not a remote control. A phone in a pocket just shows as offline and catches up when opened. [q14 U-4; q13 S-6]
- A chat hosted on a phone is never cleared from that phone by the "recent" setting. [q13 S-9]
- Phone awake: stays awake per reply, plus an opt-in battery-exemption setting. Computer: awake until the reply ends, 2 hours at most. [q6 Q-3; q4 Q-5; q13 Q-7]
- On mobile data the phone syncs everything, always. A card for later configurability. [q12 Q-8]
- Phone shows "This phone" for the device it runs on, not "this computer". [built C-2p]

## 3. Pairing and devices
- No account. A device joins only by pairing with one already in the set: scan a QR code, or type a short code. [q14 U-5; q12 Q-10; q4 Q-4]
- Code: 19 characters, letters and digits. Both screens show a matching number. Each device is identified by its key-made number. [q15 P-1, P-14, P-2, P-11]
- Linux with no password safe: the feature refuses to turn on and explains. [q15 P-3]
- Every paired device is fully trusted, even to type into chats that run commands. Settings and (i) pages must explain that risk plainly. [q14 U-11 + note]
- "Always allow" from any device is fine. No per-chat switch. One tap on a phone. [q15 P-6, P-7, P-8]
- Approve permission requests from any device. The request looks identical everywhere. [q12 Q-3; watching W-11]
- Who approved: only a line inside the expanded permission card. Never a separate notice. [watching W-12]
- "Keep a chat on one device only": NO. "Fucking miserable." [q15 P-9]
- SUPERSEDED: device unlock (fingerprint, PIN) to add or remove devices [q12 Q-9, q13 Q-5, q15 P-5]. DROPPED entirely 2026-12-06. Do not build any unlock. [notes 2026-12-06; his original words are not in the log I read]
- Joining two sets that both hold chats and projects: combine everything, or cancel. Both sides must confirm. Watch for data loss and duplicates. Quietly settle obvious cases, list only real differences once. [q11 Q-1; q15 P-12; q12 Q-15]
- Same-named project on both: ask "Is this the same project?" [q11 Q-2]
- Pairing a device already in a set joins the two sets. It does not move one device. [chat 2026-11-14, via README]
- Removing a device frees its chats. Offer to remove a device unseen for 30 days (one-time pop-up). [q4 Q-9; q7 Q-4; devices C-9]
- Removing a device that added others: the added devices are NOT ticked by default. Say why you might remove them too (a lost or stolen laptop). [devices C-8 note]
- Other devices get an "added" or "removed" notice that stays until Dismiss. A removed device says so, then shows "Not paired yet". [review-devices R-13, R-14]
- A removed device's unsent replies are lost unless it is paired again. No warning. [q15 P-13; q13 S-4]
- Layouts: device list as rows, Add a device stacked, Join as a link. Remove asks in a short dialog. [devices C-1, C-2, C-3, C-7]
- Wording: say "paired devices". The join button must look like a real button. The code resets itself, no "get a new code" screen. [review-devices R-2, R-3]
- Settings: "Devices" row under Backup & sync. "On this device" sits below "Connecting your devices" and is hidden with one device. [devices D-1; chats-2 S-1; chats C-8]
- Remote access (using YouCoded from any web browser, e.g. Safari) STAYS, shown as today. He wants browser access kept; how it relates to Devices is to be discussed. SUPERSEDES the earlier "do not show both". [walkthrough-1 W-1 r4, W-2 e, 2026-12-13; earlier q8 Q-3, devices D-1]
- A device too old to host can read and watch but must update first. The higher "needs app version" wins. [q12 Q-12; q15 C-17; q13 S-8]

## 4. Where a chat runs, watching, moving
- Every device shows one chat list. Each chat runs on exactly one device. Others watch live and type into it. [q14 U-2]
- The runner NEVER changes by itself. Only you change it: the chip, or "Continue here" when the runner is offline. [q14 U-3; q1 Q-5, Q-15 "we shouldn't freely switch"]
- The chip sits directly right of the model chip, on phone and computer. [watching W-1, W-2, T-2]
- Tapping the chip opens a menu of your devices that shows what runs where. It does NOT switch at once. Picking one gives a confirmation that explains what is lost (commands, files). [watching W-3, T-3, T-4, T-5]
- The notice when the runner is offline is a band above the message box, in the style the app already uses. [watching W-6..W-9; chats C-3]
- Unsent message on a watcher when the runner drops: stays in the box, marked "Not sent. X went offline", with Continue here. [q12 Q-4]
- Open or type in the chat to see "offline, continue here". Not the moment the runner drops. [q13 S-5]
- Opening a chat whose device is off: a normal "Resume session" button, then a pop-up explaining "phone is offline" and what differs, with Continue here or Cancel. [chats-3 O-1]
- Not blocking: a missing model lets you resume with another model. A missing project offers fetch or continue without. A waiting move is never a hard block. [built B-9, B-11, B-12 notes; q4 Q-12]
- Missing sign-in or missing project are the only "stop and ask" cases. Keep the chat's exact model, provider and settings otherwise. [q4 Q-12; q5 S-2 note]
- You can always read a chat whose device is off. "Chat is still on phone" must never read as a block. [built D-2 note]
- A reply cut off by a device change is dropped, not resumed. Replace in place with the newer chat and carry on "like nothing happened". No warning for it. [q1 Q-9; q3 S-3; watching W-10 note]
- Do not offer a version mismatch warning for "always-allow asked again". "Nobody cares." [built B-5 note]
- A move or "continue" is not a loading state. No spinner bar for it. [built C-4 note]
- Moving is not instant on the old device: a chat running a reply on the old device is handled quietly. Don't invent a hard wait. [built B-12 note]
- New chat starts only on a device that is on. Offline devices show greyed with "offline". Phone can start a chat that runs on a computer. [q12 S-3; q4 Q-15]
- Two devices claim at once: the first heard wins, the second is told. [q9 S-4]
- Continuing when no host, helper or internet is reachable: allowed, with a clear warning. [q5 Q-4]
- Chats keep the terminal the same: typing in a terminal on a watching device counts like typing in the chat. [q15 C-8 note]
- Moving a chat gets the proper fix before release: only one device may write a chat at a time, handed over on a move, so copies can never split. Chosen over releasing with the interim repairs or without moving. [chat 2026-12-13: "okay yeah build the proper fix"]

## 5. Closing and the Resume list
- Closing a chat on ANY device closes it on EVERY device. No "mark complete" needed. "This isn't hard to understand." It stays in Resume, not deleted. [chat 2026-12-10, approved restatement]
- Sleep, offline or quitting the app is NOT a close. [chat 2026-12-10, notes]
- Closing from a watching device ends a running reply on the device that runs it. [notes 2026-12-10, he said "okay that sounds better"]
- Closing a window on a running device: show the normal close menu, then quit at once as long as every finished reply has reached other devices. Don't wait for more replies. [q4 Q-6; q5 S-1]
- SUPERSEDED: "marks complete closes everywhere, otherwise it stays in other devices' lists" [q4 Q-6 note]. Replaced by the any-device rule above.
- Quit while offline: say "some chats may not have synced". Show it more simply for one-device users. [q5 Q-5; q13 S-1]
- Deleting a chat deletes it everywhere. 30 days in "Recently deleted". Stops a running reply. [q12 Q-2; q14 U-12; q13 S-7]
- Deleting many chats at once: 24 hour hold with Undo. [q15 C-6]
- Resume list: one row per chat, a monitor icon plus the device name (like the folder). Model hidden in the row, shown in the opened card. [chats C-1; chats-2 L-1]
- A chat not on this device shows "(Not Available)" next to the project name. No separate warning. [talk B-1, C-1]

## 6. Versions and forks
- Deliberate forks are equals. Splits caused by network or device moves warn on the old one and offer to archive it. [q2 Q-12; q3 S-7]
- Accidental two-copy chats should be prevented, not managed. Where unavoidable, reconcile automatically. [q1 Q-6; q15 C-3, C-11, C-16 notes]
- One row per chat. A way to see the other versions. Most recently used opens by default. [chats C-1 note; chats-2 V-1, V-2]
- STILL OPEN: the versions and forking screens ("need to come back to versions/forking. this is not yet final"). [chats-3 V-1]
- The app never guesses: two truly different copies are both kept and shown. [q14 U-10]
- A chat with the unfinished-reply notice from the old host: no warning needed. [watching W-10]

## 7. Projects and file sync
- A project is listed everywhere. It downloads to a device only when you turn sync on for it there. [q9 Q-2]
- SUPERSEDED: "everything everywhere" [q2 Q-8; q3 S-5] and "recent complete" [q8 Q-1].
- Turning on "continue with the project" literally enables the existing project sync, going forward, not a one-time copy. "Why are you making this so convoluted?" Git history is included. [copy E-9 note; copy-2 S-6 note; q5 N-5 note]
- Offer: "Continue on this device" (not "talk here"). Greyed button explains itself in a hover hint (press-and-hold on phone). [talk A-1, A-2; copy P-3]
- A confirmation card shows what is missing, why, and space needed against space free. [copy Q-4; q2 Q-11; q3 S-6]
- Copy progress is a strip above the message box. Remove the "you can keep chatting" line. Done reads: "Project name sync is complete. The assistant may now access this project's files." One line, no bar. [copy-2 Q-2, S-4 note]
- A copy that stops partway must not restart from scratch (phone turned off). [copy P-7 note]
- Sync problems show as a quiet mark plus a list. [copy-3 Q-1]
- Files over 50 MB never sync. A deleted file goes to the device's trash. A hand-made copy of a synced project does not sync. [copy-3 Q-3, Q-4, Q-6]
- A project changed by two devices: edit beats deletion, clashes become two files, never guess-join. Diverged histories are not auto-combined. [q13 S-10, S-11; q15 F-3]
- Two devices hosting in the same project at once: allowed silently. Git handles clashes. [q12 Q-5]
- Files that change how the assistant behaves sync like any other file. His words: "literally the same as enabling the existing sync". [copy E-9; copy-3 Q-7 confused him]
- A picture in a chat travels with the chat. Only the scratch copy stays. [q15 C-1]
- Helpers' transcripts must travel with the chat. Syncing a chat without them loses real work. [q6 Q-1 note]
- Drop images from long-term backups but keep them in sync. [chat 2026-11-12, via README]

## 8. Old sync, backup, switch-over
- One release for everyone, not staged or phased. "We only have like 5-10 users, so I don't want you to overcomplicate this." [chat 2026-11-13; q14 U-13, U-19]
- At the update, GitHub two-way chat sync stops for good. GitHub becomes a one-way backup. Old and new never run side by side. [q13 Q-1 note; q14 U-13; chat 2026-11-12]
- SUPERSEDED: "keep GitHub chat sync until the cloud backup exists" [q9 Q-5].
- Every user moves to one-way backup that doesn't care which cloud. All live cross-device sync goes through the new system. [q13 Q-2 note]
- One backup feature: Google Drive, iCloud or GitHub, same contents. Switches per kind and per project. Unlocked by default with honest warnings. As often as plausible. Any one device backs up for all. [q10 Q-3..Q-6; q11 Q-3]
- Daily Drive and iCloud backups must keep including chats. [q14 U-18]
- Keep GitHub's one-time "restore to a new device" working until the new backup exists. [q12 Q-14]
- Not part of this build: cross-device alerts (card 232), syncing assistant setup, word-by-word Claude Code, backup rebuild. [q14 U-14; q8 Q-2; q5 S-6]
- Encrypting cloud backups is a later card. [q4 Q-3; q5 S-5]
- Cards he asked for: backup faults, hosted backups, backup storage, grouped with related ones. [q11 Q-5]
- Release waits for the super-host (self-hosted always-on device). [q14 Q-3]
- Must be tested somewhere real on every system before release. [q15 S-2]
- Test devices: his Z13 (CachyOS), desktop (Linux), phone "in theory". Sleep tests on the desktop over wake-on-LAN. [q14 Q-6, Q-7; q15 S-1]

## 9. Relay server, cost, privacy
- Everything that syncs is locked so only your devices read it. Keys never leave devices, never on GitHub or our server. [q14 U-6; chat 2026-11-08]
- Three paths, none required: same wifi directly, your own always-on device (super-host), our relay. [q14 U-7; q4 Q-2]
- The relay is a waiting room, not a backup. Holds 30 days and 1 GB per paired set, then lets the oldest chat go. Erases after 90 days of no device connecting. [q10 Q-1; q12 Q-1; q7 Q-3; q13 Q-4]
- No sign-in at launch. Relay is on by default when first two devices pair, with a line saying so and a switch. [q12 Q-11; q13 Q-3]
- One-device users must cost nothing: no relay storage or use until a second device pairs. [q15 R-2 note]
- Do not tell users about relay-full unless it blocks a chat they are trying to resume. [q15 R-3 note]
- Self-hosting means running a super-host. No standalone user relay. Our relay stands in only while the super-host is down. [q8 Q-4; q12 Q-13]
- Money: free for everyone at fixed limits for now. Reopen "when I begin encountering issues". "Not going to pay just yet, but will likely before we finalize/merge/launch." [q7 Q-8 note; q15 R-1 note]
- "End-to-end encrypted" may be used from launch, short, with a few honest caveats. Not a long sentence. [q13 Q-6; q15 P-4 note]
- Reviews: check against published standards AND do whitehat-style attack tests (intercepting messages, injecting instructions). [q14 U-17 note]
- Never test on his live app. Deploying the real server needs his yes. [q14 Q-5 yes-reviewed, tell him afterwards; CLAUDE.md]

## 10. Screens and wording rules
- Layout is decided from drawn pictures, never words only. Every screen and sentence comes to him as pictures before it is final. [q14 U-20; chat 2026-11-14]
- Build only from parts the app already has. No new styling, no new error bar look. "Unique styling... I have not approved." [built C-6 note; watching W-6 note]
- Don't invent sentences. Use approved wording; list anything new for approval. [notes 2026-12-04; chats-2 S-2]
- Explainer pages are their own page with a back arrow in the title, same as Backup & sync. (An earlier "no back button" note was replaced.) [chats-2 S-2; chats-3 S-2]
- Loading: the standard YouCoded bar with the spinner and "MB / MB" in line. Show 100% clearly. [chats-2 D-1]
- Resume cards stay glanceable. Not busy. [chats-2 D-2]
- Hover tooltips beat greyed-out text blocks. [talk A-2]
- Words he dislikes: "relay", "mesh", "host", "recovered copy", "not checked". [notes 2026-12-04; q8 Q-1]
- Danger lines to keep: a lost message is never silent. [q14 U-9]

## 11. How to work with Destin
- Plain words, no jargon, pros and cons, what users will EXPERIENCE. Four or more questions go on a deck. [global.md; CLAUDE.md]
- Check this file before asking anything. "Don't re-ask things he has already decided." [notes 2026-12-06]
- When a choice is complicated, take the simplest option that never loses or corrupts messages, and tell him afterwards. Bring only what a normal user would notice. [notes 2026-12-06]
- Be a manager. Hand side tasks to subagents. No rabbit holes. [copy-3 Q-2 note, 2026-12-12]
- Invisible machinery: build without waiting. If a test shows something he decided can't work, stop that part and bring him the choice. Never quietly change what users get. [q14 U-20, U-21]
- Don't change anything he hasn't explicitly approved. [chat 2026-11-07/09, via README]

## 12. Still open / "come back to this"
- Versions and forking screens. [chats-3 V-1]
- Paying for the relay: when and how. Understand real costs first. [q15 R-1; q7 Q-8]
- Tailscale versus tunnels versus super-host explained plainly, someday. [chat 2026-11-11, via README; q6 Q-6]
- Backup rebuild, hosted backups, encrypted backups, alerts: later cards. [section 8]
- Remote-device removal when two remove each other at once: he called it overcomplicated; use the simplest safe rule. [q15 P-10]
- Pairing-code brute-force safety: he wanted it explained. [q15 P-1 note]

## 13. Recurring complaints, as rules
- Jargon: no "relay", "host", "roster", "marks", "recovered copy". Say it like a person.
- Don't ask again. If a deck answer or this file covers it, apply it.
- Don't build error-case machinery. Prevent the clash. "You're overengineering for error cases." [q15 C-11, C-16; q17 R-4, R-5]
- Never block where a simple path exists: fetch, continue without, pick another model. [built B-9, B-11, B-12]
- Don't invent styling or copy. Use shared components and approved words. [built C-6; chats-2 S-2]
- Don't ask layout questions in words. Draw them. [q14 U-20]
- Keep it one idea per screen. "Too busy", "wasted space". [chats-2 D-2; review-devices R-6]
- Remember closing, parity and "the chat is the same window on every device" without being told again.
- One-device users see nothing extra and cost nothing.
- Explain each choice in plain words with context or he will skip the deck. [q16 C-1, C-2]

## 14. Road-to-on deck check (decks "road-to-on" and "road-to-on-2", unanswered)
road-to-on:
- Q-1 early-access switch: CONFLICTS with "one release for everyone, not staged" [chat 2026-11-13; q14 U-13, U-19]. Not new, a re-ask of a decided thing. Plain enough, but ask only if he wants to change his mind. Default: one release.
- Q-2 where to list synced projects, stop sync: genuinely new. Layout is his call on drawn designs (D-0 has them). He asked for "Next design round: turning sync off" [copy-3 Q-8, skipped]. Plain. Said "Devices popup" but earlier decks call it a Devices page in Settings. Fix the name.
- Q-3 what happens to files when sync stops: genuinely new. Plain. The safe default (ask, keep is the main button) fits "never lose".
- Q-4 notice on the device that already holds the project: new, but he already said no "ask first" and "frictionless" [built B-11 note]. The notice is consistent with his Dismiss-notices rule [review-devices R-13]. Plain.
- F-1 defaults: d3 (same-wifi stays off) quietly drops a path he approved [q14 U-7]; d5 (switch-over at early access) contradicts "at update" [q14 U-13]. Both need telling him.
road-to-on-2:
- A GitHub users stay on GitHub sync: CONFLICTS with q13 Q-1 and q14 U-13 and his chat 2026-11-12 ("absolutely should NOT allow both systems"). Already answered.
- B files that act by themselves: already answered ("literally the same as enabling the existing sync"). He was confused by exactly this twice [copy-3 Q-7; q15 F-1]. Do not ask.
- C two copies of a chat: not a question for him. Prevent it [q1 Q-6; q15 C-3]. Versions UI is open anyway.
- C2 reply never finishes on Continue here: partly answered [q1 Q-9 drop unfinished reply; built B-12 "this seems blocking"]. Build non-blocking. If he sees it, one popup only. Plain.
- D first-time copy of whole history: new, but an engineering detail. Settle quietly, no rabbit hole, tell him. "Disk space doubled" is understandable.
- E Linux-only announcement: CONFLICTS with "tested on every system before release" [q15 S-2]. Already answered.
- F phone deleted files: answered in spirit ("Recently deleted" for chats [q12 Q-2]; files to trash [copy-3 Q-4]); phones must be at parity so "phones not in early access" is wrong [q14 U-4]. Not a question.
- G switch on the small server for a two-computer rehearsal: partly answered ("yes once a separate reviewer has checked it; tell me afterwards" [q14 Q-5]). He must still say yes to the live Cloudflare account. Plain, but "Cloudflare" is jargon.
- H cost and abuse protection later: consistent with his stance. Understandable. Words "preparing work" and "are you human check" are jargon.
- W-1..W-7 wording rows: wording is edited last. Fine.

## Walkthrough-1 answers (2026-12-13)
- "Folder" is NOT banned: "when did i say i didnt like folder? pretty sure i was the one who typed that in?" (q8 Q-1 was confusion about WHICH folder). [walkthrough-1 W-2 f1]
- Restore is provider-neutral: one "Restore from backup" inside Backup & sync, for Drive, iCloud and GitHub alike; hidden on iPhone. [walkthrough-1 Q-1 pick "backup" + note]
- Backup status line: the "pill" design. [walkthrough-1 Q-2]
- No notice while the switch-over retries by itself; only when the user must act, via the existing backup sign-in notice. "a user really shouldnt have to think about this". [walkthrough-1 Q-3]
- Explain sign-in plainly when it matters: copying a project needs no sign-in; running a chat on a device needs that device signed in to Claude. [walkthrough-1 K-1 m1, he was confused]

## Design-2 answers (2026-12-13)
- Phone "keep syncing when closed": asks once after pairing (popup). [design-2 S-1]
- Re-pair after key loss: red box on the Devices list with "Pair again" inside at the bottom (no extra right margin), PLUS a window on opening the app; the phone's own device dots red with "Unavailable - please re-pair your device." The red "pair again" box sits in the "This phone" spot, replacing that row (he confirmed: "the pair again box"). [S-2]
- Removed files: a row in Backup & sync, styled like "Sync log" under History, labelled "Restore deleted files"; no separate trash label. [S-3]
- Device status words: "Online" becomes "Connected"; then "Direct local connection" / "Connected via YouCoded mesh relay" (his words; KEEP, confirmed 2026-12-13 even though "mesh"/"relay" were on his dislike list). [S-4]
- Before the Windows/Mac network prompt: a small window first. [S-5]
- Clock wrong: a notice that stays AND a box at the top of Devices. Idea (undecided, "idk"): warnings at the top of Backup & sync, Devices becomes a "Pair devices" row inside Backup & sync. [S-6]

## 15. The super-host (always-on device): self-hosting deck, 2026-12-17
Source: deck `mesh-sync.self-hosting` (round 1 answered 2026-12-17). The user-facing name is now **"super-host"**, never "always-on computer", in every screen and deck from here on. Research behind the deck: `self-hosting-research.md`.
- Ticked as right, unchanged: everything in §8, §9 and §12 about self-hosting that the deck listed (the goal of owning your data; a whole YouCoded on your own device; lives at home; three paths, none required; our server stands in only while the super-host is down, with a switch to turn that off; no home-made copy of our server; away from home through our server with your own routes compared later; a chat never changes device by itself; one-device users see nothing extra). [self-hosting L-1]
- **Sleep:** the super-host stays awake while plugged in; a laptop on battery still sleeps. [self-hosting Q-3 "plugged"]
- **Only ONE super-host.** "i think we should be distinguishing a single "super-host" when enabling always-on behavior. having a single "super host" will allow us to simplify the logic for defaults and such later, like which device new sessions prefer to use and where automations prefer to run and such i think. no reason to have multiple always-on once you have the first already." [self-hosting Q-4 "one"] Later direction (not built now): new chats and automations prefer the super-host first.
- **Privacy wording:** say plainly, when you turn it on and on its own page, that it can read everything and that away from home messages still pass through our server without being kept. [Q-5 "turnon"]
- **Updates:** the super-host updates itself quietly at night, never mid-reply. [Q-6 "night"]
- **Switching off:** switch it off on that computer; Remove locks a device out. No extra button on other devices. [Q-7 "local"]
- **Away from home:** first release reaches it through our server only; your own routes (Tailscale, a tunnel, the router) come later. [Q-8 "later"]
- **Turning it on shows a small window** with the three plain lines, then Turn on or Cancel. [S-2 "window"]
- **Row look:** a "Super-host" tag, but on the right-hand side of the device's card, not next to the name: "a "super-host" tag. on the righthand side of the card instead of right next tothe name". [S-4 "pill" + note]
- **When it is not reachable:** "cross between b and c. warning box inside the row/cards". A warning box inside the super-host's own row/card. [S-5 note]
- **Everything else ticked:** e2 to e10 of the "everything else" list (off by default; our server's help on; closing the window keeps it running with a small icon; starts at login; catches up in the background first; warnings clear by themselves; off keeps it paired and keeps its copy; refuses on Linux with no password keeper; a phone-started chat runs there and the picker shows it first). [E-1]
- **A settings cog on the "This device" row** is wanted, to promote this device to super-host or rename it: "a little settings cog or something on the 'this device' row that lets me promote this device to superhost or rename it and such". [S-1 note] Round 2 draws it.
- **Reopened by his confusion, answered in round 2:** Q-1 and Q-2 ("i dont see why we're treating these as different things ... i expect the raspberry pi version to be basically the full youcoded app with the switch", "isnt the switch the same as the always on computer, if i just download it on the pi and flip the switch?"), S-3 ("confused. this sounds a bit overcomplicated maybe?"), E-1 e1 ("why would it show the always on device differently from the phone?").
- SUPERSEDED by this section: the research file's "several always-on devices" option and any wording that calls it "always-on computer" on screen.

### Round 2 answers, 2026-12-18 (self-hosting deck, round 2)

- **The settings cog opens a menu** (Rename; Make super-host on a computer; a phone's cog has Rename only). [S-1 "menu"]
- **The "can't reach the super-host" warning shows after an hour** of it being unreachable, not at once. [S-5 "hour"]
- **Holds:** the first release waits for the super-host switch in the normal app; a Raspberry Pi version follows right after. [R-1]
- **Every row of the "everything else" list approved, e1 to e15** (a phone shows the super-host like a computer; a second super-host moves the role with a confirm; turning it off leaves none; later: new chats and automations prefer it; Rename is new in the cog; a Pi is paired by the normal Add a device). [E-1]
- **Checks accepted as offered.** [K-1]
- **Still open (round 3): how to switch the super-host on with no monitor.** His note on Q-1, verbatim: "i feel like either of a/b. why does b need tailscale? any way to do without tailscale? also a way to do it via someones ssh into the pi (like command line setup) might be nifty?" Research findings (all in the round 3 question's own text): Remote access listens only on the Tailscale address and the phone app refuses any other address, by his own 2026-10-30 "Tailscale only" decision; the Mesh cannot carry the app's screen and does not exist before pairing; command-line pairing and start-at-login already exist in the windowless version but only in testing, Linux only, not in the installed app. Re-posed as "pick every way to support": a monitor once, Remote access, appears in Devices, command-line setup over SSH.
- **Settled in round 3 (2026-12-18): support three ways to switch the super-host on with no monitor:** plug in a monitor once, open its screen through Remote access (Tailscale, as today), and a command-line setup over SSH (one command that pairs with a code shown on the phone and turns super-host on; needs the windowless start moved out of testing, start-at-login enabled, and a Raspberry Pi build). NOT picked: "appears in your Devices list" (finding unpaired devices on the network). [self-hosting round 3 Q-1 picks remote, ssh, monitor]

### Before-build walkthrough answers, 2026-12-18 (self-hosting deck)

- **Approved in full:** What you asked for (W-1), Every screen that changed (W-2), Behind the scenes (W-3) and the checks menu (W-5: code review, tracing, the grader and the done gate on; the UX tester off).
- **Choices ticked (W-4):** off until switched on; the setup command is called `youcoded-superhost setup`; no SSH route for a Mac mini in the first version; the nightly update runs at 3 am the super-host's own time, only when no reply is running; the warning clears by itself.
- **Decided: Rename stays on This device only** (no renaming other devices). [W-4 u2]
- **Decided: the setup command does not install Tailscale.** [W-4 u3]
- **Reopened (one row): the Raspberry Pi has no Office document editor.** He wrote "confused". Facts: the Word, Excel and PowerPoint editor inside YouCoded needs a converter program (x2t, from the separate Office add-on) that has no Raspberry Pi version; on a Pi the Office page and Edit button are hidden and files open in the Pi's other programs; desktop-only on every platform; fixable only if a Pi converter appears or we build one. Re-posed in the deck's row text.

## 16. Remote access on the Mesh: "one YouCoded, from anywhere" (first deck answered 2026-12-20)
Source: deck `mesh-sync.remote` (answers file `mesh-sync.remote.answers.json`). His words, Dec 19: "if i have mutiple devices syncing via mesh, i should be able to access my full list of chats and whatever via remote access into my youcoded without having to think about specific devices or consider which device i'm connecting to ... a single clean/simple remote access feature this would include the superhost." He asked that this must not derail finishing the Mesh; no further round is being built now.
- **How it was understood, all five Hold:** one YouCoded opened from anywhere showing every chat from every device; the super-host is one part of it like the others; a visit can read, watch live, type into and continue any chat; a visit carries on if the device answering goes off; Settings gets ONE simple Remote access place instead of Remote access and Devices as two. [U-1 to U-5]
- **Ships AFTER the first Mesh release.** Today's Remote access keeps working meanwhile. [Q-1 "after"]
- **The device is picked automatically** (the super-host if there is one, otherwise any device that is on); nothing to choose. [Q-3 "auto"]
- **A plain browser with nothing installed must work.** [Q-4 "must"]
- **If the device answering goes off, the visit moves to another device by itself and carries on.** [Q-6 "hop"]
- **A remote visit may NOT add or remove devices, rename, or make a super-host.** Refused as today; those stay decided at a device in hand. [Q-7 "no"]
- **OPEN, not decided:** Tailscale versus a route through our server (his words: "idk. need to disucss further later, but i think you're overemphasizing this rn given that you made a deck. we shouldn't let this derail finishing the mesh work."); until then Remote access stays Tailscale only. Password versus approving each browser ("idk yet. this would require a much more thoughtful discussion"); until then the password and 90-day remembered devices stay as today. [Q-2, Q-5]
- **Skipped:** the "how do you picture it" box. [Q-8]
- **Known building facts for later** (from the research on 2026-12-19): a visit today lists only the one computer's own chats, because every Mesh chat action (list, open, type, continue) is refused to a browser (`desktop/src/main/ipc/mesh.ts` 86-101) and delivery of other-device chats is addressed to a window (`mesh-remote-chats.ts` 606), which a browser lacks.
- **Pi Office row (c4) withdrawn, 2026-12-20.** He was confused by "ships without Office"; in chat he asked why a Pi could not edit Word files at all. The claim "no ARM converter exists" is unverified (the upstream office suite is believed to ship ARM builds). Not asked again: before the Raspberry Pi build phase, check whether our converter can be built for Linux ARM; if yes the Pi gets the editor like every other computer, if no bring the finding back to him then.

## 17. Simplifying before the merge (deck answered 2026-12-22)
Source: `mesh-sync.simplify.answers.json`. The plan is `docs/active/reviews/2026-12-22-mesh-simplicity/SUMMARY.md`.
- **Rebuild how a chat moves, before merging.** First debate the design with Gemini Neon through the Antigravity CLI: "to ensure we have the simplest, most reliable, most robust design before we start building." [Q-1]
- **Phones keep every chat in the first release.** SUPERSEDES "phones keep recent chats"; a space-saving choice comes later with its own screen. [Q-4 "all"]
- **A chat's second version: wait.** Kept on disk, no screen yet. [Q-5 "wait"]
- **Delete a chat everywhere: right after the first release.** [Q-6 "after"]
- **Syncing directly over home wifi: IN the first release.** Against the recommendation; the three-route choice stands. [Q-7 "now"]
- **No paid outside security check** ("we don't really have the funding for that"). Claude Opus and Gemini Neon (Antigravity CLI) each review it independently instead. [Q-8]
- (The pairing questions left open here were answered in round 2, below.)

### Round 2 (answered 2026-12-22; ids are the deck's)
- **Pairing two groups joins every device of both.** "i feel like there's no possible reason for this to be this complicated. if it is, you're overengineering. pairing two sets of devices should pair all devices in both sets. it shouldn't lose devices randomly." Neither offered option (pair again / one tap) stands. SUPERSEDES "the absent device is asked". [Q-3]
- **Code shown on the lone device:** he picked the "show it on the other one" message, answered before Q-3. If joining always brings everyone, the direction stops mattering and the message may not be needed; tell him if it goes. [Q-2 "swap"]
- **A chat that can't start after a move stays there**, says why, with Try again and "Send back to <device>". [Q-9 "stay"]
- **Helpers' work on phones:** downloaded when the chat is opened. [Q-10 "open"]
- **Helpers' work for old chats:** the super-host keeps a copy, and "any computer with the "keep old chats" enabled should." No such setting exists yet: read as one switch per computer, on for the super-host, off elsewhere; to be drawn. [Q-11 "super" + note]
- **A chat's second version:** a small read-only way in. SUPERSEDES round 1's "wait". [Q-5 "small"]
- **A removed device is gone for good.** "i still feel like this is much more complicated than it needs to be? but your explanations have also been quite bad tbh." On screen: press Remove, it is gone; nothing else is asked. [Q-12 "gone"]
- **All seven "unless you object" rows stand:** the new device confirms the number too; mode and model locked during a move; a move refused while a message is unconfirmed; unsent messages of a taken-over chat show "not sent" with Send here / Discard; Antigravity chats stay on one device and the setup screen says so; "Start this chat over" is out of the first release; the switch to stop our server holding chats gets a button, drawn first. [L-1]

### Round 3 (answered 2026-12-22, evening; ids are the deck's)
- **Pairing screen lists devices one per line.** His words for it: title "Pair this device?"; "Pair (bold *Device name*)? It should show this number:"; "This will unify additional paired devices into a network consisting of:"; the last line under the list is dropped. [Q-13 "rows" + notes]
- **A device that follows a join shows a window with the names**, not a small notice; say "paired". [Q-14 "list" + note]
- **Away too long:** "disconnected from a paired network for (more than 30 days? or whatever threshold is). You must pair it again to access new chats and files on your other devices. Existing chats and projects remain on this device." The threshold in code is 90 days. The other three rows stand. [L-2]
- **Server switch sits under the devices, called "Enable cloud caching?"** His description: "Allows your encrypted messages to be temporarily stored on youcoded's cloud relay until delivery is confirmed. This allows messages to reach all of your devices, even if the device that hosted a chat is offline. All content is deleted immediately upon delivery, and you may disable caching at any time." He asked to be corrected if wrong. What the relay really does: a message is deleted once EVERY device has it; if one stays away, 30 days after the chat's last message; device-list records up to 90 days; switching off stops new storing, and what already waits stays until delivered or expired. [Q-15 "bottom" + note]
- **"Keep old helpers' work" is a row in Devices.** "this needs work. copy is ass." [Q-16 "row" + note]
- **A moved chat that won't start: the strip above the message box.** "copy is ass. also we should be much smarter about these error cases and try to auto resolve where possible/just eliminate the error, or offer proactive solutions otherwise. like for "claude isn't signed in on this device", we should probably offer a signe in button? simple stuff here." [Q-17 "strip" + note]
- **A chat's second version: neither drawing.** "just do like a button here that makes sense with a litte popup. your ui skills are kinda struggling lmao". The mark is on the chat's info line in the Resume card. Redraw. [Q-18 other]
- **Read-only second version opens from Read it and closes with the ✕; a reason is shown only when the app knows it.** [L-3 yes]
- **Move and sync window:** titled "Move files and enable sync?". "copy overall is very bad. bolding feels very random. both filepaths should be bolded. not the word move." Redraw. [Q-19 other]
- **Antigravity chats must sync.** "we should just fix this? antigravity chats should not stay on the device they were made on. we should figure out how to sync." SUPERSEDES round 2's L-1 row and the 2026-12-18 "not even the name travels" for the Mesh. The server switch counts for all devices, and phones get no helpers' work switch: both stand. [L-4]
- **Antigravity chats: in the first release, built last, held back if the two-computer test fails; chats that already exist sync too** (privacy page must be corrected before release). Plan: `docs/active/plans/2026-12-22-mesh-antigravity-chats.md`. ["1. yes 2. yes", chat, 2026-12-22]

### Round 4 (answered 2026-12-22, night; ids are the deck's)
His main point: his quoted words were reworded. They are used exactly from now on, typos only (now a rule in `.claude/rules/feature-flow.md`).
- **Pairing screen approved.** [Q-22] **"Paired" window approved, minus one sentence:** drop "Phone paired new devices."; keep "This phone is now paired with:". [Q-23] **90-day message approved.** [Q-24]
- **Cloud caching: his round 3 title and description, word for word**, no (i). "this is not the copy i gave you. if we need to shorten it, i want to do it. you're really bad at writing these." "not what i asked for. changed without approval". [Q-25, Q-32]
- **Signed out after a move: approved** (Send back to <device> and Sign in). [Q-26]
- **Still downloading:** just "Downloading messages...". [Q-27]
- **Unknown cause: rejected as an idea.** "why would this happen? this seems like something that we should understand, and that should be auto-resolved or reported as an error to the user with the option to submit a bug report. offering a "didn't start" message to a user as though that's something we expected but didnt actually fix is just bad practice genuinely (and that should be recorded in your instructions)". Recorded in `docs/error-message-standards.md`. [Q-28]
- **Second version: a button at the card's top, near tag and complete, with a different icon.** [Q-18 "icon" + note] **Popup words, his:** "A copy of this conversation was continued differently on another device. You may read the outdated copy here." [Q-29] **Reading view approved.** [Q-30] **All nine failure-reason rows approved.** [L-8]
- **Move window: rejected.** "again, just not what i asked for. i gave you explicit qouted copy and you chose to make it worse." So: today's window with his title "Move files and enable sync?", both folder paths bold and "move" not bold; nothing else reworded. [Q-31]
- **The "not syncing" screens are rejected whole.** "are we even still enforcing a 50mb sync limit? also these are like terrible menus. it says "needs you", and then gives no direction or actionable material to hte user whatsover. this whole ui is a disaster. same with "stays on device", its just confusing. why would it stay on device? can i change that? how was that decided?" "most of this seems like it should auto resolve. and none of it appears to be actionable". "terrible bruh. like flaming garbage". His ticks on five rows of that list don't rescue the design. Next: remove the causes, then design only what is left. [Q-20, Q-21, Q-33, L-5]
- **Antigravity:** phones running these chats is card #387. **Attached pictures must show on every device:** "this kinda seems like a core chat feature that should work across devices?" The memory row confused him ("what"); explain it from what he sees. Notice, project and backup rows approved. [L-10]

### Round 5 (answered 2026-12-22, 10 pm; ids are the deck's). The design is settled; build it.
- **Cloud caching description, his final words:** "Temporarily hold your encrypted messages on YouCoded's server if any of your devices are offline, so they can catch up later. All content is deleted immediately upon confirmation of delivery to all devices." Title stays "Enable cloud caching?". SUPERSEDES his round 3 description. [Q-25]
- **Approved as drawn:** "New devices paired" window [Q-23], "Downloading messages..." [Q-27], the move window [Q-31], the second-version popup [Q-29]. "Save old chats in full" was on the approved picture without a comment.
- **Second-version icon: the split arrow**, at the card's top beside tag and complete. [Q-18 "fork"]
- **A chat that won't start: the red error box, approved**, with "buttons should be in same row as text. simplify to "Chat failed" on narrow screens". [Q-28]

### In chat, 2026-12-22, 11 pm
- **Large files on a phone** (over about 10 MB): downloaded when tapped, not by themselves; computers download them automatically. ("1. ok" to the recommendation.)
- **Second version, his words:** "i think it should just have a resume conversation button that basically just creates a new conversation with (version 2) appended to the name and removes it from hte "versions" list on version 1. bascially turns them into two entirely separate conversations. also a delte/discard button for the second version to it stops cluttering the list of buttons would be nice". REPLACES the proposed "make this the main one" button; versions never swap places.
- **"Continue this chat here?" popup: wording approved** ("3. ok"): title "Continue this chat here?"; removed device: "The device this chat ran on was removed. Continuing here moves the chat to this device."; two devices at once: "This chat was continued on two devices at once. Continuing here moves it to this device, and anything different on another device stays as a second version." Buttons Continue here, Cancel.

### Round 6 (answered 2026-12-23, 12:40 am; ids are the deck's)
- **Approved as drawn:** the popup with one second version [Q-34]; the read view with Delete and Resume conversation at the bottom [Q-36].
- **Several versions, words accepted unchanged** [Q-35]: title "Other versions"; "Copies of this conversation were continued differently on other devices. You may read the outdated copies here."
- **Delete window, words accepted unchanged** [Q-37]: title "Delete this version?"; "It will be deleted from all of your devices. This can't be undone. The original conversation isn't affected."
- **His popup sentence stays** ("You may read the outdated copy here."). [Q-38 "keep"]
- **"Save old chats in full" shows the person's real figure** instead of "about 10 GB". [Q-39 "real"]

### Round 7, big files (answered 2026-12-23, 2:34 am; ids are the deck's)
- **A file that isn't here, and one downloading: "In the picture"** [Q-40], with: "we can tighten this up a bit though. the organization is a bit odd here."
- **The opened file: redraw** [Q-41]: "these are all a bit odd and dont quite match our design principles or existing app styling."
- **"Waiting for <device>" and "Not enough room" in the list: approved** [Q-42].
- **No total still to come, anywhere** [Q-43]: "just unclear and confusing. a user would read a as an error, with no clear way to understand what it actually means or act on it..."
- **What happens by itself, all approved** [L-9]: a tap downloads at once, also on mobile data; the file opens when done if you're still looking; "Not enough room" continues by itself once there's space; a stopped download stays stopped until tapped; computers get everything by themselves.
- On the page as a whole: "yeah all of these menus/popups/etc suck."

### Round 8, big files redrawn (answered 2026-12-23, 3:21 am; ids are the deck's)
- **Approved as drawn:** a file that isn't here [Q-47], downloading [Q-48], both on a computer [Q-53]; videos say "Video", copy path and comments wait until the file is here [L-11]; both sentences unchanged [Q-52]: "Desktop is off. This carries on by itself when it is back on.", "Not enough room. 20 MB free on this device."
- **Opening a file that isn't here: the usual file screen** [Q-49], with: "x should be at the top right. like every single other page in the app. cmon."
- **The box behind "Synced": redraw** [Q-50]: "somewhere between the two?"
- **Its other states: redraw** [Q-51]: "bad".

### Round 9, the "Synced" box (answered 2026-12-23, 3:35 am; ids are the deck's)
- **Box A** [Q-54]: small box, outlined red "Stop syncing" and filled "Sync now". Other states approved [Q-55]; confirm window [Q-56] and other words [Q-57] unchanged.
- With sync off in Settings the box has no Stop syncing; Report bug and Diagnose join after a second failure in a row [L-12].
- **Android app gets a Download button** that saves to the phone's Downloads [Q-58].

### Round 10 (deck submitted Dec 23, 21:48)

- **Unsent messages: "One word"** [Q-59 "c"]: today's rows, label "Not sent", pencil, bin and send arrow stay. SUPERSEDES the "Send here" / "Discard" buttons. Replaces "Queued" and "Paused" on these rows, and "Interrupt and Send Now" is not offered for them.
- **Model list on a chat running elsewhere: that device's models** [Q-60 "host"]; device off: dimmed button [Q-61 "b"].
- **Add a device, his words** [Q-62]: "open youcoded, then Settings > Devices > Join. Scan or type the code below. Codes reset in (xm)". The separate "or type this code" and "a new code appears in" lines go. On screen (capitals only corrected): "Open YouCoded, then Settings > Devices > Join. Scan or type the code below. Codes reset in 4m."
- **Combine window: "remove the notihing is deleted line"** [Q-63]. No sentence above the two counts.
- **The number screen while waiting: rejected** [Q-64]: "did you just like completely disregard the hours of work we did prior to this and the very explicit guidance i gave you for copy?" His round 2 words (title "Pair this device?"; "Pair **Device name**? It should show this number:"; the unify line and the list) were built on the asking screen only; the waiting screen kept older words. The waiting screen is the same window with his same words; only the button changes to its waiting state.
- **Five rows approved** [L-13]: a limit reset moves with the chat; sending goes to where the chat runs; "Unconfirmed"; search finds only chats run on this computer; "Waiting".
- **Lesson:** before any words go to him again, every sentence on the screen is checked against everything he has already written or approved, on every state of that screen, and his words are applied wherever the same thing is said.

### Round 11, last words (deck submitted Dec 23, 23:09)

- **Ticked, so applied as proposed:** L-14 all but "closed"; L-15 the three "will stop" / "waits for a running reply" lines; L-16 all; L-17 all but the wifi row; L-18 all four cuts; L-19 all five (terminal view shows the "Laptop is offline." bar with Continue here; messages behind a confirmed one go by themselves; free space shown once; a returning deleted version stays unexplained; switching branches changes files on all devices).
- **"Phone no longer has this chat open": should not exist** [L-14 closed]: "i thought we had established (multiple times across many decks atp) that *intentionally* closing a chat is a single action that closes the chat's window on every connected device. when would this warning show? what is the point?" So: no such bar. A chat not running on its device though nobody closed it starts again by itself when needed.
- **"not shared": never that word; "synced"** [L-15 files]: "when have we ever used the term "shared" for projects? do you mean synced? and if so, where does our whole "sync this project first?" ui that we built come into play?" So: a move or continue whose project isn't synced opens the enable-sync window he approved, not a warning line.
- **"That device does not have this chat's project." is not acceptable as a dead end** [L-15 refused]: "i thought we had built an entire process/ui to sync projects first if not yet present?" So: the same window in BOTH directions, also when sending a chat to another device.
- **"Its files switch on when the reply ends": gone** [L-15 late]: "what?" So: "sync is complete" shows only once the files can really be used.
- **Every switch in Devices sits below the lists of devices** [L-17 wifi]: "as i've already said, these toggle should all be below the lists of devices".
- **Deck stage** [page note]: "why is this deck suddnly back in "design" i though we had already built this feature?" The feature is built; the deck moves to After build.

### Round 12 (deck submitted Dec 25, 1:12 am)

- **"Runs on" for a new chat: the box** [Q-65 "box"], with: "dont like the corder rounding. inside container doesn't feel like it matches outside container." So the open list's corners are redrawn to match the box around it.
- **A computer's terminal on a phone** [Q-66 "other"]: "how does this currently work on remote access? i feel like the existing remote access approach is pretty decent?" Remote access re-fits the running terminal to the phone's width, at a readable size, with no sideways scrolling. Neither drawn option was picked; the Mesh follows Remote access.
- **A stopped project can sync again** [Q-70 "again"]. It starts again on all devices. "You can't undo this here." is then untrue and goes; the rest of that window stays.
- **Projects only on another device: mixed in** [Q-67 "mixed"], with: "we should move the status chip to the top line in-line with names, then the file/chat counts under. then add a new grey chip for the laptop-only item."
- **A device with no projects of its own: both cards rejected** [Q-68 "other"]: "these are terrible. separately i think i want to check for any other screens that have this same buddy image thing and possible remove it across the board lmao. we should probably show the projects page with the unsynced project selected, and then new copy that basically says (this project is not synced, enable? or create a new project?) kinda thing". Redraw. The character's other screens are shown to him before anything is removed.
- **The enable-sync window, his words** [Q-69], top to bottom: "Files for "[project name]" are stored only on your laptop. Enabling sync to access project files on this device." Then the last paragraph: "after downloading, changes to the project's files will automatically sync across your devices." and, moved into it, "Sensitive files like x, and rebuildable files like y, are not transfered between devices". x and y are his placeholders. REPLACES the approved first sentence and "Secret files and files the project can rebuild stay on …".
- **Rows approved** [L-20]: the list on a phone; pressing one opens the window at once; device off greys the button; no size box until the size is known; Stop puts the row back; and the done, silent, two and stopped rows.
- **Rows to redraw** [L-20]: the card on a phone "needs work"; the downloading row "we can clean this up significantly. look for exisitng similar ui elsewhere"; the same row in the card "no. clean this up".
- **Page note, a question answered in chat:** "can u further explain which files aren't synced?"

### Round 13 (deck submitted Dec 25, 2:02 am)

- **Projects list** [Q-71, picked "under", but his note decides]: "the chips should be on the righhand ride. counds in line with filepath. also theres way too many gray chips and the difference between them is unclear. and the "only on device" chips should use the status dot, not the device icon". So: chips at the right edge, counts on the folder's line, a status dot in every chip. Which grey chips remain is drawn again.
- **A device with no projects of its own: message in the page** [Q-72 "body"], with the draft words unchanged: "This project is not synced to this device. Enable sync, or create a new project."
- **Downloading: the ring** [Q-73], in the list and on the page.
- **All rows approved** [L-21, L-22, L-23]: phone layouts; "You can't undo this here." removed; the enable-sync window in every state, with the device's own name, "passwords and keys" and "installed packages", and the fixed slips; the "Runs on" corners; "This chat may already have started on Laptop. Check there before starting another."
- **The character goes from every screen** [L-24, six places; the floating buddy stays]: the first-ever welcome screen, the welcome screen with no chat, "Initializing session...", "taken over on another device", the no-projects card, and the tour (its pointer goes too).
  - "Initializing session...": "add a braille spinner to left of initizalizing".
  - The no-projects card: "i think these should be more centeered in the window. with text left-justified. remove the separate "projects" line above the "keep your work together" line".

### Round 14 (deck submitted Dec 25, 3:30 am)

- **Grey chips: B, with a chip on every project** [Q-74 "drop"]: "including an "only on this device" for local unsyned projects. every project should have a chip. and, again, the chip should be at the top right in-line with the name. and as i've already said, the file/chat count should be directly below the chip". Together with rounds 12 and 13 ("counds in line with filepath") every row is: line 1, the name at the left and the chip at the right edge; line 2, the folder at the left and the file/chat counts at the right, directly below the chip.
- So "Not synced" becomes "Only on this device". (The same words on the project's own page, because it is the same thing.)
- **Rows approved** [L-25]: the same on a phone; sorted by last use; "Waiting"; "Turn on sync" becomes "Enable sync" everywhere.
- **From the agent-workflow deck, Dec 25 (applies here too):** "Yes-or-no popups may ask a question. Everything else is a statement", so the switch is "Enable cloud caching" without the question mark (supersedes the title in rounds 3 and 6); and "Helper", not "specialist" or "sub-agent". [L-decide ask, helper]

### Round 15 (deck submitted Dec 25, 3:15 pm)

- **A project you stopped syncing reads "Sync paused"** [L-26 stopped]: "change to "Sync paused"". It replaces "Not synced" everywhere for that case: the chip in the list, on the project's page, and its spoken label. The practice picture's "recipes" row was that case ("still seeing "not synced" chip on recipes?" [L-26 every]), so no project says "Not synced" any more.
- **The other rows of the projects list approved** [L-26]: corner, counts, page, download, waiting, long names, bin, counts from another device.
- **A moved chat opens right away** [Q-75 "now"], showing "Initializing session..." while the assistant starts. If it can't start, the usual message and way out show in the opened chat.
- **Titles approved** [L-27]: "Choose a backup to restore"; "Choose how "Recipes" works".
- **Old test data** [chat, Dec 25]: "ok" to deleting it, keeping last night's. Done.
- **"Save old chats in full" is now "Keep helpers’ work from old chats"** [agent-workflow deck, Q-oldchats "helpers", submitted Dec 25, 3:37 pm].
- **"Enable cloud caching?" keeps its question mark**, as he wrote it in rounds 3 and 6. On the same deck he said "i like the question for some of these toggles", so the round 14 line that removed it was too broad. The two popup titles he ticked in round 15 stay as approved.

### Round 16 (deck submitted Dec 25, 3:45 pm)

- **A synced project whose folder is gone from this device: one row, "Only on Laptop"** [Q-76 "a"], with a question, answered in chat: "is sync still technically enabled in this case? if so, it seems like we should auto-restore hte missing files? but idk". OPEN: how the files come back.
- **That project's page is to be redrawn** [L-28]: "i think we can clean this up a bit".
- **One label per project** [Q-77 "a"]: the orange mark and its popup go; the label turns red "Sync problem" only when the person must do something or a file isn't getting across; smaller notices sit inside the label's box.
- **One file Windows can't save: approved** [L-29 one]: "Windows can’t save “What? notes.md”. Rename it to “What notes.md” to sync it there."
- **Many such files: rejected** [L-29 many]: "this is kinda terrible ui/ux". To be redrawn.
- **The three "paused" sentences approved** [L-32]: "Sync paused. Each device keeps its copy."; "A different project is at this project’s location now, so this one isn’t syncing."; "This folder came with its own hidden sync data that YouCoded did not create, so it isn’t syncing."
- **The word is "specialists", not "helpers" or "sub-agents"** [audit chat, Dec 25, 4:01 pm: "i prefer specialists i think"; also Sep 5: "we should unify around Specialists naming"]. SUPERSEDES "Helper" (round 14) and the switch name above, which is now "Keep specialists’ work from old chats". Mesh screens only here; the audit chat handles the rest of the app.
