---
status: active
---
# Mesh wording audit (2026-12-23)

Read-only. Read from the code, not watched on screen. Round 10's five items (Q-59 to Q-64) are left out.
Paths start at `youcoded/desktop/src/` unless said. `words` = `renderer/components/mesh/mesh-words.ts`.
Quotes of Destin keep their typos.

## A. Differs from Destin's words, or a matching screen says something else

| # | Where a person sees it | It says now | Destin's words (source) | Fix with those words |
|---|---|---|---|---|
| 1 | Phone that was unpaired: the pop-up, and the red box's small line (`words:526`, `words:530`) | "Your chats and projects on this phone are untouched." / "This phone was unpaired from your other devices, so it is not syncing. Your chats and projects here are untouched. Pair it again to start syncing." | "Existing chats and projects remain on this device." and "You must pair it again to access new chats and files on your other devices." (simplify 202612230252 L-2; the 90-day window uses them, `words:563`) | Use those two sentences in the pop-up. Use the first for the box line. Keep "Unavailable - please re-pair your device." |
| 2 | Moving a chat to a device not signed in to Claude: the window (`words:357`) | "This device is not signed in to Claude, so it cannot take over this chat yet." | "claude isn't signed in on this device" + a sign-in button (simplify 202612230252 Q-17); the approved bar says "Claude isn’t signed in on this computer." (`words:591`) | The bar's sentence in the window too |
| 3 | Same problem from "Continue here": pop-up notice (`renderer/components/mesh/continue-failure.ts:37`) | "Your Claude sign-in has expired." button "Sign in again" | same | "Claude isn’t signed in on this computer." / "Sign in" |
| 4 | Same problem seen from the OTHER device (`words:445`) | "That device is not signed in for this chat." | same | Say Claude isn't signed in, naming the device |
| 5 | Chat whose messages are still coming: toast or pop-up on a continue or move (`words:440`) | "The chat is still arriving here. Try again in a moment." | "just \"Downloading messages...\"" (simplify 202612230445 Q-27; the bar uses it, `words:594`) | "Downloading messages..." |
| 6 | Same, in the chat preview from the list (`shared/chatsearch-refs.ts:72`) | "You can read this chat once it arrives." | same | "Downloading messages..." |
| 7 | "Make super-host?" when another device already has the role (`words:91`, `renderer/components/mesh/DevicesViews.tsx:139`) | Only the "moves the role here" text. The reading and away-from-home lines are left out | "say plainly, when you turn it on and on its own page, that it can read everything and that away from home messages still pass through our server without being kept" (self-hosting Q-5; `DECISIONS.md:215`) | Show the privacy lines in both versions (but see D2). No "own page" exists either |
| 8 | Floating notice on your other devices after adding one (`words:167`, `words:181`, `words:180`) | "X was added by Y." / "X was added." / "This device joined your devices." | "say paired" (round 9 Q-14). Only the window was changed. Note: the "added by" notice was approved earlier (review-devices R-13), so this is older approval against newer word | "paired" in all three |
| 9 | Pairing results (`words:416`, `417`, `421`) | "The other device did not add this device." / "You cancelled. Nothing was added." / "These devices are already together." | same "say paired" | "pair / paired" |
| 10 | The joining side of pairing: camera and type-a-code screens (`words:113`, `words:116`) | "On a device you already use, open Settings, then Devices, then Add a device. Point this camera at the code." / "...under Add a device." | His newer style for the other side: "open youcoded, then Settings > Devices > Join..." (Q-62) | Write the path the same way: "Settings > Devices > Add a device" |
| 11 | Terminal pairing on a screenless computer (`main/headless/superhost-pair.ts:37`, `:57`) | "...open Devices, choose Add device..." / "Did the other device show X? Type yes:" | The button is "Add a device". He chose "Pair *Device name*? It should show this number:" (simplify Q-13) | Use both |
| 12 | Project copy with no room, chat's copy bar (`words:259`) | "There is not enough space on this device for the project. Nothing was copied." | The approved big-file line "Not enough room. 20 MB free on this device." (round 9 Q-52) | "Not enough room. X free on this device." |
| 13 | Project copy finished (`words:254`) | "… may now access this project's files" (no final period) | "…this project's files\"… all in one line" (project-copy-2 S-4; DECISIONS shows a period) | Add the period. Tiny |
| 14 | Signed-out bar on a phone (`renderer/components/mesh/StuckStrip.tsx:51`) | Buttons drop under the text | "buttons should be in same row as text" (simplify 202612230503 Q-28, said about the failed bar) | Same row here too |
| 15 | Devices list area (`words:155`, `words:401-` "set" lines) | "your other devices" in several sentences | "change \"your other devices\" to \"paired devices\"" (review-devices R-2; he said it about the list heading, which is fixed) | Low. Ask whether it was meant everywhere; his later 90-day words say "your other devices" |

