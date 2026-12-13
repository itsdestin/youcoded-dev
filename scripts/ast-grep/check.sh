#!/usr/bin/env bash
# Executable-invariant check. Runs the ast-grep rules in rules/ two ways:
#
#   1. against the VIOLATION FIXTURES — every rule must fire (proves the rules work)
#   2. against the REAL SOURCE        — no rule may fire  (proves the code is clean)
#
# WHY both directions: a rule that silently stops matching is indistinguishable
# from a rule that passes. The workspace already lost a SessionStart hook that way
# (its worktree `find` matched nothing for weeks and printed no section, so nobody
# noticed). Fixtures make a broken rule fail loudly instead of going quiet.
#
# Usage: bash scripts/ast-grep/check.sh [<source-dir>]
#
#   <source-dir>  Defaults to the main checkout's youcoded/desktop/src. Pass one to
#                 scan a worktree instead — scripts/verify.sh does exactly that, so a
#                 branch is checked against ITS OWN source rather than master's.
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORKSPACE="$(cd "$HERE/../.." && pwd)"
SOURCE_DIR="${1:-$WORKSPACE/youcoded/desktop/src}"

if [[ ! -d "$SOURCE_DIR" ]]; then
    echo "error: source dir not found: $SOURCE_DIR" >&2
    exit 2
fi

# The test tree beside src/ is scanned too (2026-09-16): rules scoped with a
# `**/tests/**` glob guard the tests themselves — the Windows-only breakages that
# kept master red for a week were all test-side shapes. Rules scoped to src/ do
# not match there, so the extra dir costs nothing for them.
TESTS_DIR="$(dirname "$SOURCE_DIR")/tests"
SCAN_DIRS=("$SOURCE_DIR")
[[ -d "$TESTS_DIR" ]] && SCAN_DIRS+=("$TESTS_DIR")

# Prefer a real install (pacman -S ast-grep / npm i -g @ast-grep/cli); npx works but
# re-resolves the binary on every invocation, which is slow enough to notice.
if command -v ast-grep >/dev/null 2>&1; then
    AG=(ast-grep)
else
    AG=(npx --yes --package @ast-grep/cli ast-grep)
    echo "note: using npx (slower). Install with: sudo pacman -S ast-grep"
fi

