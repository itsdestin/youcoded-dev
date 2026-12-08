---
status: draft
date: 2026-11-13
topic: The complete marketplace — units, kinds, finding things, curation, sentiment, safety
related-cards: 244, 245, 51, 52, 59, 63, 75, 77, 90, 130, 155, 202, 217, 225, 248
base: docs/active/specs/2026-11-13-marketplace-foundation-design.md (install record, engine, home)
entry: docs/active/handoffs/2026-12-04-marketplace-rebuild-START-HERE.md (what is decided, what is open)
---

# The complete marketplace — product design (draft)

Destin, 2026-11-13: "the purpose of this design is to more thoughtfully design/think-through and
build-out the final, completed, ideal version of my marketplace vision" — including Pages, the
units of organization, filtering and sorting, curation of top listings, sentiment and safety
tracking, how elements of plugins connect, and what the units of a plugin are. His standing goal
(2026-08-27): "the gold-standard/frontier of sharing ai capabilities … maximum
transparency/manageability/availability, ability to see how others feels about various items,
safety/security warnings and verifications".

The foundation design (install record, transaction engine, app-owned home) is the layer under
this one and is unchanged by it. This document is the layer users see.

## Where it stands today (measured 2026-11-13; re-checked 2026-12-04, all still true)

- The live catalog is about 4,156 rows (2026-08-31 count); the bundled fallback list is 371.
  Default order is alphabetical by id. No ranking exists anywhere.
- Three separate registries with three row shapes: plugins (catalog), themes (8), sign-in
  connections (9). A fourth is planned for Pages.
- Three overlapping topic schemes, all nearly empty or unused: `category` (18 values in the fallback list, never
  shown), `tags` (9 rows), life areas / "Vibe" (10 rows).
- "Most installed" and "Newest first" sort on fields the rows do not carry.
- A skill is shown as its own card but installed, updated, removed, rated and turned off per
  plugin. Tool servers in `mcp-manifest.json` are missed by the catalog.
- Sentiment: Helpful / Not for me votes, comments, theme likes, first-install counts from
  signed-in users only. Not recorded: removals, active installs, real use, failures, versions.
- Safety: four file patterns checked hourly, latest commit only, no history, no person, no AI.
  No report path for a listing or a comment. No admin screen.
- Dependencies live in prose. Operating-system limits are written four ways.
- A Page has no version, author or fingerprint.

## 1. Units

Three levels, each with one job. Every screen uses the same three.

