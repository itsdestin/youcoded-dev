# docs-pages-browser

Area: `desktop/src/main/{artifacts,doc-comments,office,pages,assistant-browser,git,project}`, their top-level files and shared types.
All paths below are under `youcoded/desktop/src/main/` unless said otherwise. Checked on c8f6295d4.

## 1. Verdict

The dangerous parts are mostly careful: containment checks, locks, verify-and-roll-back, Office crash recovery and kept versions. The weakness is repetition: one comment operation is written for Word, Excel, the sidecar file and again inside the Claude Code helper script, and replacing a user's file is written several ways that no longer behave alike. That drift is now causing real bugs (permissions lost on a comment save, a lock fix missing from the script copy). About a third of doc-comments is comment lines, much of it build history. No unreachable viewer or editor was found.

### The four questions

**Do docx, xlsx and markdown comments share logic they each write out?** Yes, at the edges, not in the core.
- Shared already: `write-pipeline.ts` (backup, replace, verify), `zip-size-guard.ts`, `xml-text-safety.ts`, `shared/doc-comments-anchor.ts`.
- Written twice (docx/xlsx): XML parse/serialize and its two regexes, author display name (three times, also `live-comments.ts`), content-type and relationship adding, bounded part reading, reply-ordinal parsing, the nine public wrapper functions.
- The Word-part XML itself (docx anchors and `commentsExtended` vs xlsx threaded comments, VML and persons) is genuinely different. Do not merge it.
- Markdown/code comments share nothing but types and the anchor function; their store is written twice (app and helper script), see finding 3.

**Watchers, readers, save paths.**
- Watcher modules: 5. `artifacts/project-watcher.ts`, `doc-comments/doc-comments-watcher.ts` (3 target kinds), `doc-comments/pending-mutation-queue.ts`, `git/git-watcher.ts`, `pages/pages-service.ts` (2 chokidar uses). The macOS "events lost just after ready" workaround is written three ways (comments watcher, queue, git). They watch different things; merging is not worth it.
- File readers for user documents: `read-service.ts` (text and bytes, one gate each), the docx reader, the xlsx reader, `live-comments.ts` `fileView`, Office `open_file` (x2t), `content-search.ts`, `folder-listing.ts`/`project-file-discovery.ts`. No duplication worth acting on besides the docx/xlsx overlap above.
- Ways a user's file is replaced: text editor (`ipc/artifacts.ts:427`), comment write (`write-pipeline.ts:273`), Office save (`office-commands.ts` `saveFile`), Office restore (`versions.ts` `writeBack`, a copy of saveFile's steps), Office "Save a copy/Save as" (`saveCopyFile`). Plus `cas-write.ts` and `atomic-write.ts` for app data.

**Are saves safe against crash and concurrent edit?**

