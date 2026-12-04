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
- "Who I've shared it with" kept on the sharer's device avoids both the hosting cost/risk
  question (Destin, 2026-10-24) and `PRIVACY.md`'s nothing-reported-without-sign-in promise.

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

## Open, for Destin (to be asked on the sharing deck)

1. The step-0 label: "Not checked" (the app's word today, and the ladder's) or "Not reviewed"
   (his 2026-10-24 words). "Reviewed" is the ladder's AI-review step, so one word should mean
   one thing.
2. Whether PUBLIC sharing of pages waits for the walled-off address (#217). The marketplace
   design says it does; programs in shared pages make that matter more.
