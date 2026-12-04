---
status: active
date: 2026-10-24
related: docs/active/investigations/2026-10-24-pages-finish-audit.md (what exists); docs/active/design/2026-10-24-pages-finish/pages-finish.questions.answers.json (Destin's first answers); docs/active/specs/2026-09-15-youcoded-pages-scope.md; docs/active/specs/2026-09-01-agent-platform-vision-and-state.md; cards #90, #61, #155
---

# Finishing Pages — the architecture proposal

## Where this stands (2026-12-04) — read this first

- **Built, not on master:** steps 1, 1b, 2, 3 and 4 (automations), on branch
  `session/90-pages-finish` (youcoded, wecoded-marketplace, youcoded-dev). Master was merged in on
  2026-12-02 and the full desktop checks passed. Merge only on Destin's word.
- **Step 4 after its after-build deck (2026-12-02):** automations and Delete page are open to
  paired phones (his goal is full phone/computer parity; automations stop being owned by one
  device once the Mesh carries them, card #64). Unverified still: a real run on one of the app's
  own models, the screens by hand against the real backend, a real restart mid-run, Windows,
  macOS, a real phone. Open with him: whether a Claude run carries on after a restart (built:
  asks, then starts over; recommended now: carry on, which he chose in November).
- **Step 6 (sharing) is in design**, on ONE growing deck:
  `docs/active/design/2026-10-24-pages-finish/pages-sharing.questions.json` (stage
  `understanding`, second round open). Its scope grew on 2026-12-03: see step 6 under
  "Proposed order" and item 8 under the technical notes. Nothing of step 6 is built.
- **The marketplace rebuild is a separate workstream** (`session/marketplace-update-faults`,
  design only). Who owns what, and the record shape both use:
  `docs/active/specs/2026-12-04-pages-sharing-marketplace-boundary.md`. Read it before any
  sharing code.
- **Step 5 (accounts) is NOT designed and not being built yet.** Destin asked for more design
  (2026-12-02); whether it leaves the Pages work is asked on the sharing deck. Fixed already:
  YouCoded never pays for Google's review to read Gmail (see the "Accounts" decision below).
- **Notifications:** filed as card #240.

What a builder follows per step: `2026-10-24-pages-finish-step1-technical-design.md`,
`2026-10-24-pages-finish-step2-files-technical-design.md`, `2026-11-05-pages-step3-build.md`,
`2026-11-07-pages-step4-automations-technical-design.md` (step 4 — it, not the "Technical notes"
6–7 below, which are history).

## Decisions from round 2 (`pages-finish-2.questions.answers.json`, 2026-10-24)

- **Build missing systems once, for the whole app;** Pages is their first user. Card #61
  (Agents & Automations) joins this effort.
- **An autonomous assistant is one job:** a prompt, a model, a start condition (a timer, an
  event such as "an email arrived", or a button), and a fixed set of permissions. Destin: the
  permissions should be "more granular than the ask/edit/full auto offered for real chat
  sessions": a limited toolset, possibly tools chats never use (e.g. only `email_read` and
  `email_write`), and **each tool its own "Always allow" / "Ask first" per assistant**. Reuse
  where possible, but more modular. "Assistants that own duties" maybe later, not now.
  *Design consequence:* a recipe's allowed operations can become an assistant's tools: an email
  recipe yields `email_read`/`email_write`, each with its own allow/ask switch.
- ~~Still open: how unattended asks behave.~~ Settled 2026-11-08: per-job Asks first rules (see
  "Step 4 decisions").
- **Claude subscription for background runs: yes, now** (Claude Code headless), alongside
  provider models.
- ~~Still open: where a page's chat lives.~~ Settled on the step 3 decks (see "Step 3 decisions").
- **Spending limits:** one system; on by default for pages and automations, optional for chats.
- **One Settings window per page** replaces the connections window; opened from the card and
  the top band.
- **Accounts:** build the shared "Sign in with…" system here (step 5), evaluating and pulling in
  card #155's unfinished Google work. That work exists only as uncommitted files in
  `worktrees/sessions/155-google-files` (34 files, never committed or pushed as of 2026-10-24).
  **Corrected 2026-12-03:** that work is committed and pushed on `session/155-google-files`,
  paused on Destin's own-sign-in-versus-rclone question. **Rule (Destin, deck 2026-12-03,
  restating his 2026-09-26 everyday-actions pick): YouCoded never pays for Google's review to
  read Gmail.** A YouCoded-owned Google sign-in covers only what Google checks free (Calendar,
  picked Drive files, sending mail); reading Gmail goes through the person's own Google project.
