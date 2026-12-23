# x-reliability: where the desktop app is most likely to fail or lose work

All paths are under `youcoded/desktop/src` unless stated. Read-only; nothing was run except search and
small TypeScript-AST scripts. Nothing here was reproduced in a running app: every "what happens" is read from code.

## Verdict
The core stores are in good shape: conversations, transcripts, the queue journal, artifacts, comments,
Office documents and page files are atomic and mostly locked. Lifecycle, timers and listeners are also good
after the November cleanup. The weak spots are (a) a page's refused save that nothing reports, (b) a second
ring of settings, key and permission files that treat "cannot parse" as "empty" and then write over the file,
and (c) a few optimistic saves that swallow the failure. The silent-catch check stops new empty catches but
has not shrunk the old list and cannot see the shape that loses data (`catch { return {} }` then write).

## Findings (biggest first)

### x-reliability-1: a page's refused save is silently thrown away
- kind: reliability
- where: `renderer/components/pages/PageHost.tsx:317-327`; refusals at `main/pages/pages-store.ts:309-322` (not in library, not plain data, over `MAX_PAGE_DATA_BYTES` = 1,000,000 at `shared/pages-types.ts:455`, lock busy)
- today: `write.then(() => savingRef = false, ...)` never looks at `{ ok:false, message }`. The page posted its data one-way, so it cannot learn either. `main/ipc/pages.ts:74` only returns the result.
- user notices: a tracker page that grows past 1 MB keeps working on screen; every later save is refused; on reopen the newer entries are gone. No message ever.
- simpler version: read the result; show the store's message with `<ErrorState>` on the page view and keep `savingRef` true (so the disk copy does not replace the on-screen data).
- net lines: +10 to +20 (estimate: one state, one notice block).
- could break: nothing functional; a new notice (wording needs Destin).
- why it is so: debounced "last write wins" design; the result type exists but no caller reads it.
- disproof tried: rg for `setData(` finds only this caller in the renderer; no `ok` check, log or toast on the path; the save effect has no other listener.
- confidence: high (code path), trigger (>1 MB) is realistic for long-lived trackers but not measured.

### x-reliability-2: a damaged settings file is replaced by an empty one, with no copy kept
- kind: reliability
- where (read-as-empty, then write):
  - `main/native-home.ts:130-137` (`mutateJson`: parse error => `current = null`, file rebuilt). Callers: `providers.json` (`providers/provider-registry.ts:96-105`, run at **every launch** from `create-runtime.ts:210`), `mcp.json` (`harness/mcp/mcp-registry.ts:283-296`, `:310-314`), `permissions.json` (`harness/permission-store.ts:86`), `config.json` (`engine/engine-config.ts:243-360`, `update-settings.ts:100`, `naming-settings.ts:74`)
  - saved API keys: `providers/secrets-store.ts:53-61,103-113` (`parseStore` => `{}`, so the next save or delete writes only that one change; every other key is gone)
  - page connections/keys: `main/pages/connections-store.ts:243-249,261-264`
  - `youcoded-defaults.json`: `main/prefs-service.ts:115-124` (any read error, not only bad JSON)
  - game favorites/incognito: `prefs-service.ts:143-151` (also plain `writeFileSync`)
  - saved folders: `main/saved-folders.ts:31-38` + `folders-service.ts:45-49` (seeds "Home" over the list)
  - paired phones: `main/remote-devices.ts:71-90`; remote access password: `main/remote-config.ts:96-125,151-166`
  - `ipc/appearance.ts:111-112`, `:56-60`; `ipc/modes.ts:39-42`; `main/first-run.ts:128-130`
  - Claude Code's own plugin lists: `main/claude-code-registry.ts:133-139,164-180,244-249`
