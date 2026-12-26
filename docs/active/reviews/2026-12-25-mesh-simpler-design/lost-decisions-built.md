---
status: active
---
# Decisions the record lost: are they built?

I read the code only and ran nothing. Paths are under `desktop/src`; the phone runs the same code.

| Decision | State | Evidence | Fix |
|---|---|---|---|
| Moved chat leaves a divider plus a note the assistant reads | **Not built.** Notes exist only for missing or returned files, attachments and large files | `shared/session-live-types.ts:15-76`; `main/mesh/talk-only-words.ts:25,34`; `main/ipc-handlers.ts:524-539` | large |
| Assistant told it is multi-device | Not built | same | small, with above |
| Files that change the assistant's behaviour | **Opposite of the slides he approved** (held, with a notice). They sync with no hold; the notice can never show. Only `.mcp.json`, `.claude/settings.local.json` and secrets stay behind. The code cites his "same as existing sync" quote, which verify-1 says was about git | `main/mesh/files/project.ts:1740`; `fetcher.ts:677`; `inbound.ts:153-154` | tiny to keep, large to hold |
| One-device users never see the quit warning | Built; with nobody to reach, said once | `main/mesh/quit-sync.ts:30,48-54` | none |
| Unsent project files get a few seconds at quit | Partly: chat lines wait 3 s; a running file round gets 0.3 s and no warning | `main/mesh/service.ts:471,824,897` | small |
| Chat without its project has no tools, `/clear` or `/resume` | Built | `main/session-manager.ts:411,779`; `main/harness/native-session-host.ts:1349` | none |
| Ordinary folder: host offers to make it a project | Partly: the receiving device offers "Enable sync for this project"; the host offers nothing itself | `renderer/components/mesh/TalkOnlyOffer.tsx`; `main/mesh/service.ts:2768-2785` | small |
| Reply ending in error is not finished | **Opposite**: default counts it, and the app never overrides it | `main/mesh/store/classify.ts:170`; `main/mesh/service.ts:1318` | small; changes the stored rule stamp |
| "Continue in a new chat" for an unrepairable chat | Not built: comments only; the related "start over" has no caller | `main/mesh/service.ts:1403,1554` | large |
| 30-day popup: only in Settings, X asks later, "Keep it" final | Built | `renderer/components/mesh/DevicesFlow.tsx:333-357`; `main/mesh/devices-ui.ts:308` | none |
| Stopped message stays after a move | Built | `main/mesh/store/file-messages.ts:100`; `real-prompt.ts:88` | none |
| Permission setting kept after move and reopen | Built, Skip permissions included. Antigravity keeps its own | `main/carried-start.ts:19,99-140`; `main/ipc-handlers.ts:498-520` | none |
| Effort and Fast per chat; new chats use the last choice | Built (Claude Code chats) | `main/chat-modes.ts:62`; `main/ipc/modes.ts:54-69` | none |
| Tag names and colours, project names, notes sync | Built, newest wins | `main/mesh/control/settings.ts:40-51`; `main/mesh-records-bridge.ts:101-224` | none |
| Read/unread syncs | **Not built**: saved in one device's file | `main/create-runtime.ts:504`; `main/reply-attention.ts` | small to large |
| Deleted chats sync | Not reachable: engine method has no caller. He moved this after release | `main/mesh/service.ts:3946` | large, deferred |
| Super-host with nobody logged in | Linux: built for typed setup, and after a restart for the app. Windows/Mac: no such service found | `main/headless/superhost-cli.ts:446-450`; `main/mesh/boot-service.ts` | large for others |
| Super-host at logout | Partly: typed setup stays on; the app's service is enabled but first runs at the next restart | `main/mesh/boot-service.ts:6-7` | small |
| Super-host without a password keeper | Built: owner-only key file. If keys were already in a keeper that is now locked, it waits | `main/mesh/superhost-sealer.ts:98-122` | none |
| Stopped super-host stays off | Built | `main/headless/superhost-cli.ts:208-218` | none |
| Red dots and "Unavailable" on the **other** devices' rows | **Wrong place**: only this device's own box | `renderer/components/mesh/DevicesViews.tsx:55,83,99` | small |
| Delete window without "It will be deleted from all of your devices" | Built | `renderer/components/mesh/mesh-words.ts:572` | none |
| Device menu: plain rows, current marked, off greyed, "Manage devices…" last | Built | `renderer/components/mesh/WatchChat.tsx:99-117` | none |
| Move popup drops the "always-allow" line; waits for a reply | Built | `mesh-words.ts:372,378-390` | none |
| "Continue on this device" title and two buttons | Built | `mesh-words.ts:211-222` | none |
| Chat switches by itself once the project arrives | Built | `TalkOnlyOffer.tsx:225-243` | none |
| "Is this the same project?" when syncing to a device with that name | Built | `TalkOnlyOffer.tsx:267-277` | none |
| Remove asks nothing else ("Gone for good") | Differs: tick list of devices it added remains | `DevicesViews.tsx:244` | tiny, if he confirms |
| Not-sent wording "Not sent" | Partly: strip still says "Not sent. X went offline." | `mesh-words.ts:191` | tiny |
| No full-screen "Initializing session" | Not built (moved chats show a small box over history) | `renderer/App.tsx:2479-2484` | small |
| Remove "Welcome back" screen | Not built | `renderer/App.tsx:2123,2855` | large |

**Could not determine by reading**
- Whether he wants behaviour files held. The records conflict, so ask him.
- How often an error-ended reply visibly matters. It feeds the move point and the finished-reply count.
- What the other devices' rows show on a phone that lost its key; they may not be listed.
- Whether the super-host survives a real logout, and whether Skip permissions, effort and Fast survive a real move. Both need two devices.
- Whether the 0.3 s quit limit loses files in practice.
- Not traced: the full signed-out paths, the "shrink first" step, the phone offline strip's layout, the narrow-terminal fix, and unanswered questions Q-78 to Q-81.