# How many fixture violations we expect. Bump this when adding a rule + fixture,
# or when broadening an existing rule's coverage with a new fixture line (e.g.
# tool-bounds-not-hand-rolled's 2026-08-06 broadening added AlsoBadTool).
# 2026-08-12: +3 for atomic-tmp-name-per-process (template + two concat spellings).
# 2026-08-28: +1 for observer-ref-returns-cleanup (perf cycle 3 — an observed
# element that is never released makes any later removal free nothing).
# 2026-09-10: +1 for no-workbench-gate-in-shipped-ui.
# 2026-09-16: +1 for test-file-url-to-path (the tests tree is scanned too, see TESTS_DIR).
# 2026-09-16: +1 for iframe-sandbox-no-allow-same-origin (Plan B).
# 2026-09-16: +1 for main-registers-all-quit-routes (Plan B).
# 2026-09-16: +1 for resume-listener-guards-detail-before-call (Plan B).
# 2026-09-16: +1 for appearance-broadcast-reaches-all-windows (Plan B).
# 2026-09-16: +1 for no-two-bare-bg-utilities (Plan B).
# 2026-09-16: +1 for no-hand-rolled-segmented-control (Plan B).
# 2026-09-16: +2 for no-hand-rolled-dialog-header + no-hand-rolled-dialog-back-chevron (Plan B).
# 2026-09-16: +1 for no-hand-rolled-field-error (Plan B, t5b).
# 2026-09-16: +2 for no-bare-glyph-item-action + no-bare-glyph-item-action-stale-copy (Plan B, t5b).
# 2026-09-16: +3 for no-sync-fs-in-main-hot-path + its -transcript-mirror and -git-transport extras (Plan B, t5b).
# 2026-09-16: +4 for no-sync-fs-in-main-read-path + its -theme-preview, -transcript-cwd and -session-browser extras (Plan B, t5b).
# 2026-09-16 (review of batch B): no-sync-fs-in-main-hot-path-transcript-mirror,
#   no-sync-fs-in-main-read-path (the base rule above) and no-sync-fs-in-main-read-path-
#   transcript-cwd were byte-for-byte-identical whole-file bans differing only by
#   `files:` — MERGED into one rule, no-sync-fs-whole-file, with all three source
#   files and all three (renamed) fixtures. Count unaffected: the two +3/+4 lines
#   above now overstate their own family by one member each (git-transport stays under
#   -hot-path; -theme-preview and -session-browser stay under -read-path), but the
#   total EXPECTED_VIOLATIONS is unchanged — no fixture match was removed, only
#   consolidated under one id instead of three.
# 2026-09-16: +4 for shortcuts-dialog-keeps-scroll-body + its -session-name, -session-menu-height and -model-picker-upward extras (Plan B, t5b).
# 2026-09-16 (review of batch B): the 3 extras above RENAMED for honesty — none of them
#   guard the shortcuts dialog, so a shortcuts-dialog-keeps-scroll-body-* name was
#   misleading about what each guards. Now session-name-line-clamp,
#   session-menu-height-capped and model-picker-opens-upward (ids, rule files and
#   fixtures all renamed together; count unaffected — still +4 total for this family).
# 2026-09-16: +7 for no-hardcoded-z-index-or-scrim + its -screen-layer, -9000-band(-ts), -scrim(-ts) and -settings-panel extras (Plan B, t5b).
# 2026-09-16 (review of batch A, fixes 1+2): +1 for no-two-bare-bg-utilities's new
#   template_string fixture line (a bare bg- pair split by a substitution, the shipped
#   bug's own shape); +1 for its real .ts twin no-two-bare-bg-utilities-ts; +1 for
#   no-hand-rolled-segmented-control-ts (both rules' old `.ts` glob did nothing under
#   `language: tsx` — ast-grep only parses a file under the language it's configured with).
# 2026-09-16 (review of batch A, fix 3): +1 for appearance-broadcast-handler-registered,
#   the whole-file branch that fires when the ipcMain.on(IPC.APPEARANCE_BROADCAST, ...)
#   registration is deleted entirely (its sibling rule matches the call site itself, so
#   it has nothing to match once the whole thing is gone).
# 2026-09-16 (review of batch A, fix 5): +1 for iframe-sandbox-requires-allow-scripts,
#   the whole-file branch on HtmlView.tsx that fires when no <iframe> sandbox attribute
#   containing allow-scripts is present at all (its sibling rule only fires when a
#   sandbox attribute IS present and contains allow-same-origin).
# 2026-09-16 (t5c): +2 for perf-mark-index-order + perf-mark-sessions-listed-inside-session-list
#   (Plan B).
# 2026-09-16 (t5c): +2 for decide-permission-passes-powershell-flag + its
#   -shell-label twin.
# 2026-09-16 (t5c): +3 for section-label-canonical-classes + its -ts twin +
#   section-label-no-h4.
# 2026-09-16 (t5c): +3 for tooltip-wraps-forwarding-element + tooltip-title-is-not-data +
#   tooltip-key-on-wrapper-not-child.
# 2026-09-16 (t5c): +3 for type-scale-named-tokens-declared + no-arbitrary-text-size +
#   its -ts twin.
# 2026-09-16 (t5c): +2 for app-no-switch-view-broadcast + app-no-switch-view-receiver.
# 2026-10-01: +1 for app-transcript-listeners-batched (one-core R4-3 review).
# 2026-09-16 (t6a): +2 for private-continuation-dir-single-owner + its -devtools twin
#   (accepted-history-privacy.test.ts).
# 2026-09-16 (t6a): +2 for no-unstepped-infinite-animation (its fixture fires both
#   branches — inline style and Tailwind arbitrary value) (animation-frame-budget.test.ts).
# 2026-09-16 (t6a): +2 for arcade-no-forbidden-attention-apis + its -ts twin
#   (arcade-authority.test.ts).
# 2026-09-16 (t6a): +1 for chatview-passes-provider-to-attentionbanner
#   (attention-banner.test.tsx).
# 2026-09-16 (t6a): +1 for buddy-window-move-only-in-place (buddy-caption-channel.test.ts).
# 2026-09-16 (t6a): +1 for buddy-show-consults-refusal-gate (buddy-consent-gate.test.ts).
# 2026-09-16 (t6a): +1 for no-hand-rolled-callout-tint (callout-authority.test.tsx).
# 2026-09-16 (review of batch C, fix 4): +6 for the three tooltip rules
#   (tooltip-wraps-forwarding-element, tooltip-title-is-not-data,
#   tooltip-key-on-wrapper-not-child) each gaining a ternary-wrapped AND an
#   `&&`-wrapped violation fixture line (+2 each) — the rules now also match
#   an offending child hidden behind `{cond ? <X/> : <Y/>}` / `{cond && <X/>}`,
#   which the retired test's textual scan covered but the first-draft rules
#   missed (they only checked a direct jsx_self_closing_element/jsx_element
#   child).
# 2026-09-16 (review of t6a, I1): +4 — private-continuation-dir-single-owner now matches
#   any token spelling the name (its fixture gains a comment line, +1), new -tsx twin (+1),
#   new -present owner branch (+1), -devtools matches any token spelling userData (its
#   fixture gains a destructured name, +1).
# 2026-09-16 (review of t6a, I2): +2 — no-unstepped-infinite-animation's fixture gains a
#   string holding an exempt bracket beside an unstepped one, and a bracket split by ${}.
# 2026-09-16 (review of t6a, I5 animation-css-budget.test.ts): +10 for
#   braille-spinner-interval-driven (2), theme-effects-draws-from-interval (2),
#   mascot-rig-raf-only-for-drag (2), mascot-rig-pauses-when-hidden (1),
#   setting-row-base-is-stepped-hover (1), session-strip-menu-rows-stepped-hover (1),
#   session-strip-no-transition-all (1).
# 2026-09-16 (review of t6a, I5 animation-frame-budget.test.ts): +43 for 22 rules —
#   session-strip-label-window-from-stylesheet (2)
#   session-strip-dot-flows-never-touches (2)
#   session-strip-no-select-on-scaffold (1)
#   index-no-arrival-scaffold (2)
#   chatview-arrival-only-on-incoming (1)
#   session-strip-twin-is-the-real-pill (5)
#   session-strip-twin-follows-cursor (2)
#   session-strip-peek-survives-press-and-drag (2)
#   session-strip-drag-state-keyed-by-id (2)
#   session-strip-held-pill-keeps-name (2)
#   session-strip-packs-real-room (3)
#   session-strip-tear-off-vertical-only (2)
#   session-strip-pill-is-dot-and-name (2)
#   session-strip-name-laid-out-once (2)
#   session-strip-no-hand-written-curve (1)
#   session-strip-drag-visuals-are-state (2)
#   session-strip-drop-never-glides-dot (2)
#   session-strip-peek-waits-for-dwell (1)
#   session-strip-hover-handlers-unconditional (1)
#   session-strip-label-via-pill-label-style (3)
#   pill-label-reveals-with-motion-tokens (1)
#   voice-button-level-ring-stepped (2)
# 2026-09-16 (review of t6a, I3 + I5 arcade-authority.test.ts): +18 —
#   arcade-no-forbidden-attention-apis fixture now fires on 5 reference shapes (+4),
#   its -ts twin on 2 (+1); new arcade-state-play-only-in-own-board (1) + -ts (1),
#   arcade-shared-state-no-connect4-vocabulary (2), arcade-shared-state-has-seat-vocabulary (1),
#   arcade-challenge-game-in-presence-hook (1), -in-reducer (1), -in-lobby (1),
#   -not-hardcoded (1), chatview-yields-keys-to-game-board (1),
#   arcade-handlers-no-ranking-or-formatting (2), arcade-stop-play-keyed-on-open-game (1).
# 2026-09-16 (review of t6a, I4): +2 — chatview-passes-provider-to-attentionbanner's
#   fixture gains the open/close form, and a second fixture fires its whole-file
#   "no banner rendered" branch.
# 2026-09-16 (review of t6a, I5 buddy-consent-gate.test.ts): +4 for
#   buddy-show-refuses-before-creating, buddy-drag-reads-cached-helper-status,
#   buddy-work-area-only-where-needed, buddy-work-area-reresolved-on-display-change.
# 2026-09-16 (review of t6a, I6): +2 — no-hand-rolled-callout-tint's fixture gains a
#   tint and border split across one className attribute, and across one mergeClasses call.
# 2026-09-16 (review of t5c batch C, round 2): +3 for the three tooltip rules
#   (tooltip-wraps-forwarding-element, tooltip-title-is-not-data,
#   tooltip-key-on-wrapper-not-child) each gaining a ONE-extra-layer-of-parens
#   fixture line — `{cond ? (\n<X/>\n) : null}` / `{cond && (\n<X/>\n)}` — the
#   retired test's textual scan was indifferent to parens too, and the round-1
#   ternary/`&&` fix only matched the tag directly, not through a paren wrapper.
# 2026-09-16 (review of t6a, fix round 2, item 1): +2 — no-hand-rolled-callout-tint
#   gains a third branch: a tint in className paired with `border` in a DIFFERENT
#   attribute of the same JSX tag (e.g. style={{ border: '...' }}), the shape the
#   retired ±150-char window caught that round 1's className/mergeClasses-only
#   branches did not. Fixture +2 (open tag + self-closing tag).
# 2026-09-16 (review of t6a, fix round 2, item 2): +1 — mascot-rig-raf-only-for-drag's
#   function-field check drops its `^` anchor so `window.requestAnimationFrame(x)`
#   is caught (the retired regex found the call as a substring, indifferent to what
#   preceded it); the "at least one rafTick call" presence branch now also accepts
#   the window-prefixed form. Fixture +1.
# 2026-09-16 (review of t6a, fix round 2, item 6): +2 —
#   arcade-challenge-game-not-hardcoded and arcade-stop-play-keyed-on-open-game
#   now also match member-form calls (`api.lobbyChallenge(...)`,
#   `React.useEffect(...)`), which `.includes()`-based reads never cared about.
#   Fixture +1 each.
# 2026-09-16 (u1, chatgpt-oauth.test.ts, now chatgpt-token-and-limit-parsing.test.ts): +3 for limit-sentence-uses-shared-time-format (1)
#   and status-bar-uses-shared-format-time12 (2 — its fixture lacks the import AND
#   keeps a local formatTime12).
# 2026-09-16 (u1, close-prompt-meta-unreadable.test.tsx): +5 for
#   get-meta-marks-failed-read-unreadable (2 — blank answers, and a -missing file with
#   no handler) + its -remote twin (3 — no unreadable key, a "fall through to empty"
#   string, and a -missing file with no case).
# 2026-09-16 (u1, dev-load-recovery.test.tsx): +2 for main-uses-shared-mount-probe
#   (an inlined same-name copy with no import; an inline-string call with the import kept).
# 2026-09-16 (u2, dialog-shell.test.tsx): +3 for no-hand-rolled-dialog-shell (2 — an
#   open and a self-closing OverlayPanel tag) and its -exemption-still-applies twin (1).
# 2026-09-16 (u2, explainer-shell.test.tsx): +4 for settings-explainer-no-chrome-props
#   (2 — self-closing with title, open tag with onBack), explainer-hosts-pass-onback-showinfo
#   (1) and its -lifted twin (1).
# 2026-09-16 (u2, filter-chip.test.tsx): +5 for no-local-filter-chip-recipe (2 — the
#   active recipe in a string, the base recipe in a template) and its -command-drawer
#   twin (3 — the Favorites recipe and ml-auto, plus a file with no FilterChip tag).
# 2026-09-16 (u2, filter-menu-chip.test.tsx): +9 for resume-browser-uses-shared-filter-chips
#   (3 — one fixture each for missing primitives, Tags labelled before Projects, and
#   Projects labelled twice) and resume-browser-no-local-filter-chip-parts (6 — a local
#   FilterPill, a glyph in JSX text, a glyph in a string, the hand-made check box, a
#   ', ' join and a "Projects (N)" template).
# 2026-09-16 (review of u1, fix round 1, item 1): +5 for the new rule
#   chatgpt-types-no-locale-formatter — the shapes the oxlint no-restricted-properties
#   ban misses: an indirect string key, a Reflect.get lookup, a bare-call import,
#   and an aliased import specifier's original name (2 fixture matches on one line
#   pair, 1 each on the other three).
# 2026-09-16 (review of u2, fix 4): +6 for resume-browser-uses-shared-filter-chips —
#   its single "-absent" fixture (which tripped all six presence branches at once)
#   is split into six, one per presence branch (+5), and a "Tags labelled twice"
#   fixture joins the Projects one (+1).
# 2026-09-16 (u3, folders-service.test.ts): +2 for no-folders-json-outside-service (1)
#   and folders-service-called-by-both-transports (1 — a transport calling four of five).
# 2026-09-16 (u3, primitive-adoption.test.ts): +7 for no-hand-rolled-toast (2 — a JSX
#   attribute and a markup template), its -ts twin (1), no-literal-black-white-wash (2 — a
#   className and a template beside a substitution), its -ts twin (1) and
#   toast-auto-dismiss-owned-by-primitive (1).
# 2026-09-16 (u3, project-view-files-tab-stays-mounted.test.tsx): +4 for
#   filestab-mounted-with-hidden-prop (the conditional mount, its tag lacking `hidden`, an
#   open/close tag with the wrong `hidden`, and a file with no FilesTab at all).
# 2026-09-16 (u4, read-pdf.test.ts): +3 for pdfjs-asset-dirs-no-path-sep (path.sep in the
#   function, a comment between it and DEFAULT_PDF_PAGES, and a file with the function renamed).
# 2026-09-16 (u4, remote-appearance-relay.test.ts): +2 for appearance-broadcast-relays-to-remote
#   (a window relay that never tells phones, and a file with no onAppearanceBroadcast callback).
# 2026-09-16 (u4, remote-file-download.test.ts): +5 for download-route-before-static (a static
#   call before the route (1); a server callback with no route — the callback and both
#   fallbacks (3); a file with no http.createServer((req, res) => …) call (1)).
# 2026-09-16 (u5, remote-host-admin-desktop-only.test.ts): +10 for remote-admin-case-refuses
#   (a performed rename arm, the address check in a comment and the disconnect call (3);
#   one file per missing channel case (5)) and unpair-button-disabled-on-remote (the
#   button without disabled={hostOnly}, and a row description without the hint (2)).
# 2026-09-16 (u5, fix to remote-admin-case-refuses): +1 for its new
#   whole-file backstop (a retired spelling inside a `new` expression, a kind the innermost
#   branch does not list).
# 2026-09-16 (u5, remote-rate-limit.test.ts): +8 for no-ip-keyed-failure-bucket (a get call, a
#   comment, a this.…Attempts set call and an untyped method definition (4); an interface
#   signature caught only by the whole-file backstop (1)) and remote-burst-slows-not-refuses
#   (one file per presence branch: no threshold constant, a refusal instead of the slow
#   start, a slow start never awaited (3)).
# 2026-09-16 (u6, run-over-card.test.tsx): +6 (first written "+5"; corrected in the
#   review of u6 — the parts below add up to 6) for arcade-end-run-keeps-playing (a
#   setPlaying(false) call and the same text in a comment inside endRun (2); the text where
#   only the whole-declaration backstop sees it (1); a shell with no onExit prop (1)) and
#   solo-game-uses-run-over-card (a game that never renders the card, and one whose card
#   has no retryKeyHint (2)).
# 2026-09-16 (review of u6, fix 2): -1 — arcade-end-run-keeps-playing's
#   whole-declaration backstop branch is gone, and its malformed-TS fixture with
#   it: only unparseable code could reach it, so it guarded nothing real.
# 2026-09-16 (review of u3, fix 6): +7 — no-hand-rolled-toast's kind list gains
#   parameters, destructure defaults, class fields and (tsx) jsx_element; its fixture
#   fires on a parameter default, a destructure default, a class field and JSX text
#   split by an expression (4), the -ts twin's on the first three (3).
# 2026-09-16 (review of u4, fix 8): count unchanged — download-route-before-static's
#   presence check is now one whole-file branch ("no server call holds all three"),
#   so the -missing fixture's first finding moved from the server call to the file.
# 2026-09-16 (review of u5, fix 10): +1 — remote-admin-case-refuses now skips comments
#   between an empty fall-through label and the next case; its fixture gains an
#   empty label, a comment, then a PERFORMING case (the label still fires).
# 2026-09-16 (u7, runtime-default.test.tsx): +16 — runtime-default-key-single-owner (a
#   string, a template piece and a regex naming the key in a .ts file (3)), its -tsx twin
#   (an attribute string, a JSX attribute name and JSX text (3)), its -present branch (an
#   owner naming the key only in a comment (1)), and new-session-forms-use-default-runtime
#   (a literal seed; a literal reset after a close, which is also a second literal; no
#   lazy seed; a second literal outside any close's block; no close; no reset after the
#   close; the welcome form's literal reset in a nested callback; the welcome form with no
#   reset after a close statement; its second literal (9)).
# 2026-09-16 (u7, session-drag-model.test.ts): +8 for preload-no-drag-model-decision (a
#   preload naming the model in a string and a comment, importing and naming the decision,
#   and starting a drag via startDrag and dragHandoff (6); one with no platformFacts object,
#   one whose platformFacts lost its wayland fact (2)).
# 2026-09-16 (u7, session-drawer-skips-parent-rerenders.test.tsx): +5 for
#   artifact-provider-value-memoized (an inline value object, a self-closing provider
#   handed another value, a useMemo whose deps miss artifactState (3); an App with no
#   provider tag, one whose value is not a useMemo (2)).
# 2026-09-23 (perf, artifact-store-selectors.test.tsx): artifact-provider-value-memoized
#   REPLACED by artifact-provider-stable-store — App now hands the provider a store made
#   once, not a memoised value. Count unaffected, still 5: an inline value object, a
#   self-closing provider handed another store, the right store with a value prop beside
#   it (3); an App with no provider tag, one that builds the store per render (2).
# 2026-09-16 (u7, session-meta-unreadable.test.tsx): +3 for note-editor-guarded-on-unreadable
#   (an unguarded preview note editor, one "guarded" only by a message mention (2); a drawer
#   with no previewMeta.saveNote editor (1)).
# 2026-09-16 (u8, setting-row-authority.test.tsx): +15 for no-hand-rolled-setting-row (a
#   retired recipe in a className string, a template piece, JSX text and a regex (4)),
#   no-hand-rolled-setting-row-toggle (a bare self-closing Toggle, an open/close UiToggle, a
#   Toggle after a closed sibling and after a closed cousin inside control={…}, a markup
#   string, type arguments and a `<` comparison (7)) and no-button-styled-as-field (an open
#   and a self-closing <button> with the field surface, a markup string, a split template (4)).
# 2026-09-16 (u8, shell-session.test.ts): +8 for run-in-terminal-entry-points-validate (1),
#   its -remote twin (1), run-in-terminal-chunked-write (1),
#   remote-session-create-refuses-shell-provider (1) — each a file whose required call or
#   check is wrong and named only in a comment/string — and pty-worker-passthrough-single-write
#   (a return before the write, a chunked write, a write after a nested return, and a file with
#   no passthrough branch (4)).
# 2026-09-16 (u8, shell-session-renderer.test.ts): +19 — one fixture file per presence
#   branch for shell-session-view-forced (7), shell-session-no-claude-ui (4),
#   shell-session-view-toggle-hidden (1) and runtime-union-has-no-shell (1);
#   shell-session-permission-cycle-guarded (a guard after the raw write, and a file with no
#   const cyclePermission (2)); session-strip-runtime-never-shell (an untyped runtime state,
#   and the banned call spelled as a call, a comment and a string (4)).
# 2026-09-16 (u8, sound-preview.test.ts): +1 for select-preset-calls-playpreview (a select
#   handler whose audition is separated from the save by a comment, the right sequence quoted
#   only in a comment).
# 2026-09-16 (u9, specialist-work-ledger.test.ts): +2 for ledger-single-mutatejson-call
#   (a second direct call in another method (1); a ledger with no call at all (1)).
# 2026-09-16 (u9, status-strip-authority.test.tsx): +8 for no-hardcoded-error-fallback (a
#   variable fallback, a template piece, JSX text (3)), no-centred-status-paragraph (a JSX
#   attribute, a markup string with the colour first (2)), danger-zone-has-danger-callout (a
#   warn callout with the danger tag only in a string (1)) and danger-zone-no-fixed-status-red
#   (a className, a template piece (2)).
# 2026-09-16 (u9, tag-list-host.test.ts): +5 for tags-list-no-empty-fallback (a `return []`
#   beside the delegation (1); a handler that never delegates (1)) and its -remote twin (a
#   `.catch(() => [])` and a `: [];` beside the delegation (2); a case that never
#   delegates (1)).
# 2026-09-16 (review of u8, fix 1): +1 for shell-session-permission-cycle-guarded's
#   branch (c) — a first cyclePermission holding neither the raw Shift+Tab write (moved
#   to a helper declared after it) nor the shell guard.
# 2026-09-16 (u10, tag-picker-unreadable.test.tsx): +5 for tag-empty-state-guarded-on-error
#   (no check, a check after the empty state, a check only in a string, an unrelated earlier
#   read (4); a file with no "No tags yet" empty state (1)).
# 2026-09-16 (u10, theme-protocol-cors.test.ts): +4 for main-web-security-never-disabled
#   (an object property, a type member, a string piece, a regex body).
# 2026-09-16 (u10, unselectable-chrome.test.ts): +12 — one file each for
#   chrome-root-select-none-{status-bar,header-bar,input-bar,quick-chips,thinking-line,
#   empty-chat-hint,tool-card} (7) and for each of chrome-root-select-none-app's two texts (2);
#   file-name-button-select-text (a button not opted in, a third button, a file with one (3)).
# 2026-09-16 (u11, voice-input-in-the-chat-box.test.ts): +4 — voice-mic-gate-uses-workbench-document (a gate
#   naming no predicate (1); the dev-only predicate as a property and as a string (2)) and
#   workbench-document-checks-vite-workbench (a predicate checking only DEV (1)).
# 2026-09-16 (u11, voice-assets.test.ts): +4 for voice-assets-runs-no-other-program (the
#   child_process import (1); an execFileSync call and a spawnSync( comment (2); an unpacker
#   named in a string (1)).
# 2026-09-16 (u11, voice-rehear.test.ts): +3 for voice-worker-uses-shared-sentence-split (a
#   worker importing something else from the shared file (1); a local `=== '!'` comparison
#   and the same text in a comment (2)).
# 2026-09-16 (review of u10, fix 1): +4 — tag-empty-state-guarded-on-error now counts a
#   registry.error read only in a guard position; its fixture gains an unrelated earlier
#   title={registry.error}, the error check dropped from the condition, the condition
#   replaced with `false`, and a sibling-only guard beside an unconditional empty state (4).
# 2026-09-16 (review of u10, fix 3): +2 — main-web-security-never-disabled scans every
#   non-test .ts under src/main/ (was main.ts only) and fires on a quoted or computed key;
#   its fixture gains `'webSecurity': false` and `["webSecurity"]: false` (2).
# 2026-09-16 (review of u10, fix 4 — carried from the u8 re-review): +1 —
#   shell-session-permission-cycle-guarded's branch (c) no longer fires when the guard
#   moved WITH the write into a later helper; a new fixture moves both but puts the guard
#   after the write (fires, 1), and a silent fixture moves both guard-first (0 — the
#   exact count pins its silence).
# 2026-09-16 (review of u11, fix 1): +2 — voice-assets-runs-no-other-program lists named
#   function and generator EXPRESSIONS as text nodes; its fixture gains one of each (2).
# 2026-09-16 (review of u11, fix 2): +2 — voice-mic-gate-uses-workbench-document counts a
#   `#private` class member as a code leaf; its dev-only fixture gains one declared and read (2).
# 2026-09-16 (review of u11, fix 3): +1 — workbench-document-checks-vite-workbench requires a
#   top-level `export function isWorkbenchDocument`; a new fixture hides the check in a same-name
#   function nested inside another export (1).
# 2026-09-16: +3 for no-background-throttling-off (bare, no-space and quoted-key spellings).
# 2026-09-17 (Plan B merge of origin/master): master's no-background-throttling-off (+3 above)
#   joins this branch's 401 — 401 + 3 = 404.
# 2026-09-17 (Plan B merge port): +9 for master's five new hot-path cases, ported from the
#   retired tests/main-hot-path-no-sync-fs.test.ts — no-sync-fs-in-accepted-history-publish,
#   no-sync-fs-in-native-home-async-reads, session-store-async-reads-stay-async,
#   native-host-history-reads-stay-async, no-sync-fs-in-per-session-polls,
#   no-sync-fs-in-transcript-global-poll, native-session-list-uses-async-form,
#   no-sync-fs-in-glob-walk, read-tool-no-blocking-read (one fixture match each). Edit/Write/
#   file-fingerprint joined no-sync-fs-whole-file (+0). The sync-fs family also dropped its
#   `constraints:` (a non-Sync fs call ahead of a Sync one silenced the whole rule) — +0.
# 2026-09-18: +2 for test-name-describes-behaviour (+ its tsx twin), Plan C.
# 2026-09-18: +2 for app-chatview-props-are-stable (an inline arrow on a self-closing
#   <ChatView>, a function expression on an opening one).
# 2026-09-18: +2 for chrome-control-no-glyph-nudge-hover (a className string, a template branch).
# 2026-09-18 (render-cost consolidation): +1 for filestab-memoized (FilesTab exported as a
#   plain function) and +3 for filestab-no-artifact-context (useArtifact(),
#   useArtifactOptional() and useContext(ArtifactContext), one fixture line each) — 423 (419 on master + these 4).
# 2026-09-23 (perf, many tabs): +1 — no-sync-fs-whole-file gains conversations/reconciler.ts
#   and a second pattern for the `fs.xSync.native(...)` shape; its new reconciler fixture fires once.
# 2026-09-23 (perf, main-process guard): -17 — the fourteen per-file "no sync fs in the main
#   process" rules (no-sync-fs-*, *-stays-async, read-tool-no-blocking-read,
#   native-session-list-uses-async-form, …) and their 17 fixture matches are RETIRED in favour of
#   ONE class-wide ratchet: youcoded/desktop/tests/main-blocking-calls.test.ts (every blocking call
#   in src/main is on a reviewed allowlist; its PROTECTED table carries every retired rule's ban
#   and "must still exist" check). 424 - 17 = 407.
# 2026-09-23 (plan-approval review): +1 — main-auto-approve-through-should-auto-approve's
#   fixture fires once. 407 + 1 = 408.
# 2026-09-24 (startup prompts, second review F2/F4): +4 — app-prompt-show-starts-only-on-ready
#   fires twice on its unguarded fixture (the call, and the missing guarded call) and once on
#   its "-missing" fixture; app-composer-disabled-through-helper's fixture fires once. 408 + 4 = 412.
# 2026-09-24 (startup prompts, dev-instance finding): +2 — app-existing-sessions-started-through-helper's
#   fixture fires twice (the map form and the loop form). 412 + 2 = 414.
# 2026-09-26 (UI fix batch 2): +1 for no-hand-rolled-callout-tint — a hand-rolled notice
#   WITH buttons, which the superseded "a notice with a button is a K5 strip" rule excused.
# 2026-09-30 (one-core R3-1): -3 — tags-list-no-empty-fallback-remote retired (its `case` moved into the
#   channel table; the main rule now guards the one shared entry). Its two fixtures fired 2 + 1 = 3. 414 - 3 = 411.
# 2026-09-30 (one-core R3-4): -3 — get-meta-marks-failed-read-unreadable-remote retired (its `case` moved into
#   the channel table; the main rule now guards the one shared session:get-meta entry). Its fixtures fired 2 + 1 = 3.
#   The session:create shell-refusal rule keeps one fixture finding. 411 - 3 = 408.
# 2026-09-30 (one-core R3-6): -1 — run-in-terminal-entry-points-validate-remote retired (its `case` moved into
#   the channel table; the main rule now guards the one shared engine:run-in-terminal entry). Its fixture fired 1.
#   408 - 1 = 407.
# 2026-10-01 (one-core R3-8): +3 — remote-admin-case-refuses retargeted at the channel-table entries in
#   main/ipc/remote-admin.ts (its fixtures now fire 9: one per missing entry, the performed rename and the
#   desktop-only get-config share one fixture, plus the disconnect-client entry and the lost refusal constant); the
#   retired address-check and disconnect-handler bans moved to the new remote-server-no-address-check-or-disconnect
#   (4 findings: the comment, the call and the `case` in one fixture, the `new` backstop in another). The old rule's
#   fixtures fired 10. The appearance-broadcast and buddy-show rules were retargeted at their table entries with
#   fixtures of the same count. 407 - 10 + 9 + 4 = 410.
# 2026-10-01 (one-core R5-1): +1 — no-paired-session-send-and-broadcast (its fixture fires once; its -ok twin is clean).
#   411 + 1 = 412.
# Merge of master (2026-10-13): the branch's +1 above on master's 412. 412 + 1 = 413.
# 2026-10-22 phone speed: +2 — codemirror-only-in-lazy-editor and its -tsx twin (each fixture fires once). 413 + 2 = 415.
# 2026-11-10 (card #15(g), Destin approved): +9 — voice-assets-runs-no-other-program widened to
#   execSync, fork, require()/import() and the node: spelling (its fixture gains nine lines). 415 + 9 = 424.
EXPECTED_VIOLATIONS=424

