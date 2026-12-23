# Mesh: where the built app differs from what was decided

Checked 2026-12-23 against `DECISIONS.md` and the answers files. Found by reading the code on this branch; nothing was run. Round 11 items are left out (being built). Paths are under `youcoded/desktop/src/`.

"Needs Destin" is marked only where his words do not settle it.

## Misses, worst first

### 1. A new chat cannot be started on another device (not built)
- **Decided:** "New chat starts only on a device that is on. Offline devices show greyed with "offline". Phone can start a chat that runs on a computer." [q12 S-3; q4 Q-15]; also approved for the super-host [E-1].
- **App:** the New Session form has no choice of device (`renderer/components/NewSessionForm.tsx`, `buddy/BuddyNewSessionForm.tsx`), and no device call exists for it (`main/ipc/mesh.ts`). A new chat always runs where you are. No plan or card defers it (searched `docs/active` and Mesh cards).
- **Smallest fix:** a "Runs on" row in the form (offline devices greyed), plus one "start a chat there" call. The layout needs drawings for Destin.

### 2. On a watched chat, terminal, files, browser and git say "This lives on Laptop."
- **Decided:** "Phone is at full parity with the desktop: same files, tools, projects." On a gap list that included the assistant's browser: "why would this not be supported? ... i want full parity" [watching W-13]. Terminal: "why would stuff typed into terminal be any different from messages typed and sent in the chat window?" [q15 C-8].
- **App:** `renderer/components/SessionTerminal.tsx:21`, `SessionDrawer.tsx:1306`, `App.tsx:2291` show that one sentence. Typing for a terminal from a watching device is refused (`InputBar.tsx:1080`). This includes files of a synced project that are already on this device. The sentence itself was never approved.
- **Smallest fix:** show this device's synced copy in the files panel first; send terminal typing as a chat message. A live terminal and browser are large builds. **Needs Destin** only if they are to wait for a later release.

### 3. Quitting gives no "some chats may not have synced" warning (not built)
- **Decided:** "Quit while offline: say "some chats may not have synced". Show it more simply for one-device users." [q5 Q-5; q13 S-1]; "quit at once as long as every finished reply has reached other devices" [q4 Q-6; q5 S-1].
- **App:** the close window only counts sessions (`renderer/components/QuitSessionsPrompt.tsx`). Quit stops the Mesh, at most 3 seconds, without checking what reached anyone (`main/mesh/boot-hook.ts:69-72`). With no chat open there is no window at all. A person can shut a laptop down and find the last replies missing on the phone.
- **Smallest fix:** at quit, wait briefly for unsent messages to go; if some cannot, show the sentence in the existing close window.

### 4. Bringing a chat here with a missing model or AI provider is a dead end
- **Decided:** "a missing model lets you resume with another model" [built B-9]; "Model not set up here: a button to choose another (exists for Claude chats; new for other models)" [L-8].
- **App:** the model picker works only from the chip menu. In the Resume popup, the "Continue this chat here?" popup, "Try again" on a failed chat, and "Continue without project files", the person gets text only, and the text is wrong: "That device does not have this chat's model." when it is **this** device (`main/mesh/devices-ui.ts:516`, `ResumeBrowser.tsx:1074-1076`, `MeshChatBits.tsx:84-88`, `mesh/continue-failure.ts`).
- **Smallest fix:** on `model-missing` in those four places, open the same model chooser the chip menu uses.

### 5. "Continue this chat here?" has no offer when the project is missing
- **Decided:** "A missing project offers fetch or continue without." [built B-11]; missing project is a stop-and-ask, never a plain refusal.
- **App:** this popup (chat already open) shows only "That device does not have this chat's project." and Continue here fails again each press (`mesh/ContinueAsk.tsx:23`). The Resume and chip routes do offer it (`ResumeBrowser.tsx:1074`).
- **Smallest fix:** open the same offer window here. Round 11 is adding it for moves; check this popup is included.

### 6. The computer running a chat never shows who approved something
- **Decided:** "just be a line added inside of an active/complete permission card when expanded" [watching W-12].
- **App:** no such line anywhere (`renderer/components/ToolCard.tsx`; no source for the device name either).
- **Smallest fix:** pass the answering device's name with the answer; one line in the expanded card.

