---
status: draft
---
# Remote access on the Mesh: what a visiting browser lacks today

The starting list for the later Remote access work (DECISIONS.md §16: it ships after the first
Mesh release). Read from the code on `scratch/64-round14` at `3260d0619`, not tried on a running
visit. "Visitor" = a browser or phone on Remote access; the Android app's own page and a paired
device are not visitors.

**Already open to a visitor:** the bar over a chat that did not start on that computer ("Try
again", "Send back"), through three calls of its own, for a watched tab the visitor has open
(`ipc/mesh.ts` `stuckForVisit`). Watched tabs are shown to visitors on any computer with Remote
access on (`mesh-remote-chats.ts`, `PHONE_VIEW`).

**Where refusals live** (under `desktop/src/main/`): `ipc/mesh.ts` marks a call
`remoteAllowed: false`; `ipc/channel-table.ts` enforces it. A visitor's `mesh:state` is refused and
read as "off" by `renderer/remote-shim.ts`, so most Mesh screens are never drawn at all.

| Thing | What a visitor sees today | Refused by | Decided? |
|---|---|---|---|
| Add, join or remove a device; the 30-day removal offer | No Devices row in Settings | `ipc/mesh.ts` | Yes: stays refused (§16, Q-7) |
| Rename a device; make or stop a super-host | No Devices row | `ipc/mesh.ts` | Yes: stays refused (§16, Q-7) |
| Other computers' chats in the past-chat list and in project counts | Only chats a plain Resume starts on this computer, as ordinary rows | `mesh-lists.ts` (`forVisit`), `ipc/mesh.ts` (chats list) | Yes: after the first release (§16, Q-1) |
| Open, continue or move another computer's chat | Cannot open one. A watched chat this computer already has open is among its tabs, with "Continue here" greyed; the device button by the model is not drawn | `ipc/mesh.ts` (open chat, move facts, move, continue) | Yes: after the first release (§16) |
| Start a new chat on another computer | Not offered | `ipc/mesh.ts` (new-chat calls) | Under the same "later" answer, not asked by name |
| Attach a file in a watched chat | The file's chip says "Your file was not sent. Try again." | `ipc/mesh.ts` (upload) | No |
| Terminal view of a watched chat | Says the terminal is not available | `ipc/mesh.ts` (watch terminal) | No |
| Model, mode, effort and plan-menu choices in a watched chat | The model list keeps loading; a mode change jumps back; the plan menu cannot be read | `ipc/mesh.ts` (watch call) | No |
| Files named by a watched chat | Not listed | `ipc/mesh.ts` (watch call, watched files) | No |
| The device list, for looking only | Nothing | `ipc/mesh.ts` (state) | No |
| Copy a project between computers | Not offered | `ipc/mesh.ts` (fetch-project calls) | No |
| Files that are only on another computer, large ones included | Not shown | `ipc/mesh.ts` (project files, watched files) | No |
| Sync problem marks | No marks | `ipc/mesh.ts` (sync problems, re-set-up) | No |
| "Back up now", restore from backup, restore deleted files | Not offered | `ipc/mesh.ts` (backup, restore, trash) | No |
| A chat's second version; messages typed for a chat that has since left | Not shown | `ipc/mesh.ts` (second version, unsent) | No |
| "Added by" and "removed by" notices | None | `ipc/mesh.ts` (notices) | No |
| Same-wifi, cloud caching and keep-old-chats settings | Not shown | `ipc/mesh.ts` (direct, caching, keep-old) | No |
| Battery and network-permission questions | Never asked | `ipc/mesh.ts` | No, but they only make sense on the device in hand |

"No" means nobody decided it: it follows from the file's one rule, refuse every Mesh call to a
visit. A visit also cannot be sent a chat of its own yet: watched chats reach it only because this
computer opened them, and go to every such screen at once, never to one visitor (`mesh-remote-chats.ts`).
