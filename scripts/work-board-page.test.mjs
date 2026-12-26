// Guards on the drawn Work board page. Run: node --test scripts/work-board-page.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildPage } from './manage.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(HERE, '..');
const release = { ok: false, reason: 'test' };

test('inside YouCoded every button that says "Not built yet" in a browser has a real job', () => {
  // WHY (2026-11-11): each chat's "Resume chat" button in an item's chat list had no handler, so inside the app it only showed "Not built yet"
  const page = buildPage(root, { pageMode: true, tidy: { deps: [], idle: [] }, release });
  const labels = new Set();
  for (const m of page.matchAll(/<button[^>]*\bdata-does\b[^>]*>([^<]+)<\/button>/g)) if (!/data-tidy-prompt/.test(m[0])) labels.add(m[1].trim());
  for (const m of page.matchAll(/<button class="mitem"[^>]*role="menuitem"[^>]*data-does[^>]*><span>([^<]+)<\/span>/g)) labels.add(m[1].trim());
  const acts = new Set([...fs.readFileSync(path.join(HERE, '..', 'pages', 'work-board', 'renderer', 'page_mode.py'), 'utf8').matchAll(/^\s*'([^']+)':\s*(?:async\s*)?(?:\(|id=>)/gm)].map((m) => m[1]));
  assert.ok(labels.size > 3, 'found the buttons');
  // WHY no exceptions (Destin, 2026-11-14: "remove"): the three placeholder buttons are gone, so every button must have a job
  for (const gone of ['What changed last time', 'Leave a note', "That's wrong"]) assert.ok(!page.includes(`>${gone}</button>`), `${gone} is back`);
  const free = new Set([...fs.readFileSync(path.join(HERE, '..', 'pages', 'work-board', 'renderer', 'page_mode.py'), 'utf8').matchAll(/^\s*'([^']+)':\(\)=>/gm)].map((m) => m[1]));
  const dead = [...labels].filter((l) => !acts.has(l) && !free.has(l) && !l.includes('${'));
  assert.deepEqual(dead, [], `no handler inside YouCoded for: ${dead.join(', ')}`);
});

test('no stale typed-in dates remain in the board', () => {
  const dir = path.join(root, 'pages', 'work-board', 'renderer');
  const vision = fs.readFileSync(path.join(dir, 'vision_tab.py'), 'utf8');
  assert.ok(!/>=\s*'2026-\d\d-\d\d'/.test(vision), 'a typed cutoff date is back in Big picture');
  assert.ok(!/'Facts as of Oct 12'|>Facts as of Oct 12</.test(fs.readFileSync(path.join(dir, 'build.py'), 'utf8')));
  assert.ok(!/BUGS\s*=/.test(fs.readFileSync(path.join(dir, 'build.py'), 'utf8')));
});

test('the board starts itself up when put into an already-loaded page, as YouCoded does', () => {
  // WHY (Destin, 2026-11-11: "still visual issues on the board, like this spacing"): the app's shell (pages/work-board/page.html)
  // announces DOMContentLoaded on `document`, which never reaches a listener on `window`. The board listened on `window`, so inside
  // the app its setup never ran: the search row stayed in the scrolling body, flush against the first card. Measured in a copy of
  // the shell: gap 0px before, 28px after.
  const page = buildPage(root, { pageMode: true, tidy: { deps: [], idle: [] }, release });
  const bare = [...page.matchAll(/(^|[^.\w])addEventListener\('DOMContentLoaded'/gm)];
  assert.equal(bare.length, 0, 'a window-level DOMContentLoaded listener is back: it never fires inside YouCoded');
  assert.ok(page.includes("document.addEventListener('DOMContentLoaded',boot)"), 'setup listens on document');
  assert.ok(page.includes("if(document.readyState!=='loading')setTimeout(boot,0)"), 'setup also runs when the page had already loaded');
});

test('a folding section lights and rings as one whole box, never just its header row', () => {
  // WHY (Destin, 2026-11-12, with a screenshot): the keyboard ring sat on the header row alone, sticking out past the box and
  // cutting across the first item; an open section's hover tinted only a rounded strip over its header. Guide: "Pointing at a
  // folded box lights the whole box — open or closed — never a strip across its header".
  const page = buildPage(root, { pageMode: true, tidy: { deps: [], idle: [] }, release });
  assert.ok(page.includes('.lgroup:has(> summary:focus-visible){outline:2px solid var(--accent)'), 'ring is on the section box');
  assert.ok(page.includes('.fold:has(> summary:focus-visible){outline:2px solid var(--accent)'), 'ring is on the fold box');
  assert.ok(!/\.lgroup\[open\] > \.lghead:hover\{background/.test(page), 'the header-only hover strip is back');
  assert.ok(page.includes('.lgroup:has(> summary:hover){background'), 'a section lights as a whole, open or closed');
  // WHY (Destin, 2026-11-12: "the whole cards still seem to flicker when i expand them"): measured on a real click, the fill
  // changed four times in half a second because closed, pressed and open each had their own. One fill, no press step.
  assert.ok(!/\.lgroup(\[open\]|:not\(\[open\]\))[^{}]*summary:(hover|active)/.test(page), 'open and closed sections have different fills again: opening one flickers');
  assert.ok(!/\.lgroup[^{}]*summary:active/.test(page), 'a press fill on sections is back: opening one flickers');
});

test('at phone width an item card keeps its tick box beside the name and its buttons last', () => {
  // WHY (2026-11-13, seen at 390px in the ivory theme): the old phone rule stacked the card's top row in a column,
  // which stranded the tick box on its own line, put the buttons above the labels, and cut the labels off.
  const css = fs.readFileSync(path.join(HERE, '..', 'pages', 'work-board', 'renderer', 'today_tab.py'), 'utf8');
  assert.ok(!/\.ctop\{flex-direction:column\}/.test(css), 'the column stack is back: the tick box sits alone above the name on a phone');
  assert.match(css, /\.crow > \.ctop\{display:contents\}/);
  assert.match(css, /\.crow \.acts\{order:3/);
  assert.match(css, /\.cchips\{flex-wrap:wrap;overflow:visible\}/);
});

test('Big picture has no hand-dated "Became real" card, and Shipped lists merged work items', () => {
  // WHY (Destin, 2026-11-14: "drop 'became real' and just use shipped … fill in automatically"): the card read dates
  // typed by hand that nobody kept up; the Shipped list now comes from docs/shipped.md and each row opens its work item.
  const v = fs.readFileSync(path.join(HERE, '..', 'pages', 'work-board', 'renderer', 'vision_tab.py'), 'utf8');
  assert.ok(!/Became real in the last 30 days/.test(v), 'the hand-dated card is back');
  assert.match(v, /shipped:\{t:'Shipped in the last 30 days'[\s\S]*?SHIPPED\.filter\(x=>x\.date>=cut\)/);
  assert.match(v, /row:x=>`<button class="row rowbtn" data-card-open=/);
});

test('a photograph of the Screens tab can wait for its lazy pictures (no early, blank tiles)', () => {
  // WHY (Destin, 2026-12-13: "several tiles with blank pictures"): the pictures were fine; the still photo was taken before the lazy
  // ones in view had loaded. scrollBoardTo scrolls and resolves only when every picture in view is there, or says how many are not.
  const page = buildPage(root, { pageMode: true, tidy: { deps: [], idle: [] }, release });
  assert.match(page, /window\.scrollBoardTo=function/);
  assert.match(page, /pictures in view did not load/);
});