### 7. A chat that says "Claude isn't signed in" stays stuck after signing in
- **Decided:** a chat that can't start stays with a way forward; "offer proactive solutions" [Q-26, Q-28].
- **App:** the bar has only "Send back" and "Sign in" (`mesh/StuckStrip.tsx:44`). Nothing starts the chat again when sign-in finishes, and the failure is remembered until a start succeeds (`main/mesh/service.ts:1798-1804`). I found no code that retries. Not run, so confirm first.
- **Smallest fix:** retry the start when sign-in succeeds.

### 8. A chat moved to a device without Claude Code shows "Chat failed", with no Install
- **Decided:** "Claude Code missing: an Install button (checked before the move)" [L-8].
- **App:** the check before the move works. If the start fails for that reason anyway (or for Antigravity sign-in), only "signed out" is recognised; everything else gets the general box (`main/mesh/service.ts:1800`).
- **Smallest fix:** record which thing was missing and show its Install or Sign in button.

### 9. Moving a chat away still says "Try again" while devices are comparing
- **Decided:** "Devices still comparing the chat: the app retries itself (New. Today you try again.)" and the same kind of wait for a busy device [L-8].
- **App:** bringing a chat here retries by itself. Moving it to another device does not: "still comparing" and "busy with another chat" end in Try again (`mesh/MoveChat.tsx:367`, `175`). "Still comparing" can also appear as an OK-only window before the move.
- **Smallest fix:** treat those answers as a wait, as the reply-running case is.

### 10. Projects → Conversations leaves out chats that are only on other devices
- **Decided:** one list of chats with device names (Resume list, C-1); phones keep every chat. No line names the Projects tab.
- **App:** Resume merges other devices' chats (`main/ipc/session.ts:490-505`); the Projects tab does not (`main/project-conversations.ts:21-23`). A project can look empty on the phone while Resume shows its chats.
- **Smallest fix:** run the same merge there.

### 11. Drive and iCloud backups have no "Restore from backup"
- **Decided:** "one "Restore from backup" inside Backup & sync, for Drive, iCloud and GitHub alike" [walkthrough-1 Q-1].
- **App:** GitHub only; no button for the others (`mesh/BackupStatusAndRestore.tsx:105`).
- **Smallest fix:** build the two restores. **Needs Destin**: "backup rebuild" was also put outside this build [q14 U-14], so he may have meant these to wait.

### 12. The phone's "keep syncing in the background" can't be turned on later
- **Decided:** "an opt-in battery-exemption setting" [q6 Q-3], asked once after pairing [S-1].
- **App:** only the one-time popup (`mesh/DevicesFlow.tsx:324`). After "Later" there is no setting.
- **Smallest fix:** one switch below the lists in Devices, phones only.

### 13. "Update YouCoded to keep using this chat." has no Update button
- **Decided:** shown with Update and Dismiss [watching W-10, approved; button words were drafts].
- **App:** sentence only (`mesh/WatchChat.tsx:192`).
- **Smallest fix:** add the app's existing update action.

### 14. An unsent Antigravity message has no send arrow
- **Decided:** "pencil, bin and send arrow stay" [Q-59].
- **App:** the arrow is removed for all Antigravity rows, unsent ones included (`ChatView.tsx:1038`). The person must edit or delete.
- **Smallest fix:** keep the arrow on "Not sent" rows.

### 15. The super-host warning box is missing when cloud caching is off
- **Decided:** "warning box inside the row/cards" after an hour [self-hosting S-5].
- **App:** drawn only when caching is on (`mesh/DevicesViews.tsx:83`), because its words mention our server. With caching off nothing warns, though syncing through the super-host is stopped.
- **Smallest fix:** show it either way. **Needs Destin** for the caching-off sentence.

## Refusals a person can still meet