## B. Words Destin dislikes

Not listed: "super-host" and "Connected via YouCoded mesh relay" (their own choices).

| Word | Where | Sentence |
|---|---|---|
| relay | Same-wifi setting in Devices (`words:551`) | "Devices on the same wifi talk to each other directly, without the relay." (also "talk") |
| relay | Terminal pairing (`main/headless/superhost-pair.ts:36`) | "This version of YouCoded can't pair devices yet: it has no relay server set up." |
| Mesh | Screenless computer's log (`main/headless/superhost-health.ts:53`, `:55`) | "The Mesh could not start." (+ "…for a reason outside this version. Trying again later.") |
| talk | Details inside a failed-chat box (`main/mesh-move-host.ts:135`) | "No folder to talk in without files." |
| stays on the device (screens rejected in round 4) | Sync problems (`words:295`) | "A file over 50 MB was not synced. It stays on the device it is on." |
| stay on the other device | Enable-sync window (`words:239`) | "…stay on the other device." This was Destin's own edit (T-2), so allowed; see D1 |

"recovered copy", "not checked" and "talk here": none found on screen.

## C. Never seen or approved

How known: the code marks them DRAFT or new, or they are in the waiting list (`docs/active/plans/2026-12-22-mesh-wording-for-walkthrough.md`), or no deck shows them. The one deck asking about "all wording on Devices screens" (review-devices R-12) was NOT approved ("this is genuinely a dogshit review surface"). Some lines here may have been visible inside a picture Destin said yes to; that did not ask about them.
"✂" = could likely just be deleted.

### Chat screen (most seen)
| Sentence | Where |
|---|---|
| "X (offline)" · "X is offline." · "Not sent. X went offline." · "X did not confirm it got your message." · "Not sent. Still connecting to X." · "Update YouCoded to keep using this chat." · "X no longer has this chat open." · "Connecting to X…" | `words:195-202` |
| "Opening this chat on this device…" · "Now continuing on this device." ✂ | `words:205`, `208` |
| Pop-up "X is offline" / "This chat runs on X." / "This chat runs on X. Continuing here moves it to this device, and anything X has not sent yet shows up as a second version." · "Could not continue this chat here. Try again." | `renderer/components/MeshChatBits.tsx:88`, `110-122` |
| "This lives on X. Opening it from here is coming soon." | `renderer/state/watch-state.ts:127` |
| "This chat moved to another device, so it can't take messages here." · "Moving this chat to X. Your message is still here. Try again in a moment." | `renderer/utils/notice-words.ts:105`, `111` |
| "This session was taken over on X." · "Claude Code ended here when the conversation moved. You can resume it on this device, or close it out." ✂ · "Resume on this device" (may predate this work) | `renderer/components/MovedGate.tsx:22-34` |
| Send refusals: "That message is too long to send to the other device…" · "A file or @file in your message is not one the other device can take…" · "This app is older than the device running this chat. Update it to type here." · "That message could not be sent safely…" · "The device running this chat is not reachable right now. Your message is still here." · "Your message was not sent (reason)." · "Chat on another device" | `main/mesh-remote-chats.ts:126-130` and nearby; `main/ipc/watched.ts` |
| "The device running this chat did not take that. Try again." (and a version ending in a code in brackets) | `renderer/state/claude-control.ts:103`, `main/ipc/watched.ts:16` |
| Refusals when answering a question remotely ("…so nothing was sent.") | `shared/prompt-answer-types.ts:23-27` |

### Resume list and buddy
| Sentence | Where |
|---|---|
| "This chat isn't on this device yet." | `shared/chatsearch-refs.ts:73` |
| "Hasn't synced to this device yet" (the main list says "Not synced to this device yet" for what looks like the same state) | `renderer/components/buddy/BuddyResumeList.tsx:211` |

### Move window and failures
| Sentence | Where |
|---|---|
| "The chat will continue on X." ✂ · "X can't take this chat" · "A message is still waiting to be sent in this chat. Send or remove it, then move the chat." · "A reply is still being written. Wait for it to finish, or stop it, then move the chat." | `words:352-355`, `377-379` |
| "N command(s) running in the background will stop." · "N helper(s) still working will stop." · "This project's files are not shared, so files changed here are not on X." | `words:395-397` |
| "This chat is too big to bring to this device." · "This device has no copy of this chat to continue." · "This device already runs this chat." ✂ · "That device does not have this chat's model." · "That device does not have this chat's project." · "That device is not connected right now…" · "That device did not answer." · "That device is busy with another chat…" · "This chat moved to X…" · Antigravity lines | `words:438-458` |
| "Install it to use Claude models." ✂ (copied from the Providers screen) · "Claude Code could not be installed." | `renderer/components/mesh/MoveChat.tsx:334`, `349` |