| Path | Half-written file | Power cut | Keeps permissions | Outside change |
|---|---|---|---|---|
| Text editor | safe (temp+rename) | no flush to disk | yes | refused (mtime check, small window) |
| Word/Excel comment | safe, verified, rolled back | flushed | **no** | lock-file check only; no re-check between read and rename |
| Office save / restore | safe | flushed | yes | overwrites, keeps the other copy as a version (owner's decision) |
| Office open + comment | routed through the editor (`live-comments.ts`) | | | handled |

**Unreachable viewer/editor paths.** None in `RendererRegistry.ts`: `DocxView`/`XlsxView` remain the read view even where Office is the editor. The only dead path found is one IPC channel (finding 7).

## 2. Findings (biggest first)

### docs-pages-browser-1: The Claude Code comment script is a second copy of the sidecar store, and has drifted
- Kind: reduce + reliability
- Where: `claude-code-doc-comments-mcp.ts:129-720` (the embedded script); app copy in `doc-comments/doc-comments-store.ts`; queue `doc-comments/pending-mutation-queue.ts` `applyRequest`.
- Today: for Word/Excel the script sends a request to the app and waits. For every other file it does the work itself: its own containment check, mkdir lock, atomic write, sidecar parser, reply-id rule and six operations, all as strings inside a `String.raw` template.
- Drift verified: `cas-write.ts:84` got a `.break` guard so two waiters cannot both break a stale lock (commit a0ccde089); the script at `:314` still does `rm` then retry with no guard. Its path walk also lacks the store's `ENAMETOOLONG` case.
- Simpler: every operation goes through the queue; `applyRequest` gains a "plain file" branch calling the store functions. The script keeps schemas, request/poll and messages.
- Net lines: about -300 (estimate: script lines ~155-460 of containment/lock/sidecar ≈ 300, plus ~80 of sidecar halves in the six ops, minus ~60-80 added in the queue).
- Could break: plain-file comments would then need the app running (Word/Excel already do); the "symlink inside the project leading out" refusal (`locate`) must move into `targetScope`; the outside-file approval currently applies to Word/Excel only in the queue and must be re-thought for plain outside files; many assertions in `tests/claude-code-doc-comments-mcp.test.ts`.
- User notices: nothing (a few hundred ms slower per assistant comment).
- Why it is so: the script has no `node_modules` and was built to work on files directly; the queue came later for Word/Excel only.
- Disproof tried: looked for a way the script runs without the app: the app writes its config per session and starts the queue on `doc-comments-mcp-attached` (`session-lifecycle.ts`); sessions are the app's children. Did not test Android.
- Confidence: medium. The lock drift alone is high confidence but only bites after a crashed writer.

### docs-pages-browser-2: One comment operation is spelled out per format, three layers deep
- Kind: reduce / agent-friction
- Where: `doc-comments/doc-comments-dispatch.ts:90-385` (18 near-identical functions, two identical `resolve*Target`), `ipc/doc-comments.ts` `byFormat` lists, `harness/tools/doc-comments-tools.ts` (five three-way ternaries), `pending-mutation-queue.ts:183-260` (five docx/xlsx ternaries).
- Today: adding or changing one operation means editing about four places and six functions.
- Simpler: one `commentOp(op, { path, projectRoot, ... })` in dispatch that resolves the format, gates the target, picks live editor / docx / xlsx / sidecar. A small table keeps the per-op live call (`liveAdd`, `liveSimple`, ...).
- Net lines: about -300 (estimate: dispatch 425 → ~170; tools and queue ~-50 together).
- Could break: the 4 test files that import the per-format names; `queued` and xlsx's new-id-on-move must survive the merge.
- User notices: nothing.
- Why: grown one format and one surface at a time (tasks T3, T11, T13).
- Disproof tried: compared all 18 bodies; they differ only in function name, args and which live helper.
- Confidence: high.

### docs-pages-browser-3: Adding a comment to a private Word/Excel file makes it readable by others
- Kind: reliability. `carried: review 2026-11-18 main-5of7 "Document write pipeline replaces the user's file through a new temp file"` (STILL OPEN).
- Where: `doc-comments/write-pipeline.ts:273-277`: `fs.writeFile(tmpPath, bytes)` with no mode, then rename. No `chmod` anywhere in the file.
- Today: a 0600 document becomes default mode (0644) and can lose its group. The text editor (`ipc/artifacts.ts:430-434`) and Office (`finishCopy`) both fixed exactly this.
- Correction to the carried report: the symlink half is not real; dispatch realpaths the target first (`resolveSourceFilePath`).
- Simpler: fixed by finding 4.
- Net lines: +3 alone.
- User notices: private files stay private.
- Confidence: high (read, not run).

### docs-pages-browser-4: Four ways to replace a user's file, each missing something
- Kind: reliability + reduce
- Where: the four paths listed above.
- Today: text editor keeps mode but does not flush (`writeFile`, `rename`, no `sync`) and has no Windows busy-rename retry; comment writes flush but drop mode and do not retry; Office does all three; `cas-write` does flush and retry. So a power cut just after a text save can leave an empty file on some filesystems (ext4 and btrfs usually protect rename-over, so the risk is mostly elsewhere), and antivirus on Windows can fail a text save or comment.
- Simpler: one `replaceUserFile(target, bytes, { shouldAbort })` (keep mode/group, flush, `renameReplacing`) used by all four; Office keeps its private temp folder around it.
- Net lines: about -40 (estimate from the four blocks: ~12 + ~30 + ~20 lines removed, ~25 added).
- Could break: `noteOwnWrite` ordering; Office's abort-on-quit check.
- User notices: nothing.
- Disproof tried: looked for an outer flush in the artifacts save handler; none.
- Confidence: high on the differences, medium on real-world data loss.

### docs-pages-browser-5: docx-comments and xlsx-comments each carry the same plumbing, justified by a comment that is no longer true
- Kind: reduce / comments
- Where: `xlsx-comments.ts:223-243, 315-395, 953-990` against `docx-comments.ts:566-640, 833-865, 1240-1262, 1360-1400`; docx read path `:83-118` re-does `shared/doc-comments-anchor.ts` `quoteContextAt`.
- Today: two copies of parse/serialize, part writing, rels/content-types adding, author names, bounded read. xlsx says the copies are "deliberately independent, same reasoning as write-pipeline.ts's header" (`:229, :317`), but that header says the opposite: it was consolidated.
- Simpler: one `ooxml.ts`. Leave all comment-format XML where it is.
- Net lines: about -130 (estimate: ~100 duplicated plumbing, ~30 for `quoteContextAt`).
- Could break: byte-identical output of untouched parts (golden tests cover it); docx's `occurrence` counts plain `indexOf`, `quoteContextAt` counts whitespace-tolerantly (the latter matches what the resolver does).
- User notices: nothing.
- Confidence: high for plumbing, medium for the anchor swap.

### docs-pages-browser-6: Build history in doc-comments comments
- Kind: comments
- Where: all of `doc-comments/`. Measured: about 2,700 of 7,817 lines are comment lines (`rg -c` of lines starting `//`, `/*`, `*`).
- Today: task ids (T9b, T11), review finding ids (F1, F5, F17), dates, library-choice diaries (`docx-comments.ts:1-46`, `:1753-1765`).
- Net lines: about -900 to -1,200 (estimate from the sample in section 4: roughly a fifth deleted and the "shorten" group halved).
- Could break: nothing; `tests` that scan comments (`ipc-channels.ts` warns parity tests harvest quoted tokens).
- Confidence: medium on the number.

### docs-pages-browser-7: Two dead pieces
- Kind: reduce
- `artifacts:include-external`: handler `ipc/artifacts.ts:476-512` says nothing calls it; confirmed, no `includeExternal` mention in `renderer/` outside the shim and mocks. `manualIncludes` reading stays. About -45 with preload/shim lines (estimate). Check channel parity tests.
- `refuseNativeMutation` (`doc-comments-dispatch.ts:83`) always returns null; one caller plus a test. About -20.
- User notices: nothing. Confidence: high.

### docs-pages-browser-8: Still-open items from the 2026-11-18 review (re-checked, not new)
- `carried: big-docx-comments` app-written Word replies have no anchor in document.xml (`mutateReplyToComment`, `docx-comments.ts:1511-1555`), so Word may not show them.
- `carried: big-docx-comments` a comment with no paragraph id can never be replied to or deleted (`findCommentParaId` → "comment-not-found").
- `carried: big-office-commands` "Save a copy again" can say unchanged after a copy that never landed (`office-commands.ts:759` records `lastCopy` before the rename).
- `carried: big-browser-service` the 30-minute idle close ignores the person using the panel (`personInput`/`markUsed` never re-arm `armSessionIdle`).
- `carried: main-5of7` backups in `~/.claude/youcoded-doc-backups` are never pruned and use default permissions.
- `carried: main-4of7` production guard in `pending-mutation-queue.ts` that exists for tests (`os.tmpdir()`).

### docs-pages-browser-9: Smaller reliability notes
- Two app instances with chats in one project (dev + built) both watch `.pending`; `handleNewRequest` claims by rename BEFORE checking the token, so the wrong instance can take a request and answer `invalid-request-token`. Fix: read and check the token first. Developer-only in practice. Confidence: medium (read, not run).
- `live-comments.ts` `xlsxSheetIds` decompresses `xl/workbook.xml` with `.async('string')`, outside the zip-bomb guard. Needs a crafted file open in Office. Confidence: high, severity low.

## 3. Checked and dropped
- Comment write while Office has the file open: routed to the editor, not the file (`office-comments.ts`).
- Office autosave overwriting an assistant's change: deliberate, the other copy is kept as a version (card #34).
- Three owner-file name forms in `write-pipeline.ts`: Word really does truncate `~$` names; keep.
- Rollback writes original bytes from memory instead of renaming the backup: cross-drive rename fails; keep.
- Git watcher emitting once on subscribe, macOS rescans: measured CI losses; keep.
- `performPageSocket` next to `page-live-socket.ts`: one-shot request vs held connection.
- `sidecar-cleanup.ts` `restoreArchive` looks uncalled: used by `scripts/restore-artifact-archive.mjs`.
- Browser running in a utility process with a message protocol: keeps page parsing off the main thread.
- `cas-write.ts` vs `atomic-write.ts`: already reported in earlier reviews; not repeated.
- DocxView/XlsxView being replaced by Office: still the read view, and the only one on phone/remote.

## 4. Comments
Sample: well over 40 blocks read across doc-comments, write-authorization, cas-write, office-commands, versions, git, browser-host. Judgement, not measured: keep about 35%, shorten 40%, delete 22%, wrong 3%. Office, git and artifacts are much better than doc-comments.

Keep:
- `artifacts/cas-write.ts:84` why only one waiter may break a stale lock.
- `doc-comments/write-pipeline.ts:243` why rollback does not rename the backup.
- `doc-comments/docx-comments.ts:1432` why DEFLATE (6 KB file grew to 3 MB).

Shorten:
- `doc-comments/docx-comments.ts:17-46` library and jszip story → "jszip + linkedom; no browser DOMParser in main".
- `doc-comments/doc-comments-store.ts:176-205` sidecar path from the resolved target.
- `doc-comments/write-pipeline.ts:96` backup location rationale.

Delete:
- `doc-comments/docx-comments.ts:1753-1765` "this used to be a private re-implementation".
- `doc-comments/doc-comments-dispatch.ts:34-40` which files moved and who imports from where.
- `doc-comments/session-lifecycle.ts:15` "own line budget" (the limit was removed).

Wrong:
- `doc-comments/pending-mutation-queue.ts:213-218` says the reply result has no `reply` field and this is a no-op today; it does and it is used.
- `doc-comments/write-pipeline.ts:138` refers to docx's `withDocxWriteLock`, which does not exist.
- `doc-comments/xlsx-comments.ts:229` "deliberately independent, same reasoning as write-pipeline.ts" (finding 5).

## 5. Features that may cost more than they are worth
- Rolling backup of every commented document (`write-pipeline.ts` BACKUP_DIR): nothing in the app ever offers it back, rollback uses memory, and it keeps copies of private files forever. Dropping it loses only a hand-recovery copy after a successful but unwanted comment write.
- Artifact record archiving (`sidecar-cleanup.ts` 454 + `volume-safety.ts` 291 lines, three operating systems): only acts when the record file passes 5 MB. Without it very large projects would slowly load their file list more slowly. Owner approved it 2026-10-22; listed only so the lead knows the price.

## 6. Coverage
- Read fully or nearly: write-pipeline, zip-size-guard, xml-text-safety, doc-comments dispatch/store/watcher/queue/ipc/session-lifecycle/native-format, ipc/doc-comments, cas-write, write-authorization, atomic-write, git-watcher, git-exec, project/*, browser-host, doc-comments-tools (most).
- Partly: docx-comments (~65%), xlsx-comments (~45%: serialize, mutations, helpers; not the reader or worksheet wiring), the MCP script (not the deploy half), office-commands (save/copy paths), office-comments, versions, live-comments (first 120), read-service, sidecar-cleanup, pages-service, pages-store (tiny), browser-service (queue, idle, input), RendererRegistry, ActiveArtifactView (excerpts).
- Not read: artifact-store beyond the write, project-watcher, folder-listing, content-search, import-file, x2t, office-ipc, office-recovery, office-pictures/home/protocol/fonts, plaid, page-connections, connections-store, page-fetch/socket/video/program, browser-tool-runners, git-service, porcelain, most shared types, all tests. Nothing was run. PR #865's test tree was not compared.
