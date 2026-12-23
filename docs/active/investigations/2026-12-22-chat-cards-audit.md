---
status: active
---
# Chat cards audit, 2026-12-22

Scope: every card drawn in the chat, for Claude Code, YouCoded's own engine and Antigravity. Read from the code at the session's start commit, plus pictures in one theme (Meadow Mist). Not checked: Android on a device, the buddy window, other themes, live Antigravity chats (no saved ones on this computer).

## What real chats contain
- Claude Code, 145 most recent chat files (size-capped): 40,201 actions. Bash 82%, Read 10%, SendMessage 5%.
- Own engine, 691 of 1,937 saved files (most recent first): 71,518 actions. Read 29%, Bash 27%, Edit 19%, Grep 11%.
- Random sample of 465 Claude Code files: 21,951 commands. 28% carry a description, 98% exceed the 80 characters the closed card shows, 97% join several steps.
- Rough reader built on `shared/shell-words.ts`, 8,088 commands: 61% only look at things; every step recognised in 79%. A feasibility figure, not an accuracy figure: labels were not checked by hand.

## Findings
| # | Finding | Where |
|---|---|---|
| 1 | A command's closed card is "Ran a command" plus the first 80 characters, or the model's own description | `tool-card/tool-display.ts` Bash |
| 2 | A Claude Code or own-engine approval shows the description INSTEAD of the command until opened. Antigravity shows the whole command (`AgyAskDetails`); admin commands show it too | `ToolCard.tsx`, `PermissionButtons.tsx` |
| 3 | An edit approval shows the file name and 40 characters of the OLD text, not the change | `tool-display.ts` Edit |
| 4 | Waiting cards use the "-ing" wording ("Running a command") before anything has run | `friendlyToolDisplay` `active` |
| 5 | After "Always allow" there is no Back and no No: only allow once or always allow | `PermissionButtons.tsx` confirm |
| 6 | "Always allow" is blue, then red in the confirm step, where red meant No | same |
| 7 | "Yes" means once for a command, the whole chat for a website | `siteAsk`, `browserCardCopy` |
| 8 | Same decision, different words and order: Yes/No, Run it/Deny, Approve/Decline, Continue; Always allow sits before No, or after it | `PermissionButtons`, `FullAutoStops`, `MediaAskCard` |
| 9 | No designed opened view (raw input and response): SendMessage, ListAgents, TaskOutput, TaskStop, BashOutput, KillShell, Monitor, ScheduleWakeup, Browser*, comments, Pages, ModelSearch, ToolSearch and every connected service | `ToolBody` switch default |
| 10 | ModelSearch, ToolSearch and other unlisted tools show their internal name | `friendlyToolDisplay` default |
| 11 | A failed command still says "Ran a command"; only the small icon differs | `KIND_TABLE.Bash` has no `notDone` |
| 12 | Developer words on cards: files_with_matches, glob:, Exit 0, sub-agent | `ToolBody.tsx`, group summary |
| 13 | The step-limit question says "Claude" whatever model is running | `max_steps`, `doom_loop` |
| 14 | A workflow is drawn four frames deep: bubble, group, card, script box | `chat#wf-run` |

## Already decided, kept
Grouped line names the first two kinds, always counts, ends with failures (2026-09-06 deck). The design guide lists tool, permission and question cards as "not final".

## Overlapping work
#10 stuck cards, #66 Always allow, #270 error cards, #281 missed helper questions, #380 permission checker, #382 Antigravity tools.

## Claude Code's own menus (added after the first round)

Read from `shared/ink-select-parser.ts`, `components/PromptCard.tsx` and `tests/startup-dialogs.test.ts`; the trust and theme cards were photographed.

- Drawn as cards: folder trust, theme, sign-in, security notes, skip-permissions warning, one new MCP server, external imports, resume from summary, usage limit, auto mode, flagged message, held message from another session.
- Not drawn: the multi-select "2 or more new MCP servers" dialog, which must be answered in the terminal view.
- Folder trust already has its own designed card. Every other menu is a title, Claude Code's text and a wrapping row of buttons; the theme menu is seven similar buttons.