# WHY a retry: the scanner (often run through npx) now and then prints NOTHING on a
# busy machine. An empty answer used to be read as "no findings", which reported every
# rule as broken (or the source as clean) when the scanner had simply not run. A real
# answer is always a JSON list, so anything else is retried, then reported as a
# scanner failure rather than as a verdict about the code.
scan_json() {
    local out try
    for try in 1 2 3; do
        out="$("${AG[@]}" scan -c "$HERE/sgconfig.yml" --json "$@" 2>/dev/null)"
        if [[ "${out:0:1}" == "[" ]]; then printf '%s' "$out"; return 0; fi
        sleep 2
    done
    echo "  SCANNER FAILED — ast-grep gave no answer three times running; this is the tool, not the code." >&2
    return 1
}

count_findings() {
    # --json emits an array of matches; jq counts them. Fall back to grep if jq is absent.
    local out
    out="$(scan_json "$@")" || { echo "ERR"; return; }
    if command -v jq >/dev/null 2>&1; then
        printf '%s' "$out" | jq 'length' 2>/dev/null || echo "ERR"
    else
        printf '%s' "$out" | grep -c '"ruleId"' || echo 0
    fi
}

fail=0

# WHY a generator drift check (review round 2, 2026-09-16): a rule file built by
# a generator (scripts/ast-grep/generators/*.py — currently
# no-unstepped-infinite-animation, whose regexes are generated because ast-grep's
# Rust regex has no lookaround) can be hand-edited, or its generator edited
# without re-running it, and the two silently disagree from then on. Each
# generator supports `--check`: compares its own output to the committed YAML,
# prints and fails instead of writing. python3 is a soft dependency — skipped
# (not failed) when absent, same as the jq fallback above.
echo "== generated rules (drift check) =="
if command -v python3 >/dev/null 2>&1; then
    for gen in "$HERE"/generators/*.py; do
        [[ -e "$gen" ]] || continue
        if ! python3 "$gen" --check; then
            fail=1
        fi
    done
else
    echo "  SKIP — python3 not found; generated rules were not checked for drift"
fi

# WHY a dead-path check (review of u2, 2026-09-16): a rule scoped to one named
# file (`files: - "**/src/main/main.ts"`) matches NOTHING once that file is
# renamed or deleted — the real-source scan below then reports OK while the
# rule guards nothing. The retired text-reading tests threw on a missing file;
# this restores that for every rule at once. A "concrete" glob is one whose only
# wildcard is the leading `**/`; each must match at least one existing file under
# SCAN_DIRS. Fixture globs are skipped (the fixture pass covers those), and so is
# any glob with a wildcard past the leading `**/` (it names a family, not a file).
# Handles `files:` written as a block list (`  - "a"`) or a flow list (`["a", "b"]`).
# python3 is a soft dependency, as for the drift check above.
echo "== rule paths (every named file must exist) =="
if command -v python3 >/dev/null 2>&1; then
    if ! python3 - "$HERE/rules" "${SCAN_DIRS[@]}" <<'PY'
