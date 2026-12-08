---
status: active
date: 2026-12-04
topic: Marketplace rebuild — where the design stands, what is decided, what is open
related-cards: 244, 245, 51, 52, 75, 90, 202, 217, 225, 248
branch: session/marketplace-update-faults (workspace repo; docs only — no app or marketplace code exists yet)
---

# Marketplace rebuild — start here

## What this is

It began (2026-11-12) as an investigation of plugin updates that are missed, stuck or do
nothing. Destin widened it twice:

- 2026-11-13: "think through this in the context of the marketplace more broadly … then knock
  all of the changes out in a row"; "the best, most correct, most perfect version of hte
  long-term marketplace … tired of … one-off patches".
- 2026-11-13: "the purpose of this design is to more thoughtfully design/think-through and
  build-out the final, completed, ideal version of my marketplace vision" — Pages, units of
  organization, filtering and sorting, curation, sentiment and safety, how parts of a plugin
  connect, and "GitHub for normies".

**Standing instruction (2026-11-14): "i want to figure out the broader marketplace design
first, as i'd said, then figure out how we are going to phase/card this." Until the design is
settled: no new cards, no drawn screens, no code. The build order in the designs is a sketch.**

## Stage

Design, in words. Two decks answered, one deck waiting. Nothing drawn, nothing built.

## The documents, and what each is for

| File | Role |
|---|---|
| `docs/active/specs/2026-11-13-marketplace-complete-design.md` | **The design.** Everything a user sees: units, one catalog, building on each other's work, finding, curation, sentiment and safety, full open-source apps (§9), Suggest to the author (§10). Deck answers are folded in where they apply. |
| `docs/active/specs/2026-11-13-marketplace-foundation-design.md` | The layer underneath: app-owned home, one install record, one install engine, migration. Technical; mine to decide except where it names a deck answer. |
| `docs/active/investigations/2026-11-12-marketplace-update-faults.md` | The fault reference (F1–F6 plus the sweep) and how install/update works today. Re-checked 2026-12-04; read its banner first. |
| `docs/active/design/2026-11-13-marketplace-overhaul/` | The decks (below). |
| `docs/active/specs/2026-12-04-pages-sharing-marketplace-boundary.md` on branch `session/90-pages-finish` | Who owns what between this work and Pages sharing. Not on this branch; read it there. |

## Decks

| Deck | State | Covers |
|---|---|---|
| `marketplace-overhaul` | Answered 2026-11-13 | Update rules, Updates tab, Docker rows, Todoist, Windows-only label, badge wording, Library warnings, app-owned folder, featured + comments |
| `marketplace-complete` | Answered 2026-11-14 | Units, single parts, one catalog, Create your own, siblings, publishing without GitHub, counting, safety ladder, order |
| `marketplace-apps-and-suggestions` | **Not answered.** Serve it again before asking. | Categories (two lists?), the Open Source Everything category source, full open-source apps (five items), Suggest to the author (three items), names of the two middle safety labels (added 2026-12-08) |

A fourth deck (`marketplace-vision-check`) was withdrawn unanswered and is in
`docs/archive/design/2026-11-13-marketplace-overhaul/`. It decides nothing.

## Decided by Destin (source: the two answers files)

- Updates follow the author's newest checked files; any published change is an update. Only
  built-ins update by themselves. Count on the Marketplace button, Updates tab, Update all,
  hourly check.
- Plugins move to a folder the app owns.
- Three units: listing, part, collection. A single skill can be a listing. People may download
  single parts. Collections can hold parts from many listings; everyone gets "Favorites".
- Per-project switches (#75, app PR #571) are folded into this work as one switch model.
- One marketplace for every kind, including Pages.
- "Create your own": the copy is an independent listing the person names; its page says
  "Originally forked from: X" with a button to see variants. Original and copies are equal
  siblings in search and ranking. History and the three update choices (Update and keep my
  changes / Replace with the new one / Keep mine) hold.
- Publishing without a GitHub account: YouCoded submits it, subject to the update and ownership
  rules written in the design (he asked for those to be thought through; they are drafted, not
  yet confirmed by him).
- Suggest to the author: yes in principle, own design (drafted in §10, on the waiting deck).
- Report a problem is separate from a safety report.
- Everyday listings first; a quality bar for browsing; automatic rows plus his picks, with
  cold-start rules because "we don't really have enough users".
- Counting: signed-in people only. The privacy promise is unchanged.
- An update that adds an ability asks first. The four-step safety ladder.
- 2026-12-08, on the Pages sharing deck (recorded in the boundary document): the step-0 safety
  label is "Not reviewed" everywhere, replacing "Not checked". Public page sharing is not
  staged behind the walled-off address (#217): "we should build this entire thing in its final
  state". Private sharing records nothing about recipients. Sharing is built whole in the Pages
  work; accounts is its own card (#340).
- 2026-12-08 evening, same deck: #217 is built in the Pages work now, as a general piece apps
  reuse. The marketplace is the primary way to share a page. Rows inside a listing (parts,
  abilities) can be opened to view the thing or ask the assistant about it. A page bundled with
  a skill or connection is this design's several-parts listing; the listing-detail layout is
  still undrawn and is this work's. "Add a page" opens the marketplace filtered to pages.
- After the foundation: finding and top spots, then trust, then Pages and new kinds
  (provisional, per the standing instruction).

Four of his morning answers pull against things he said earlier (Docker rows, badge wording,
Remove confirm, version-bump rule). How each was reconciled is in the complete design; none is
an open question now.

## Open, for Destin

1. Everything on the waiting deck: categories; who may add a full app; what the assistant may do
   inside one; where installed apps open from; how suggestions are chosen and where they go for
   authors who never joined.
2. The address of the Open Source Everything site, for its category list. Not found in the
   workspace or his notes.
3. The names of the two middle safety labels (waiting deck, Q-L1), now that step 0 is "Not
   reviewed".

## Open, technical (mine)

- Claude Code loading plugins from a `directory` marketplace: unverified; test under a
  throwaway HOME before the foundation relies on it.
- Whether real versions in the fallback list help or harm apps up to 1.3.3.
- Whether `~/.youcoded/mcp.json` is actually synced today.
- Live catalog count by kind. The ~4,156 figure is from 2026-08-31 and could not be recounted.
- Community submissions would be labelled as Anthropic's (`scripts/catalog/sources/wecoded.mjs`,
  `isOurs`). No community rows exist yet, so nothing is wrong today. It is a real bug waiting,
  and is fixed with the one-catalog work.
- The remaining items under "To settle in review round 1" in the foundation design.

## Other work that touches this

- **Pages sharing (card #90, `session/90-pages-finish`)** builds publish, install, Create your
  own, updates and private sharing for the page kind now, in parallel, using this design's names
  and record shape. Boundary document above. This work adopts its file-fingerprint function and
  its private-sharing design.
- **App PR #571 (`session/plugin-project-controls`)**: open since 2026-09-24, UI review
  pending. To be rebased onto the foundation's install record, not shipped beside it.
- **Branch `test-suite-rethink`**: unmerged; rewrites `marketplace-context.test.tsx`.
- **Card #134's error work** (merged) already changed install, uninstall and update-check
  failure behaviour; see the investigation's banner.

## Next step

Destin answers the waiting deck. Then the design is read through once as a whole for him to
confirm, and only then are phasing and cards decided with him.
