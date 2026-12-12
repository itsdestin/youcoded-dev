---
status: shipped
---
> **Outcome (2026-12-11):** everything here has landed. The invisible fixes merged first
> (youcoded#826, wecoded-marketplace#130). The rest went into the second app and marketplace pull requests
> after Destin approved the review deck (`docs/archive/design/2026-12-09-overnight-bug-hunt/`). Decisions 1, 2, 5, 6 and 7 below were built;
> the sign-in card says "Signing in failed." (Destin's wording). Decision 3 (Plaid) was left alone on purpose
> ("just leave it for now"), and decision 4 (keystore) was declined. A fresh whole-branch review on 2026-12-11
> found two regressions, both fixed before merge. Already-published themes no longer read as edited: hashes are
> versioned `sha256v2:`. A Wi-Fi drop no longer ends a game in progress. The stash entries and leftover copies
> listed under "Things to know" were cleaned up. "Nothing has been merged" below describes the morning of 2026-12-09.

# Overnight bug hunt — 2026-12-08 night to 2026-12-09 morning

**In one line:** several hundred AI agents looked through the app and the marketplace server for bugs. **177 real bugs were fixed** (167 in the app, 10 in the marketplace server), each one confirmed by a separate checker, fixed with a test that proves it, and approved by a fresh reviewer. **Nothing has been merged.** No screens, wording or settings changed.

## Where the work is

| Repo | Branch | Fix commits |
|---|---|---|
| App (youcoded) | `session/overnight-bug-hunt` | 167 fixes (177 commits in all, including new tests and test repairs) |
| Marketplace server (wecoded-marketplace) | `session/overnight-bug-hunt` | 10 fixes |

Both branches are pushed (backed up) and passed a secrets scan before every push.

## How each fix was made

1. A **hunter** agent read one area of the code and reported up to 5 suspected bugs.
2. A separate **checker** tried to prove each report wrong. About 130 reports were thrown out here: not real, too unlikely, or already found.
3. A **fixer** made the smallest fix in its own copy of the code, plus a test that fails without the fix and passes with it.
4. A fresh **reviewer** who had not seen the fix approved or rejected it. A rejected fix got one more try.
5. I added each approved fix to the branch and ran its tests again.
6. **Four whole-branch reviews** then read the fixes together, looking for fixes that break each other. They found 8 such problems, plus a few untidy tests (for example, two Word-comment fixes that disagreed about which paragraph holds the comment's id). All were fixed, and the last review found nothing.

## Proof it works

- **App full check (`verify.sh --full`)**: every check passes: types, all 26,343 tests (1,503 test files), dead-code limits, lint, design lint, code-rule checks, the "silent error" list, stale-note check, screen-opening check and click-path journeys.
- **Android tests**: 77 of 77 pass.
- **Marketplace server tests**: 515 of 515 pass, and type checking is clean.

## What you might notice

Nothing new appears. In ~104 fixes **the only change is that a broken thing now works.** For example: negative money amounts in spreadsheets show as "-$1,234.50" instead of "$-1,234.50"; a multi-paragraph Word comment keeps its line breaks; pressing Enter to confirm a Japanese or Chinese word no longer sends the message early; a custom notification sound with "#" in its name now plays. The full list is below.

The other ~67 fixes are things nobody can see: crashes that would have happened in rare cases, files that could have been half-written, memory that slowly leaked, and so on.

**One fix to know about:** typing `localhost:3000` in the assistant's browser used to be refused. It now opens `https://localhost:3000`. A plain (non-https) local test server still won't load until you type `http://` yourself.

## Decisions only you can make (not fixed)

These are real bugs, but fixing them needs new wording or a policy choice:

1. **A failed Claude sign-in isn't noticed.** The sign-in card spins for the full 10 minutes instead of saying it failed. The fix needs an error message, so it needs wording you approve.
2. **Theme fingerprint ignores nested settings.** Changing a theme's nested settings (like its colours) isn't seen as an update. Fixing it changes every published theme's fingerprint once, so every installed theme may show "update available" one time.
3. **Plaid bank list can be wiped.** If the saved bank-connection file can't be read, the next bank you add replaces the whole list. The fix should tell the user the file couldn't be read, which needs wording.
4. **Android: a one-time phone keystore hiccup can make saved API keys unreadable.** Two attempts were rejected because they changed what phones do when the secure store is broken. This needs a design decision about what the app should do then.
5. **The engine card on the Local models page can come up blank** if its first status check fails (for example on a phone with a shaky connection). It needs an error box with "Try again", which is new UI.
6. **Game screens don't notice when the server closes the room** (idle timeout, 6-hour limit, a rate limit, or the game being taken over on another device). The fix needs a message telling the player why the game ended.
7. **Low risk:** the theme preview tool doesn't confine file paths it's given. It's only reachable from your own theme files.

## Things to know

- **Two Android fixes share one commit** (`bc712a4d5`: the backend-restart fix and the wake-lock fix). Both were reviewed, but they can't be separated without editing history.
- **Shared "stash" storage (git's temporary shelf for unsaved changes):** early in the night some agents used it against my instructions. All their changes ended up correctly committed. **16 leftover entries** from tonight remain there. They are harmless; I left them because deleting them can't be undone. One entry from a **different session** (`f364cd83`, "clearfix-src", from the `64-mesh-scratch/clearfix` work) disappeared off the shelf during the night. That session kept committing to those same files afterwards, so it most likely used the entry itself. If it turns out to be missing, it can be brought back with `git stash apply f364cd83`.
- **22 leftover temporary code copies** from the first round sit in the shared app folder (`youcoded/.claude/worktrees/wf_800dcdd6-1dd-*`). Each holds an uncommitted copy of a fix that is now committed on the branch. I didn't delete them because deleting can't be undone. Say the word and I'll remove them.
- I fixed several tests that failed now and then under heavy load (fixed waits replaced with waiting for the real event), and added 13 new test files (230 tests) for code that had no tests.

## What happens next

Nothing lands until you say so. The branches stay as they are until you've looked.


## Every fix, in plain words

### Fixes where you may notice the bug stop (104)

- **app:** One failed queue start-up is cached forever and switches off the control bridge for every chat
- **app:** Changelog download corrupts non-ASCII text at chunk boundaries and caches the result
- **app:** Integration uninstall writes back a stale manifest read before awaits (lost update)
- **app:** Cancelling GitHub connect can report 'network' instead of 'cancelled', and cancel waits out the poll sleep
- **app:** Release check retries every status poll on failure and its redirect hop has no timeout
- **app:** One hand-edited MCP server entry with no transport breaks MCP for every server
- **app:** Excel workbooks with absolute relationship paths show no comments and refuse writes
- **app:** Pending-queue request id is used unchecked to build the result file path
- **app:** A chat transcript with one very long line stops being indexed forever
- **app:** Import temp file name can exceed the filesystem name limit
- **app:** Content search can corrupt non-ASCII text at chunk boundaries
- **app:** Import remaps the wrong transcript folder when the project path passes through a symlink
- **app:** Cancelling the browser download is reported as a failed download
- **app:** Custom notification sound with '#' or '?' in its file name never plays
- **marketplace server:** Failed presence-cache refresh leaves unfriended or blocked users able to challenge and attest results
- **marketplace server:** Re-posting a rating un-hides one an admin removed
- **app:** Negative currency amounts in spreadsheets show as "$-1,234.50"
- **app:** Inlined local script ending the preview early when it contains a closing script tag
- **app:** Percent-encoded relative asset paths never get inlined
- **app:** Slash-command list is cached for the whole app run, so it goes stale (project commands never appear, new commands missing)
- **app:** In-flight token lookup can overwrite the cache after setToken or clearToken, giving up to 60 s of the wrong connection state
- **app:** Git plugin update can throw after the swap succeeded, and a leftover retired folder blocks later updates
- **app:** A sign-in that finishes after the socket closed registers a ghost client and can mint an orphan paired device
- **app:** One unreadable or just-deleted entry in the themes folder makes every local theme disappear from the list
- **app:** Qwen 3.5 70B and 122B can never match their own entry; they are treated as tiny models
- **app:** Background command output is decoded one chunk at a time, so non-English text and emoji get corrupted
- **app:** A specialist file whose name has no ASCII letters or digits gets an empty id and can never be hired
- **app:** A context-length or speed change made while an earlier change is being applied is saved but never applied
- **app:** Pressing Cancel (or the sign-in timing out) during OpenRouter's key exchange still saves the key
- **app:** A fully downloaded but not yet verified .partial is thrown away and re-downloaded from zero after an interruption
- **app:** Saving a file in the Files pane drops its executable permission
- **app:** Editing and saving a text file that is not valid UTF-8 permanently corrupts it
- **app:** Tag request that creates a tag and then refuses leaves a stray new tag behind
- **app:** Saving a file in the artifact editor drops its permissions (script loses 'run' bit, .env becomes world-readable)
- **app:** A stock chime can put the shared audio context to sleep in the middle of a longer custom sound, freezing it
- **app:** Closing the last session leaves the buddy chat stuck on the dead session
- **app:** Theme like count snaps back to the old number after the like request finishes
- **app:** A mousedown that closes a filter menu but produces no click leaves the next real click swallowed
- **app:** A settings hook with no 'command' (prompt/agent type) makes launch hook cleanup throw every launch
- **app:** One plugin's malformed tool manifest stops tool setup for every plugin and every registry server
- **app:** A skill file saved with Windows line endings loses its description
- **app:** The iCloud backup fallback never refreshes files already copied that day
- **app:** The 'extra backups are stale' warning can never appear while the app is running
- **app:** Theme publish status can show another theme's pull request (loose text search takes the first hit)
- **app:** Grep throws away real matches when any one folder is unreadable
- **app:** Specialist file frontmatter silently drops wrapped lines, blank-line paragraphs and commented list items
- **app:** A slow key check can write an old key's verdict onto a newly saved key
- **app:** Content search shows no results at all when one file or folder in the project is unreadable
- **app:** Session names are cut by UTF-16 units, which can split an emoji in half
- **app:** Tearing a phone-started chat out into its own window opens an empty window and moves nothing
- **app:** A page missing from one listing makes the app delete its approvals and saved keys
- **app:** Claude Code turns that end with a text reply never add their tokens to the session totals
- **app:** A 200 reply with a non-JSON body makes the marketplace stats fetch succeed with an empty object, then the provider stores undefined plugins/themes
- **app:** Switching to a theme with no corner settings keeps the previous theme's rounded corners
- **app:** Copy picker cuts a code block short when the response contains nested code fences
- **app:** Two players with the same display name can never start or play a game
- **app:** Branch names containing "-f" or "-d" switch off the force-push and delete protection on a saved push permission
- **app:** A failed re-read after a save conflict is an unhandled error and shows no message
- **app:** Marketplace feedback box carries a comment draft and in-flight vote results over when you jump to another plugin
- **app:** Windows file paths in the phone 'needs you' alert are not shortened to the file name
- **app:** The GitHub CLI install's folder is never added to the shell setup after Node was installed, and the app's own startup path leaves it out too
- **app:** Installing Node or gh creates ~/.bash_profile (and ~/.zshrc) when absent, which can stop bash from reading ~/.profile
- **app:** Plugin turn-on can leave a restored plugin folder unregistered and clear its 'turned off' flag anyway
- **app:** Update install deletes the downloaded installer when the signed-file check cannot reach the network
- **app:** Short real PDF text is reported as a scanned image and left out
- **app:** Background-command output: a colour code or CRLF split across two pipe chunks is mishandled
- **app:** Shortened project instructions treat '# comment' lines inside code blocks as section headings
- **app:** Over-limit image with a long file name is refused because the cached copy's file name is too long
- **app:** Multi-paragraph Word comments lose their resolved state and replies
- **app:** Word comment text runs paragraphs together with no break
- **app:** Two project folders sharing one saved project id overwrite each other's entry in the central projects index
- **app:** A phone upload with a long non-English file name fails with 'Upload failed'
- **app:** Commit button commits the wrong repo when the file is in a nested repo (for example a worktree folder inside the project)
- **app:** A 'not a git repository' answer is cached until some other repo changes, so a new repo or a transient git failure hides the git panel
- **app:** A failed favorite seeding is recorded as done, so that default skill is never favorited
- **app:** ROUND rounds negative halves and values like 1.005 differently from Excel
- **app:** Model picker: closing it while a reload is in flight drops the result and never re-fetches
- **app:** Theme publish-status looks up the pull request by the theme's display author, not the GitHub login that opened it
- **app:** Bash timeout of 0 or a negative number sends the command to the background (or kills it) immediately
- **app:** Files in a folder with an accented name made on a Mac are listed but cannot be opened or saved (Linux/Windows)
- **app:** No file in a project whose folder is a drive root (C:\ or /) can be opened or saved
- **app:** Cross-drive project import turns relative symlinks into dead links to the deleted original folder
- **app:** Discarding a staged rename leaves the old file deleted instead of restoring it
- **app:** Cancelling a sign-in during the connection check still opens the browser
- **app:** Force-push and delete safety stop is skipped when git or rm is written a slightly different way
- **app:** Backing out of a game while a challenge is pending reopens the game at once
- **app:** Long non-English browser download names fail to save (name cap counts characters, not bytes)
- **app:** Saved-page-keys list has no rejection handling on load or delete
- **app:** Enter that confirms an IME word submits free-text boxes early (feedback to Claude, specialist note, file rename, project rename)
- **app:** Hook install matches by substring and replaces a whole matcher group, which can delete a user's own hook
- **app:** Accept host:port addresses in assistant browser
- **app:** Symlink sweep runs once and only touches legacy links
- **app:** A failed tag create, rename or delete throws silently: no message and no re-read
- **app:** Request ids restart on every page load, so a reloaded phone page collides with its own earlier ids on the host's answered-ring
- **app:** Stopping a session for handoff before its terminal has started never gets proof, leaving a stuck fenced session and a permanently blocked conversation
- **app:** File cards for Edit/Write/Read and Deliverables match any same-named file, so they can show and open the wrong file
- **app:** Accepting a challenge for a different game than the one open joins the wrong game
- **app:** After the first window is closed, file/folder pickers in the remaining windows fail
- **app:** Buddy 'open in main' does nothing once the first window has been closed
- **app:** Restart-to-update prompt can get stuck forever once the window showing it closes or reloads
- **app:** Project lookup by folder never matches a Windows path with capital letters in it
- **app:** Rematch button stays live after the opponent has left, and can start a game against nobody
- **app:** CSV saved by Excel as 'CSV UTF-8' shows a wrong first header and shifted columns
- **app:** Deleting the last Excel comment on a sheet also unlinks the sheet's header/footer picture drawing

### Fixes nobody can see (67)

- **app:** Malformed settings hook entry makes launch hook reconcile throw every launch
- **app:** Skill config is reset to defaults on any load failure, and a second failure destroys the only backup
- **app:** Update download has no stall timeout, so one dead connection blocks all updates
- **app:** theme-asset protocol handler can throw on a malformed percent-escape
- **app:** Edit corrupts non-UTF-8 text files (decodes lossily, writes back)
- **app:** One failed session save aborts the whole app-quit cleanup
- **app:** Failed dispose leaves a half-torn-down zombie session and leaks its MCP lease
- **app:** Failed write of a streamed part loses it for good and is not flagged as a persistence failure
- **app:** atomicWrite leaves orphan .tmp files when write or rename fails, and the orphan sweep never removes them
- **app:** Per-step abort listener on the turn's AbortSignal is never removed
- **app:** Fresh git repo, or a slow/large one, is reported to the model as 'not a repository'
- **app:** Model delete takes an unchecked id and can wipe the whole models folder or a parent folder
- **app:** setBackend does not take the 'installing' guard, so two engine installs can run at once and clobber each other
- **app:** Generated docx paraId and durableId can be 0x80000000 or higher, which Word treats as invalid
- **app:** appearance:set loses settings or wipes the whole appearance file when two saves overlap
- **app:** Stale-lock breaking can let two writers hold the same lock
- **app:** Git panel file actions treat filenames as glob patterns, so Discard or Stage can hit other files
- **app:** Conflict copies are deleted even when the fold write fails (lock timeout), losing the newer page data
- **app:** Relay decodes socket chunks as UTF-8 one at a time, which corrupts multi-byte characters split across chunks
- **app:** Artifact write/read protection is case-sensitive, so mixed-case folder names slip past it on Windows/macOS
- **marketplace server:** Wrong-typed JSON fields on authenticated and public endpoints give 500 instead of 400
- **app:** Engine child process has no 'error' listener, so a failed launch can crash the main process
- **marketplace server:** GET /catalog labels a stale KV body with the newest ETag, so clients stay stale
- **app:** Auto-title command breaks when home folder path has a space
- **Android app:** A picked file whose provider fails crashes the app and leaves the page waiting forever
- **Android app:** Socket client thread has no catch, so a broken pipe from the backend crashes the app
- **app:** Comment draft can be sent twice; the saved comment then shows a false 'already exists' error
- **app:** Writing to a child's stdin has no 'error' handler (claude -p summarizer, gh auth login)
- **app:** MCP reconcile rewrites the whole ~/.claude.json from a stale read, with no lock, so Claude Code's own concurrent updates are lost
- **app:** A leftover beta installer is treated as the cached download for the full release
- **app:** Grep content mode treats real matches in date- or number-named files as context lines, so the 100-match cap is bypassed
- **app:** Sync state file: a transient read error is treated as an empty file, then written back over the real one
- **app:** Closing a Word/Excel pane after its file was deleted or untracked leaks the live-refresh watcher
- **marketplace server:** A catalog listing that was retired and later comes back is never put back on sale
- **Android app:** Paired computers saved during a keystore fallback disappear once the encrypted store works again
- **app:** Setup downloads hang forever (or crash the app) if the connection drops mid-download
- **app:** A plugin's source folder that is itself a symlink bypasses the symlink-escape protection and copies local files into the plugin
- **app:** Unsigned-in remote sockets have no error listener, so one malformed frame can crash the main process
- **app:** Static asset cache and background brotli queue are keyed by the raw URL including the query string, so unauthenticated requests can queue unbounded heavy jobs
- **app:** Cutting long tool output can split an emoji in half, leaving a broken character that may make the provider reject every later request
- **app:** Stopping the engine while it is still starting does nothing, and the engine then launches anyway
- **app:** Rejected picture downloads keep downloading in the background with no size cap or time limit
- **app:** Desktop screenshot from the buddy is saved world-readable in the shared temp folder and never deleted
- **app:** Two downloads with the same file name can overwrite each other
- **app:** Chain splitter collapses spaces inside quotes, so a grant for one quoted name also covers another
- **app:** A setup step reached while another report is sending is held back until the next 3-hour check
- **app:** One failed plugin deploy or port open switches off the control bridge for every chat until restart
- **app:** A reloaded or crashed-and-recovered window leaves its folder-watch subscriptions behind forever
- **app:** Backup treats a file named build, dist, out, target or venv as an ignored folder (iCloud copy skips it)
- **marketplace server:** Deleting an account leaves its presence connection open, so friends never see it go offline
- **marketplace server:** Sign-in cap by network can be dodged, and nearby users can be mis-grouped, for IPv6 addresses written in short form
- **marketplace server:** A reported rating that its author deletes can never be cleared from the admin report queue
- **Android app:** Backend restart leaves the phone thinking it already told the new backend the app is on screen
- **Android app:** Wake lock stays held for up to 4 hours after the backend dies while 'keep awake' was on
- **app:** Status line mangles session names containing backslashes
- **app:** One plugin's hooks file with a hook missing its command stops every launch settings chore
- **app:** Each watch and unwatch of a browser picture adds another 'destroyed' listener that is never removed
- **app:** A spreadsheet formula with a huge range freezes or crashes the xlsx viewer
- **app:** Grep content mode falsely reports 'hit the 500-matches-per-file limit' for a drive-letter path or a filename containing a colon
- **app:** Pasted images go to a fresh temp folder that the hourly cleanup never sweeps
- **app:** Phone document-comment watch bookkeeping is never cleaned up when the phone's socket closes
- **app:** Assistant shell command output files have no size limit, so a noisy command can fill the disk and memory
- **app:** Settings popups never unsubscribe from connection-mode changes
- **app:** Paired-phone list saved atomically in background, failed saves retried
- **app:** Chess and Connect 4 ignore opponent moves sent on your own turn
- **app:** Healing a conflict copy keeps the saved last-used model
- **app:** Summary retries and failed summaries are billed but never counted in usage totals

_Titles are the agents' own one-line bug descriptions; each commit message on the branch says what changed and why._