import os, re, sys
rules_dir, scan_dirs = sys.argv[1], sys.argv[2:]

def files_globs(text):
    # The `files:` value: either `files: [..]` on one line, or the `- item` lines under it.
    m = re.search(r'^files:[ \t]*\[(.*?)\]', text, re.M | re.S)
    if m:
        items = m.group(1).split(',')
    else:
        # WHY line by line (review of u2, 2026-09-16): the old one-regex block match
        # ended at the first line that was not `- item`, so a `# comment` line inside
        # the list silently dropped every path after it from this check. Walk the
        # lines under `files:` instead — list items are kept, comment and blank lines
        # skipped — and stop at the next top-level key (any other non-indented line).
        items = []
        m = re.search(r'^files:[ \t]*(?:#.*)?$', text, re.M)
        for line in (text[m.end():].split('\n')[1:] if m else []):
            if re.match(r'^[ \t]*(#.*)?$', line):
                continue
            item = re.match(r'^[ \t]*-[ \t]*(.*)$', line)
            if not item:
                break
            items.append(item.group(1))
    return [i.split(' #')[0].strip().strip('"\'') for i in items if i.strip()]

existing = []
for d in scan_dirs:
    for root, _, names in os.walk(d):
        existing += [os.path.join(root, n).replace(os.sep, '/') for n in names]