- user notices: after a hand edit with a typo (mcp.json is meant to be hand-editable), a disk fault, a cut-off plain write or a shape from another version: MCP servers, custom providers, keys, folders or phones vanish. The original bytes are destroyed, so nobody can recover them.
- already done right elsewhere (copy these): `claude-settings.ts:141-160` (rename to `.corrupt-<time>`), `conversations/conversation-store.ts:173-176` (`.damaged-<uuid>`), `skill-config-store.ts` (backup; never writes after a read error), `pages/connections-store.ts:266-269` (refuses unknown version).
- simpler version: one `readJsonForWrite(file)` = ENOENT => empty; bad bytes => copy to `.damaged-*` (or refuse), used by `mutateJson`, `secrets-store` and the list above. `secrets-store` should refuse, not rebuild.
- net lines: -20 to +30 (estimate: ~12 hand-rolled try/parse blocks of 4-8 lines collapse into a ~30-line helper).
- could break: tests that pin "corrupt heals to default" (provider-registry, permission-store, mcp-registry); first-run must still treat a missing file as normal.
- why it is so: "tolerate wrong shape and heal" was chosen so a bad file never wedges a screen. That still holds; keeping a copy preserves it.
- disproof tried: read each read and write pair; `readJson`'s non-ENOENT rethrow covers I/O errors only, not parse errors; rg for `.damaged|.corrupt` finds only the two stores above. NativeHome writes are atomic+fsync, so self-inflicted damage there is unlikely.
- carried: ROOT-CAUSES 1/3/7; main-1of7 saved-folders (verified/strict-r4r5: real, rare); main-7of7 youcoded-defaults and remote-devices; security.md remote-config.
- confidence: high on behaviour, low-to-medium on how often a file is damaged.

### x-reliability-3: one unreadable queue file disables the message queue for every Claude Code chat
- kind: reliability. **carried: REPORT.md "was #1"** (only partly fixed)
- where: `main/claude-queue-store.ts:72-97` (`load` throws on any bad, oversize, unknown-field or mismatched entry; zod `.strict()` at `:12-19`); `main/claude-queue.ts:79-105`
- today: the November fix (`claude-queue-runtime.ts:95-118`) forgets the failed start so it retries, which cures a briefly locked file. A permanently bad file fails every retry until someone deletes it by hand from `userData/claude-queues/`.
- user notices: queued messages and the chats' control link do not work, across restarts.
- simpler version: per file try/catch; rename the bad one aside, load the rest, surface one notice.
- net lines: +10 (estimate).
- could break: the deliberate "a partial load must not look like an empty queue" rule (`claude-queue.ts:89`): the quarantined chat should show its queue as lost, not empty.
- disproof tried: no per-file catch in `load`; writes are atomic, so the trigger is disk damage or a schema change.
- confidence: high on behaviour, low frequency.

### x-reliability-4: note, tag and pin saves swallow a lost connection
- kind: reliability
- where: `renderer/hooks/useSessionMeta.ts:164` (tag), `:180` (note), `:197` (flag): `.catch(() => {})`
- today: an `{ok:false}` answer rolls back and says so; a rejected call does neither. On a phone or remote browser, `remote-shim.ts:544,863-868` rejects in-flight and offline requests, so the typed note stays on screen as if saved.
- user notices: a note written on the phone while the link drops is missing later.
- simpler version: same revert + `sayRefused` in the catch (`hooks/usePreviewMeta.ts:107-119` already reverts, without saying).
- net lines: +6.
- disproof tried: desktop IPC handlers answer `{ok:false}` rather than reject, so this is mainly the remote path; no outer retry exists ("user actions are never queued").
- confidence: medium-high.

### x-reliability-5: pages read a damaged data file as "no data" and then save over it
- kind: reliability
- where: `main/pages/pages-store.ts:299-307` (parse error => `null`), `:309-322` (unconditional replace)
- user notices: a page opens empty; its next autosave makes that permanent. Same fix as -2 (keep a copy, or refuse writes while unreadable).
- net lines: +6. confidence: medium (the store is locked and atomic; needs outside damage, e.g. a sync or hand/assistant edit).

### x-reliability-6: edits to the person's own files are written in place
- kind: reliability. **carried: ROOT-CAUSES 3, main-5of7 write.ts**
- where: `main/harness/tools/write.ts:140`, `edit.ts:257,291`, `main/project-context.ts:174` (CLAUDE.md editor), `main/sync-spaces/git-transport.ts:935,972,992,1083`
- user notices: only if the app or machine dies mid-write: a half file. `atomicWrite` (`main/atomic-write.ts`) exists, but a rename breaks hard links and can change mode/symlinks, so the shared helper needs a "preserve" option before these move.
- net lines: ~0. confidence: high (behaviour), low frequency.

