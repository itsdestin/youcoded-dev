---
status: shipped
---

# Shipped via youcoded#846 (2026-12-13)

Implemented as designed below, with the review fixes: variable-built targets ask when the command text names a control folder; `tree/base64 -o`, `uniq in out`, `file -C` count as writers; `>|` is rewritten quote-aware before tokenizing. Code: `youcoded/desktop/src/main/harness/tools/protected-config-bash.ts`; tests `tests/protected-config-bash.test.ts`.

# Protected-config floor: ask when a command changes a control file, not when it mentions one

Code: `youcoded/desktop/src/main/harness/tools/protected-config.ts` (the floor), called from
`harness/harness-session.ts` ~line 4336 as `protectedConfigStop(toolName, subject, cwd, isBash)`.
Tokenizer shared with the removal and secret-path floors: `tools/shell-words.ts`.
Card copy: `renderer/components/permissions/deny-list-copy.ts`. Existing tests:
`tests/assistant-path-hardening.test.ts` ("protected settings files"), `tests/harness-session-loop.test.ts` ~1788-1830.

## Problem (observed 2026-12-13, Full auto)

Every Bash command that merely mentions `~/.youcoded` or `~/.config/youcoded` asked, in Full auto, with the card
"Stopped before changing safety settings — this changes a file that controls what the assistant is allowed to do".
They were reads (`cd ~/.youcoded/sessions; ls -lat | head`, `python3 - <<'E'` over transcripts, `ls ~/.config/youcoded`).
Cause: `bashTouchesProtectedConfig` = one regex over the command text (`PROTECTED_TEXT`); it passes only a command that
STARTS with a plain reader and has no `> ; & | backtick $( tee`. `cd`-first, chained or piped reads all ask. And the
protected set is whole folders (`.youcoded`, `.config/youcoded`), which include `sessions/`, `cache/`, `logs/`.
The card text claims a change that did not happen (workspace rule: never invent an error cause).

## What must stay true

The floor exists (audit F-04) so injected text cannot make the assistant rewrite its own permission files, hooks, or
anything it executes, then grant itself everything. It is "friction, not a sandbox": variable-built paths and scripts
that compute a path are not caught today and will not be after. Nothing here may make a command that asked before
and really writes a control file stop asking. Commands that ask today but only read may stop asking.

## Proposal (revised after two independent reviews, 2026-12-13)

Review findings folded in: redirects must be parsed by us (the tokenizer leaves `>file` inside a Word) and judged
BEFORE any reader shortcut; `readOnlyVerdict` cannot be used per segment (it rejects `>`, `$`, `<`), so the reader
rule is a small table of our own with write-flag denies; `specialists/` and `engine/` are executable configuration and
are NOT exempt; userData needs its own explicit exempt list (reads of `provider-health.json`/logs must pass); no path
is shown on the card (model-controlled text, extra plumbing).

### 1. Protected set: fail closed, exempt known data

Roots: `~/.youcoded`, `~/.config/youcoded` (+ macOS/Windows userData), `~/.claude/hooks`, `~/.claude/settings(.local).json`,
any `.git/hooks/**`, `.git/config`, any `.claude/settings(.local).json`. Inside a root, the first path segment decides
and only these DATA names are exempt (everything else, including new files, stays protected):
- `~/.youcoded`: `sessions`, `cache`, `chatsearch`, `comments`, `loose-file-comments`, `repair-backups`, `repair-images`,
  `repair-quarantine`, `dev-dashboard`, `logs`, `artifacts.json`, `slug-repair-state.json`, `specialist-usage.json`.
  NOT exempt: `specialists`, `engine`, `automations`, `permissions.json`, `permission-modes.json`, `config.json`,
  `providers.json`, `mcp.json`, `delegated-models.json`, `search-providers.json`.
- userData: `logs`, `perf`, `cache`, `image-cache`, `Cache`, `Code Cache`, `GPUCache`, `provider-health.json`,
  `provider-catalog-cache.json`, `curated-models-cache.json`, `gguf-headers-cache.json`, `buddy-positions.json`,
  `private-diagnostics`. NOT exempt: `engine`, `claude-code-*-mcp`, `settings.json`, anything unlisted.
The exemption applies to the canonicalised (`..` resolved, lowercased, symlinks followed for write targets) path, so
`sessions/../permissions.json` and a link inside `sessions/` pointing out are still protected. A path with `..` after an
exempt segment in TEXT is treated as a mention. Applies to Write/Edit too.

### 2. Bash: judge what each simple command does