dead = 0
for name in sorted(os.listdir(rules_dir)):
    if not name.endswith('.yml'):
        continue
    text = open(os.path.join(rules_dir, name), encoding='utf-8').read()
    rule_id = re.search(r'^id:\s*(\S+)', text, re.M).group(1)
    for glob in files_globs(text):
        rest = glob[3:] if glob.startswith('**/') else glob
        if re.search(r'[*?\[{]', rest) or rest.startswith('fixtures/') or '/fixtures/' in rest:
            continue
        if not any(p.endswith('/' + rest) for p in existing):
            print(f'  FAIL — rule {rule_id}: files: glob "{glob}" matches no file (renamed or deleted?)')
            dead += 1
if dead:
    print('         The rule now guards nothing there. Point the glob at the file\'s new path,')
    print('         or drop the rule if the thing it guarded is gone on purpose.')
    sys.exit(1)
print('  OK — every concrete files: path in rules/ names an existing file')
PY
    then
        fail=1
    fi
else
    echo "  SKIP — python3 not found; rule paths were not checked"
fi

# WHY an exemption-table check (review of u8 and u9, 2026-09-16; NOT_CALLOUTS added in the
# review of u10): a few kept tests
# hold an exact per-file count for a short list of files (a count is not something a
# rule can express), and the matching rule skips those same files under `ignores:`.
# The two lists live in different repos. A file added to the rule's list but not the
# test's is silently unguarded — neither side notices. So each pairing below must
# agree: the rule's `# exemption-table: NAME` block of `ignores:` entries, compared by
# file name, equals the keys of `const NAME` in the test. A test key the rule never
# scans at all (not matched by its `files:`, e.g. App.tsx for the toggle rule) also
# counts as agreeing. One generic helper; add a pairing with one line.
#   pairing = rule file | test file (under tests/) | table name
# Format both sides must keep (the parser is line-based, not a YAML/TS parser):
#   - rule: the block starts at a `# exemption-table: NAME` comment inside
#     `ignores:` and ENDS at the next comment line (or the end of the list) —
#     put the block last, or close it with a comment, or the entries after it
#     are read as exemptions too;
#   - test: `const NAME … = {` ends its line (CRLF is fine), its keys are
#     single-quoted at one indentation, and the table closes with a line
#     starting `};`.
EXEMPTION_TABLES=(
    "no-hand-rolled-setting-row-toggle.yml|setting-row-authority.test.tsx|TOGGLES_OUTSIDE_A_ROW"
    "no-hardcoded-error-fallback.yml|status-strip-authority.test.tsx|HARDCODED_ERROR_FALLBACK"
)
echo "== exemption tables (a test's counted files = its rule's ignores:) =="
if ! command -v python3 >/dev/null 2>&1; then
    echo "  SKIP — python3 not found; exemption tables were not compared"