| Level | What it is | What happens at this level |
|---|---|---|
| **Listing** | One thing an author publishes | Install, update, remove, turn off, rate, comment, report, safety verdict, version, author |
| **Part** | One usable piece inside a listing | Shown where it is used; switched on or off (everywhere, or per project — #75) |
| **Collection** | A named list of listings and/or single parts from any listings | Browse, share, "install all"; installs nothing by itself |

**Part types** (closed list, one vocabulary in manifests, catalog and UI):
skill · command · specialist · tool connection · automation (hook) · page · theme · style ·
prompt · knowledge (files the assistant may read) · setup step. A bundled program is not a part;
it is a disclosed ability ("runs a program on your computer").

**Kind is derived, never authored.** A listing with one part is named by that part (a Theme, a
Page, a Skill, a Specialist, a Prompt). A listing with several is a Plugin. Collections that
also carry settings are Setups (#63 i; `HarnessManifest`).

**Rules that follow:**
- Rating, comments, reports and the safety verdict belong to the listing, never to a part —
  one author, one version, one body of files.
- A part card always says "Part of X" and opens X (Destin, 2026-04-21). It never has its own
  Install button; it has "Get X" and, once installed, an on/off switch.
- **A person can download only the parts they want** (Destin, deck 2026-11-14 Q-1: "users
  should have the option to download only specific components"). The install record lists
  which parts of which listing version are present. The safety verdict still holds, because it
  is given to the whole version and every installed part comes from that version unchanged.
  A part that leans on another part of the same listing says so (`part.needs`), and the
  installer brings the needed part with it rather than leaving a piece that quietly fails.
  Adding another part later is a small download of the same version (or an update first).
- **One switch model with the per-project work** (same answer: "integrate with that work, or
  fold it into this in a single consolidated branch"). The parked per-project controls
  (#75, app PR #571, open since 2026-09-24, UI review pending) already switch plugins, skills
  and tool servers per project. Its switches and this design's part on/off become one thing:
  downloaded → on everywhere → on in this project. PR #571 is rebased onto the foundation's
  install record and finished inside this workstream, not shipped beside it.
- **Items inside a listing can be opened** (Destin, 2026-12-08, Pages sharing deck: "like
  skills pages, i should be able to click some of these subcomponents and view them myself or
  ask the assistant about them"). Every row under "What's inside" and "What this can do" opens
  to show the thing itself (the skill's text, the page, the connection's address, the program)
  and offers "Ask the assistant about this". A page bundled with a skill or connection is the
  several-parts case above ("we need to think through how that ux looks/feels"): the listing is
  a Plugin, the page is one row under "What's inside", and it can be taken alone. How the
  listing detail is laid out is not drawn yet and belongs to this work; the Pages session draws
  only the page part and passes his picks here.
- **A single skill can be its own listing** (deck S-1) — a listing with one part.
- **Collections hold parts as well as listings, from any mix of listings** (deck S-1: "skills
  only, for example"). Everyone gets a default collection, **Favorites**, and can make more.
- Favourites, chips and per-project switches all key on part ids (`listing:part`).

## 2. One catalog for every kind

Plugins, themes, pages, sign-in connections, specialists, prompts and setups become rows of one
catalog with one row shape, fed by source adapters (the plugin repo, the themes repo, a pages
repo, outside lists). The separate theme and integrations registries become adapters; their
screens become views of the one catalog filtered by kind.

Row (all derived from the listing's files at one commit unless marked):
`id, kind, parts[], author, displayVersion, contentId, changesUrl, topics[] (classified),
audience (classified), requires{}, worksWith[], abilities[], platforms[], engines{},
preview[] (generated), scan{} (per version), signals{} (from the Worker), editorial{} (hand)`.

**One manifest vocabulary for relationships** (replaces `recommends`, `provides`,
`optionalIntegrations`, four spellings of the operating system):
- `requires.platforms` — one word list: windows, mac, linux, android.
- `requires.app` — minimum app version.
- `requires.accounts` — a connected account by kind (google, spotify, todoist-key…).
- `requires.programs` — something that must be on the computer (python, docker).
- `requires.listings` — another listing.
- `worksWith` — soft links, both directions; drives "Works with" and "Because you have X".
- `provides` — named abilities other listings can ask for (calendar, tasks, mail), so a Page
  that needs "a calendar" is satisfied by Google or Apple.

The install engine enforces `requires`: it offers to connect the account, install the needed
listing, or explains why this device cannot run it. Nothing is implied in prose.

**Connected accounts are the app's, not a listing's** (#155–#159): sign-ins and keys are held by
the app's secure store, with health and permissions in one Connected accounts screen. Listings
ask for an account; they do not keep their own token files. Key entry (Todoist) is the first
case. Existing plugin-owned token folders migrate one plugin at a time.

**Engines.** Each row carries, per part type, whether it works under Claude Code, YouCoded's
engine, and later other assistants. The page says so in one line. Parity work: commands, tool
connections and specialists under YouCoded's engine first; an automation runner after; exports
to other assistants' folders (Codex / AGENTS.md conventions) as further adapters.

## 3. Building on each other's work ("GitHub for normies")

Destin's words this section is built from:
- 2026-10-06 (dictated; `docs/archive/design/2026-10-12-management-surface/destin-words.md:16`):
  "I want it all to basically work like GitHub for norms … take a page that they download from
  the marketplace. fork it, customize it, rearrange it, whatever, um, and have their own
  version, and then publish their own version of the marketplace if they want. And maybe have
  those linked somehow … show on one page like all given pages that are like a variant of it.
  Or like the parent pages … I want people to be able to report bugs for pages and marketplace
  plugins. And I want marketplace to host really like anything."
- 2026-10-24 (Pages deck, Q-edits): "some sort of clear forking/reconciliation mechanism that
  allows users to modify and customize pages while still at least being informed of
  changes/updates to the original page with the ability to 1) trace all forks/variants of
  different pages in the marketplace 2) rebase your page agentically on an updated upstream
  version".
- 2026-10-24 (Q-publish): "the entire foundation of the marketplace, as it stands now, is
  github. if we were to consider hosting our own marketplace content, we really need to
  consider the costs/risks".
- 2026-10-06: "make cool free shit and share that free shit with each other and make that free
  shit better."

Git stays underneath and is never shown. Each git idea gets one plain action:

| Git idea | In the app | What it does |
|---|---|---|
| fork | **Create your own** | Any installed listing, of any kind, can be the start of a new one — changed by hand or by asking the assistant. The person names it whatever they like; it is an independent listing from then on. The record keeps what it came from (`basedOn {id, version, contentId}`). No "Your version" wording anywhere (deck Q-F4). |
| history | **History** | Every change to an installed listing is a restorable point, "like any other typical version history menu". Works for the author's updates and your own edits alike. |
| upstream changed | **Update and keep my changes** | You are always told when the original changes. The assistant carries your changes onto the new version, shows a preview, and can be undone. Also offered: Replace with the new one, Keep mine. |
| publish a fork | **Publish** | Your version becomes its own listing, linked to its parent. Credit to every author up the chain is automatic and cannot be removed. The parent's licence must allow it; if it does not, your version stays private. |
| network graph | **Originally forked from: X** + **See variants** | Inside the listing's page: a line naming what it was made from, and a button that opens every related listing — parents and siblings — ranked like anything else (deck Q-F4). |
| pull request | **Suggest to the author** | Send your changes back to the original. The author sees a plain summary of what changed, tries it, and accepts or declines; accepted work is credited. |
| issue | **Report a problem** | A bug report to the author, separate from a safety report to us. Open problems are counted on the page. |

Rules that make this safe and honest:
- A published version is a listing in its own right: scanned and reviewed as itself, with its
  own votes and comments. "What we checked" adds **How it differs from the original**, written
  by the AI reviewer from the actual difference, and flags any ability the parent did not have.
- Ratings never transfer from parent to variant. Family size and "N people built on this" are
  signals for the parent's ranking.
- **An original and everything made from it are equal siblings** (deck Q-F1: "they can all
  compete against one another equally for likes and such, and can appear independently in
  search based on likes, but can still show the relationships … grouped under each card").
  Each appears in browsing and search on its own merits; none is tucked under another. Every
  card carries a small "N variants" marker that opens the related ones. Consequence to watch:
  a popular listing with many near-identical copies could fill a row, so a generated row shows
  at most two listings from one family and offers "See variants" for the rest.
- A variant of a turned-off listing is reviewed before it stays up.

**Suggest to the author is approved in principle and designed separately** (deck Q-F2: "this
will require a much more thoughtful design. some things make sense to merge upstream, but some
niche user preference things won't … how would this interact with github?"). It is not in the
first build of this section. Its own design must answer: how a person marks which of their
changes are worth sending and which are personal taste; what the author sees and where (in the
app, on GitHub, or both); what happens for authors who publish through GitHub directly and
never open the app; and how accepted work is credited.

**Where published work is stored.** Chosen (deck Q-F3): YouCoded submits it for people who
have no GitHub account, subject to the update and ownership rules below. GitHub remains the store. Three ways for a person without a
GitHub account to publish, with the cost and risk he asked for:
- *YouCoded submits it for them* (recommended): the app sends the files under the person's
  YouCoded account; a YouCoded-owned GitHub organisation holds them. Cost: none for storage;
  our time moderating. Risk: we become the named host of what people publish (takedown
  requests come to us), and a wave of junk needs per-account limits and review-before-public.
- *GitHub account required* (today's decision for Pages): no hosting duty, but it shuts out
  exactly the people this is for.
- *Our own storage*: full control; a real monthly cost that grows with every published item,
  and we carry backups, abuse and availability ourselves. Not justified while GitHub is free.

**Rules for work YouCoded submits on someone's behalf** (his Q-F3 questions: "how would we
ensure the author can update their plugins … what other considerations"):
- *Updating*: the listing belongs to the person's YouCoded account. On any device signed in to
  that account, their own listing shows **Publish an update**; the app sends the changed files
  and the usual checks run. Nobody else's account can update it.
- *Losing the account* is losing the ability to update. Sign-in recovery is therefore a
  prerequisite, and an abandoned listing stays up, marked with its last update date; anyone
  can still Create their own from it.
- *Taking it down*: the author can unpublish at any time. Copies already installed keep
  working; listings made from it stay up and keep the credit line.
- *Moving out*: an author who later gets a GitHub account can take the listing with them
  (history, votes and variants stay attached), so publishing through us is never a trap.
- *Limits*: a new account can publish a small number of listings a day, each held until its
  check passes, so a wave of junk cannot reach the store.
- *Names*: first come, first served, with look-alike names of existing listings refused.
- *Our exposure*: complaints and takedown requests come to YouCoded, and everything sits in
  one GitHub organisation — if GitHub suspended it, every listing published this way would go
  dark at once. A mirrored backup of that organisation is part of the build, and `TERMS.md`
  gains the author's promise that the work is theirs to share.
- *Secrets*: the app scans for keys and personal files before sending, as the publisher skill
  does today.

**"Host really like anything."** A Page or plugin that needs its own program, database or
server declares it under `requires.programs`; the install engine's later adapters (Docker,
local services) start it on the person's own computer. Hosting other people's servers for them
is not designed here: it is a running cost per listing and a different business.

**Full open-source apps** (Destin, deck 2026-11-14 Q-3: "my eventual goal for the marketplace
is to also have it serve as a place where people can basically port full open-source apps like
onlyoffice, firefox, etc, into youcoded in some capacity with adapters … pages on steroids
basically where every and any free open source app can be skinned with youcoded theming and
pulled in for free"). This adds one part type, **app**: an outside program the listing
installs and YouCoded shows in its own panel, with an adapter that tells the app how to start
it, where its window goes, how the theme is applied to it, and what the assistant may do in
it. The built-in Office (OnlyOffice) and the built-in browser are the two existing examples to
generalise from. Drafted in section 9. It is also the real answer to the 77 uninstallable Docker rows.

### How updates treat a copy you changed

One rule for every kind:

- The record keeps the `contentId` it installed. If the files on disk no longer match, the item
  is a changed copy (`basedOn {id, version, contentId}`, the same field the Pages plan calls `forkedFrom`).
- When the author updates: an unchanged copy updates like anything else. A changed copy offers
  **Update and keep my changes** (three-way merge; falls back to the next two when it cannot),
  **Replace with the new one** (old copy kept in history), **Keep mine**.
- Anything local can be published from the app: pick it, the app packages it, checks for
  secrets, and submits under the signed-in account. No GitHub knowledge needed (#202); GitHub
  remains the store behind it. Publishing a changed copy of someone else's listing publishes a
  fork that names its origin.

**Pages specifically** (#90, #202, #217): a Page listing is its folder (`page.html`,
`page.json`, `page.md`) at a commit, with `version`, author and `contentId`. Its declared
connections are its abilities and appear under "What this can do". Approvals already keyed to a
code fingerprint become approvals keyed to the listing version, so an update that adds a
connection asks again (section 6). Data (`data.json`) is never part of a listing and never
replaced by an update. Shared Pages run behind the separate walled address (#217). Asked on
2026-12-08 whether public sharing waits for it, Destin wrote "we should build this entire thing
in its final state. dont want to wait around or redo things layter": nothing is staged, and
what public sharing needs to be safe is built with it. He then confirmed (2026-12-08 evening) that #217
is built in the Pages work, now, as a general "run untrusted web content at a separate address"
piece that full open-source apps shown in a panel reuse. Also decided that evening: the
marketplace is the primary way to share a page and private sharing the second ("EITHER privately
OR (and primarily) in the marketplace"); a publicly published page has a public link and no
private-link control; "Make a page" becomes "Add a page", whose middle choice opens this
marketplace filtered to pages. Built-in Pages (Office, Automations) are `origin: builtin`.

## 4. Finding things

**Facets** (every one filled by machine for every row; hand overrides allowed):
- **Kind** — Plugins, Skills, Specialists, Connections, Pages, Themes, Prompts, Setups.
- **Topic** — NOT SETTLED (deck Q-3: "i want to discuss this in more detail. i also think we
  need to have categories for basic utilities/functions like 'Calendar' or 'Task Management'
  or 'Document Editing' … utilize open source everything.org (our website) as a reference").
  Proposal on the table: two lists instead of one. **What it does** — the job, in app-store
  terms (Calendar, Tasks, Notes, Documents, Spreadsheets, Mail, Browser, Money, Music, Photos,
  Coding tools…), which is also the vocabulary `provides` uses, so "needs a calendar" and the
  Calendar category are the same word. **Who it's for / where** — the life area (School, Work,
  Home, Health, Fun). Either way: assigned by an AI classifier, stored with the commit, hand
  override wins. The category list on the Open Source Everything site is the reference to
  align with; it was not found in this workspace and has to be read from the site.
- **Audience** — Everyday or Coding. Most of the 4,156 imported rows are developer tools; the
  app serves students and professionals. Browsing opens on Everyday with Coding one tap away.
- **Runs here** — on by default. Items this device cannot run sit last with the reason
  (Destin, 2026-11-01), never hidden from search.
- **Needs** — nothing, an account, a key, a paid service.
- **Safety** — checked only.
- **Works without Claude Code.**

**Sort**: Recommended (the ranking in section 5), Most used, Best rated, Newest, Recently
updated — each backed by a real field in the row.

**Search** is one ranked service in the Worker: name, tagline, description, part names and part
descriptions (generated where the author wrote none), topic words and synonyms. The same
service is the assistant's marketplace search tool (#52), so "check what we already have" and a
person typing in the box get the same answer. A match on a plugin and its parts returns the
plugin once, with the matching parts named under it.

**Library** gains search, the kind filter, an always-present Updates tab, and **Needs
attention**: Caution since install, broken account, cannot run here, no longer listed, turned
off for safety. Later: "not used in 60 days".

## 5. Curation that maintains itself

Destin, 2026-08-28: "how can we make this self-maintaing?" The featured list was last edited in
April and its first slot is wrong (#51).

**A quality bar.** A listing is **Showcased** when it is checked, runs on at least one desktop
system, has a description and a preview, and is either hand-picked or has earned signals
(below). Browsing shows Showcased listings; everything else is reached by search, by a filter,
or by "Show everything". Uninstallable rows (the 77 Docker tools) fall below the bar by
definition and stay findable by name.

**A ranking** (one formula, published on a help page, used for Recommended and every generated
rail): retained installs (still installed after 7 and 30 days) · helpful share with a small-
numbers correction · recent growth · health on the current version · minus early removals and
upheld reports. Counts only install-verified, rate-limited signals.

**Before there are enough users** (deck Q-6: "this would be ideal, but you have to remember
that we don't really have enough users to get the kind of data we'd need for this"). Each
generated rail has a minimum amount of data and does not appear until it is met. Until then
the ranking leans on what needs no users: the safety step, a complete description and preview,
how recently it was updated, whether it runs on this device, the AI reviewer's quality read,
and hand picks. Usage signals are blended in as they arrive, weighted by how many there are,
so ten votes never outrank a well-made listing with none. "Popular this week" is the last
rail to switch on; "New", "Recently updated", "Top in each category" and picks come first.

**Rails** are of two sorts:
- **Generated**: Popular this week, New and rising, Top in each topic, Because you have X
  (from `worksWith`), Updated recently. They refill themselves.
- **Hand-picked**: "Destin's picks" and themed sets. Each pick carries a date and an expiry; an
  expired or broken pick drops out and shows in the admin queue instead of failing silently. A
  pick must be Showcased-eligible (no "Not reviewed" items in the hero).

**Collections**: anyone signed in can make a named list and share it by link; a Setup is a
collection plus settings that installs as one step (#63 i). Popular collections can be picked
into rails.

**Listing pages** all have the same sections: preview · What it does (author) · What's inside
(parts) · What this can do (abilities) · Needs · Works with · What changed · What we checked ·
How people find it (votes, health) · Comments · Similar · Source and licence. Previews are
generated: real pictures for Pages and themes (#130), "Try asking…" examples for skills.

## 6. Sentiment and safety

**Sentiment**
- Helpful / Not for me stays. A vote records the version it was cast on; the page shows "on
  this version" beside all-time once numbers allow. "Not for me" offers one optional reason
  (didn't work · not what I expected · hard to set up · seems unsafe); "didn't work" and "seems
  unsafe" feed health and reports.
- Comments: delete your own, report another's, author replies marked as the author, the
  version shown on each. Flagged comments are hidden pending review as today.
- The dead star-review routes are removed.

**Signals the store lacks today** (each is a count per listing and version, never content):
installs and removals; active installs; early removals; install, update and setup failures;
whether a part was used at all in a week. Health = share of recent installs and updates on a
version that succeeded and stayed. A version whose health collapses is held back from further
updates automatically and raised in the admin queue.
**Decided (deck Q-7): signed-in people only.** `PRIVACY.md`'s promise stays word for word:
without sign-in nothing is reported. Consequences accepted: numbers stay small, so health
warnings and the automatic hold on a bad update react slowly, and the cold-start rules in
section 5 carry the ranking for a long time.

**Safety — one ladder, one vocabulary**

| Step | What it means | Label |
|---|---|---|
| 0 | Nothing read | **Not reviewed** (Destin, 2026-12-08, Pages sharing deck; replaces today's "Not checked" everywhere) |
| 1 | Files scanned by rule on this exact version | Checked |
| 2 | An AI reviewer read this version and compared what it does with what it claims (#245) | Reviewed |
| 3 | A person at YouCoded reviewed it, or YouCoded made it | Verified by YouCoded |

The labels for steps 1 and 2 are **open**: with "Not reviewed" at step 0, "Reviewed" at step 2
would make one word mean two things. Proposal on the waiting deck (Q-L1): "Scanned", then
"Checked by AI". Until he answers, read "Checked" and "Reviewed" elsewhere in this document as
placeholders for steps 1 and 2.

Caution overrides any step. The Worker keeps the verdict for every version it has scanned, so
an installed older version can be judged as itself.

- **Abilities are permissions.** "What this can do" is shown before install. An update that
  adds an ability (starts running programs, reaches a new account) is never applied silently:
  the Update button says what is new and asks. This generalises what Pages already do.
- **Publishers**: an author page (their listings, how long they have published, upheld
  reports). "Verified publisher" means the account provably controls the source — a fact, not
  an endorsement.
- **Reports**: report a listing, a comment or a publisher. Enough independent reports hide a
  comment, or mark a listing for review, until a person decides. An admin screen holds the queue (its home is
  undecided: the Worker's old web dashboard was removed 2026-11; the owner's Analytics Page in
  `youcoded-admin` is the surface that exists): reports, held comments, expired picks, failing versions,
  health collapses.
- **Off-switch**: per listing or per version, as shipped 2026-11-05.
- Later steps on the same ladder: known-vulnerability checks on bundled dependencies; scanning
  Docker images once that adapter exists.

## 7. The assistant and the phone

- The assistant can search the marketplace and propose an install; the person approves it in
  the usual permission card. It is told to look there before building something new (#52).
- Every operation works from the phone under the 2026-10-01 rules. The phone layout (#225)
  uses the same facets and rails in a single column.

## 8. Build order (provisional)

Destin, 2026-11-14: "i want to figure out the broader marketplace design first, as i'd said,
then figure out how we are going to phase/card this." No cards are filed and nothing is drawn
or built from this section until the whole design is settled; the order below is a sketch.

One branch per repo; each phase leaves the app shippable.

Order confirmed by deck Q-10: after the foundation, finding and top spots lead, then trust,
then Pages and new kinds.

1. **Foundation** — record, engine, app-owned home, updates that work (foundation design);
   includes finishing per-project switches (PR #571) on the new install record.
2. **One catalog** — unified row, kinds and parts, `requires` / `worksWith`, platforms in one
   vocabulary, tool servers detected, real fields for sorting, part descriptions.
3. **Finding** — facets, topics and audience classifier, ranked search, Library search and
   Needs attention, listing page sections.
4. **Trust** — verdict history per version, abilities on update, reports, admin queue,
   comment delete/report, publisher pages, the label ladder; then the AI reviewer.
5. **Signals and curation** — new counts (per the privacy decision), health, ranking,
   generated rails, pick expiry, Showcase bar.
6. **Kinds** — connected accounts and key entry; Pages as listings (after the Pages branch
   lands; #217 is built with public sharing, not waited for — Destin, 2026-12-08); editable-kind updates; publish from the app; specialists, prompts, setups,
   collections; then Create your own, History, variants and Report a problem (section 3) for
   every kind. Suggest to the author follows its own design. The **app** part type (full
   open-source apps through adapters) is placed once it is designed.
7. **Engines** — tool connections, commands and specialists under YouCoded's engine; the
   automation runner; other assistants' folders.
8. **Assistant search; phone layout.**

Not designed here: paying authors (tip jar). The publisher page is where it would attach.

## 9. Full open-source apps (draft, awaiting the 2026-11-14 apps deck)

**What exists to generalise from** (studied 2026-11-14):
- *Office* (a fork of OnlyOffice): shipped inside the installer, about 440 MB, pinned by
  version and checksum per platform (`youcoded/desktop/office-pin.json`). No server: the editor
  is files shown in a locked frame at its own address per document. Fully themed — the app
  posts its colours, fonts and corners into the frame and a small bridge maps them onto the
  editor (`office-theme.ts`). The assistant can only add and answer comments. No network.
  Desktop only.
- *Browser*: uses a Chromium browser already on the computer, or downloads one (~150 MB) on
  first use. Runs hidden as a helper process and is shown as a live picture in a side panel,
  with clicks passed back. Web pages are not themed. The assistant has eight declared tools,
  asks once per site and before every final step, and page text is marked untrusted. Desktop
  only.
- *Pages*: a locked frame with no network except connections the person approved; may run one
  declared program file, approved by fingerprint.

**Three ways an app can be shown**, and what each can honestly promise:

| Way | Fits | Themed | Example |
|---|---|---|---|
| **Inside a panel, from files** | Apps built as web pages | Fully, when the adapter maps colours | Office, drawing boards, diagram tools |
| **Inside a panel, from a local service** | Programs that serve their own screen on this computer (often Docker tools) | Partly: colours where the adapter can inject them | Media servers, note servers, dashboards |
| **In its own window, beside YouCoded** | Ordinary desktop programs | Only if the program has its own theme system the adapter can write to | Firefox, GIMP, LibreOffice |

A desktop program cannot be drawn inside a YouCoded panel in a way that works on Windows, Mac
and Linux alike. The Browser's live-picture method works only because a browser can run
hidden; it is not a general answer. So "skinned with YouCoded theming" is a full promise for
the first row, a partial one for the second, and "matching colours where the program allows"
for the third. The listing page says which.

**The adapter** is a small file in the listing (`app.json`), and is the only part we can read
and review in full:
- *get*: the program's official download per platform, each pinned by checksum; or a system
  package; or a container image. Size shown before install.
- *run*: nothing (files only), a helper process, or a container; how to tell it is healthy;
  it stops when its panel has been closed for a while and on quit.
- *show*: panel from files, panel from a local address, or own window.
- *theme*: a map from YouCoded's colour, font and corner tokens to the program's own settings,
  or a generated theme file for programs that take one.
- *assistant*: a closed list of named actions the assistant may take (open, read, comment,
  export…), each marked ask-first or not. No general "control the screen" (that is the
  separate desktop-control exploration, #160).
- *files*: which file types it opens ("opens .docx"), which feeds `provides` and an "Open
  with" choice. It reaches the person's files only through the app's existing file permission.
- *network*: the addresses it may reach, shown under "What this can do".
- *data*: its own folder under the listing. Uninstall removes the program and asks about the
  data.

**Safety for a whole program.** Neither the rule scan nor the AI reviewer can read a 400 MB
program. What can be checked: the adapter itself (fully reviewed); that the download is the
project's own official release, unchanged (checksum against the project's published one);
known-vulnerability lists for that release. The label for the program is therefore a fact —
"Official release of X, unchanged" — not "Reviewed". An app listing whose download is not an
official release is never shown in browsing. Every app listing carries the ability "Runs a
full program on your computer".

**Where it runs.** Desktop first. On the phone and remote web an app listing shows "Needs the
desktop app" (the Runs-here rule). Remote viewing of a panel app is possible later for the
first two rows, never for own-window apps.

**Updates.** A new adapter or a new pinned release is a new version like any other; a release
that adds network addresses or assistant actions asks first (deck Q-8).

**Built-ins become the first two app listings** (`origin: builtin`): Office and Browser are
described by the same adapter shape, which is the test that the shape is right.

## 10. Suggest to the author (draft, awaiting the 2026-11-14 apps deck)

Destin, 2026-11-14: "some things make sense to merge upstream, but some niche user preference
things won't make sense to try to push upstream … how would this interact with github?"

**Choosing what to send.** From a listing someone created from another, **Suggest to the
author** has the assistant list the differences as separate plain-language changes ("Added a
weekly view", "Renamed the greeting to 'Hey Sam'"). Changes that look useful to anyone start
ticked; changes that look personal (names, colours, private details, the person's own
accounts) start unticked. The person adjusts the ticks, adds a sentence, and sends. Only the
ticked changes are sent; their own copy is untouched.

**What the author gets.** A summary in plain words, a **Try it** button that installs the
suggestion as a temporary copy beside their own, and Accept / Decline with an optional reply.
Accepting publishes a new version with the suggester credited. Declining changes nothing for
either side.

**How it meets GitHub.** Underneath, a suggestion is a pull request on the listing's
repository.
- Listings published through YouCoded: the request lives in our organisation and the author
  handles it entirely in the app.
- Authors who publish from their own GitHub and have claimed their listing in YouCoded: the
  request is opened on their repository under YouCoded's account, naming the suggester, and
  shows in the app as well. They can answer in either place.
- Authors who have never touched YouCoded — most of the ~4,000 imported listings: nothing is
  sent automatically. Unasked requests from a bot to projects that never joined would read as
  spam and could get our account restricted. The button reads "The author isn't on YouCoded"
  and offers "Open the project on GitHub".
The same split applies to **Report a problem**: claimed listings receive it; for unclaimed
ones the report is kept on the listing for other users and links to the project's own issue
page.

**Claiming a listing** (also needed for "Verified publisher", section 6): the author proves
control of the source once, from the app or the website.

## Boundary with the Pages work (agreed 2026-12-04)

Publishing, installing, "Create your own", update choices and private sharing for the page kind
are built by the Pages work (card #90), using this design's names and record shape. Who owns
what, and what is held fixed so pages need no migration, is in
`docs/active/specs/2026-12-04-pages-sharing-marketplace-boundary.md` on branch
`session/90-pages-finish`. Two consequences here: `contentId` for every editable kind is the
shared file fingerprint defined there (the registry commit is carried as `sourceCommit`), and
private sharing for other kinds adopts whatever the Pages work designs.

## Open (technical, for review rounds)

- Classifier and AI reviewer: which model, cost per version, and how a verdict is stored so it
  is a function of the commit.
- Search: Worker-side index for 4,000+ rows and their parts; offline fallback.
- Whether Pages publish into the marketplace repo or their own; either is one adapter.
- Three-way merge for single-file Pages: quality threshold before offering it.

## Deck answers, 2026-11-14 (`marketplace-complete.questions.answers.json`)

Confirmed as proposed: S-1 (with the notes folded into section 1), S-2, S-F1, S-F2, S-F3,
Q-4 Everyday first, Q-5 Showcase bar, Q-6 automatic rows plus picks, Q-8 ask on a new ability,
Q-9 the ladder, S-3 any published change is an update, Q-10 finding first.
Changed by his answer: Q-1 (download single parts), Q-F1 (equal siblings), Q-F4 ("Create your
own"), Q-7 (signed-in only). Still open: Q-3 categories; Q-F2's separate design.
