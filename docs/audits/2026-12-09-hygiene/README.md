---
status: active
date: 2026-12-09
scope: youcoded app repo at origin/master dc756d92e (2026-12-07), plus the workspace guidance that describes it
mode: read-only review — nothing was changed
---

# Codebase hygiene audit — 2026-12-09

Seven review agents read the app's code, comments and documents, plus the guidance files Claude
uses to remember how the app works. Each finding has a file, a line and proof; the most surprising
ones were re-checked by hand. Full tables (~140 findings): `details/`.

## The short version

The app itself is in decent shape. Old files are mostly old because they work, not because they
were forgotten: nothing in the code is an unused file, and only ~1% is copy-pasted. The real rot
is in the **notes around the code**: comments and documents that describe the app as it was
before three big clean-ups (the Android rebuild, the retirement of the old `youcoded-core` plugin,
and the move of finished plans into the archive). Nothing checks those notes, so they quietly
went wrong.

## Things a user can actually notice

| # | What happens | Where |
|---|---|---|
| U1 | The **Roadmap** button in the Help menu opens a GitHub "page not found" (the page was deleted 2026-10-15). Needs your call: point it somewhere new, or remove the button. | `HelpPopup.tsx:24` |
| U2 | The **write-guard** safety hook is installed for every user but can never block anything: it only acts when a file exists that nothing creates any more (its writer lived in the retired plugin). Docs still describe it as protection. Harmless today, but it is false comfort. | `hook-scripts/write-guard.sh:12` |
| U3 | The YouCoded **status line** (shown in Claude Code's terminal) reads a sync-status file nothing writes, so its sync line always says "No Sync Status". | `hook-scripts/statusline.sh:13` |
| U4 | The **marketplace** still lists the retired `youcoded-core` as installable; installing it gets it deleted again on the next launch. | `wecoded-marketplace/index.json` |
| U5 | **Model downloads**: three separate copies of the "download a big file and resume" code have drifted apart. Only one gives a readable error when the network fails; only one can be cancelled. | engine-acquisition, voice-assets, model-downloader |
| U6 | Two places that match model names skip the "ignore capital letters" fix the shared helper has, the exact bug that helper was written to fix. | `App.tsx:240`, `apply-session-live.ts:31` |

## Privacy

| # | Finding |
|---|---|
| P1 | The public app repo holds four finished experiment files (`desktop/test-engine/eval-guidance/`) containing your private "how to talk to me" rules word for word, since August. No email, password or address — just that text. Nothing uses them. |
| P2 | `PRIVACY.md:76` promises a "sign out everywhere" button "in the next update"; it already shipped in 1.3.4. The published privacy and changelog pages are also out of date copies (no 1.3.4 entry), and the check that would catch it isn't run in CI. |
| P3 | `desktop/CLAUDE.md` says remote access works over plain network with Tailscale optional; the code now refuses to start without Tailscale. The doc understates the protection, so it's not a risk to users, but it would mislead whoever edits it next. |

## Notes that would lead Claude into a mistake

- **~20 comments promise an Android "twin" file that must be kept in step** (Salt.kt, SessionService.kt, BundledPlugins.kt "PARITY REQUIRED", …). Those files were deleted in the Android rebuild; only 28 Kotlin files remain. One comment says Android still reads old sync settings, which would make Claude keep dead settings alive.
- **~85 comments and ~20 documents point at plan files by their old address** (`docs/active/…`, `docs/superpowers/…`, `docs/roadmap/…`) — they moved to the archive or were deleted.
- **Comments that name things that don't exist**: a red "offline" dot in the marketplace (never built; the 30-second check behind it feeds nothing), a byte-identical Android copy of a file (there is none), tests that "pin" behaviour but were renamed or never written.
- **Guidance contradictions** (the files Claude reads every session):
  - Two files say there are 2 allowed differences between the desktop and remote bridges; the rule file correctly says 5. Following the wrong one, Claude would "fix" a deliberate gap.
  - CLAUDE.md says run Android tests skipping the web bundle; a rule says never skip it.
  - Three slightly different statements of when to ask "ready to merge?".
  - CLAUDE.md says the `youcoded-core` clean-up ships "in 1.3.1"; 1.3.4 is out and the plan is still half-finished (90 of 143 steps open).
- **Safety rule written for Windows** (`Get-Process`, `AppData`) on a Linux machine.

## Dead or junk files

- `.superpowers/brainstorm/` — 26 leftover scratch files (server logs, pid files) committed before the ignore rule was added, so the rule does nothing.
- `docs/assets/` — 4.7 MB of images nothing references.
- Unused code: a model-info tooltip (~50 lines) never shown, `BUILD_CHANNEL`, `GitBranchIcon`, `REVIEW_TEXT_MAX`, the whole "apply output style" chain (writes a file nothing reads).
- One-off debug scripts nobody runs (`cdp-watch.mjs`, `check-slug.mjs`, `test-spinner-bytes.mjs`); a preview page that gets packed into the installer for no reason.
- Diagnostic scripts the docs tell Claude to re-run on every Claude Code update check a stale copy of the real detection rule, so they would pass while the app is broken.
- Old "move your data to the new format" steps from April still run on every launch, with no plan to retire them.
- Arch Linux package file says 1.3.3; current release is 1.3.4.

## Noise (low priority)

- ~320 "Task 4 / plan 1b / fix round 2" labels across 73 files: they pointed at plans that are now archived, so they explain nothing.
- The same explanation pasted 18–22 times ("WHY SectionLabel…", "WHY FieldError…"); a temp-file-write recipe hand-copied 7 times next to the shared helper that replaced it.
- Comments claiming "the one place this is read" for settings read in 4–7 places.
- No commented-out code found anywhere — good.

## Claude's own memory (the guidance files)

Measured against current advice (Anthropic: keep always-loaded instructions small, since longer
files are followed less reliably and contradictions get resolved at random; a 2026 study found
bloated agent instruction files *lower* success):

- The always-loaded `CLAUDE.md` is ~3,700 words. An estimated ~1,900 could move to on-demand docs
  (vision text, git recipes, UI-deck workflow already held by its own rule file, an Android diary paragraph).
- 20 of 35 topic rule files are over their own 600-word limit; the worst (performance, terminal I/O) are 2× over, mostly incident write-ups.
- The same rule is restated in 3–4 files (merge means merge+push; secrets scan; hardlinked dependencies; worker deploys via CI), and the copies have started to drift.
- About 50 concrete technical claims in the rules were checked against code: **none were wrong**. The facts hold up; the framing, duplication and size don't.

## Why this happened (patterns)

1. **Big clean-ups don't sweep the notes.** The Android rebuild, plugin retirement and doc archiving each left a trail of comments and docs pointing at the old world.
2. **Nothing checks what comments and docs point to.** The existing checker covers the guidance files only, not code comments or app docs.
3. **Helpers get copied back inline**, and explanations get pasted instead of linked.
4. **Lessons are added with dates and numbers but never compacted.**

## Proposed fixes (none done; each needs your OK)

Ordered by value. Items marked *invisible* change nothing a user can see.

1. **Privacy:** remove the four experiment files with your private rules (P1). *Invisible.* Note: they stay in the public history unless the history is rewritten, which is disruptive. I'd just remove them going forward.
2. **Roadmap button (U1):** your decision: remove it, or point it at something (for example the public changelog).
3. **Retire leftovers of the old plugin:** the never-blocking write-guard, the status-line sync line, the marketplace listing, dead keys. Finish (or formally close) the retirement plan. *Mostly invisible*; the status line loses a line that only ever said "No Sync Status".
4. **One download helper instead of three (U5)** and use the shared model-name matcher (U6). *Visible as better errors and cancel everywhere.*
5. **Comment & doc sweep:** fix the ~105 dead addresses, delete the ~20 false "Android twin" promises, fix the wrong ones listed above. *Invisible.*
6. **Delete junk/dead files** listed above. *Invisible* (installer gets marginally smaller).
7. **Slim Claude's guidance:** CLAUDE.md to ~1,800 words, merge duplicated rules into one home each, fix the contradictions, trim over-budget rules. Changes how Claude behaves, so I'd show you the before/after.
8. **New automatic checks so this doesn't come back** (cheap, run in the existing `verify.sh`):
   - Every file path or "pinned by test X" named in a comment or doc must exist.
   - A link checker over all markdown (lychee, offline mode).
   - Every file a hook script reads must have a writer somewhere in the app.
   - Rule-file word counts can only go down, never up.
   - Flag plans still marked "active" after their target release has shipped.
   - Duplicate-code check extended to hook scripts and CI workflows.

## Coverage, honestly

Every source file was searched with pattern checks, and every name or path cited in a comment was
checked automatically. Reading by eye was sampled: roughly 60 files read in full or in part, the
top comment-heavy files, ~50 guidance claims. The three biggest documents (`native-runtime.md`,
1,430 lines; MAP.md; workspace-workflows.md) were only partly read. Android was checked by reading,
not by building. The dead-code checker's own numbers disagree with its saved baseline (124 vs 73);
that tool needs a look too.