elif [[ ! -d "$TESTS_DIR" ]]; then
    echo "  SKIP — no tests/ beside $SOURCE_DIR; exemption tables were not compared"
else
    if ! python3 - "$HERE/rules" "$TESTS_DIR" "$SOURCE_DIR" "${EXEMPTION_TABLES[@]}" <<'PY'
import fnmatch, os, re, sys
rules_dir, tests_dir, source_dir, pairings = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]

def yaml_list(text, key):
    # (item, comment lines directly above it) for each `- item` under a top-level `key:`.
    out, comments = [], []
    m = re.search(r'^' + key + r':[ \t]*(?:#.*)?$', text, re.M)
    for line in (text[m.end():].split('\n')[1:] if m else []):
        if re.match(r'^[ \t]*$', line):
            continue
        c = re.match(r'^[ \t]*#(.*)$', line)
        if c:
            comments.append(c.group(1).strip())
            continue
        item = re.match(r'^[ \t]*-[ \t]*(.*)$', line)
        if not item:
            break
        out.append((item.group(1).split(' #')[0].strip().strip('"\''), comments))
        comments = []
    return out

def exemption_block(text, table):
    # Entries from the `# exemption-table: TABLE` comment up to the next comment.
    names, inside = [], False
    for glob, comments in yaml_list(text, 'ignores'):
        if comments:
            inside = any(re.match(r'exemption-table:\s*' + re.escape(table) + r'\b', c) for c in comments)
        if inside:
            names.append(glob.rsplit('/', 1)[-1])
    return names