### x-reliability-7: the silent-catch check holds the line but does not do what its header says
- kind: tests / agent-friction
- where: `desktop/scripts/silent-catch-check.mjs`, `silent-catch-baseline.json`, `tests/no-new-silent-catches.test.ts`, `scripts/verify.sh:476`
- enforces: no *new* empty/comment-only `catch` or `.catch(() => <empty literal>)` per file+function without `// benign:`; stale counts fail. It runs in vitest and verify.sh and passes today.
- does not: header says "~480" grandfathered; the list was 1270 when added (git `9e1a20ad1`) and is 1271 today (385 files): no net shrink in a month. It ignores `catch { return null/[]/{} }` (489 such clauses of 2574 catches, measured), `.then(ok, () => {})`, `catch { return; }`. A swap inside one function passes. A `benign:` anywhere in a long `.catch` chain passes. One whole file is exempt.
- simpler: keep it (cheap, stops growth); fix the header; do not spend effort emptying 1271 entries (about 94% harmless in my sample). Point the effort at "parse-fail then write" (an ast-grep rule after the -2 helper: no `JSON.parse` of a store file outside it).
- net lines: -5 (header). confidence: high.

### x-reliability-8: smaller failure paths worth one batch
- `main/claude-queue-runtime.ts:251`: Stop on a queued chat swallows a failed `queue.stop`; queued messages could still send after Stop. Medium-low confidence (I did not trace what else pauses the queue).
- `main/plugin-installer.ts:946`: `catch {}` around unregister, then returns ok:true; Claude Code may keep trying to load a removed plugin.
- `main/skill-scanner.ts:126,153,173`: one `catch {}` around a whole scan pass; one bad folder can drop the remaining skills from the list.
- `renderer/components/FolderSwitcher.tsx:408`: a failed "add folder" does nothing at all.
- net lines: +15 total (estimate).

## (1) Where user data is written

"Lock" = cross-process lock. "Bad file" = what a later write does after a parse failure.

| Data | path:line | atomic | lock | bad file |
|---|---|---|---|---|
| Conversation records (flags, note, title) | conversations/conversation-store.ts:151-187 | yes+fsync | yes | copy kept |
| Naming records | conversations/naming-store.ts:215-240 | yes | yes | rebuilt, no copy (manual rename lost) |
| Tags | conversations/tag-registry.ts:70-150 | yes | yes | update refuses; write replaces |
| Native transcripts | native-home.ts:165-186 | append, torn-tail guard | single writer | bad line skipped |
| Accepted history | harness/accepted-history-store.ts:826 | yes (temp) | — | not checked |
| Specialist ledger | harness/specialists/delegation-ledger.ts:238 | yes | yes | rebuilt, no copy |
| Queue journal | claude-queue-store.ts:132-150 | yes | yes | load refuses all (-3) |
| Welcome-back list | welcome-back-store.ts:189-205 | yes (no fsync) | in-process chain | reads empty, overwritten (only a reopen offer) |
| providers/mcp/permissions/config.json | native-home.ts:115-145 | yes+fsync | yes | **rebuilt, no copy (-2)** |
| API keys | providers/secrets-store.ts:103 | yes | yes | **rebuilt, no copy (-2)** |
| ChatGPT account / registration | providers/chatgpt-auth.ts:1461, :775 | yes | account yes, registration no | re-registers |
| GitHub token | github-client.ts:242 | temp+rename | no | reads signed out |
| Marketplace sign-in | marketplace-auth-store.ts:85-90 | temp+rename | no | reads signed out |
| Page connections/keys | pages/connections-store.ts:243 | yes | yes | **rebuilt (-2)**; unknown version refused |
| Plaid items | pages/plaid.ts:114 | yes | yes | not checked |
| Page data / pins | pages/pages-store.ts:320, :347 | yes | yes | **overwritten (-5)** |
| Claude settings.json | claude-settings.ts:141 | yes | yes | copy kept |
| ~/.claude.json | mcp-reconciler.ts:222 | yes, 0600 | yes | refuses to write |
| youcoded-defaults.json | prefs-service.ts:105-130 | yes | in-process queue | **defaults written over it** |
| Game favorites | prefs-service.ts:148 | **no** | no | **overwritten** |
| Model / modes / appearance | ipc/model.ts:46, modes.ts:42, appearance.ts:112 | yes | in-process or none | overwritten with partial |
| Saved folders | saved-folders.ts:40-60 | yes | no | **overwritten** |
| Skill favorites/chips | skill-config-store.ts:190-200 | yes | no | backup kept; after a read error saves are silently skipped |
| Remote access config | remote-config.ts:151-166 | **no** | no | defaults, next save wipes password |
| Paired phones | remote-devices.ts:108-117 | yes | in-process chain | **overwritten** |
| Analytics | analytics-service.ts:142, :301 | **no** | no | fails closed (good) |
| First-run state/config | first-run.ts:130, :1037 | **no** | no | restarts setup |
| Performance, device id | performance-config.ts:62, device-identity.ts:40 | **no** | no | defaults / new id |
| Artifact sidecar | artifacts/artifact-store.ts (writeSidecar), cas-write.ts | yes+fsync | CAS+lock | backup kept |
| Project index | artifacts/central-index.ts:36-50 | yes | yes | throws; never overwritten (list stays broken) |
| Doc comments | doc-comments/doc-comments-store.ts:359 | yes | yes | refuses |
| Office documents, recent, versions | office/office-commands.ts:454, recent.ts:121, versions.ts:173 | yes | CAS | recent restarts; documents checked |
| Project documents (assistant/editor) | harness/tools/write.ts:140, edit.ts:257, project-context.ts:174 | **no** | per-path (tools) | n/a |
| Claude Code plugin registries | claude-code-registry.ts:145 | temp+rename | no | **rebuilt from empty** |
| Project registry | sync-spaces/project-registry.ts:196,320 | yes | part | bad entry skipped |

