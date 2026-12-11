---
status: active
date: 2026-12-04
related: docs/active/specs/2026-10-24-pages-finish-architecture.md (Pages, card #90, branch session/90-pages-finish); docs/active/specs/2026-11-13-marketplace-complete-design.md and 2026-11-13-marketplace-foundation-design.md (branch session/marketplace-update-faults); cards #90, #202, #217
---

# Pages sharing and the marketplace rebuild: who owns what

Agreed 2026-12-04 between the Pages session and the marketplace session, at Destin's request
("fold in only the overlapping parts … ensure the boundaries between your work are clear so the
two workstreams can merge together eventually"). Both run in parallel. Neither restates the
other's design: point here.

## Ownership

**Pages work (card #90), for the page kind only, built now:**
publish a page (public through the GitHub registry; private to chosen people), install,
"Create your own", the update notice (Update and keep my changes / Replace with the new one /
Keep mine), programs behind the existing per-program approval plus a warning, the `page.md`
Allow / Don't use approval, the step-0 safety label, the assistant preparing a page for
publishing, and the design of private sharing (the marketplace adopts it for other kinds).

**Marketplace rebuild:** the foundation (app-owned home, one install record, one install
engine), one catalog for every kind, finding, curation, signals and sentiment, safety ladder
steps 1-3 and the AI reviewer, publishers / reports / admin queue, publishing without GitHub,
Suggest to the author, the variants view and sibling ranking, full open-source apps, the phone
layout, and bringing Create your own / History / updates to every other kind.

## Fixed, so page listings need no migration later

- **Record fields:** `id`, `kind: "page"`, `source`, `contentId`, `displayVersion`,
  `installedAt`, `origin` (`catalog | builtin | local`), `basedOn {id, version, contentId}`.
  No absolute paths. The page record lives in a Pages-owned file; Pages never writes into
  `~/.youcoded/marketplace/` (the marketplace owns that home and will read the page record).
- **`contentId` is a file fingerprint, never a git commit:** sha256 over the listing's files in
  sorted relative-path order (path + bytes); `data.json` and local state excluded, program files
  included. The registry commit, when there is one, is carried separately as `sourceCommit`.
  The function lives in ONE small shared module, not inside pages code (the marketplace adopts
  it for other editable kinds).
- **"Update available"** = the listing answered AND its `contentId` differs. Versions are the
  author's display string and are never compared.
- **`id`:** stable lowercase slug, unique across the catalog, never reused. Renaming changes the
  name, not the id. A "Create your own" copy gets a new id plus `basedOn`.
- **Registry row fields**, where they apply: `id`, `kind`, `author`, `displayVersion`,
  `contentId`, `sourceCommit`, `changesUrl`, `abilities[]`, `requires{platforms, app, accounts,
  programs, listings}`, `basedOn`. A page's declared connections and programs are its abilities.
  Own repo or the marketplace repo: the Pages session's call.
- **Approvals are keyed to `contentId`:** an update that adds a connection or program asks again.
- **Wording:** "Create your own" (never "your version"); "Originally forked from: X"; the three
  update choices as named above; original and copies are equal siblings.

## Private sharing (designed by Pages)

- The thing shared is one packaged listing with the same record shape and `contentId`, whatever
  carries it (link, file, hosted).
- A private listing never enters the catalog, search, ranking, votes or counts, and always
  carries the step-0 label.
- A private listing later published publicly keeps its `basedOn` chain.
- Carrier: a link kept on the sharer's own GitHub (Destin, 2026-12-08), with "save as a file"
  as the fallback.
- No "who I've shared it with" list (Destin, 2026-12-08: "just drop the list"). Nothing about
  recipients is recorded anywhere.

## Where the code goes, so the rebuild moves a mount point and untangles nothing

- Page install/update logic stays under `desktop/src/main/pages/`; no new branches in
  `plugin-installer.ts` or `skill-provider.ts`.
- Page-specific UI is its own components that today's marketplace screens mount. Pages changes
  those screens as little as possible; redesigning the listing detail, Library and Marketplace
  list belongs to the rebuild.
- In the `wecoded-marketplace` worker: add routes; do not change the existing catalog row shape.

## Order

No dependency either way. Pages merging first is fine; the rebuild adapts to what lands. If the
apps deck puts installed apps in the same place as Pages, the marketplace session comes to the
Pages session before touching the Pages area.

## Decided by Destin, 2026-12-08 (sharing deck)

1. **The step-0 label is "Not reviewed"**, everywhere, not only on pages. The marketplace's
   "Not checked" is renamed to match, and the ladder's later "Reviewed (by an AI)" step needs a
   different name so one word means one thing. Naming that later step is the marketplace
   rebuild's call.
2. **Public sharing and #217:** asked whether public sharing waits for the walled-off address,
   he wrote "we should build this entire thing in its final state. dont want to wait around or
   redo things layter". Read as: nothing is staged or gated, and whatever public sharing needs
   to be safe is built with it. Whether that pulls #217 into the Pages work is being confirmed
   on the next deck round.
3. Sharing is built whole in the Pages work, not in two parts. Accounts is its own item (#340).

## Decided by Destin, 2026-12-08 evening (sharing deck, design round)

1. **#217 is built in the Pages work, now** (he picked "Build it here, now"). It is built as a
   general "run untrusted web content at a separate address" piece, not a page-only one.
2. **The marketplace is the primary way to share; private is the second way.** His words: "we're
   building all of this far too narrowly for private sharing of pages. the whole point is for
   pages to be shareable EITHER privately OR (and primarily) in the marketplace." Screens and
   wording are written for both, public first.
3. **A page published to the marketplace has a public link instead of a private one.** No
   private-link control is shown for it.
4. **A saved file carries a version count**, so a file saved again after changes can be told
   from the earlier one.
5. **"Make a page" becomes "Add a page"**, opening a menu: create one, browse pages on the
   marketplace, add a private page from a link or file.
6. **A page listing may be bundled with a plugin, connection or skill.** How the listing shows
   that is to be designed; items in the permission boxes are to be clickable (view it, or ask
   the assistant about it), like the skill details today. This touches the listing detail the
   rebuild owns: Pages draws the page part and brings the bundle question to the marketplace
   session.
7. Picks: publishing in a stepped popup; sharing controls as one fold-out row (to be
   simplified); listing in two columns (to be tightened, "so much dead space"); program warning
   with the tick inside the warning box; update notice as a banner on the open page.
8. He asked for an independent review of where the design is overcomplicated before building.
   Running; results go on the next deck round.

## Marketplace session's reply, 2026-12-08

- Adopted all three decisions (its commit `e1a30967c` on `session/marketplace-update-faults`).
- The two middle ladder labels are open with Destin on its deck. Pages hard-codes no label other
  than "Not reviewed".
- Its view on #217: Pages builds it with public sharing, as a general "run untrusted web content
  at a separate address" piece (full open-source apps shown in a panel will need the same wall),
  not a page-only one. Destin's to confirm on the sharing deck.

## Marketplace session's reply, 2026-12-08 evening

- All four points adopted. Bundles are already decided by Destin in words (marketplace-complete
  deck, 2026-11-14): "page" is a part type; a listing with one part is named by it (a Page), with
  several it is a Plugin. Rating, comments, reports and the safety verdict belong to the whole
  listing. A person may take only the parts they want. A part shown outside its listing says
  "Part of X".
- Every listing uses the same sections in this order: preview · What it does · What's inside ·
  What this can do · Needs · Works with · What changed · What we checked.
- Rows under What's inside and What this can do can be opened to view or to ask the assistant
  (his words on the sharing deck; now a rule for every kind).
- The layout of the listing detail is the marketplace session's to draw later. Pages draws the
  page-only listing and "the page's row and what opening it shows" inside a Plugin, never a
  whole-listing layout choice, and does not ask whether bundles exist or whether a page can be
  taken alone (both yes). Pages sends it his picks.

## Independent review, 2026-12-08 (asked for by Destin; findings go to him on the deck)

Main points: Share asks one thing, "Who can get this?", with two answers (everyone / only people
I send it to); a file is a way of carrying a private page, not a third place. Publishing
publicly retires the private link. The app numbers saved files itself, bumping only when the
fingerprint changed (keeps "versions are never compared" true). One Update button when the copy
is unchanged. Install is the one big button. The program warning is read on the listing and at
first open, not also at install. "Not reviewed" once per screen. The update banner gets Later;
on a phone it opens a sheet. A public page needs "Remove from marketplace". None decided yet.

## Decided by Destin, 2026-12-11 (plan questions)

- **No in-app way to end sharing.** He picked "No way to end it here" twice. This reverses the
  earlier "A public page needs Remove from marketplace". A private link stays until its gist is
  deleted on GitHub by hand; a listing stays until its folder is removed from the repo by hand.
  The owner's takedown for an abusive listing: delete `pages/<id>/` (or revert its commit) in
  `wecoded-marketplace`; the catalog retires the row on its next ingest (within the mass-retire guard).
- **No new repo.** "Eventually almost all of the marketplace stuff should be hosted in a single
  marketplace repository, for simplicity of understanding, especially given that skills/pages/etc can
  all be part of a single plugin." Public pages live in `pages/<id>/` (`package.page` + `meta.json`)
  of `itsdestin/wecoded-marketplace`. This settles "own repo or the marketplace repo".
- **What the marketplace session must know** (design: `2026-12-10-pages-sharing-technical-design.md`
  3.10): (1) a new `pages/` folder and a new workflow `pages-auto-merge.yml` that merges a PR only if
  every changed path is `pages/<id>/package.page` or `pages/<id>/meta.json` for one id, add/modify only,
  checked from the base commit with `pull_request_target`, never running PR code; this is the repo's
  first auto-merge, and `master` has no branch protection and auto-deploys the Worker; (2) the push
  rebuild filter in `validate-plugin-pr.yml` gains `'!pages/**'`; (3) a fifth catalog source
  `scripts/catalog/sources/pages.mjs`, same row shape (do not change it), rule 3 no-drift, `author` =
  the checked owner; (4) `forkPublish` in the app hard-codes `main` while this repo's branch is
  `master`, fixed by a `baseBranch` argument; (5) possible branch protection with owners for
  everything except `pages/` (Destin's yes/no, not yet asked of the repo).
- **Private links:** one plain line under the private choice: "Anyone with the link can open it. It
  shows your GitHub name." (wording pass later).
- **Paired phones** may use every sharing channel (`pageshare:*`, `wall:open/close`) like the
  computer; programs stay refused from phones, enforced in main.
- **Ticked choices:** keep-my-changes in the page's chat (Keep this version / Put back); phone
  fallback if the wall fails there; Save as a file hidden on Android; program warning at open;
  trimmed environment for other people's programs; 20 MB kept pending a test; two screens to be
  drawn (suggested automations, notes-for-assistant card); same hidden id links a private copy to its
  later listing.