def table_keys(src, table):
    # Top-level `'X.tsx':` keys of `const TABLE ... = {` up to its closing `};`.
    # WHY `[ \t]*\r?\n` (re-review of u8, 2026-09-16): open() already turns CRLF
    # into LF, but the table must not vanish for a file read some other way, or
    # for trailing spaces after the brace.
    m = re.search(r'const ' + re.escape(table) + r'\b[^=]*=\s*\{[ \t]*\r?\n', src)
    if not m:
        return None
    end = re.compile(r'^[ \t]*\};', re.M).search(src, m.end())
    body = src[m.end():end.start() if end else len(src)]
    first = re.search(r"^([ \t]*)'", body, re.M)
    if not first:
        return []
    return re.findall(r"^" + first.group(1) + r"'([^']+)'\s*:", body, re.M)

def scanned(path, text):
    # Does the rule scan this file at all? (`*` crosses `/`, as in ast-grep.)
    hit = lambda key: any(fnmatch.fnmatchcase(path, g) for g, _ in yaml_list(text, key))
    return hit('files') and not hit('ignores')

source_files = []
for root, _, names in os.walk(source_dir):
    source_files += [os.path.join(root, n).replace(os.sep, '/') for n in names]

bad = 0
for pairing in pairings:
    rule_file, test_file, table = pairing.split('|')
    text = open(os.path.join(rules_dir, rule_file), encoding='utf-8').read()
    src = open(os.path.join(tests_dir, test_file), encoding='utf-8').read()
    rule_names = exemption_block(text, table)
    test_names = table_keys(src, table)
    where = f'{rule_file} vs {test_file} {table}'
    if not rule_names:
        print(f'  FAIL — {where}: the rule has no "# exemption-table: {table}" block under ignores:')
        bad += 1
        continue
    if test_names is None:
        print(f'  FAIL — {where}: the test has no `const {table} = {{` table')
        bad += 1
        continue
    for name in sorted(set(rule_names) - set(test_names)):
        print(f'  FAIL — {where}: {name} is in the rule\'s ignores: but not the test\'s table — '
              'nothing counts it now. Remove it from the rule, or add it to the table.')
        bad += 1
    for name in sorted(set(test_names) - set(rule_names)):
        if any(p.endswith('/' + name) and scanned(p, text) for p in source_files):
            print(f'  FAIL — {where}: {name} is in the test\'s table but the rule still scans it — '
                  'add it to the rule\'s exemption-table block, or drop it from the table.')
            bad += 1