Not inventoried: chatsearch index and engine/voice/model downloads (rebuildable), logs, temp files.

## (2) Empty and comment-only catches

Measured (AST, src, excluding tests): 1403 sites; 91 carry `benign:`; 786 are `catch {}` blocks, 617 `.catch`.
By area: renderer/components 184, harness 95, conversations 92, renderer/state 84, office 78.
I read a seeded stratified sample of 131 unannotated ones (short context each, not every caller):
about 123 harmless (cleanup, best-effort cache, listener isolation, storage blocked), about 7 hide a
user-visible failure, 1 is data-loss shaped (appearance.ts:111). The sample under-weights the data-loss
class, so the worst 20 below came from a targeted pass over catches around write-like calls.

Worst 20 (DL = can lose data, UV = hides a visible failure):
1. main/ipc/appearance.ts:111 DL: bad prefs => only the new field is written back
2. main/ipc/modes.ts:39 DL: same for fast mode/effort
3. main/prefs-service.ts:118 DL: all saved defaults replaced
4. main/remote-devices.ts:90 DL: all pairings dropped at next save
5. main/remote-config.ts:113 DL: remote password cleared at next save
6. main/ipc/appearance.ts:56 DL: theme-default read, then overwrite
7. main/first-run.ts:128 DL: setup config replaced by one flag
8. renderer/hooks/useSessionMeta.ts:180 DL: note
9. renderer/hooks/useSessionMeta.ts:164 UV: tag
10. renderer/hooks/useSessionMeta.ts:197 UV: pin/flag
11. main/office/versions.ts:456 DL (rare): failed move-back leaves kept versions under an aside name
12. main/office/office-recovery.ts:347 DL (rare): same for unsaved-edit journal
13. main/office/office-recovery.ts:348 DL (rare): journal path record not restored
14. main/claude-queue-runtime.ts:251 UV: Stop
15. main/plugin-installer.ts:946 UV: uninstall reported ok
16. main/skill-scanner.ts:126 UV: skills missing
17. main/skill-scanner.ts:153 UV: skills missing
18. renderer/components/FolderSwitcher.tsx:408 UV: add folder
19. renderer/components/SyncPanel.tsx:268 UV: sync status read fails => row shows nothing, no reason
20. main/welcome-back-store.ts:205 UV: failed "open chats" save is never logged

