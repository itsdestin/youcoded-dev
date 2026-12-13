# What changed — the run folder format

The contract between the three parts of "What changed since last release": the **recorder** (inside
`shoot`, writes one `*.elements.json` beside each picture), the **comparer** (`compare.mjs`, writes
`changes.json` and the highlight pictures) and the **viewer**: the work board's Screens tab (`pages/work-board/renderer/make_changes.py <run>` turns a
run into `<run>/board/`; `node scripts/manage.mjs --changes <run>` shows it — Destin, 2026-11-04: the comparison
lives in the existing Screens tab and its picture popup, not a page of its own). The older stand-alone viewer
(`viewer/`, `serve.mjs`) was deleted 2026-12-13 with Destin's yes; it stays in git history. Keep / Not this is answered on the release review deck
(`review-deck.mjs`), not on the Screens tab (see `decisions.json` below).
Change this file first when a part needs a new field.

## Folder

```
<run>/
  run.json                             written by what-changed.mjs: { before: {label, commit, dir}, after: {...} } (labels for changes.json)
                                       plus photoCopy: {dir, borrowed, standIns} when the release side is its photo copy (what-changed/photo-copy.mjs)
  changes.json                         the comparer's result (below)
  before/<screen name>/<theme>.png     shoot's own --before/--after layout, untouched
  before/<screen name>/<theme>.elements.json
  after/<screen name>/<theme>.png
  after/<screen name>/<theme>.elements.json
  diff/<screen name>/<theme>.mask.png  changed pixels nothing in the element lists explains (optional)
```

## `*.elements.json` (recorder)

One per picture, measured after the screen is proven showing, at the moment the picture is taken.
Boxes are CSS pixels relative to the picture's top-left; the picture's `scale` turns them into
picture pixels.

```json
{
  "screen": "settings/about", "theme": "meadow-mist", "scale": 1.5,
  "viewport": { "w": 1440, "h": 900 },
  "elements": [
    {
      "id": 17,
      "kind": "control | text | image | field",
      "role": "button", "name": "Check for updates",
      "text": "Check for updates",
      "title": null, "placeholder": null,
      "box": { "x": 610, "y": 402, "w": 148, "h": 32 },
      "style": { "color": "...", "background": "...", "border": "...", "radius": "...", "font": "...", "opacity": "..." },
      "path": "dialog>section:nth(2)>button"
    }
  ]
}
```

Only what a person can see: skipped when `display:none`, `visibility:hidden`, zero size, fully
clipped or fully covered. Text inside a control belongs to the control (`text`), not a separate
`text` element.

## `changes.json` (comparer)

```json
{
  "before": { "label": "v1.3.3", "commit": "abc123" },
  "after":  { "label": "master", "commit": "def456" },
  "generatedAt": "2026-11-03T15:00:00Z",
  "themes": ["meadow-mist", "halftone-dimension"],
  "screens": [
    {
      "name": "settings/about", "theme": "meadow-mist",
      "status": "changed | unchanged | new | nobefore | removed | failed",
      "reason": "only when failed, new or nobefore: why",
      "whatsNew": "new only: one plain sentence saying what to look for (from the screen list's whats-new.ts)",
      "before": "before/settings/about/meadow-mist.png",
      "after": "after/settings/about/meadow-mist.png",
      "mask": "diff/settings/about/meadow-mist.mask.png",
      "scale": 1.5,
      "shift": { "y": 0 },
      "changes": [
        {
          "kind": "added | removed | scrolled | text | moved | restyled | pixels",
          "role": "button", "name": "Check for updates",
          "oldText": "Check for updates", "newText": "Look for updates",
          "words": [{ "same": "for updates" }, { "old": "Check", "new": "Look" }],
          "styleChanges": [{ "prop": "background", "from": "...", "to": "..." }],
          "side": "after",
          "box": { "x": 610, "y": 402, "w": 148, "h": 32 },
          "beforeBox": { "x": 610, "y": 380, "w": 148, "h": 32 }
        }
      ]
    }
  ]
}
```