if bad:
    sys.exit(1)
print(f'  OK — {len(pairings)} exemption table(s) match their rules\' ignores:')
PY
    then
        fail=1
    fi
fi

# WHY a per-rule check and not just the total (2026-09-10): the count alone
# cannot tell "every rule fired" from "the right NUMBER of findings appeared".
# A rule added with no fixture — or one whose `files:` globs exclude the fixture
# directory, which is easy to miss because rules are path-scoped and fixtures are
# not — contributes zero findings, the total still matches, and the scan reports
# OK. That is a rule guarding nothing, passing the check written to prevent
# exactly that. Measured the day this was added: a new rule sailed through.
rule_ids() { rg --no-filename -o '^id: \S+' "$HERE"/rules/*.yml | sed 's/^id: //' | sort -u; }
firing_ids() {
    scan_json "$HERE/fixtures" \
        | { command -v jq >/dev/null 2>&1 && jq -r '.[].ruleId' || grep -o '"ruleId":"[^"]*"' | cut -d'"' -f4; } \
        | sort -u
}

echo "== fixtures (every rule must fire) =="
got="$(count_findings "$HERE/fixtures")"
if [[ "$got" == "$EXPECTED_VIOLATIONS" ]]; then
    echo "  OK — $got/$EXPECTED_VIOLATIONS rules fired on the violation fixtures"
    firing="$(firing_ids)"
    silent="$(comm -23 <(rule_ids) <(printf '%s\n' "$firing"))"
    if [[ -z "$firing" ]]; then
        # The count above succeeded and this second scan did not: the scanner failed.
        echo "  FAIL — could not list which rules fired (scanner gave no answer). Run the check again."
        fail=1
    elif [[ -n "$silent" ]]; then
        echo "  FAIL — these rules fired on NO fixture, so they guard nothing:"
        echo "$silent" | sed 's/^/         /'
        echo "         Add a violation fixture, and name its path in the rule's files: globs."
        fail=1
    fi
else
    echo "  FAIL — expected $EXPECTED_VIOLATIONS findings, got $got"
    echo "         A rule stopped matching. Run for detail:"
    echo "         ${AG[*]} scan -c $HERE/sgconfig.yml $HERE/fixtures"
    fail=1
fi

echo "== real source (no rule may fire) =="
got="$(count_findings "${SCAN_DIRS[@]}")"
if [[ "$got" == "0" ]]; then
    echo "  OK — no invariant violations in ${SCAN_DIRS[*]}"
else
    echo "  FAIL — $got invariant violation(s):"
    "${AG[@]}" scan -c "$HERE/sgconfig.yml" "${SCAN_DIRS[@]}" 2>/dev/null
    fail=1
fi

exit $fail