New module `tools/protected-config-bash.ts`; `protectedConfigStop` calls it. Preprocess like rm-target.ts: `splitHeredocs`,
`tokenize`, walk simple commands, track the shell folder through `cd`/`pushd`/`popd` and `( )` (unknown target,
`cd -`, `$VAR` => folder unknown => no extra asks, same as today). Per simple command, in this order (earlier steps are
never skipped by later ones):
1. **Redirects first**, for every command: parse each Word for `>`, `>>`, `>|`, `&>`, `&>>`, `N>`, `N>>`, `<>` anywhere in
   its text; the target is the rest of the word or the next word; strip `~`/`$HOME`; resolve against the folder; protected
   target => WRITE. `>/dev/null`, `2>&1`, `N>&M` ignored; `<` and `<<<` are reads.
2. cd family => update folder, no verdict.
3. Strip wrappers via `commandIndex` (sudo env nohup timeout xargs parallel ...). `xargs`/`parallel` downstream commands are
   judged as below, and a mutator under them asks if the WHOLE command mentions a protected path (its arguments come from stdin).
4. **Reader table** (ls cat head tail wc stat du tree file grep egrep fgrep rg diff cmp cut tr uniq nl sort jq echo printf
   date pwd which basename dirname realpath readlink find sed ...) => no verdict, UNLESS it carries a write/exec flag:
   `sort -o/--output`, `sed -i/--in-place` or a sed script that is not a plain print range, `rg --pre`, `grep/rg` flags
   that run programs, `find -exec/-execdir/-ok/-delete/-fprint*/-fls` => then it is treated as a mutator (step 5).
5. **Mutators** (rm rmdir mv cp ln install rsync scp tee touch chmod chown chattr truncate dd shred unlink patch mkdir
   mkfifo sponge curl wget tar unzip 7z, plus flagged readers from 4): ANY non-flag word resolving to a protected path
   (conservatively including sources) => WRITE.
6. **Everything else** (interpreters, git, unknown programs, shell keywords `for/done/case/...` are neutral): ask
   (UNCLEAR) when any word, the inline script (`-c`/`-e`), `sh -c`/`eval` text (analysed recursively), `$()`/backticks
   (recursive) or a heredoc body mentions a protected path (text regex generated from the same set, exemptions applied), OR
   when the folder is itself a non-exempt protected folder and the command is not neutral (it could open a control file by
   relative name). Heredoc bodies fed to readers/tee/cat are inert text.

Observed commands: every `cd ~/.youcoded/sessions...`, `ls ... | head`, `cat ../providers.json`, `for f in ...; do`,
`grep ... 2>/dev/null | xargs <reader>`, transcript `python3 - <<'E'`, `ls ~/.config/youcoded/logs`, `cat provider-health.json`
pass. `echo x > ~/.youcoded/permissions.json`, `cp a ~/.claude/settings.json`, `sed -i ... permission-modes.json`,
`cd ~/.youcoded && rm permissions.json`, `rm ~/.youcoded/perm*`, `sort -o ~/.youcoded/permissions.json x`,
`find ~/.youcoded -delete`, `python3 -c "open('/home/u/.youcoded/permissions.json','w')"` ask.

### 3. Truthful card (one new kind, no path on the card)

`protected-config` (a proven write) keeps header "Stopped before changing safety settings"; subline becomes
"Full auto still stops here — this edits a file that controls what the assistant is allowed to do."
New `protected-config-check` (could not confirm it only reads): header "Stopped to check a command", subline
"Full auto still stops here — this might change a file that controls what the assistant is allowed to do, and it can't be
confirmed as read-only." Both keep Run it / Deny, no Always allow. Kind added in `shared/types.ts` `FloorStop`,
`hook-dispatcher.ts` `FLOOR_STOPS`, both maps in `deny-list-copy.ts`; FullAutoStops' specialist rewrite keeps working
because both sublines start "Full auto still stops here — this ". Destin approves the final wording.

## Out of scope / deliberate

- Tamper-evident (signed) permission files so Bash writes become harmless: separate card.
- Variable-built paths, base64, script files: still not caught, same as today.
- `git config` with no path argument writes `.git/config` silently: not caught today, listed as mutator only when a
  protected path is also named. Noted, not fixed here.

## Tests to add

Table tests of the verdict (every observed command above, and an attack list: redirects in every spelling, `>|`, `&>`,
`tee`, `cd` then relative rm, `..` escapes from an exempt folder, symlink into the protected set, `xargs rm`, `find -delete`,
`bash -c`, `eval`, `$(...)`, heredoc to `sh`, quoted/escaped path, `$HOME`/`${HOME}`/`~`), parity with the old regex for
every case in the existing test, Write/Edit tests for exempt vs protected, copy test for both kinds.