## Other apps

Checked in docs, public code and screenshots, not by using the apps. Third-party screenshots stay on this computer (`pictures/other-apps/`, git-ignored). Sources are in each deck row's More text.

- All of them put the command on the approval card; Codex and Hermes can shorten it, and Hermes asks only about flagged commands.
- "No, and say what to do instead" exists in Claude Code, Codex (extension) and Hermes (terminal).
- None was found describing a command from its own reading of it: they show the model's description or the command.

## Cards already changing on `session/polish-campaign`

Reported by the session running that branch; its landed list and the presence of the main files were checked, the behavior was not run.

- **Build from that branch, or from master once it has merged.** It changed about 15 of the card files this redesign touches, and it will not restyle cards further.
- Keep: a permission card always shows the real command even when the assistant wrote a description, and deletes say so plainly.
- **"Always allow" with Claude Code:** it offers no remembered rule for file edits, only "accept edits for this chat". The Always allow menu must therefore list only what each assistant really offers; a Claude Code file edit would read "Allow edits in this chat", with no menu.
- Cards the new look must also cover: outside agents (Codex, OpenCode, Hermes), a drafted automation, a plan with "What to change?", hiring a specialist, "This reply didn't finish", "Continue when it resets", and the spending pause.
- Enter presses the focused button on a card, never the highlighted one behind it.
- Open: a No in a local-model chat still reads "Ran a command … FAILED". The answered look should say the user declined.

## To put to Destin in the next round

Reported by the polish-campaign session after a walkthrough of "it deleted my file". Not yet checked here, and not decided.

- **The closed row can hide a delete or a replaced file.** It read "Read 2 files and edited a file (+2 more)"; the hidden two were an overwrite and a delete, and the opened delete said only "Ran a command". Proposal: always name deletes and replaced files in the closed row. This changes the closed row he asked to keep exactly as it is, so it is his call.
- **No way back from the chat.** After an edit, overwrite or delete, the step offers only "Open". Proposal: draw an "Earlier version" action on the step. `FileVersionsDialog` on `session/polish-campaign` covers files with kept versions; files deleted by a command have none, so the action must not appear there.

## Outcome, 2026-12-23
Built and approved: app commit `a08e3b394` (draft PR 892), `FINAL PASS`. Every after-build answer accepted unchanged. `walkthrough-check` still lists the rows of "Found in review" because their `from` names a review file rather than an earlier row; it had no other complaint.

### What changed in what is allowed, asked or sent back (against `session/polish-campaign`)
1. **Claude Code, Always allow** (`hook-relay.ts`, `cc-permission-updates.ts`): everything Claude Code offers is shown and can be handed back whole, mode switches such as "Allow all edits" included. They used to be filtered out. Asked for by Destin.
2. **Claude Code, answers**: an update Claude Code did not offer with that request is dropped. Accepted as review row f16.
3. **No can carry a note** (`declined-result.ts`, 2,000 characters at most): Claude Code, own engine, browser, media and outside comments send "They wrote: …" to the assistant. Without a note the words are as before. Not for Antigravity, outside agents, the spending limit or "keep going?".
4. **A plan's No** sends the typed feedback when there is some.
5. **Questions**: words typed beside a pick go along as a note; × skips the questions.
6. **Red cards for Claude Code** (`ask-risk.ts`): display only. It never answers, adds or blocks a request. Covers deletes, admin, secret and protected files, and PowerShell deletes and admin.
7. **Full auto's check**: what it stops or asks is unchanged. Only the sentence on its card differs. (Up to `a08e3b394` this was not quite true: a No sent with a note was not counted as a No by the check. Fixed after the outside review, `docs/active/reviews/2026-12-23-chat-cards-gemini-review.md`.)
8. **"Keep going?"** also carries the repeated command, for display. The media ask carries the whole description instead of 300 characters.
9. **Presses**: a new card ignores presses for a moment, and a second click on Always allow no longer agrees to the confirm card.

### Not tried
Android phone, Windows computer. Antigravity, outside agents, making a picture and the password card: made-up requests only.
