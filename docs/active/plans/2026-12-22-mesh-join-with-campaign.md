---
status: active
---
# Joining the Mesh with session/polish-campaign: what to remember

Source: a trial join by the triage session on 2026-12-22 (Mesh `af7bf24dc`; trial head `8384c233b`, local branch `scratch/polish-mesh-trial`, never pushed). 56 files clashed; git's recorded resolutions repeat by themselves.

## Fix at join time
- Rename-chat channel is added on both sides and stops the app starting: keep the Mesh's.
- Watched chat in Plan mode (`mesh/watch/policy.ts`); a chat moved in Plan mode must stay in Plan (`mesh/carried-mode.ts`).
- `session:destroyed` carries `resume`; `set-flag`/`set-tag` use `ops().storeIdOf`; the handoff `create-params` action is gone.
- Attachments live in `~/.cache/youcoded/uploads`; `combine-kit/harness.ts` must accept `YOUCODED_TEST_HOME`.
- Android `SecretKeyStore.kt` is a hand merge and must be compiled.
- Guards: base64 list (8 Mesh files need real reasons), provider branches, no direct "Show in folder" from chat parts, no unexplained fixed sleeps in tests.

## Being fixed in the Mesh now
"Not native means Claude Code" places: done (byKind). Automation runs syncing as chats and "@" in a watched chat: neither feature exists on the Mesh base, so take both fixes from the trial branch at join time.

## Gaps a person could notice, to put to Destin before release
- "Continue when my limit resets" is silently cancelled by a move.
- Alerts come only from the computer running the chat.
- Past-chat search misses words in chats that exist only on another device.
- Connected tools, skills, plugins and personal instructions stay per computer.
- A synced page's automation button on a second computer: unverified.

The triage session asks Destin about Skip permissions on a never-unlocked computer and where a refused message goes. Don't ask here.

## Overlaps reported by the campaign session (2026-12-23)
- `main/ipc/artifacts.ts` (about 200 lines): private-file saves and checks for paired phones, long names, picture previews, restore time, comment-only changes, renames. Ours adds `withAttachedCopy` and the attachment-folder exception.
- `session-manager.ts` (about 80 lines), including start arguments. Ours adds the attachment allow rule.
- File screens: new `FileVersionsDialog`, `UnreadableFile`, `PartialFileBanner`, `PageFileChooser`; changed `FilesTab`, `RemoteFileCard`, `ImportFileDialog`, `OfficeFileList`. Ours adds the large-file states and `AttachedFileViewer`; reuse theirs where they do the same job.
- The look of the file screens is being redesigned in the "Remote browser file access limits" session; check its drawings before building the large-file states.
- Dependency updates (mammoth, domutils, unzipper, hono, css-what, vite, tar) are on the campaign branch.

## Limit-reset wait ("Continue when it resets")
The feature lives on the polish branches (`desktop/src/main/limit-resume.ts`), not on the Mesh branches. At the join:
- the wait (its reset time) travels with a move and is re-armed on the new device;
- after a takeover the old device cancels it, or it sends "continue" into its stale copy when the limit resets.
