# Salvaged from branches before deletion (2026-11-09)

Everything below was copied from remote branches that are about to be deleted. Paths are the same as on the branch; nothing existed on master at those paths (no `.from-branch` copies were needed). Each branch's tip commit is its backup record.

Not copied, deliberately:
- Pictures (png/jpg): 336 files, about 90 MB (before/after screenshots inside the decks' `images/` and `review-preview*/` folders). Master already carries thousands of these, but this batch is bulk; the decks' .html pages will show broken images, the answers/decisions are in the .json and .md files that WERE copied. Counts per branch are listed. Say so if the pictures are wanted and they can be pulled from the branches while they still exist.
- Edits to files that already exist on master (roadmap pages and `docs/MAP.md` on `design/dev-dashboard` and `session/integrations-research`): saved as a diff only, `salvaged-roadmap-edits.patch` beside this file. The roadmap was retired, so these are for reading, not applying.
- App code on any of these branches (docs only were taken).

## Files copied per branch

### origin/design/dev-dashboard

- copied: 4 files; pictures skipped: 0; edits to existing master files (patch only): 2
- tip: 9bc85726d docs(map): the dev dashboard's row

  - `docs/active/design/2026-09-05-dev-dashboard/2026-09-05-dev-dashboard-design.md`
  - `docs/active/design/2026-09-05-dev-dashboard/dev-dashboard.questions.answers.json`
  - `docs/active/design/2026-09-05-dev-dashboard/dev-dashboard.questions.json`
  - `docs/active/plans/2026-09-05-dev-dashboard.md`

### origin/session/dev-xray-tools

- copied: 11 files; pictures skipped: 34; edits to existing master files (patch only): 0
- tip: 4f033dcc1 docs(design): X-ray round 2 review deck

  - `docs/active/design/2026-10-04-dev-tools/dev-tools.questions.answers.json`
  - `docs/active/design/2026-10-04-dev-tools/dev-tools.questions.html`
  - `docs/active/design/2026-10-04-dev-tools/dev-tools.questions.json`
  - `docs/active/design/2026-10-04-dev-tools/runs/after/manifest.json`
  - `docs/active/design/2026-10-04-dev-tools/runs/before/manifest.json`
  - `docs/active/design/2026-10-04-dev-tools/runs2/after/manifest.json`
  - `docs/active/design/2026-10-04-dev-tools/xray.review-2.html`
  - `docs/active/design/2026-10-04-dev-tools/xray.review-2.json`
  - `docs/active/design/2026-10-04-dev-tools/xray.review.answers.json`
  - `docs/active/design/2026-10-04-dev-tools/xray.review.html`
  - `docs/active/design/2026-10-04-dev-tools/xray.review.json`

### origin/session/integrations-research

- copied: 10 files; pictures skipped: 0; edits to existing master files (patch only): 4
- tip: 109a21617 roadmap: Todoist install failure; Google Messages ships Windows-only

  - `docs/active/design/2026-09-26-everyday-actions/everyday-actions.questions.html`
  - `docs/active/design/2026-09-26-everyday-actions/proposal.md`
  - `docs/active/design/2026-09-26-everyday-actions/questions.answers.json`
  - `docs/active/design/2026-09-26-everyday-actions/questions.json`
  - `docs/active/investigations/2026-09-26-integrations-rebuild/README.md`
  - `docs/active/investigations/2026-09-26-integrations-rebuild/research/01-current-integrations.md`
  - `docs/active/investigations/2026-09-26-integrations-rebuild/research/02-competitors.md`
  - `docs/active/investigations/2026-09-26-integrations-rebuild/research/03-google.md`
  - `docs/active/investigations/2026-09-26-integrations-rebuild/research/04-microsoft-apple.md`
  - `docs/active/investigations/2026-09-26-integrations-rebuild/research/05-browser-computer-use.md`

### origin/session/model-picker-tags

- copied: 11 files; pictures skipped: 0; edits to existing master files (patch only): 0
- tip: 55f4dc6e8 docs(design): model picker tags — Destin's design review answers (A: chips; sentence case; shorter h

  - `docs/active/design/2026-09-11-model-picker-tags/model-picker-tags.questions-2.answers.json`
  - `docs/active/design/2026-09-11-model-picker-tags/model-picker-tags.questions-2.html`
  - `docs/active/design/2026-09-11-model-picker-tags/model-picker-tags.questions-2.json`
  - `docs/active/design/2026-09-11-model-picker-tags/model-picker-tags.questions.answers.json`
  - `docs/active/design/2026-09-11-model-picker-tags/model-picker-tags.questions.html`
  - `docs/active/design/2026-09-11-model-picker-tags/model-picker-tags.questions.json`
  - `docs/active/design/2026-09-11-model-picker-tags/model-picker-tags.review.answers.json`
  - `docs/active/design/2026-09-11-model-picker-tags/model-picker-tags.review.html`
  - `docs/active/design/2026-09-11-model-picker-tags/model-picker-tags.review.json`
  - `docs/active/investigations/2026-09-11-model-facts-backend-map.md`
  - `docs/active/reviews/2026-09-11-model-picker-tags-ux-review-1.md`

### origin/session/narrow-screen-proposals

- copied: 15 files; pictures skipped: 2; edits to existing master files (patch only): 0
- tip: 9a7dd4384 narrow screens: one status page (decided, done, remaining); built deck pages; hub reference links #2

  - `docs/archive/design/2026-11-04-narrow-screens/README.md`
  - `docs/archive/design/2026-11-04-narrow-screens/narrow-screens-2.live.answers.json`
  - `docs/archive/design/2026-11-04-narrow-screens/narrow-screens-2.live.html`
  - `docs/archive/design/2026-11-04-narrow-screens/narrow-screens-2.live.json`
  - `docs/archive/design/2026-11-04-narrow-screens/narrow-screens-3.live.answers.json`
  - `docs/archive/design/2026-11-04-narrow-screens/narrow-screens-3.live.html`
  - `docs/archive/design/2026-11-04-narrow-screens/narrow-screens-3.live.json`
  - `docs/archive/design/2026-11-04-narrow-screens/narrow-screens-4.live.answers.json`
  - `docs/archive/design/2026-11-04-narrow-screens/narrow-screens-4.live.html`
  - `docs/archive/design/2026-11-04-narrow-screens/narrow-screens-4.live.json`
  - `docs/archive/design/2026-11-04-narrow-screens/narrow-screens.questions.answers.json`
  - `docs/archive/design/2026-11-04-narrow-screens/narrow-screens.questions.html`
  - `docs/archive/design/2026-11-04-narrow-screens/narrow-screens.questions.json`
  - `docs/active/prototypes/2026-11-05-phone-hub/README.md`
  - `docs/active/prototypes/2026-11-05-phone-hub/round-3-code.patch`

### origin/session/offline-auth-bypass

- copied: 3 files; pictures skipped: 0; edits to existing master files (patch only): 0
- tip: 028853e02 design: offline + sign-in expiry + startup-menu questions deck, answered

  - `docs/active/design/2026-09-14-offline-and-sign-in/offline-and-sign-in.questions.answers.json`
  - `docs/active/design/2026-09-14-offline-and-sign-in/offline-and-sign-in.questions.html`
  - `docs/active/design/2026-09-14-offline-and-sign-in/offline-and-sign-in.questions.json`

### origin/session/persona-prompt-eval

- copied: 3 files; pictures skipped: 0; edits to existing master files (patch only): 0
- tip: 986bb038e wip: save unsaved files from this folder as a backup (work inventory 2026-11-09, Destin: save all pi

  - `docs/active/investigations/harness-eval-runs/2026-10-22-opus-attempt/report-persona-prompt.md`
  - `docs/active/investigations/harness-eval-runs/2026-10-22/report-persona-prompt.md`
  - `docs/active/specs/2026-10-22-hybrid-assistant-prompt.md`

### origin/session/usage-visibility-20260929

- copied: 15 files; pictures skipped: 210; edits to existing master files (patch only): 0
- tip: e39ace182 WIP backup before removing local copy to free disk space (2026-10-21)

  - `docs/active/design/2026-09-29-usage-stats/runs/after/manifest.json`
  - `docs/active/design/2026-09-29-usage-stats/runs/before/manifest.json`
  - `docs/active/design/2026-09-29-usage-stats/runs/today/manifest.json`
  - `docs/active/design/2026-09-29-usage-stats/runs2/after/manifest.json`
  - `docs/active/design/2026-09-29-usage-stats/usage-stats.contract.json`
  - `docs/active/design/2026-09-29-usage-stats/usage-stats.questions.answers.json`
  - `docs/active/design/2026-09-29-usage-stats/usage-stats.questions.html`
  - `docs/active/design/2026-09-29-usage-stats/usage-stats.questions.json`
  - `docs/active/design/2026-09-29-usage-stats/usage-stats.review-2.answers.json`
  - `docs/active/design/2026-09-29-usage-stats/usage-stats.review-2.html`
  - `docs/active/design/2026-09-29-usage-stats/usage-stats.review-2.json`
  - `docs/active/design/2026-09-29-usage-stats/usage-stats.review.answers.json`
  - `docs/active/design/2026-09-29-usage-stats/usage-stats.review.html`
  - `docs/active/design/2026-09-29-usage-stats/usage-stats.review.json`
  - `docs/active/reviews/2026-09-29-usage-stats-ux-review-1.md`

### origin/session/user-notify

- copied: 17 files; pictures skipped: 90; edits to existing master files (patch only): 0
- tip: 2f8b6d44a Notify user: status/handoff content, the saved Claude Code test runner, ignore shoot output

  - `docs/active/design/2026-10-26-notify-user/cc-runner/run.mjs`
  - `docs/active/design/2026-10-26-notify-user/notify-user-r2.review.answers.json`
  - `docs/active/design/2026-10-26-notify-user/notify-user-r2.review.html`
  - `docs/active/design/2026-10-26-notify-user/notify-user-r2.review.json`
  - `docs/active/design/2026-10-26-notify-user/notify-user-r3.review.answers.json`
  - `docs/active/design/2026-10-26-notify-user/notify-user-r3.review.html`
  - `docs/active/design/2026-10-26-notify-user/notify-user-r3.review.json`
  - `docs/active/design/2026-10-26-notify-user/notify-user-r4.review.answers.json`
  - `docs/active/design/2026-10-26-notify-user/notify-user-r4.review.html`
  - `docs/active/design/2026-10-26-notify-user/notify-user-r4.review.json`
  - `docs/active/design/2026-10-26-notify-user/notify-user-r5.questions.answers.json`
  - `docs/active/design/2026-10-26-notify-user/notify-user-r5.questions.html`
  - `docs/active/design/2026-10-26-notify-user/notify-user-r5.questions.json`
  - `docs/active/design/2026-10-26-notify-user/notify-user.review.answers.json`
  - `docs/active/design/2026-10-26-notify-user/notify-user.review.html`
  - `docs/active/design/2026-10-26-notify-user/notify-user.review.json`
  - `docs/active/plans/2026-10-26-notify-user.md`


## Ideas needing a card

Three short entries to turn into cards. None has a card today.

### 1. Manage a past chat from its chat-search card
Source: branch `origin/session/chatsearch-card-roadmap` (tip dfab5c42e), Destin 2026-10-12, priority P3.
When the assistant searches your chat history, each chat it names shows up as a card with only Preview and Resume. Idea: let you rename it, add or remove tags, edit its note, and mark it complete or priority right on that card, without opening the Resume browser. It came up while sorting 55 unfinished September/October chats, where every change had to go through the assistant.

### 2. "Syncing..." disappears before the sync has finished
Source: youcoded PR #444 (branch `session/sync-retry-feedback`), idea only; the branch is 3,000 commits behind and conflicts, so rewrite rather than rebase.
In Sync settings, after you press Try again, the "Syncing..." indicator vanishes as soon as the request is accepted, not when the sync really ends, so you get no sign of whether it worked. Still true on master (the sync panel's `runSpacesSyncNow` clears it early). The fix on the branch was: the button reads "Trying again..." and "Syncing..." stays until the real result arrives (about +73/-16 lines); its WHY comment is in commit df56d0a78. Close PR #444 once this is a card.

### 3. OneDrive read protection (stop online-only files freezing the app)
Source: draft PRs youcoded #476 and youcoded-dev #97 (both still open, no comments), one commit 4e6286041 "WIP: preserve incomplete OneDrive read protection" (2026-09-15), handoff `docs/active/handoffs/2026-09-15-onedrive-paused.md` on that branch. Never merged or rebuilt; nothing equivalent on master.
Problem: on Windows, YouCoded silently makes OneDrive download online-only files while browsing project folders, previews, project instructions or starting a chat, which freezes the app and sometimes the computer (Destin, 2026-10-18: "downloads from onedrive still freeze the computer/app completely more or less"). The branch shows a cloud icon on such files and asks "Download and open / Not now" first; project instructions get a small card in that chat. It needs a helper process, a Windows file-status check and one-time permission tokens (68 files, +3282/-154).
Known faults introduced by the branch: Windows content search became filenames-only, and Windows recursive project watching was switched off. Other gaps: older readers (rule indexing, specialist discovery) unguarded; no real Windows+OneDrive test; Android unverified. The nearest thing on master is youcoded #632 (removed blocking file checks in the folder watcher), which does not close the freeze.
Suggested card: "Stop OneDrive downloads freezing the app", blocked on a real Windows+OneDrive test; rebuild from the branch after removing the two Windows shortcuts. Keep both PRs open until then; they are the only record. Card #93 mentions it but no card tracks it.