- **Hosting: GitHub stays the store;** no self-hosting now.
- **Publishing needs a GitHub account for now.** Publishing without GitHub, versions/forks/
  "update my version", the AI reviewer and programs in shared pages move to a **separate
  follow-up item** after this foundation is done.
  **Superseded 2026-12-03 (sharing deck answers, `pages-sharing.questions.answers.json`):**
  Destin moved these INTO step 6: private sharing to chosen people (tracked in the app, same
  listing and fork mechanics), programs in shared pages with plain warnings (his October
  "reviewed-only" pick is overruled: "that literally undoes the entire page system"), "Create
  your own", and updates that keep a changed copy's changes (clean update when unchanged). Names
  and rules follow the marketplace design draft (`session/marketplace-update-faults`,
  `docs/active/specs/2026-11-13-marketplace-complete-design.md` section 3). Still follow-up:
  suggest-to-author, the variants view, publishing without GitHub, the AI reviewer. On publish
  the assistant generalises the page and writes setup steps for the installer's assistant.

## Step 1 screens — approved (`pages-finish-step1.review.answers.json`, 2026-10-24)

All ten screens approved, as built in the workbench on `session/90-pages-finish` (youcoded):
Page settings (top card, "What it can reach", "Websites it opens without asking"); gear on
each library card and beside an open page's name; the recipe approval card (`does` list,
"Nothing else there can be reached."); named sign-in parts (Plaid now uses them too); one
general "Together, this page could send…" amber line (`combinedRisk`); "Open this website?"
with a per-site "Don't ask again" switch; phone width. Follow-up applied from S-card-gear:
"Edit in chat" moved off the card into Page settings. Q-band-popup: the band gear opens the
same popup — recorded as an exception in the design guide. Backend built with step 1 (`pages.openWebsite`, `pages.forgetOpenSite`, `does`/`parts`/`openSites`).

## Step 3 decisions (`pages-finish-step3.questions.answers.json` + chat, 2026-11-02)

- **All six situations are in the first version:** ask about a page's data, change its data,
  change the page itself live, bring things in from files/services, a page button that uses
  the assistant, and the phone.
