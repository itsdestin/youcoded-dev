---
paths:
  - "**/docs/index.html"
  - "**/docs/media/**"
  - "**/docs/site/**"
  - "**/docs/tools/gen-legal-pages.mjs"
  - "**/docs/privacy.html"
  - "**/docs/gallery/**"
  - "scripts/ui-review/**"
  - "**/desktop/src/renderer/dev/workbench/**"
  - "**/scripts/promo/**"
  - "**/docs/brand/**"
last_verified: 2026-12-21
verify:
  - path: scripts/ui-review/site-assets.sh
    contains: "docs/media"
  - path: scripts/ui-review/record.mjs
    contains: "waitForText"
  - path: scripts/ui-review/README.md
    contains: "Recording a loop"
  - path: scripts/ui-review/copy-preview.py
  - path: scripts/ui-review/embed-posters.mjs
    contains: "POSTER_THEMES"
  - path: youcoded/docs/index.html
    contains: "Appearance"
  - path: youcoded/docs/tools/gen-hero-mascots.py
    contains: "WARM_FACES"
  - path: youcoded/docs/tools/gen-og-image.mjs
    contains: "1600x840"
  - path: youcoded/docs/mascots/golden-sunbreak.rig.svg
  - path: youcoded/docs/brand/default-32.png
  - path: youcoded/desktop/src/renderer/dev/workbench/reply-script.ts
    contains: "splitTurns"
  - path: youcoded/desktop/src/renderer/dev/workbench/fixture-loader.ts
    contains: "turn_complete"
  - test: youcoded/desktop/tests/workbench-reply-script.test.ts
  - test: youcoded/desktop/tests/workbench-fixture-actions.test.ts
  - path: youcoded/docs/tools/gen-legal-pages.mjs
    contains: "changelog"
  - path: youcoded/.github/workflows/site-deploy.yml
    contains: "gen-legal-pages"
---

# Landing page (youcoded.ai) and demo clips

The site is `youcoded/docs/index.html`. Its pictures are never drawn: loops, stills and the live embed come from the real renderer through the workbench. **How-to: `scripts/ui-review/README.md` ("Recording a loop", "Editing copy on the site").** Name, logo, colours, voice and allowed claims: `docs/brand/README.md`. Compare looks on the real page with `scripts/site-variants/serve.py`.

- **Assets are generated, never hand-edited:** `bash scripts/ui-review/site-assets.sh <worktree>` rebuilds `docs/media/` and `docs/site/` (release checklist). It never touches `docs/gallery/idea-*.webp`; Destin changes those by hand, only when he asks (`site-idea-stills.sh`). Bump `?v=` on `og:image` or shared links keep the old picture.
- **Never write recordings under `docs/site/`:** `npm run build:site` empties it. Loops live in `docs/media/`.
- **One JSON scene per clip** (`scripts/ui-review/scenes/`). Wait with `waitFor`/`waitForText`, never a fixed `settle`, before clicking anything a scripted reply produces; the poster is the last frame. `record.mjs` films a fresh build of the current source.
- **The "model" is a fixture:** `?reply=<name>` plays `fixtures/replies/<name>.jsonl`, one `turn_complete` per turn; a conversation fixture must end with one. Guards: `workbench-reply-script`, `workbench-fixture-actions`, `mock-shim-window`.
- **The live embed:** its theme button clicks the app's own gear and Appearance row; never reload the iframe; it ignores the pointer until clicked; swap stills on `whenEmbedPainted()`, not `load`.
- **Copy:** "let me edit the website" means `site-copy-editor.py serve youcoded/docs/index.html`; proposed copy is reviewed with `copy-preview.py`, never a table, contact sheet or chat description. The footer's Anthropic sentence is verbatim; keep the spec's never-claim list (`docs/archive/specs/2026-08-27-landing-page-rebuild-design.md`, "Not in scope").
- **Privacy, Terms, Security and Changelog pages are generated** from the root `*.md` by `docs/tools/gen-legal-pages.mjs`; never edit the HTML. A new page needs a row there, a footer link and a `sitemap.xml` line. Guard: `legal-pages.test.mjs`.