| What it says (short) | Where | Way out in the same window? |
|---|---|---|
| Model not on this device | Resume popup, Continue popup, Try again, Continue without files | **No** (miss 4) |
| Project not on device | Continue popup | **No** (miss 5) |
| Claude not signed in / not installed, on the other device | Move window | No: OK only. It can only be fixed on that device |
| Antigravity missing / signed out / notice, on the other device | Move window | No: OK only. Same reason |
| Same, on this device | Move, Resume | Yes: Sign in / Install button |
| Signed out after the move | Bar over message box | Send back, Sign in; no retry (miss 7) |
| Chat failed | Bar over message box | Try again, Report bug, Send back |
| Still comparing copies | Move away | Try again only (miss 9) |
| Busy with another chat | Move | Try again only (miss 9) |
| Reply still running / message waiting | Chip move | Waits by itself; OK or Cancel |
| Reply still running | "Send back" on a failed chat | Short notice that disappears; press again |
| Other device off or didn't answer | Move | Try again. The off bar offers Continue here |
| Chat stored only on a device that is off | Resume, Continue popup | OK only. Nothing can fetch it |
| Phone and an Antigravity chat | Resume, chat | OK only; decided (card #387) |
| Chat too big / no copy here | Move | No; "too big" was decided |
| This chat moved to X first | Move | Decided |
| Project copy: held files "need your approval" | Copy bar | Would be a dead end, but nothing in the app can produce it today. Safe to delete |
| Update YouCoded | Chat bar | **No** (miss 13) |
| Not sent. Still connecting / did not confirm | Chat bar | No button; settles by itself. Decided wording |
| Couldn't bring the file (files added to a watched chat) | File chip | Retry |
| Pairing: wrong or closed code, can't connect, busy | Add / Join | Try again, or retype |
| Pairing: removed earlier, too many devices, already paired | Join | Report bug only; decided or unavoidable |
| Super-host: phone, or no safe place for the key | Cog / confirm | No; decided (the phone is never offered it) |
| Devices could not start | Devices row | Report bug, Diagnose; no retry until restart |

## Decisions that hold

The code for each was found; not every direction, device and chat kind was traced for all of them.

- Runner never changes by itself; chip sits right of the model chip.
- Offline bar above the message box; Continue here asks first.
- Offline device: Resume button, then popup.
- Devices still downloading: "Continue here" from the Resume popup waits by itself.
- Missing project on Resume and chip routes: offer window with greyed button and hover hint.
- Missing sign-in when bringing a chat here: stop and ask.
- Model list on a chat running elsewhere is that device's; dimmed when it is off.
- Permission requests answerable from any device.
- Attaching pictures and files from a watching device sends them to the running device.
- /model, /clear, /compact and mode changes from a watching device reach the running one.
- Unsent messages show "Not sent" with pencil and bin.
- Resume rows: monitor icon and device name; "(Not Available)".
- Second version: button on the card, popup, read view, Resume conversation, Delete.
- Stuck move waits for a running reply.
- Pairing: number on both sides, one device per line, same window while waiting.
- Code renews itself; Join is a real button.
- Remove window: added devices start unticked; 30-day offer.
- Added/removed notices stay until dismissed; "paired" window on followers.
- Re-pair: red box in place of the phone's row, plus a window at start; 90-day version.
- Clock wrong: staying notice and box.
- Windows/Mac window before the network question.
- Direct wifi is on in shipped builds, not only in tests.
- Battery popup asked once after pairing.
- Phone awake per reply; computer at most 2 hours.
- "Enable cloud caching?" title and description word for word.
- "Save old chats in full" with the real size.
- Super-host: one only, moving asks; cog menu; phone cog Rename only; tag on the right; warning after an hour (with caching on).
- Command-line setup exists (`youcoded-superhost`; an AppImage uses `--super-host`).
- Synced box: red Stop syncing and Sync now; no Stop when sync is off.
- Large files: one download/stop control, "Waiting for X", "Not enough room", Android Download.
- "Restore deleted files" row, phones only.
- Sync problems: quiet mark and list.

## Later release, correctly absent

Delete chats everywhere; remote access to all devices; Raspberry Pi build; new chats preferring the super-host; cross-device alerts; backup rebuild.

## Not checked

- Nothing was run: no tests, no screens, no second device. Looks, phone layout and timing are unchecked.
- "Continue when it resets" moving with a chat [L-13]: the feature is on another branch (`2026-12-22-mesh-join-with-campaign.md`).
- Videos saying "Video" when not here [L-11]: found no such label in `mesh/BigFile.tsx`, but did not photograph the file list.
- A half-done project copy continuing rather than restarting [copy P-7].
- Antigravity sync of existing chats (needs the two-computer test).
- Super-host tray icon, login start, sleep and 3 am update on a real machine.
- Android app and iPhone builds.
- Backup switches per kind and project (part of the later rebuild).