- A `text` change may carry `field: "title" | "placeholder"` when it is a tooltip / hint that changed (absent = the visible words).
- Left out on purpose: a spinner glyph and a countdown (`resets in 2h 59m` vs `3h 0m`) change by themselves.
- `new` = the screen list marks the screen new in the app (`newIn: 'after'`, carried in the after side's manifest) and only the after side has it. `nobefore` = only the after side has a picture but the screen is not marked new: it existed in the release but was not on the release's photo list, or the release has no way to open it for a picture (its code predates the screen's photo switch: `reason` says "<release> cannot open it for a picture (…)"), so nothing is known about whether it changed. `removed` = only the before side has it. `failed` = either side's picture was not taken for another reason, such as a time-out (`reason` says which side and why); take it again.
- `box` is in CSS pixels on `side` (`removed` uses `before`; everything else `after`).
- `pixels` is a changed area no element explains (an icon, a picture, a border).
- `scrolled` is a piece shown on one side only that the other side still has, scrolled out of view (`way`: `out` = pushed below the visible part, `in` = came into view). Each `*.elements.json` carries `outOfView`: the controls and words out of view, each with `why`: `scrolled` (out of a scrolling area; `area` is that area's box) or `covered` (under another part of the screen, such as the page behind a popup). No box.
- `hidden: true` on an `added`, `removed` or `text` change: words only one side has that are not on the picture — scrolled away inside the screen's own panel, or only peeking in at its edge. No box; the board lists them as "below the visible part". Words covered by a popup, or scrolled away on the page behind it, never count.
- `edge` counts changes dropped because the piece only peeks in at its panel's edge (under 8 px, or under half, shown); words only one side has are kept as `hidden` instead.
- `outside` counts changes dropped because they sit outside a popup's own panel (on the page behind it, which is
  its own screen). Only screens whose panel covers well under the window are filtered this way.
- `shift` is a shared offset the comparer found (a row inserted above), reported once so the elements
  below are not each listed as `moved`.

## Edge cases the board relies on

- `removed` screen: `after` is `null`; only the before picture shows.
- `failed` screen: `before` / `after` may be absent; no picture shows.
- `moved` change: `beforeBox` is drawn dashed on the before picture.
- Counts: a screen name is "changed" when any of its themes is; "changed" includes removed. The board counts screen
  names (a name such as `chat` holds many situations, `chat#…`), so its numbers are smaller than `changes.json`'s
  picture counts.

## `decisions.json` (Destin's answers; written by `review-deck.mjs --collect`, read by `release-check.mjs`)

```json
{
  "run": "v1.3.3-2026-12-13", "generatedAt": "<the run's changes.json generatedAt>", "after": "def456", "updatedAt": "…",
  "required": { "<key>": { "places": ["settings/about", "…"], "label": "what he sees", "kind": "change | new" } },
  "answers":  { "<key>": { "verdict": "keep | not-this", "note": "", "places": ["…"], "fingerprint": "<sha1>", "decidedAt": "…" } }
}
```

- A key is one entry on the Screens tab's list: one change (it may show in many places: `places` lists them) or one new
  situation. `review-deck.mjs` reads the list from that page (`?entries=1`; it alone knows which differences are too small to
  ask about) and `--collect` writes it as `required`; screens that differ but are in no key are counted as "too small to see", not asked.
- `fingerprint` hashes the "after" pictures and statuses of the key's places in every theme. A retaken, different picture
  makes its answer count as unanswered. `required` is ignored when its `generatedAt` is not the run's (the run was compared again).
- One answer covers both themes. A new run folder has no `decisions.json`. A slide for a whole area of new screens answers every key in it.
- `screen-check-skipped.json` (`{skipped, reason, candidate, run, skippedAt}`) is his choice to skip the check for this release, written by `release-check.mjs --skip "<reason>"`.