## (3) Floating promises in main
`.oxlintrc.json` already fails bare floating promises in main (type-aware). My own type-checker pass found
1 bare one (`github-auth.ts:273`, which does handle rejection) and 234 `void p` without `.catch`. Those land
in the `unhandledRejection` log handler (`main.ts:169`), so they cannot crash the app but can fail unseen.
I read the list, not each body; `void engine.syncSpace(...)`, `materializeSweep()` report their own errors by
design (not verified one by one). No finding.

## (4) Close, quit, resume, update
Good: one teardown path (`main.ts` `runShutdown`), flushes first (1 s), everything joined with a 6 s cap,
update restart re-checks `shuttingDown` between steps (`update-restart.ts:47-80`), native destroy drains the
append chain before releasing. Residual, not promoted to findings: `destroyAllInner` destroys chats one by one
(`native-session-host.ts:5933-5942`) under that 6 s cap, so a slow teardown with many chats could cut off later
partial replies; a Windows logoff does not run `before-quit` (Electron documented), so only already-written
data survives. Both unmeasured.

## (5) Timers, listeners, maps
No leak worth a finding. Per-session maps in `ipc-handlers.ts` are cleared on exit except `writerGenerations`
(`:1422`, one number per session, harmless). `ipc/shell.ts:120` interval is never cleared (one per process).

## Checked and dropped
- remote-devices/appearance/modes "non-atomic" (Nov): now atomicWrite; only the parse-fail part remains.
- analytics corrupt file turning opt-out on: fixed, fails closed (`analytics-service.ts:115-135`).
- native session read errors reading as empty: fixed, only ENOENT (`native-home.ts`).
- stale locks after a crash (backup): `owned-lock.ts` checks pid + start time.
- `permissions.json` rebuilt: loses "always allow" rules, which fails safe (it asks again); listed only for the file loss.
- `stopConversationStore` dropping debounced upserts at quit: reconciler catches up at next start.
- pending page save on leaving a page: flushed in the effect cleanup (`PageHost.tsx:487`).
- office recent-list corrupt => restarted: a convenience list, logged.
- GitHub connect `catch {}` around storeToken: falls through to gh and errors if both fail.

## Comments
From well over 40 read beside code (not a counted tally): most carry a real reason; roughly half keep,
a third shorten (history, dates, review ids), some delete, a few are wrong.
- keep: `atomic-write.ts` per-call counter; `owned-lock.ts` header rules; `conversation-store.ts` quarantine-rename race.
- shorten: `cas-write.ts` ROADMAP L696 essay; `artifact-store.ts` "2026-08-27 OOM fix" block; `native-host destroyEntry` MCP lease paragraphs.
- delete: "Task 4 fix-pass (finding 1, external review 2026-08-12)" in `native-home.ts`; "(The childApprovedAsks sweep that sat here went away...)" in `native-session-host.ts`; "The dev-profile no-op that used to live here is gone" in `remote-config.ts`.
- wrong: `silent-catch-check.mjs` header "~480" (1270); `native-home.ts` readSessionHead says readSessionLines "swallows to []" (it throws now); the JSDoc meant for `parseSessionLines` sits on `parseHead` and `casWrite`'s sits on `acquireLock` (carried: main-6of7).

## Features that may cost more than they are worth
None found in this pass.

## Coverage
- Fully: atomic-write, debounced-json-writer, safe-json-path, owned-lock, native-home, conversation-store, silent-catch-check + its test.
- Partly (the relevant ranges): cas-write, secrets-store, provider-registry, skill-config-store, saved-folders, pages-store, PageHost save effect, claude-queue*, artifact-store, main.ts shutdown, app-restart, update-restart, native-session-host destroy, remote-config/devices, prefs-service, useSessionMeta.
- Not at all or search only: most renderer components, remote-server, harness loop, engine/voice/models, sync-service and git-transport beyond write lines, transcript-watcher, Android/Kotlin, hook-scripts. The write inventory came from an rg of write calls; a writer using a spawned program (git, x2t) is not in it.