- **Two assistant modes** (Destin's R-which/R-reach notes):
  - **The page's assistant (step 3):** every page gets it, replacing Edit in chat. A normal,
    full chat with the usual permission modes. Layout: the narrow chat on one side, the live
    page on the other (Destin's U-change-page note) — ONE view for asking, changing and
    redesigning, not a separate builder plus a chat beside the page. Reopening shows the last
    chat with a New chat button (R-memory).
  - **Page buttons / background helpers (step 4):** case by case per page; a fixed,
    pre-approved list of what each may touch, never asking per run; runs hidden from resume
    history (U-page-button note). The unattended-ask question stays open there.
    *(2026-11-08: settled — see "Step 4 decisions": per-job Asks first rules, not "never asking".)*
- **Where the chat starts:** in the page's PROJECT folder (e.g. `~/YouCoded/Personal`), not the
  page folder, so its chats sit under a real project in the resume list (marked with the
  page's icon). YouCoded adds an opening note naming the page and carrying its `page.md`.
- **`page.md`** beside `page.html`/`page.json` holds the page's instructions for the
  assistant; the page builder writes and maintains it. `dataHelp` may move into it. Not
  `AGENTS.md`: a chat touching the folder would pick that up on its own and leak the page's
  rules into unrelated chats.
- **Approval:** a page you made needs none; a page from someone else shows its `page.md`
  once (Allow / Don't use them) and asks again when an update changes it.
- **Untrusted framing** (Destin, "kinda like we do for content pulled from outside webpages"):
  someone else's `page.md`, page data, and files/services the chat brings in reach the model
  inside `<untrusted-content>`. Page data is DONE for the Claude Code page tools
  (`claude-code-pages-mcp.ts` ReadPageData, 2026-11-01); the rest is step 3 work. It is a
  speed bump, not a wall: asks, approvals and step 4's fixed lists stay the real limits.
- **Undo (decided, deck step3f, 2026-11-05):** changes land at once; taking one back is a **Versions
  list** in the chat's header (the page as it was before each request, newest first, each with Put
  back), not a line under each reply. It works "like any other typical version history menu": any
  version can be put back, and putting one back is itself a new version, so nothing is lost. Each
  reply that changes the page takes a history point first (the 15-second sync history is too coarse).
- **Skills:** a page names the skills it works best with and the chat offers the marketplace
  install; a page never carries its own. Later, not step 3.
- **Layout (decks step3 … step3e):** a floating Pages panel over the page's bottom right, behind a round chat
  button, on computer and phone; steps shown one line each in words, not "1 step" (Destin, 2026-11-05).

## Step 4 decisions (questions deck 2026-11-06; screens rounds 1–3; build-plan decks 2026-11-07/08)

The theme of every answer: **set per job, with sensible pre-filled values**. Full detail, with the
deck step behind each line: `2026-11-07-pages-step4-automations-technical-design.md`.

- **Screens approved** (round 3, all yes): Automations page of cards grouped Waiting for you / On /
  Paused; details popup with the app's model picker, Settings / Runs tabs, spending as one row,
  permissions as pills with menus; New automation with one Create button and no switch.
- **Uses:** the six examples and "more advanced things too". **Chains of jobs wait** on the plans
  work (card #74); step 4 is single jobs.
- **An automation is its own thing, linked to any number of pages and projects** (not owned by one);
  any linked page can run it. Deleting a page asks per linked automation: keep or delete.
- **Permissions are narrow, per job:** each one an exact rule (one folder, one command, one site, this
  page), Always allowed or Asks first, plus what happens to anything not listed. A job starts with
  none of the chats' permissions and never changes theirs. Answers carry a note; Don't allow needs one.
- **Per-job rules:** Asks first items (wait up to a time, then skip / stop / do this instead; or skip),
  missed while off (run once on wake / another time / other instructions / skip), due while still
  running (skip new / stop old / run both). New automation starts pre-filled.
- **Money:** $5 a month to start on paid models, changeable; at the limit finish the step, then stop.
  Subscription runs: no limit, tokens tracked per job, model and harness.
- **Claude jobs:** the user's own Claude Code, saved like a chat but in a folder kept out of the chat
  list, Resume and search, so a paused run continues after a restart. Anthropic's rules reviewed.
- **No limit on runs at once.** Runs only while YouCoded is open.
- **No system notifications in step 4** — all system notifications (automations and chats, a
  Notifications menu replacing Sound) are built together later; step 4 shows the orange dots only.
- **Devices:** each automation has a Runs on list; it reaches other devices with the mesh sync work
  (session `mesh-sync-design`), not a sync of its own.
- **Dropped:** the step 4 contract (renamed `pages-finish-step4.contract.superseded.json`); the
  "what we're building" page (`step4-plan/automations-plan.html`, superseded by the decks).
- **Answered (deck `plan-c`, 2026-11-08):** jobs kept apart from chats and the three places an action
  lands are clear; two "not listed" rows stay, and the run is told plainly what each means; the
  lower settings became "Advanced settings" fold cards.
- **Answered (deck `plan-d`, 2026-11-08):** the assistant drafts each job's permission list; "Allow
  from now on" on asks; "Describe it…" in the Add menu; edited scripts ask again; the run is told its
  rules.
- **Answered (deck `plan-f`, 2026-11-08):** the fresh-reviewer popup redesign was dropped ("it kinda
  sucked"; the popup stays as on `plan-d`); practice runs work on copies with sends held back; the
  three wording-based command widths were rejected as contrived.
- **Open (deck `pages-finish-step4-plan-g`, started, not submitted):** what a command may reach (a
  fence of the job's folders and websites, an exact-only lock, computers without the fence, fenced
  reading). Nothing in it is decided until submitted. Not drawn yet: see "Where this stands".

## Follow-ups recorded (Destin, 2026-10-24: "record anything that is gonna be a follow up")

- **Step 3's own** (2026-11-05): someone else's `page.md` asks Allow / Don't use (step 6, when pages can come
  from others); page versions are per computer (sync later); a native-model page chat that has ended reopens
  in the main window (it must ask which model), not inside the page; the file-approval change (step 2) made
  the chat redraw a little slower, untraced (it exposed the scroll bug fixed 2026-11-05, which no longer
  depends on it).

- **#202** — sharing phase 2: publishing without GitHub, Suggest to the author, the variants
  view, the AI reviewer. (Forks, merged updates and programs in shared pages moved into step 6
  on 2026-12-03.)
- **#203** — the Android app's files, ALL of them: picking and reading a file, remembered
  files, saving back, saving a new file, folder and all-files access. Step 2 ships none of it on
  the Android app (Destin, 2026-10-24: "we aren't finishing Android"); its cards say "Not
  available on the Android app yet".
- **Known limit, not a card:** YouCoded's own file chooser (a phone's browser) never saves over
  an existing file; it asks for another name. The computer's Save window asks before replacing.
- **#204** — real thumbnails for every picture in the file chooser.
- **Step 5** — the bank page (Plaid) rebuilt on the "Sign in with…" system.
- **Known limit, not a card:** a phone's own web browser cannot stop a page frame navigating
  itself (the computer and the Android app can).
- **Skills a page asks for** — the chat offers to install them from the marketplace (step 3
  decisions); after step 3.
- **#222** — rearranging the main window, e.g. a sidebar list of chats instead of the top bar
  (step 3 deck, R-other). Not a Pages item.

## The idea in one paragraph

A page should not have its own private copies of things the app already does. It is a
**window onto the app's own systems**: the same sign-ins, the same file access, the same chats,
the same assistants, the same marketplace — each one handed to the page through one approval
card and one settings window. Where the app is missing a system that a page needs (a scheduler,
spending limits, "Sign in with Google"), we build it **once, for the whole app**, and pages
become one of its users. That is what makes "build almost any app inside YouCoded" possible
without us building pieces for each page.

## The seven building blocks

| # | Block | What a page gets | Built on (exists today) | New, built once for the whole app |
|---|---|---|---|---|
| 1 | **Service recipes** | Reach any web service: public, pasted key, username+password, or a sign-in account | the key connection, its exact address/method rules, key storage, the re-ask rules | a recipe format; an `allow` list (method + path) for every recipe; multi-part secrets; bank, home, GitHub and YouCoded rewritten as ready-made recipes |
| 2 | **Accounts** | "Sign in with…" a service, using an account kept in Settings › Connected services | GitHub and YouCoded sign-ins, OpenRouter's sign-in method, the keychain store, card #155's Google work | one shared account store and sign-in engine for the whole app (pages, Google files, calendar all use it) |
| 3 | **Files** | pick a file; remember a file; one folder; full file access (read and write approved separately) | the Open/Save windows, Office's "page never learns the path" handles, the phone's secret-file block list | a file grant kind with the four levels; YouCoded does every read/write; the builder always picks the narrowest |
| 4 | **Chat in a page** | a real chat panel beside the page, bound to it, with the page's context; the assistant can change the page live | the chat view and composer (already take a session id), the buddy window precedent, the page-data tools, project instructions files | the chat panel extracted from the main window so it can sit in a page; a link from a page to its chats; the page-data tools for the app's own assistant (today only Claude Code has them) |
| 5 | **Assistants and automations** | assistants a page defines and runs: now, on a schedule (overnight), or as a hand-run workflow of several | helper definitions (charter + allowed tools), the hidden-conversation mechanism helpers use, the stop control | **the Agents & Automations runner (card #61)**: a job list, Run now, schedules, hidden runs, a "waiting for you" inbox — for the whole app; pages are its first user |
| 6 | **Spending limits** | a monthly limit per page, set in its settings | cost is already counted per reply for the status bar | a limit that actually stops work — for pages, automations, and optionally ordinary chats |
| 7 | **Sharing** | publish, install, update, make your own version, carry your changes onto updates, see all versions | GitHub publishing (themes, skills), commit-keyed scan status, pages already being git folders | a pages registry; `forkedFrom` lineage; an "update my version" assistant merge; a YouCoded publishing route for people without GitHub |

**One approval card and one settings window cover all seven.** Every block adds lines to the
same approval card (with the combined-risk line from deck 1) and a section to the same
per-page settings window, which replaces today's "N connections" dialog.

## How the pieces behave (what you would notice)

- **A page with a chat** (your YouCoded-Dev page): opening the page shows the page with a chat
  panel beside it, already in that project's folder with its instructions. You talk to it like
  any chat; it can redraw the page or change it. Those chats are ordinary chats — in your chat
  list, marked with the page's icon. Works with every model a normal chat can use, including the
  Claude subscription.
*(2026-10-24 proposal, kept as history. Step 4's decided version — automations linked to pages, not
defined inside one; per-job rules; no system notifications yet; a limit per job, not per page — is
"Step 4 decisions" above and the step 4 technical design.)*

- **An autonomous assistant**: defined inside the page (name, what it does, what it may touch,
  which model, when it runs). It runs hidden — never in your chat list — and the page shows its
  results. Its runs are listed in the page's settings and in the app-wide automations list; each
  run's full conversation can be opened read-only.
- **A workflow**: several assistants in one page, with Run buttons the page draws; the page can
  run them in order, feeding one's result to the next.
- **When an assistant running unattended needs a yes**: it never waits forever and never
  silently says yes. Before it runs it has a list of what it may do; anything outside that list
  pauses the run as "Waiting for you", with a notification, and the request appears in the page
  and the automations list.
- **Money**: every page using the assistant has a monthly limit (its settings). Reaching it
  stops the work with a clear notice; it never warns and keeps going.

## Technical notes (for the builders)

1. **Kind registry.** Replace the five parallel `switch (c.kind)` blocks (`parseConnections`,
   `fingerprint`, `covers`, `methodAllowed`, `credentialFor`) with one registry entry per kind
   holding parse, fingerprint, door, wording and phone policy. Target: a new kind touches 2–3
   files, not 9–12. Do this first; everything else lands as entries.
2. **Recipes.** `web` kind = `{service, hosts[], auth: none|key|basic|multi|account, inject, allow[{method,pathPrefix}], test?}`.
   `public`/`key`/`youcoded`/`github` become recipes; `writePaths` becomes `allow`. Plaid =
   bundled recipe on `multi` secrets + host-held per-account tokens + browser sign-in (open URL
   then poll). Home = `local` recipe (address the person types) + a protocol profile for the live
   socket and video (message shape, deny list, transceivers, data channels from the profile).
   Existing manifests keep parsing (old kinds map to recipes) and existing approvals keep their
   fingerprints, so nobody is re-asked.
3. **Accounts.** One `AccountStore` in main (keychain secrets, refresh, per-device) behind
   Settings › Connected services; GitHub/YouCoded/OpenRouter/ChatGPT sign-ins registered there;
   desktop OAuth = PKCE + loopback. Pages ask `auth: account` with scopes; the grant is per page,
   fingerprinted by scopes. Coordinates with card #155 (paused: OAuth vs rclone).
4. **Files.** `files` kind with `level: pick|remember|folder|all`, `access: read|write|readwrite`.
   Picks are opaque handles (Office pattern), folders/all are mediated reads/writes in main with
   the phone deny list applied everywhere. Native Android = the phone's own picker; remote access =
   the computer's dialogs.
5. **Chat panel.** Extract `SessionChatPane` (ChatView + composer + status chips + send gate)
   from `App.tsx` so the page view and the main view mount the same thing. Page-bound sessions are
   ordinary sessions created with `cwd` = page or project folder and an owner label. Native
   page-data tools mirror `claude-code-pages-mcp.ts` (pattern: doc-comments tools).
6. **Runner (card #61).** *Superseded for step 4 by `2026-11-07-pages-step4-automations-technical-design.md` (2026-11-08): no session factory, links instead of an owner, saved Claude runs. Kept as history.* A reusable session factory pulled out of the `ipc-handlers.ts`
   closure; an `owner` + `hidden` header field (generalising `sessionKind`); hidden runs excluded
   from the strip, Resume, phone snapshot, welcome-back, chat search, title/conversation feeders
   and sync; a persisted job store with Run now + schedules + missed-run policy; budgets as hard
   stops; a `needs-approval` inbox. Agents are definition files in the page folder (specialist
   format: charter, allowed tools, allowed folders, model). Background lanes: native providers,
   and Claude Code headless (`claude -p`, stream output) for subscription users.
7. **Spend.** *Step 4's version: same technical design, decision 8.* Enforced in the harness where `costForUsage` is already summed, per owner (page,
   automation, optionally chat), stored next to the approval, per device.
8. **Sharing.** *Rewritten 2026-12-04 from the sharing deck and the boundary document; the
   earlier text (`forkedFrom {id, version, commit}`, programs only in reviewed versions, review
   keyed by commit) is superseded.* A page listing is its folder (`page.html`, `page.json`,
   `page.md`, program files) without `data.json`. The record and registry row use the fields in
   `2026-12-04-pages-sharing-marketplace-boundary.md`: `contentId` = a file fingerprint (one
   shared module), `basedOn {id, version, contentId}`, `sourceCommit` when there is one.
   "Update available" = contentId differs. Approvals are keyed to contentId, so an update that
   adds a connection or program asks again. Unchanged copy: plain update. Changed copy: Update
   and keep my changes (three-way merge with the assistant resolving, preview, undo), Replace
   with the new one, Keep mine. Programs run after the existing per-program approval plus a
   warning that nobody reviewed the page; installing never runs anything. Public publishing: the
   person's GitHub sign-in. Private sharing: designed here, transport undecided (deck question).
   Page code stays under `main/pages/` and in its own components mounted by today's marketplace
   screens. Self-hosting rejected for now (moderation and legal duties; GitHub gives review,
   history and forks free).
9. **Security fixes first.** Popups: ask unless the site is approved (`PageHost.tsx:710`,
   `main.ts:747`). Forms: check whether a form can post out (`allow-forms`; CSP `form-action`
   does not inherit `default-src`). Name-server re-binding: pin the checked address
   (`net-guard.ts:6-7`).

## Proposed order (each step usable on its own)

1. Foundation: kind registry, recipes (your pages move onto them unchanged), security fixes,
   the page settings window, the combined-risk line. **Built 2026-10-24** (step 1 technical
   design). A phone's own browser cannot stop a page navigating its frame; the Android app
   and the computer can — stated, not hidden.
1b. Home: device protocol profiles (message format and naming field; camera tracks and data
   channel). **Built 2026-10-24.** The bank page (Plaid) moves onto the general system in step 5
   instead, because it needs exactly what "Sign in with…" builds — a browser sign-in and the app
   holding each bank's token — and building those twice is the duplication this work avoids.
2. Files. **Built 2026-10-24**; Destin tried it in a dev window 2026-10-25 ("working").
3. Chat in a page. **Built 2026-11-05** (`2026-11-05-pages-step3-build.md`): each page's own assistant chat,
   earlier chats, versions with Put back; Destin tried it in a dev window ("step 3 looks good").
4. Assistants and automations runner + spending limits + background (card #61 joins here).
   **Built 2026-11-15** (`2026-11-07-pages-step4-automations-technical-design.md`); opened to
   paired phones 2026-12-02.
5. Accounts ("Sign in with…") — with or after card #155 — including Plaid rebuilt on it
   (body-placed secrets, app-held per-bank tokens, browser sign-in) so no bank is special code.
   **Not designed; may become its own work item (asked 2026-12-04). No paid Google review, ever.**
6. Sharing. **In design; scope as decided 2026-12-03** (was "basic"): public publishing through
   the GitHub registry with a GitHub account, private sharing to chosen people, install, "Create
   your own", updates (clean when unchanged; Update and keep my changes / Replace / Keep mine when
   changed), programs after a plain warning, the step-0 safety label, the assistant preparing a
   page for publishing.
7. Separate follow-up (card #202, and the marketplace rebuild): publishing without GitHub,
   Suggest to the author, the variants view, the AI reviewer.

Each step: screens on a review deck first, then a technical design with one review round,
then build, then Destin tries it in a dev window.