### Project copy and sync
| Sentence | Where |
|---|---|
| "The other device is off. Turn it on to copy the project." · "This project cannot be copied right now." | `words:232`, `234` |
| "Waiting for its turn" · "This copy starts by itself." ✂ · "X is off. This carries on by itself when it is back on." · "The assistant is still replying. Its files switch on when the reply ends." · all the "Nothing was copied" reasons · "To use its files, open this chat again from the Resume list." | `words:247-274` |
| Sync problems window: every line from "Set up sync again" to "This project's sync needs a look." (the whole window was rejected in round 4) | `words:286-314` |

### Devices screen
| Sentence | Where |
|---|---|
| "Couldn't start" · "Devices couldn't start" · "Something stopped Devices from starting…" | `words:64-66` |
| "This device is not paired with any other yet. Pair it with a device you already use." ✂ (the button says it) | `words:101` |
| "Our server is holding your chats until the super-host is back. Check that it is on and online." · "Catching up" · "Not finished joining" | `words:94-96` |
| "It keeps what it has and can be added again…" ✂ · "The removal is saved here and will reach your other devices…" · "has not been on for N days…" · "Nothing is removed unless you say yes." ✂ | `words:148-162` |
| "Waiting for the other device to say yes." ✂ · "Connecting to the other device" · "Finishing" · "Waiting for X to agree." | `words:130-133` (check against Q-64) |
| Pairing failure reasons, and super-host refusals | `words:406-434` |
| "This step did not finish and no reason came back…" | `renderer/components/mesh/DevicesViews.tsx:64` |
| Same-wifi title, description ✂, and the "Allow YouCoded on your network?" window | `words:550-555` |
| "Clocks don't match" window | `words:500-507` |

### Backup & sync
| Sentence | Where |
|---|---|
| Status words ("No upload yet", "Not yet", "Failed", "Backing up…", "Couldn't upload…"), restore results, "Restore from which backup?" | `words:466-491` |
| "GitHub sign-in needed. Reconnect GitHub to resume backups." | `renderer/components/mesh/BackupStatusAndRestore.tsx:39` |

### Phone only
| Sentence | Where |
|---|---|
| "Keep syncing when the app is closed" pop-up (Destin picked a pop-up; the words were a stated draft) | `words:515-520` |
| "Pair this phone again" pop-up (see A1) | `words:529-530` |
| Restore deleted files: all but the title ("description" ✂) | `words:536-545` |
| "Catching up with your computer…" (remote access, probably older) | `renderer/components/ConnectionStrip.tsx:104` |

### Screenless computer (terminal and tray)
| Sentence | Where |
|---|---|
| All setup/status/stop lines, "Matching number" question, "This computer is not in your set yet." | `main/headless/superhost-cli.ts`, `superhost-pair.ts` |
| Tray "Open YouCoded" / "Quit YouCoded" / "YouCoded (super-host)" | `main/super-host-background.ts:12` |

## D. The sentence and the app disagree

| # | Sentence | What the app does |
|---|---|---|
| 1 | "Secret files, files over 50 MB, and files the project can rebuild stay on the other device." (`words:239`) and "A file over 50 MB was not synced…" (`words:295`) | Between paired devices, big files now DO travel (anything over 10 MB is sent separately; `main/mesh/files/survey.ts:55-58`). The old GitHub backup still skips over 50 MB. Read in code, not run |
| 2 | "Messages sent while you are away from home pass through our server and are not kept." (`words:92`) | With cloud caching on (round 5), and in the box "Our server is holding your chats…", the server does keep them for a while, scrambled |
| 3 | "Our server is holding your chats until the super-host is back." (`renderer/components/mesh/DevicesViews.tsx:87`) | Shows after an hour unreachable without checking "Enable cloud caching?". With caching off, nothing is being held |
| 4 | "This lives on X. Opening it from here is coming soon." | "Continue here" already opens it here. (It is about the terminal and browser panel; it also pops up when typing is refused) |
| 5 | "Your devices are still comparing their copies of this chat. Try again in a moment." (`words:435`) | The plan Destin approved (L-8) says the app retries by itself. It does in the continue bar, not from the Resume list (`renderer/components/ResumeBrowser.tsx:1031`) |
| 6 | Privacy page: "YouCoded's servers never see it." (`youcoded/docs/privacy.html:60`) | Cloud caching holds scrambled copies on the server. "Cannot read" would be true; "never see" is worth checking before release |

## Not checked
- Nothing was opened on a screen; some sentences may be hard or impossible to reach.
- Android's own native wording and older remote-access screens were not swept.
