// scripts/ui-review/tests/deck-render.test.mjs
// Builds the fixture deck, serves it with review-cards.py serve, and drives headless
// Chrome over raw CDP: no console errors, the layout the page chose at three sizes, the answer
// container on screen, and a Yes + Save & Next that lands in the answers file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
// WHY the driver is not in this file any more: `review-cards.py preview` needs the same
// headless-Chrome driver, and two copies would drift. deck/render.mjs owns it now.
import { cdp, renderDeck } from '../deck/render.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), RC = join(HERE, '..', 'review-cards.py');
// WHY: review-cards.py opens a deck on the theme the live app is on, read from
// ~/.claude/youcoded-appearance.json. Point every python3 child (they inherit this env) at a
// file that does not exist, so these renders assert the fixture's own first theme instead of
// whichever theme this machine happens to be using today.
process.env.YOUCODED_APPEARANCE_FILE = join(tmpdir(), 'deck-render-no-appearance.json');
const freePort = () => new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const sleep = ms => new Promise(r => setTimeout(r, ms));

test('deck renders at three sizes and records an answer', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-'));
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import make_fixture; print(make_fixture(${JSON.stringify(tmp)}, clip=True))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('deck.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let srvOut = ''; srv.stdout.on('data', d => srvOut += d);
  try {
    await sleep(800);
    const url = `http://127.0.0.1:${port}/fixture.html`;
    // The rule from spec §3.4, applied to the scores the page publishes: B/C/D must beat A by >5% to win;
    // best under 50% → compact. At 400 px wide two 400 px crops side by side reach only ~39%, so compact is certain there (at 520 they still fit at 51% — measured 2026-08-27).
    const expected = scores => { let best = 'A'; for (const k of ['B', 'C', 'D']) if (scores[k] > scores[best] * 1.05) best = k; return scores[best] < 0.5 ? 'compact' : best; };
    for (const size of ['1920x1080', '1100x900', '400x760']) {
      const [w, h] = size.split('x').map(Number); const c = await cdp(await freePort(), w, h);
      try {
        await c.send('Page.navigate', { url: url + '?step=2' });
        for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
        await sleep(400);
        assert.deepEqual(c.errors, [], size);
        const scores = JSON.parse(await c.evaluate('document.body.dataset.scores'));
        assert.equal(await c.evaluate('document.body.dataset.layout'), expected(scores), size + ' ' + JSON.stringify(scores));
        if (size === '400x760') assert.equal(await c.evaluate('document.body.dataset.layout'), 'compact', size);
        // Wide windows fit the answer row on screen. A narrow (compact) window scrolls to it: the row is NOT pinned there (Destin, round 19: "remove this
        // stupid floating shit"), so it must be reachable by scrolling and never pinned or shadowed.
        if (size !== '400x760') assert.equal(await c.evaluate("getComputedStyle(document.querySelector('.controls')).display !== 'none' && document.querySelector('.controls').getBoundingClientRect().bottom <= innerHeight"), true, size + ' controls on screen');
        else assert.deepEqual(JSON.parse(await c.evaluate("(()=>{const k=getComputedStyle(document.querySelector('.controls'));return JSON.stringify([k.position==='sticky'||k.position==='fixed', k.boxShadow!=='none']);})()")), [false, false], 'compact answer row is not a floating bar');
        // ONE decision card at every width: the question, the options and the answer row share a border (round 19 ended the compact exception).
        const merged = await c.evaluate("(()=>{const d=document.querySelector('.decide'),cs=getComputedStyle(d);"
          + "return cs.display !== 'contents' && cs.borderTopWidth !== '0px' && d.contains(document.querySelector('.info')) && d.contains(document.querySelector('.controls'));})()");
        assert.equal(merged, true, size + ' one decision card');
        assert.equal(await c.evaluate("document.querySelectorAll('#inner .frame').length"), 2, size);
        assert.equal(await c.evaluate("document.querySelector('#inner .box').style.left"), '25%', size + ' measured box');
        if (size === '1100x900') {
          await c.evaluate("document.querySelector('.ans[data-v=yes]').click()");
          assert.equal(await c.evaluate("document.querySelector('#save').disabled"), false);
          await c.evaluate("document.querySelector('#note').value='fine'; document.querySelector('#note').dispatchEvent(new Event('input'))");
          await c.evaluate("document.querySelector('#save').click()"); await sleep(600);
          assert.equal(await c.evaluate("document.querySelector('#wtitle').textContent"), 'Home');
          assert.equal(await c.evaluate("document.querySelector('#count').textContent"), 'step 3 of 4 · 1 answered');
          // Prev/Next state, pinned because it is EASY TO LOSE SILENTLY: on 2026-09-03 an
          // edit ended a line in a `//` comment and swallowed these three assignments into
          // it. Every other assertion in this suite still passed.
          assert.equal(await c.evaluate("document.querySelector('#prev').disabled"), false, 'Prev live off step 1');
          assert.equal(await c.evaluate("document.querySelector('#next').textContent"), 'Next ›');
          await c.send('Page.navigate', { url: url + '?step=1' });
          for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
          assert.equal(await c.evaluate("document.querySelector('#prev').disabled"), true, 'Prev dead on the first step');
          await c.send('Page.navigate', { url: url + '?step=4' });
          for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
          assert.equal(await c.evaluate("document.querySelector('#next').disabled"), true, 'Next dead on the last step');
          assert.equal(await c.evaluate("document.querySelector('#next').textContent"), 'Last step');
          await c.send('Page.navigate', { url: url + '?step=3' });
          for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
          // CLIP step: a <video> per run, the replay button shown, no theme thumbs, no console errors
          await c.send('Page.navigate', { url: url + '?step=4' });
          for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
          await sleep(400);
          assert.deepEqual(c.errors, [], 'clip step');
          assert.equal(await c.evaluate("document.querySelectorAll('#inner video').length"), 2, 'clip videos');
          assert.equal(await c.evaluate("document.querySelector('#replay').hidden"), false, 'replay shown');
          assert.equal(await c.evaluate("[...document.querySelectorAll('#inner video')].every(v => v.paused)"), true, 'clips start paused');
          await c.evaluate("document.querySelector('#replay').click()"); await sleep(300);
          assert.equal(await c.evaluate("[...document.querySelectorAll('#inner video')].every(v => !v.paused)"), true, 'replay plays both');
          assert.equal(await c.evaluate("document.querySelectorAll('#thumbs .thumb').length"), 0, 'no theme thumbs on a clip');
        }
      } finally { c.close(); }
    }
    const answers = JSON.parse(readFileSync(join(dirname(spec), 'deck.answers.json'), 'utf8'));
    assert.equal(answers.answers['S-2'].v, 'yes'); assert.equal(answers.answers['S-2'].note, 'fine'); assert.equal(answers.answers['S-2'].theme, 'midnight');
    // submit ends the server with the summary on stdout
    await fetch(`http://127.0.0.1:${port}/submit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(answers) });
    const code = await new Promise(r => srv.on('exit', r));
    assert.equal(code, 0); assert.match(srvOut, /fixture · submitted .* · 1 yes · 0 no · 0 other · 3 skipped/); assert.match(srvOut, /S-2 yes — "fine"/);
    assert.equal(existsSync(join(dirname(spec), 'deck.serve.json')), false);
  } finally { if (srv.exitCode === null) srv.kill(); }
});

// Two defects seen in real decks at 1440x900 on 2026-09-04 (Task 4): (1) a long step `path`
// (the uppercase eyebrow beside the surface title) ran under the progress bar and the Next
// button — reproduced below, and confirmed RED against the pre-fix CSS (`.nav`'s own
// `min-width:0` let it collapse to a literal 0px box once `.where` had nothing capping how
// much of the row it could claim; `.nav`'s children then overflowed it, centered on the
// collapsed point, sliding backward under the path text). (2) a picture DECIDE step's side
// column sliced its third option and the Risk card off below the fold, with the answer
// buttons scrolling away too. The column assertions below did NOT reproduce against any
// fixture built for this task, including far more option/risk text than a real deck would
// carry — `.info`'s pre-existing `overflow:auto` already lets it shrink and scroll on its own
// (see the CSS comment on `.col-right .decide`). They stay as a pinning test for the stated
// invariant (info scrolls, controls never leaves the viewport, the third card is reachable)
// rather than as a demonstrated regression.
test('header never runs under the nav, and the side column scrolls instead of slicing', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-longpath-'));
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import make_fixture; print(make_fixture(${JSON.stringify(tmp)}, long_path=True))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('deck.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await sleep(800);
    const url = `http://127.0.0.1:${port}/fixture.html`;
    // The header measurement: at both sizes, #wsub (the eyebrow) must never run past .nav's
    // left edge — checked on step 1, which carries the 90-character path. At 1280 the existing
    // <1400px media query hides #wsub entirely, so the check there is trivially true; it stays
    // in the loop because the fix must hold at both sizes it is asked for.
    //
    // Fix (2026-09-05): `.nav`'s OWN bounding box is not enough on its own — `.nav` has
    // `min-width:0`, so when the row runs out of room .nav can be shrunk to a LITERAL 0px box
    // (confirmed by measurement: navL === navR pre-fix at this path length) while its children
    // (`.steps`, `#prev`, `#next`) keep their real widths and, centered on that now-degenerate
    // point, spill out past it in both directions — sitting UNDER #wsub on the left and under
    // #count on the right. `.nav.left` is always `#wsub`'s own right edge plus one gap by
    // construction of a flex row, so comparing against it alone is trivially true whether or
    // not the row actually collapsed — it never catches this. `#prev` (the first real content
    // inside `.nav`) is what actually slides under #wsub, so it is the one that must clear it.
    for (const [w, h] of [[1440, 900], [1280, 800]]) {
      const c = await cdp(await freePort(), w, h);
      try {
        await c.send('Page.navigate', { url: url + '?step=1' });
        for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
        await sleep(300);
        assert.deepEqual(c.errors, [], `${w}x${h} step 1`);
        const clear = await c.evaluate("document.querySelector('#wsub').getBoundingClientRect().right <= document.querySelector('.nav').getBoundingClientRect().left");
        assert.equal(clear, true, `${w}x${h}: the header (#wsub) never runs under the nav`);
        const prevClear = await c.evaluate("document.querySelector('#wsub').getBoundingClientRect().right <= document.querySelector('#prev').getBoundingClientRect().left");
        assert.equal(prevClear, true, `${w}x${h}: the Prev button (the nav's real leftmost content) never sits under #wsub`);
        if (w === 1440) {
          assert.notEqual(await c.evaluate("getComputedStyle(document.querySelector('#wsub')).display"), 'none', '#wsub is still visible at 1440');
        }
      } finally { c.close(); }
    }
    // The column measurement: S-5 is the fixture's decide step (three long options + a Risk
    // card) — open it at 1440x900 and check the side column scrolls instead of slicing.
    const c = await cdp(await freePort(), 1440, 900);
    try {
      await c.send('Page.navigate', { url: url + '?step=5' });
      for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
      await sleep(300);
      assert.deepEqual(c.errors, [], 'S-5 console');
      const layout = await c.evaluate('document.body.dataset.layout');
      assert.ok(layout === 'B' || layout === 'C', `S-5 should keep the side column (B or C), got ${layout}`);
      assert.equal(await c.evaluate("document.querySelector('.controls').getBoundingClientRect().bottom <= innerHeight"), true, 'the answer row stays inside the viewport');
      assert.equal(await c.evaluate("document.querySelector('.info').scrollHeight > document.querySelector('.info').clientHeight"), true, '.info has more content than it can show — it scrolls');
      // Scroll .info to the bottom and confirm the third option card is fully inside it —
      // "reachable", not sliced off past the column's own bottom edge.
      const reachable = await c.evaluate(`(() => {
        const info = document.querySelector('.info');
        info.scrollTop = info.scrollHeight;
        const cards = document.querySelectorAll('.card.option');
        const third = cards[cards.length - 1];
        return third.getBoundingClientRect().bottom <= info.getBoundingClientRect().bottom + 1;
      })()`);
      assert.equal(reachable, true, 'the third option card is reachable by scrolling .info');
    } finally { c.close(); }
  } finally { if (srv.exitCode === null) srv.kill(); }
});

// The SHORT case of the same header. A 14ch min-width floor on `.id` reserved 91.3px for the
// word "Home" (33.6px of text) and, because `.where` clips its overflow, left the subtitle
// "Chat" rendered at 0px wide — Destin: "a bunch of unnecessary empty blank space in the
// header?" (2026-09-05). Both halves are pinned: no dead space, and no truncation of a
// subtitle that fits.
test('a short surface name takes only its own width, and the subtitle beside it is not clipped', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-shorthead-'));
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import make_fixture; print(make_fixture(${JSON.stringify(tmp)}))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('deck.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const c = await cdp(await freePort(), 1440, 900);
  try {
    await sleep(800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/fixture.html?step=1` });
    for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
    await sleep(300);
    // The name's box must be its own text, not a reserved minimum: measure the text itself.
    const m = JSON.parse(await c.evaluate(`(() => {
      const t = document.querySelector('#wtitle'), s = document.querySelector('#wsub');
      const p = document.createElement('span');
      p.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + getComputedStyle(t).font;
      p.textContent = t.textContent; document.body.appendChild(p);
      const natTitle = p.getBoundingClientRect().width; p.remove();
      return JSON.stringify({ titleW: t.getBoundingClientRect().width, natTitle,
        subW: s.getBoundingClientRect().width, subClipped: s.scrollWidth > s.clientWidth + 1 });
    })()`));
    assert.ok(m.titleW < m.natTitle + 4, `the surface name reserves no dead space: box ${m.titleW}px for ${m.natTitle}px of text`);
    assert.equal(m.subClipped, false, 'a subtitle that fits is not ellipsized');
    assert.ok(m.subW > 0, `the subtitle is actually drawn (got ${m.subW}px wide)`);
    assert.deepEqual(c.errors, []);
  } finally { c.close(); srv.kill(); }
});

// ── LIVE panes ────────────────────────────────────────────────────────────────────────────
// A stub pane server stands in for the workbench: same two messages the real route sends
// (a height on load, a theme swap in place), no Vite, no app, no ImageMagick. `--no-live`
// keeps `serve` from trying to boot a real workbench for the fixture's imaginary worktree.
test('live step: panes, label theme row that does not reload them, no picking by pane', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-live-'));
  // The stub server has to outlive this process's setup, so it runs in its own python.
  const stub = spawn('python3', ['-c',
    `import sys, time; sys.path.insert(0, ${JSON.stringify(HERE)});\n` +
    `from fixture import LivePaneServer\n` +
    `s = LivePaneServer()\n` +
    `print(s.base, flush=True)\n` +
    `time.sleep(300)`], { stdio: ['ignore', 'pipe', 'pipe'] });
  const base = await new Promise((res, rej) => {
    let out = ''; stub.stdout.on('data', d => { out += d; if (out.includes('\n')) res(out.trim()); });
    stub.stderr.on('data', d => rej(new Error(String(d))));
    setTimeout(() => rej(new Error('stub pane server never printed its address')), 10000);
  });
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import live_spec; print(live_spec(${JSON.stringify(tmp)}, base=${JSON.stringify(base)}))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('live.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--no-live', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const url = `http://127.0.0.1:${port}/live.html`;
  const c = await cdp(await freePort(), 1600, 1000);
  try {
    await sleep(800);
    // Collect what the panes say about themselves. Installed before navigation so the
    // load-time announcements are not missed.
    await c.send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__acks=[];addEventListener('message',e=>{if(e.data&&String(e.data.type||'').startsWith('stub:'))window.__acks.push(e.data);});" });
    await c.send('Page.navigate', { url: url + '?step=1' });
    for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
    await sleep(700);
    assert.deepEqual(c.errors, [], 'live step console');

    // Its own layout — none of layout()'s natural-size scoring applies, and __deckReady must
    // still be set or this very test would have hung instead of failing.
    assert.equal(await c.evaluate('document.body.dataset.layout'), 'live');
    assert.equal(await c.evaluate("document.querySelectorAll('#inner iframe').length"), 2, 'one pane per variant');
    // The pane MEASURED 420 while the spec declared nothing (so the deck started at its 360
    // default). Measured wins — a deck-level guess that is too small clips the design's right
    // edge with nothing to say so, which is exactly what happened on 2026-08-31.
    assert.equal(await c.evaluate("document.querySelector('#inner iframe').style.width"), '420px', 'width the pane measured for itself');
    assert.equal(await c.evaluate("document.querySelector('#inner iframe').style.height"), '220px', 'height the pane measured for itself');
    // The fit rule: a row of panes wraps rather than scrolling sideways, and the stage takes
    // only the height the panes need so the question sits directly beneath them.
    assert.equal(await c.evaluate("getComputedStyle(document.querySelector('.stage .inner')).flexWrap"), 'wrap', 'panes wrap');
    assert.equal(await c.evaluate("document.querySelector('.stage').scrollWidth <= document.querySelector('.stage').clientWidth"), true, 'no sideways scroll');
    assert.equal(await c.evaluate("document.querySelector('#content').classList.contains('live-fit') || document.querySelector('#content').classList.contains('col-right')"), true, 'live fit layout');
    // The lettered chip must not weld itself to the label ("aCard and row"). Measured as
    // actual space, whichever way it is produced — the first fix used a margin, the caption
    // is now a flex row with a gap, and the test should not care which.
    const air = await c.evaluate("(()=>{const k=document.querySelector('#inner figcaption .key');"
      + "return (parseFloat(getComputedStyle(k).marginRight)||0) + (parseFloat(getComputedStyle(k.parentElement).columnGap)||0);})()");
    assert.ok(air >= 4, `letter chip has air after it (got ${air}px)`);
    // The theme row goes inline on a live step at ANY width — a wide row of panes pushes the
    // absolute side column off the edge of the window and the buttons get cut in half.
    assert.equal(await c.evaluate("document.body.classList.contains('thumbs-inline')"), true, 'theme row inline');
    assert.equal(await c.evaluate("document.querySelector('#thumbs').getBoundingClientRect().right <= innerWidth"), true, 'theme row on screen');

    // Zoom off; the magnifier has no image to work from and hides itself.
    // COMPUTED display, not the .hidden property: `.zoom` sets display:inline-flex, which
    // outranks [hidden], so the property read `true` while the pill stayed on screen.
    assert.equal(await c.evaluate("getComputedStyle(document.querySelector('#zoom')).display"), 'none', 'zoom really hidden');
    assert.equal(await c.evaluate("document.querySelector('#zoom').getBoundingClientRect().width"), 0, 'and takes no space');
    assert.equal(await c.evaluate("getComputedStyle(document.querySelector('#loupe')).display"), 'none', 'no magnifier');
    assert.equal(await c.evaluate("document.querySelector('#livehint').hidden"), false, 'focus hint shown');

    // Pop-out: the same address, in a new tab.
    assert.equal(await c.evaluate("document.querySelectorAll('#inner .popout').length"), 2, 'a pop-out per pane');
    // It opens a window, so it reads and looks like something you press — not bare link text.
    assert.match(await c.evaluate("document.querySelector('#inner .popout').textContent"), /Open in New Window/);
    assert.notEqual(await c.evaluate("getComputedStyle(document.querySelector('#inner .popout')).borderTopWidth"), '0px', 'the pop-out is a button, not a link');
    // "A." reads as a label; a bare capital ran straight into the words after it.
    assert.match(await c.evaluate("document.querySelector('#inner figcaption .key').textContent"), /^\w\.$/, 'lettered and stopped');
    assert.notEqual(await c.evaluate("getComputedStyle(document.querySelector('#inner figcaption .key')).color"), await c.evaluate("getComputedStyle(document.querySelector('#inner figcaption')).color"), 'the letter is coloured, not the caption grey');
    assert.equal(await c.evaluate("document.querySelector('#inner .popout').getAttribute('href') === document.querySelector('#inner iframe').src"), true, 'pop-out opens the pane');
    assert.equal(await c.evaluate("document.querySelector('#inner .popout').target"), '_blank');

    // Theme row is labels, and switching must not rebuild the panes.
    assert.equal(await c.evaluate("document.querySelectorAll('#thumbs .thumb').length"), 2, 'a button per deck theme');
    assert.equal(await c.evaluate("document.querySelectorAll('#thumbs .thumb img').length"), 0, 'labels, not thumbnails');
    // A pane must arrive wearing the DECK's theme, not the one baked into its address at
    // build time — otherwise switching theme on step 1 leaves step 2's panes on the old one.
    assert.deepEqual(await c.evaluate("[...new Set(window.__acks.filter(a=>a.type==='stub:theme').map(a=>a.theme))]"), ['midnight'],
      'panes are told the theme on load, with no click');
    assert.equal(await c.evaluate("document.querySelectorAll('#inner iframe[data-applied-theme=midnight]').length"), 2,
      'both panes acknowledge painted theme before a preview claims they are ready');
    const loadedIds = await c.evaluate("JSON.stringify(window.__acks.filter(a=>a.type==='stub:loaded').map(a=>a.id).sort())");
    assert.equal(JSON.parse(loadedIds).length, 2, 'both panes announced themselves');
    await c.evaluate("[...document.querySelectorAll('#thumbs .thumb')].find(b=>b.dataset.v==='light').click()"); await sleep(500);
    const acks = JSON.parse(await c.evaluate("JSON.stringify(window.__acks)"));
    const themed = acks.filter(a => a.type === 'stub:theme' && a.theme === 'light');
    assert.equal(themed.length, 2, 'the swap reached both panes');
    assert.deepEqual(acks.filter(a => a.type === 'stub:loaded').map(a => a.id).sort(), JSON.parse(loadedIds),
      'panes were NOT reloaded — a reload would mint new ids and re-announce');
    assert.deepEqual(themed.map(a => a.id).sort(), JSON.parse(loadedIds), 'same documents answered');
    assert.equal(await c.evaluate("document.documentElement.dataset.theme"), 'light', 'deck chrome followed');

    // A click inside a pane is an interaction with the candidate, never an answer.
    assert.equal(await c.evaluate("document.querySelectorAll('#inner .frame.pickable').length"), 0, 'panes are not pickable');
    await c.evaluate("document.querySelector('#inner .frame').click()"); await sleep(200);
    assert.equal(await c.evaluate("document.querySelector('#save').disabled"), true, 'clicking a pane recorded nothing');
    // The lettered card does answer, exactly as it does for a picture pick-one.
    assert.equal(await c.evaluate("document.querySelectorAll('.card.variant').length"), 2, 'a card per candidate');
    await c.evaluate("document.querySelector('.card.variant[data-pick=b]').click()"); await sleep(300);
    assert.equal(await c.evaluate("document.querySelector('#save').disabled"), false, 'the card answered');
    assert.equal(await c.evaluate("document.querySelector('.card.variant[data-pick=b]').classList.contains('on')"), true, 'the picked card is marked');
    // ONE decision row, not two. The options live on the cards; the answer row carries only
    // what a card cannot say.
    assert.equal(await c.evaluate("document.querySelectorAll('.ans[data-v=pick]').length"), 0, 'no lettered buttons repeating the cards');
    assert.deepEqual(await c.evaluate("[...document.querySelectorAll('.ans')].map(b=>b.dataset.v)"), ['no', 'other'], 'None of these + Other only');
    // A tall design is never sliced: the pane gets its full measured height and the STAGE scrolls.
    assert.equal(await c.evaluate("document.querySelector('#inner iframe').style.height"), '220px', 'full measured height');
    assert.equal(await c.evaluate("getComputedStyle(document.querySelector('#stage')).overflow"), 'auto', 'the stage is what scrolls');
    // WHY either word: the browser updated around 2026-12-16 and now reports flex-start as 'flow-start'; both mean the panes sit at the top.
    assert.match(await c.evaluate("getComputedStyle(document.querySelector('#inner')).alignItems"), /^(flex|flow)-start$/, 'panes top-aligned');

    // The try-this step is a yes/no over one pane.
    await c.send('Page.navigate', { url: url + '?step=2' });
    for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
    await sleep(500);
    assert.equal(await c.evaluate("document.querySelectorAll('#inner iframe').length"), 1, 'one pane');
    assert.equal(await c.evaluate("!!document.querySelector('.ans[data-v=yes]')"), true, 'yes/no, not pick');
    assert.deepEqual(c.errors, [], 'try-this console');
  } finally { c.close(); stub.kill(); if (srv.exitCode === null) srv.kill(); }
});

test('live step: a stopped app server says so, with the command that starts it', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-down-'));
  const dead = await freePort();   // nothing is listening here
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import live_spec; print(live_spec(${JSON.stringify(tmp)}, base='http://127.0.0.1:${dead}'))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('live.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--no-live', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const c = await cdp(await freePort(), 1400, 900);
  try {
    await sleep(800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/live.html?step=1` });
    for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
    await sleep(600);
    // This is also what an ARCHIVED review shows: live panes do not replay.
    const text = await c.evaluate("document.querySelector('#inner .down') && document.querySelector('#inner .down').textContent");
    assert.ok(text && text.trim().length > 40, 'the not-running card renders with text in it, never a blank rectangle');
    assert.match(text, /not running/);
    assert.match(text, new RegExp(String(dead)), 'names the address that did not answer');
    assert.match(text, /run-workbench\.sh/, 'names the command that starts it');
    assert.equal(await c.evaluate("document.querySelectorAll('#inner iframe').length"), 0, 'no dead iframes left behind');
  } finally { c.close(); if (srv.exitCode === null) srv.kill(); }
});

test('a question deck opens as pages and answers every question on one', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-words-'));
  // Fix (2026-09-05): the pages rewrite (task 3) dropped the finish-screen "Yes" pin — Q-4 is
  // the fixture's only `question`-kind step (Yes/No/Don't know), and it already answers Don't
  // know here, so a SECOND question-kind step (Q-5) is added just for this test so the finish
  // screen has to show one cell reading "Yes" and a different cell reading "Don't know" at the
  // same time, instead of one step's answer overwritten by the other's (which is all a single
  // step could ever prove). Kept local to this test — the shared words_spec fixture (and every
  // other test's step counts) is untouched.
  const py = `import sys, json; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p))
raw['steps'].append({'id': 'Q-5', 'words': True, 'surface': 'Games', 'path': 'Questions',
    'headline': 'Should an unanswered invite expire on its own?',
    'today': 'An invite waits forever until it is accepted or declined.',
    'problem': 'A stale invite from weeks ago still shows up as new.',
    'proposal': 'Invites disappear on their own after a day.'})
json.dump(raw, open(p, 'w'))
print(p)`;
  const fx = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('questions.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await sleep(800);
    const c = await cdp(await freePort(), 1440, 900);
    try {
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` });
      for (let i = 0; i < 40 && !(await c.evaluate('window.__deckReady === true')); i++) await sleep(100);
      // A words-only deck is PAGES now: the fixture's marker splits Q-1/Q-2 from Q-3/Q-4.
      assert.equal(await c.evaluate('document.body.dataset.layout'), 'pages');
      assert.equal(await c.evaluate("getComputedStyle(document.querySelector('#stage')).display"), 'none');
      assert.equal(await c.evaluate("document.querySelectorAll('#steps span').length"), 2, 'one segment per page');
      assert.equal(await c.evaluate("document.querySelectorAll('article.q').length"), 2, 'both questions of page 1');
      assert.deepEqual(await c.evaluate("[...document.querySelectorAll('article.q')].map(a=>a.dataset.id)"), ['Q-1', 'Q-2']);
      // The column is capped, and wide enough for the three explanations to sit side by side —
      // Destin, 2026-09-06: "do 3 cards side-by-side horizontally". At 760px they were three
      // screens of scrolling before the first thing he can answer.
      assert.ok(await c.evaluate("document.querySelector('#cards').getBoundingClientRect().width <= 1121"), 'the column is capped');
      const partTops = await c.evaluate("JSON.stringify([...document.querySelectorAll('article.q[data-id=\"Q-1\"] .card.part')].map(e=>Math.round(e.getBoundingClientRect().top)))");
      assert.equal(new Set(JSON.parse(partTops)).size, 1, 'the three explanations share one row');
      // Everything he reads starts on one left edge: the option name, its bullets, and the
      // explanation text above them ("strange left/right margins", same review).
      const edges = JSON.parse(await c.evaluate("JSON.stringify(['.card.part p','.card.variant .oname','.card.variant li'].map(s=>Math.round(document.querySelector(s).getBoundingClientRect().left)))"));
      assert.ok(Math.max(...edges) - Math.min(...edges) <= 2, 'one left edge, got ' + edges.join(','));
      assert.equal(await c.evaluate("document.querySelectorAll('article.q[data-id=\"Q-1\"] .card.part').length"), 3, 'today / the problem / the proposal');
      assert.equal(await c.evaluate("document.querySelectorAll('article.q[data-id=\"Q-1\"] .card.option .badge').length"), 1, 'the recommended option is badged');
      // Every question carries its own answer row and its own note; the shared one is put away.
      assert.equal(await c.evaluate("document.querySelectorAll('article.q .qrow .note[data-id]').length"), 2);
      assert.equal(await c.evaluate("getComputedStyle(document.querySelector('#answers')).display"), 'none', 'the shared answer row is hidden');
      assert.equal(await c.evaluate("document.querySelector('#save').textContent"), 'Next page ›');

      // Pick on Q-1 and on Q-2 without the screen changing under him.
      await c.evaluate("document.querySelector('article.q[data-id=\"Q-1\"] .card.option').click()"); await sleep(200);
      await c.evaluate("document.querySelector('article.q[data-id=\"Q-2\"] .card.option[data-pick=b]').click()"); await sleep(200);
      assert.equal(await c.evaluate("document.querySelectorAll('article.q.done').length"), 2, 'both answered questions take the done edge');
      assert.match(await c.evaluate("document.querySelector('#count').textContent"), /^2 of 5 answered/);
      await c.evaluate("const n=document.querySelector('article.q[data-id=\"Q-1\"] .note'); n.value='smaller'; n.dispatchEvent(new Event('input', {bubbles:true}))");
      await sleep(500);

      // Next page: the statement and TWO yes/no/don't-know questions (Q-4, and Q-5 added above
      // just for this test), all on one page.
      await c.evaluate("document.querySelector('#save').click()"); await sleep(300);
      // Destin, 2026-11-23 ("even after ticking all boxes, the top bars aren't changing color?"): a finished page's bar is green on a deck
      // that does not grow, too.
      assert.equal(await c.evaluate("(()=>{const s=document.querySelector('#steps span');const t=document.createElement('i');t.style.background='var(--yes)';document.body.appendChild(t);const y=getComputedStyle(t).backgroundColor;t.remove();return s.classList.contains('done')&&getComputedStyle(s).backgroundColor===y})()"), true, 'the finished first page is green');
      assert.match(await c.evaluate("document.querySelector('#count').textContent"), /^\d+ of \d+ answered/, 'the count no longer says which page');
      assert.equal(await c.evaluate("document.querySelector('#wtitle').textContent"), 'What we promise');
      assert.equal(await c.evaluate("document.querySelector('#wsub').textContent"), 'Statements, not questions.');
      assert.deepEqual(await c.evaluate("[...document.querySelectorAll('article.q')].map(a=>a.dataset.id)"), ['Q-3', 'Q-4', 'Q-5']);
      assert.equal(await c.evaluate("[...document.querySelectorAll('article.q[data-id=\"Q-3\"] .ans')].map(b=>b.textContent).join(',')"), 'Holds,Fails,Other');
      assert.deepEqual(await c.evaluate("[...document.querySelectorAll('article.q[data-id=\"Q-4\"] .ans')].map(b=>b.textContent)"), ['Yes', 'No', 'Other']);
      assert.deepEqual(await c.evaluate("[...document.querySelectorAll('article.q[data-id=\"Q-5\"] .ans')].map(b=>b.textContent)"), ['Yes', 'No', 'Other']);
      assert.equal(await c.evaluate("document.querySelector('#save').hidden"), true, 'the last page has no second submit button: the header\'s Submit feedback is the one way to finish');
      // Q-4 answers Don't know; Q-5 answers Yes — two DIFFERENT question-kind steps in two
      // different states, so the finish screen has to tell them apart, not just echo one value.
      await c.evaluate("document.querySelector('article.q[data-id=\"Q-4\"] .ans[data-v=other]').click()"); await sleep(300);
      await c.evaluate("document.querySelector('article.q[data-id=\"Q-5\"] .ans[data-v=yes]').click()"); await sleep(500);

      const answers = JSON.parse(readFileSync(spec.replace(/\.json$/, '.answers.json'), 'utf8'));
      assert.deepEqual([answers.answers['Q-1'].v, answers.answers['Q-1'].pick], ['pick', 'a']);
      assert.equal(answers.answers['Q-1'].note, 'smaller');
      assert.deepEqual([answers.answers['Q-2'].v, answers.answers['Q-2'].pick], ['pick', 'b']);
      // Round 2 (2026-11-09): "Don't know" became plain "Other" — one button, no flag.
      assert.deepEqual([answers.answers['Q-4'].v, answers.answers['Q-4'].dk], ['other', undefined]);
      assert.equal(answers.answers['Q-5'].v, 'yes', 'the second question-kind step answers yes');
      // A page marker is not a step: it is never in the deck's steps and never gets an answer.
      assert.equal(await c.evaluate('DECK.steps.some(s => s.id === "P-2")'), false);
      assert.equal(answers.answers['P-2'], undefined);

      // Prev returns to page 1 with both picks still painted on.
      await c.evaluate("document.querySelector('#prev').click()"); await sleep(300);
      assert.deepEqual(await c.evaluate("[...document.querySelectorAll('article.q')].map(a=>a.classList.contains('done'))"), [true, true]);
      assert.equal(await c.evaluate("document.querySelectorAll('article.q .card.variant.on').length"), 2, 'both picks still lit');

      // Fix (2026-09-05): restore the note-clearing pin the pages rewrite dropped — page.js's
      // #cards input handler writes `note: n.value` verbatim, so clearing the box must clear
      // (or blank) the saved field too, not leave the earlier text sitting in the answers file.
      // Blocks, not bare `const n = …` again: Runtime.evaluate shares ONE top-level scope
      // across calls, and line 297's `const n` above is still declared in it — a second bare
      // `const n` throws "Identifier 'n' has already been declared" instead of clearing anything.
      await c.evaluate("{ const n=document.querySelector('article.q[data-id=\"Q-1\"] .note'); n.value=''; n.dispatchEvent(new Event('input', {bubbles:true})); }");
      await sleep(500);
      const cleared = JSON.parse(readFileSync(spec.replace(/\.json$/, '.answers.json'), 'utf8'));
      assert.equal((cleared.answers['Q-1'].note || ''), '', 'clearing the note clears (or blanks) the saved field');
      // Put the note back so the rest of this test (and the finish screen) still reads it.
      await c.evaluate("{ const n=document.querySelector('article.q[data-id=\"Q-1\"] .note'); n.value='smaller'; n.dispatchEvent(new Event('input', {bubbles:true})); }");
      await sleep(500);

      // The finish screen still names STEPS, not pages.
      await c.evaluate("document.querySelector('#done').click()"); await sleep(300);
      await c.evaluate("document.querySelector('#submit').click()"); await sleep(1200);
      assert.equal(await c.evaluate('document.body.dataset.screen'), 'finished');
      const rows = JSON.parse(await c.evaluate(
        "JSON.stringify([...document.querySelectorAll('#responses tbody tr')].map(r=>[...r.cells].map(c=>c.textContent.trim())))"));
      assert.equal(rows.length, 5, 'five steps, not two pages');
      assert.equal(rows[3][2], 'Something else');
      assert.equal(rows[4][2], 'Yes', 'a question answered yes reads back as "Yes", not the picture deck\'s "Yes, keep it"');
      assert.deepEqual(c.errors, []);
    } finally { c.close(); }
  } finally { srv.kill(); }
});

// A CONTRACT deck is picture-free, but it is NOT a pages deck: it stays one step per screen.
// It became one long scroll when words_only() alone decided pages — the acceptance deck was
// 5,884px tall with its first question at y=3739 (measured 2026-09-05). The table still needs
// real width, which the words layout's own `:has(.contract)` rule gives it.
test('a contract deck is step-per-screen, and its table still gets real width', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-contract-wide-'));
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import contract_spec; print(contract_spec(${JSON.stringify(tmp)}))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('arcade.contract.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const c = await cdp(await freePort(), 1440, 900);
  try {
    await sleep(800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/arcade.contract.html` });
    for (let i = 0; i < 40 && !(await c.evaluate('window.__deckReady === true')); i++) await sleep(100);
    assert.equal(await c.evaluate('document.body.dataset.layout'), 'words', 'a contract deck keeps one step per screen');
    assert.equal(await c.evaluate("document.querySelector('#content').classList.contains('pages')"), false, 'a contract deck is never paged');
    const cardsW = await c.evaluate("document.querySelector('#cards').getBoundingClientRect().width");
    assert.ok(cardsW > 800, `cards should be wider than 800px at 1440x900, got ${cardsW}`);
    assert.deepEqual(c.errors, []);
  } finally { c.close(); srv.kill(); }
});

// A shot's FILENAME must name the palette the picture is actually in. `page.js` overrides
// `?theme=` for a step carrying its own `themes` list, so a narrowly-themed step requested as
// midnight was shot in its own palette and saved as `p2-midnight-….png` — a filename that lies.
test('a step with its own themes is named for the palette it was actually shot in', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-themename-'));
  const py = `import sys, json; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import make_fixture
p = make_fixture(${JSON.stringify(tmp)})
raw = json.load(open(p)); raw['steps'][1]['themes'] = ['light']
json.dump(raw, open(p, 'w'))
print(p)`;
  const fx = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('deck.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await sleep(800);
    const out = mkdtempSync(join(tmpdir(), 'deck-themeshots-'));
    const r = await renderDeck({ url: `http://127.0.0.1:${port}/fixture.html`, out, sizes: ['1440x900'], themes: ['midnight'], pages: 3 });
    // Step 1 and 3 carry no themes of their own and are shot in the requested midnight.
    assert.ok(r.files.some(f => f.endsWith('p1-midnight-1440x900.png')), r.files.join('\n'));
    assert.ok(r.files.some(f => f.endsWith('p3-midnight-1440x900.png')), r.files.join('\n'));
    // Step 2 lists only `light`, so the page opens in light — and the file says light.
    assert.ok(r.files.some(f => f.endsWith('p2-light-1440x900.png')), r.files.join('\n'));
    assert.ok(!r.files.some(f => f.endsWith('p2-midnight-1440x900.png')), 'no file claims a palette the page was not in');
    // And the caller is told, so `preview` can print it.
    assert.equal(r.themeSwaps.length, 1, JSON.stringify(r.themeSwaps));
    assert.match(r.themeSwaps[0], /shot in light, not midnight/);
    assert.deepEqual(r.errors, []);
  } finally { srv.kill(); }
});

// A deck with ONE page and no markers: the whole question set on one screen, and the forward
// button is the end of the deck rather than a page turn.
test('a question deck with no markers is one page whose button reads Done', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-onepage-'));
  const py = `import sys, json; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p)); raw['steps'].pop(2)
json.dump(raw, open(p, 'w'))
print(p)`;
  const fx = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('questions.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const c = await cdp(await freePort(), 1440, 900);
  try {
    await sleep(800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` });
    for (let i = 0; i < 40 && !(await c.evaluate('window.__deckReady === true')); i++) await sleep(100);
    assert.equal(await c.evaluate("document.querySelectorAll('#steps span').length"), 1, 'one page, one segment');
    assert.equal(await c.evaluate("document.querySelectorAll('article.q').length"), 4, 'every question on it');
    assert.equal(await c.evaluate("document.querySelector('#save').hidden && document.querySelector('#controls').hidden"), true, 'a one-page deck has no foot button at all: the header submits');
    assert.equal(await c.evaluate("document.querySelector('#done').textContent"), 'Submit feedback');
    assert.equal(await c.evaluate("document.querySelector('#wtitle').textContent"), 'Questions fixture', 'the implicit page wears the deck title');
    // Fix (2026-09-05): a one-page deck has nothing to move BETWEEN — Prev/Next and the single
    // (always-full) progress segment used to sit there as dead controls.
    assert.equal(await c.evaluate("document.querySelector('#prev').hidden"), true, 'nothing to move between on a one-page deck');
    assert.equal(await c.evaluate("document.querySelector('#next').hidden"), true);
    assert.equal(await c.evaluate("document.querySelector('#steps').hidden"), true);
    assert.deepEqual(c.errors, []);
  } finally { c.close(); srv.kill(); }
});

// ── the finish screen ──────────────────────────────────────────────────────────────────────
// WHY pinned: before it existed, Submit closed the dialog and left Destin on the last step
// with a greyed-out button — indistinguishable from a click that did nothing. The screen is
// also the ONLY read-back of the answers, because serve.py exits the moment a submit lands.
test('submit lands on a finish screen that reads the answers back, and the deck stays read-only', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-fin-'));
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import make_fixture; print(make_fixture(${JSON.stringify(tmp)}))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('deck.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const c = await cdp(await freePort(), 1440, 900);
  try {
    await sleep(800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/fixture.html` });
    for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
    assert.equal(await c.evaluate('document.body.dataset.screen'), 'deck');

    // step 1: yes + a note. step 3: "other". step 2 is left with no answer on purpose.
    await c.evaluate("document.querySelector('.ans[data-v=yes]').click(); const n=document.querySelector('#note'); n.value='amber is strong'; n.dispatchEvent(new Event('input'));");
    await sleep(400);
    await c.evaluate("document.querySelector('#steps span:nth-child(3)').click()"); await sleep(600);
    await c.evaluate("document.querySelector('.ans[data-v=other]').click()"); await sleep(300);
    await c.evaluate("document.querySelector('#done').click()"); await sleep(300);
    await c.evaluate("document.querySelector('#submit').click()"); await sleep(1200);

    assert.equal(await c.evaluate('document.body.dataset.screen'), 'finished', 'submit shows the finish screen');
    assert.equal(await c.evaluate("document.querySelector('#step').hidden"), true, 'the step is put away');
    // The sentence Destin asked for, verbatim — it is the whole point of the screen.
    assert.equal(await c.evaluate("document.querySelector('.finished .lede').textContent.trim()"),
      'Sent. You can close this tab. The Assistant should receive your responses in just a moment.');
    // Every step is read back, including the one with no answer.
    const rows = JSON.parse(await c.evaluate("JSON.stringify([...document.querySelectorAll('#responses tbody tr')].map(r=>[...r.cells].map(c=>c.textContent.trim())))"));
    assert.equal(rows.length, 3);
    assert.equal(rows[0][2], 'Yes, keep it'); assert.match(rows[0][3], /amber is strong/);
    assert.equal(rows[1][2], 'No answer');
    assert.equal(rows[2][2], 'Something else');
    assert.equal(await c.evaluate("document.querySelectorAll('#responses .kind').length"), 0);   // no tag pill left to render
    assert.match(await c.evaluate("document.querySelector('#fin-meta').textContent"), /3 steps · 1 yes · 0 no · 1 other · 1 with no answer · submitted /);
    assert.deepEqual(c.errors, []);

    // Back to the deck: browsable, but nothing on it can be changed and nothing is re-sent.
    await c.evaluate("document.querySelector('#fin-back').click()"); await sleep(500);
    await c.evaluate("document.querySelector('#steps span:nth-child(2)').click()"); await sleep(800);
    assert.equal(await c.evaluate('document.body.dataset.screen'), 'deck');
    assert.match(await c.evaluate("document.querySelector('#count').textContent"), /^step 2 of 3 .* submitted, read-only$/, 'moved, and says it is read-only');
    assert.equal(await c.evaluate("[...document.querySelectorAll('.ans')].every(b=>b.disabled) && document.querySelector('#save').disabled && document.querySelector('#note').disabled"), true, 'nothing answerable');
    // The header button is the way back — disabling it would strand the answers behind a dead control.
    assert.equal(await c.evaluate("document.querySelector('#done').disabled"), false);
    await c.evaluate("document.querySelector('#done').click()"); await sleep(400);
    assert.equal(await c.evaluate('document.body.dataset.screen'), 'finished', 'the header button returns to it');

    // The submitted answers file is what the server banked at submit — browsing did not rewrite it.
    const answers = JSON.parse(readFileSync(join(dirname(spec), 'deck.answers.json'), 'utf8'));
    assert.ok(answers.submitted, 'file carries the submit stamp');
    assert.equal(answers.answers['S-1'].v, 'yes'); assert.equal(answers.answers['S-3'].v, 'other');
    assert.equal(answers.answers['S-2'], undefined, 'a step never opened has no entry — the finish screen still lists it as "No answer"');
    // NOT `srv.on('exit')`: the server exited seconds ago, back at the submit, and 'exit' is
    // emitted once — a listener attached afterwards would wait for a event that already fired.
    for (let i = 0; i < 60 && srv.exitCode === null; i++) await sleep(100);
    assert.equal(srv.exitCode, 0, 'the server exits on submit');
    assert.deepEqual(c.errors, []);
  } finally { c.close(); if (srv.exitCode === null) srv.kill(); }
});

// `preview` is the whole point of render.mjs: a session looks at the deck as pictures before
// it hands Destin the link. Four sessions in one day served a deck with a visible header
// defect because nobody had looked. The words fixture is two pages; two sizes and two themes
// make eight shots plus the contact sheet that a session actually reads.
test('preview writes one png per page × size × theme and a contact sheet', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-preview-'));
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import words_spec; print(words_spec(${JSON.stringify(tmp)}))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('.json'), fx.stderr);
  const out = join(tmp, 'shots');
  const r = spawnSync('python3', [RC, 'preview', spec, '--sizes', '1440x900,1024x768', '--themes', 'midnight,light', '--out', out], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const size of ['1440x900', '1024x768'])
    for (const n of [1, 2])
      for (const theme of ['midnight', 'light']) {
        const f = join(out, `p${n}-${theme}-${size}.png`);
        assert.ok(existsSync(f), `missing ${f}\n${r.stdout}${r.stderr}`);
        assert.ok(statSync(f).size > 1000, `empty ${f}`);
        assert.match(r.stdout, new RegExp(`p${n}-${theme}-${size}\\.png`), 'every file is named on stdout');
      }
  assert.ok(existsSync(join(out, 'contact.png')), 'contact sheet');
  assert.ok(statSync(join(out, 'contact.png')).size > 1000, 'contact sheet is not blank');
  assert.match(r.stdout, /contact: /);
  // The server preview starts must not outlive it, and must never take the serve lock —
  // a session that previews a deck then serves it would otherwise be refused as "already served".
  assert.equal(existsSync(join(dirname(spec), 'questions.serve.json')), false, 'preview takes no serve lock');
});

test('a server-down live pane makes preview fail instead of accepting a text-only shot', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-live-down-'));
  const deadBase = `http://127.0.0.1:${await freePort()}`;
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import live_spec; print(live_spec(${JSON.stringify(tmp)}, base=${JSON.stringify(deadBase)}))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('live.json'), fx.stderr);
  const build = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' });
  assert.equal(build.status, 0, build.stdout + build.stderr);
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--no-live', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await sleep(800);
    const r = await renderDeck({ url: `http://127.0.0.1:${port}/live.html`, out: join(tmp, 'shots'), sizes: ['640x480'], themes: ['midnight'], pages: 1 });
    assert.ok(r.errors.some(e => e.includes('live app server unavailable')), JSON.stringify(r.errors));
  } finally { srv.kill(); }
});

// A page that never sets window.__deckReady used to be screenshotted silently: the bounded
// poll (40 × 250ms) would just time out and renderDeck would shoot whatever was on screen with
// no sign anything was wrong. A plain, no-JS HTML file served over file:// is the simplest
// fixture that never sets the flag — no deck, no server, nothing else that could go wrong.
test('a page that never becomes ready is reported, not screenshotted silently', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-neverready-'));
  const html = join(tmp, 'never-ready.html');
  writeFileSync(html, '<!doctype html><html><body>this page never sets __deckReady</body></html>');
  const out = join(tmp, 'shots');
  const { files, errors } = await renderDeck({ url: `file://${html}`, out, sizes: ['640x480'], themes: ['x'], pages: 1 });
  // The function returns (rather than hanging forever on a page that will never be ready) and
  // still writes the shot — a session should be able to see what WAS on screen — but the run
  // now says, in the errors list, that this exact page never finished.
  assert.equal(files.length, 1, 'still writes the shot');
  assert.ok(existsSync(files[0]));
  assert.equal(errors.length, 1, 'exactly one error, naming this page');
  assert.equal(errors[0], 'p1 x 640x480: the page never finished laying out (window.__deckReady was never set)');
});

// The FIXTURE DECK behind `review-cards.py selfie`: one deck carrying every kind of step, a
// one-run brief, and a two-page question deck. It is the thing the deck's own changes are
// reviewed against, so if a kind stops building — or a page throws while it draws — the
// selfie is measuring the wrong thing and says nothing about the change. `--dry-run` lays the
// fixture out without checking anything out or rendering; this test then builds and opens it.
test('the selfie fixture holds every kind of step and every page opens clean', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-selfie-'));
  const lay = spawnSync('python3', [RC, 'selfie', '--dry-run', '--out', tmp], { encoding: 'utf8' });
  assert.equal(lay.status, 0, lay.stdout + lay.stderr);
  const deck = join(tmp, 'deck');
  // Every kind at once: approve, choice, decide, contract and (when ffmpeg made the
  // recordings) clip in one spec; a one-run brief; a question deck with a page marker.
  const kinds = JSON.parse(readFileSync(join(deck, 'selfie.json'), 'utf8')).steps;
  assert.ok(kinds.some(s => s.changed && s.crop), 'an approve step');
  assert.ok(kinds.some(s => s.variants), 'a choice step');
  assert.ok(kinds.some(s => s.options), 'a decide step');
  assert.ok(kinds.some(s => s.rows), 'a contract step');
  const pageCounts = {};
  for (const stem of ['selfie', 'selfie-brief', 'selfie-questions']) {
    const spec = join(deck, `${stem}.json`);
    const b = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' });
    assert.equal(b.status, 0, `${stem} does not build:\n${b.stdout}${b.stderr}`);
    const n = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(join(HERE, '..'))});
from deck.preview import page_count
from deck.spec import load_spec
print(page_count(load_spec(${JSON.stringify(spec)})))`], { encoding: 'utf8' });
    pageCounts[stem] = Number(n.stdout.trim());
    assert.ok(pageCounts[stem] >= 1, `${stem} page count: ${n.stdout}${n.stderr}`);
  }
  // The three built pages share one folder, so one server reaches all of them.
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', join(deck, 'selfie.json'), '--no-build', '--port', String(port), '--timeout', '3'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let srvOut = ''; srv.stdout.on('data', d => srvOut += d);
  try {
    await sleep(800);
    for (const stem of ['selfie', 'selfie-brief', 'selfie-questions']) {
      const out = join(tmp, 'shots', stem);
      const { files, errors } = await renderDeck({
        url: `http://127.0.0.1:${port}/${stem}.html`, out,
        sizes: ['1440x900'], themes: ['midnight'], pages: pageCounts[stem],
      });
      assert.deepEqual(errors, [], `${stem} logged an error while being shot\n${srvOut}`);
      assert.equal(files.length, pageCounts[stem], `${stem}: one picture per page`);
      for (const f of files) assert.ok(statSync(f).size > 1000, `blank ${f}`);
    }
    // Finding 1: the settle knob used to stand in for a real event — Chrome's spinning
    // loading ring over a video it had not finished fetching, at a different angle every
    // shot, which selfie then boxed as a false change. render.mjs now polls screenshots
    // until the picture itself stops changing (the real event `selfie` cares about) instead
    // of guessing a duration. Prove it at the DEFAULT settle: render the clip page twice and
    // assert the two PNGs read the same picture. `-fuzz 1%` tolerates the 1-unit-of-255
    // antialiasing noise Chrome's own rounded-corner rasterizer produces around a page that
    // holds a <video>, measured on this same fix (2026-09-05) and unrelated to the spinner
    // bug being guarded against — a real regression (the spinner mid-spin) differs by
    // hundreds of thousands of pixels, nowhere near this margin.
    const clipPage = kinds.findIndex(s => 'clip' in s) + 1;
    if (clipPage > 0) {
      const outA = join(tmp, 'clip-a'), outB = join(tmp, 'clip-b');
      const rA = await renderDeck({ url: `http://127.0.0.1:${port}/selfie.html`, out: outA, sizes: ['1440x900'], themes: ['midnight'], pages: clipPage });
      const rB = await renderDeck({ url: `http://127.0.0.1:${port}/selfie.html`, out: outB, sizes: ['1440x900'], themes: ['midnight'], pages: clipPage });
      assert.deepEqual(rA.errors, [], `clip render A logged an error: ${JSON.stringify(rA.errors)}`);
      assert.deepEqual(rB.errors, [], `clip render B logged an error: ${JSON.stringify(rB.errors)}`);
      const fileA = rA.files.at(-1), fileB = rB.files.at(-1);
      const cmp = spawnSync('magick', ['compare', '-metric', 'AE', '-fuzz', '1%', fileA, fileB, join(tmp, 'clip-diff.png')], { encoding: 'utf8' });
      assert.equal(cmp.status, 0, `clip page differed between two renders of the same code at the default settle: ${cmp.stderr}`);
    }
  } finally { if (srv.exitCode === null) srv.kill(); }
});

// One deck, three slides that used to need two decks. Destin, 2026-09-06: the capture set is a
// property of the PICTURE, not of the deck, and he should never be handed two links for one ask.
test('one deck holds a single-picture slide, a before/after slide and a written question', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-mixed-'));
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import mixed_spec; print(mixed_spec(${JSON.stringify(tmp)}))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('mixed.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const c = await cdp(await freePort(), 1440, 900);
  const open = async step => {
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/mixed.html?step=${step}` });
    for (let i = 0; i < 40 && !(await c.evaluate('window.__deckReady === true').catch(() => false)); i++) await sleep(150);
    await sleep(300);
  };
  try {
    await sleep(800);
    // Slide 1 names one capture out of the deck's pair: one frame, its own caption, and the
    // buttons of something not built yet.
    await open(1);
    assert.equal(await c.evaluate("document.querySelectorAll('#inner .frame').length"), 1, 'a one-capture slide shows one frame');
    assert.match(await c.evaluate("document.querySelector('#inner .frame figcaption').textContent"), /Today/, 'the slide captions its own capture');
    assert.match(await c.evaluate("document.querySelector('.ans[data-v=\"yes\"]').textContent"), /build it/, 'one picture asks whether to build it');
    // Slide 2 names none, so it shows the deck's pair and asks whether to keep it.
    await open(2);
    assert.equal(await c.evaluate("document.querySelectorAll('#inner .frame').length"), 2, 'a slide with no runs of its own shows the pair');
    assert.match(await c.evaluate("document.querySelector('.ans[data-v=\"yes\"]').textContent"), /keep it/, 'two pictures ask whether to keep it');
    // Slide 3 is a written question on a screen of its own: the three explanations are one
    // full-width row, not three slivers beside the options (Destin saw ~90px columns).
    await open(3);
    const parts = JSON.parse(await c.evaluate("JSON.stringify([...document.querySelectorAll('.parts .card.part')].map(e => Math.round(e.getBoundingClientRect().width)))"));
    assert.equal(parts.length, 3, 'today, the problem and the proposal');
    for (const w of parts) assert.ok(w > 240, `each explanation should be readable, got ${JSON.stringify(parts)}`);
    const partsW = await c.evaluate("document.querySelector('.parts').getBoundingClientRect().width");
    const cardsW = await c.evaluate("document.querySelector('#cards').getBoundingClientRect().width");
    assert.ok(partsW > cardsW * 0.9, `the explanations take the full row (${partsW} of ${cardsW})`);
    assert.deepEqual(c.errors, []);
  } finally { c.close(); srv.kill(); }
});
// The two answer shapes that are about HOW he answers, not what he is looking at. Destin,
// 2026-09-06: "A and C, drop B" and "call it this" both had nowhere to go but the note box.
test('a slide can take several picks, and a slide can take an answer he types', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-shapes-'));
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import shapes_spec; print(shapes_spec(${JSON.stringify(tmp)}, paged=False))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('shapes.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const c = await cdp(await freePort(), 1440, 900);
  const open = async step => {
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/shapes.html?step=${step}` });
    for (let i = 0; i < 40 && !(await c.evaluate('window.__deckReady === true').catch(() => false)); i++) await sleep(150);
    await sleep(300);
  };
  try {
    await sleep(800);
    await open(1);
    assert.match(await c.evaluate("document.querySelector('.pickhint').textContent"), /as many as you like/);
    // Two clicks, two chosen — a pick-one would have replaced the first with the second.
    await c.evaluate("document.querySelector('.card.variant[data-pick=\"a\"]').click()");
    await c.evaluate("document.querySelector('.card.variant[data-pick=\"c\"]').click()");
    await sleep(200);
    assert.equal(await c.evaluate("document.querySelectorAll('.card.variant.on').length"), 2, 'two options chosen at once');
    // Clicking a chosen one again unpicks it, and unpicking the last one unanswers the slide.
    await c.evaluate("document.querySelector('.card.variant[data-pick=\"c\"]').click()");
    await sleep(200);
    assert.equal(await c.evaluate("document.querySelectorAll('.card.variant.on').length"), 1, 'clicking again unpicks');
    // Unpicking the LAST one leaves the slide unanswered, rather than answered with nothing.
    await c.evaluate("document.querySelector('.card.variant[data-pick=\"a\"]').click()");
    await sleep(200);
    assert.equal(await c.evaluate("document.querySelectorAll('.card.variant.on').length"), 0);
    assert.match(await c.evaluate("document.querySelector('#count').textContent"), /0 answered/);
    await c.evaluate("document.querySelector('.card.variant[data-pick=\"a\"]').click()");
    await sleep(200);
    await open(2);
    const box = "document.querySelector('#answers .ans-write')";
    assert.ok(await c.evaluate(`!!${box}`), 'a write slide answers with a box, not buttons');
    assert.equal(await c.evaluate(`${box}.placeholder`), 'What should it be called?');
    await c.evaluate(`(()=>{const t=${box};t.value='The shelf';t.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await sleep(500);
    assert.deepEqual(c.errors, []);
    // What he chose and what he wrote both survive the round trip to the answers file.
    const ans = JSON.parse(await c.evaluate("fetch('/answers').then(r=>r.text())"));
    assert.equal(ans.answers['Q-1'].v, 'picks');
    assert.deepEqual(ans.answers['Q-1'].picks, ['a']);
    assert.equal(ans.answers['Q-2'].v, 'wrote');
    assert.equal(ans.answers['Q-2'].text, 'The shelf');
    // The TRY-IT slide: the deck cannot hold the real app, so it holds the exact command and
    // takes the verdict. The command must be readable in full, not scrolling inside a column.
    await open(3);
    const cmd = await c.evaluate("document.querySelector('.card.dev .cmd code').textContent");
    assert.equal(cmd, 'bash scripts/run-dev.sh feat/shapes --label "Shapes" --offset 130 --profile shapes');
    assert.match(await c.evaluate("document.querySelector('.ans[data-v=\"yes\"]').textContent"), /it works/);
    const cardW = await c.evaluate("document.querySelector('.card.dev').getBoundingClientRect().width");
    const rowW = await c.evaluate("document.querySelector('#cards').getBoundingClientRect().width");
    assert.ok(cardW > rowW * 0.9, `the command takes the full row (${cardW} of ${rowW})`);
    assert.ok(await c.evaluate("!!document.querySelector('.card.dev .copycmd')"), 'a copy button');
  } finally { c.close(); srv.kill(); }
});

// The button that OPENS the dev window (Destin, 2026-09-06: "can we possibly just make a button
// that launches it instead of a command I have to copy-paste?"). Never launches the real thing
// here: YOUCODED_WORKSPACE points the server at a temp workspace whose run-dev.sh is a stub that
// records its arguments and sleeps, so this test can never paint a window on anyone's desktop.
test('the try-it slide opens the dev window from a button, and the server builds the command', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-dev-'));
  const ws = join(tmp, 'ws');
  mkdirSync(join(ws, 'scripts'), { recursive: true });
  const marker = join(ws, 'launched.txt');
  writeFileSync(join(ws, 'scripts', 'run-dev.sh'),
    `#!/bin/bash\nprintf '%s\\n' "$@" > ${JSON.stringify(marker)}\nsleep 30\n`);
  spawnSync('chmod', ['+x', join(ws, 'scripts', 'run-dev.sh')]);
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import shapes_spec; print(shapes_spec(${JSON.stringify(tmp)}, paged=False))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('shapes.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const env = { ...process.env, YOUCODED_WORKSPACE: ws };
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'], env });
  const c = await cdp(await freePort(), 1440, 900);
  try {
    await sleep(800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/shapes.html?step=3` });
    for (let i = 0; i < 40 && !(await c.evaluate('window.__deckReady === true').catch(() => false)); i++) await sleep(150);
    await sleep(600);
    // The button is revealed only once a server has answered — as a plain file there is
    // nothing to ask, and the command stays as the way through.
    assert.equal(await c.evaluate("document.body.dataset.served"), '1');
    assert.equal(await c.evaluate("getComputedStyle(document.querySelector('.opendev')).display !== 'none'"), true);
    await c.evaluate("document.querySelector('.opendev').click()");
    for (let i = 0; i < 40 && !existsSync(marker); i++) await sleep(150);
    assert.ok(existsSync(marker), 'the server started the dev window');
    // The command is rebuilt from the SPEC, never taken from the page.
    assert.deepEqual(readFileSync(marker, 'utf8').trim().split('\n'),
      ['feat/shapes', '--label', 'Shapes', '--offset', '130', '--profile', 'shapes']);
    await sleep(400);
    assert.match(await c.evaluate("document.querySelector('.opendev').textContent"), /Opening|Already/);
    // Pressing it again does not start a second one on the same profile.
    await c.evaluate("(()=>{const b=document.querySelector('.opendev');b.disabled=false;b.click();})()");
    await sleep(600);
    assert.match(await c.evaluate("document.querySelector('.card.dev .devnote').textContent"), /already started this window/);
    assert.deepEqual(c.errors, []);
  } finally { c.close(); srv.kill(); }
});

// ONE screen of the app fills the stage — Destin, 2026-09-06: "better fitted in the window so I
// can use the whole thing without scrolling." A first version measured the pane in JS, forgot
// the caption above it, and clipped the app's bottom strip; CSS sizes it now, so this pins the
// box rather than the arithmetic.
test('a single app pane fills the stage instead of taking a declared height', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-fill-'));
  const stub = spawn('python3', ['-c',
    `import sys, time; sys.path.insert(0, ${JSON.stringify(HERE)});\n` +
    `from fixture import LivePaneServer\n` +
    `s = LivePaneServer()\n` +
    `print(s.base, flush=True)\n` +
    `time.sleep(300)`], { stdio: ['ignore', 'pipe', 'pipe'] });
  const base = await new Promise((res, rej) => {
    let out = ''; stub.stdout.on('data', d => { out += d; if (out.includes('\n')) res(out.trim()); });
    setTimeout(() => rej(new Error('stub pane server never printed its address')), 10000);
  });
  const py = `import sys, json; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import live_spec
p = live_spec(${JSON.stringify(tmp)}, base=${JSON.stringify(base)})
r = json.load(open(p))
r['steps'] = [{'id': 'A-1', 'surface': 'Chat', 'path': 'The whole screen',
               'headline': 'This is the real screen — look around.',
               'notice': 'Everything here is the app itself.',
               'live': {'app': 'site'}}]
json.dump(r, open(p, 'w'))
print(p)`;
  const fx = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('live.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--no-live', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const c = await cdp(await freePort(), 1440, 900);
  try {
    await sleep(800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/live.html` });
    for (let i = 0; i < 40 && !(await c.evaluate('window.__deckReady === true').catch(() => false)); i++) await sleep(150);
    await sleep(600);
    assert.equal(await c.evaluate("document.querySelector('#content').classList.contains('live-fill')"), true);
    const box = JSON.parse(await c.evaluate("(()=>{const s=document.querySelector('.stage').getBoundingClientRect(),"
      + "f=document.querySelector('#inner iframe').getBoundingClientRect(),"
      + "cap=document.querySelector('#inner figcaption').getBoundingClientRect(),"
      + "hint=document.querySelector('#livehint'), hs=getComputedStyle(hint);"
      + "return JSON.stringify({s:{w:s.width,h:s.height,b:s.bottom},f:{w:f.width,h:f.height,b:f.bottom},"
      + "cap:cap.height,hint:hint.getBoundingClientRect().height+parseFloat(hs.marginTop)+parseFloat(hs.marginBottom)});})()"));
    // Tall: everything the stage has, minus its padding, the now-before-pane
    // operating hint, and the caption. Neither hint nor the app may be clipped.
    assert.ok(box.f.h > box.s.h - box.cap - box.hint - 40,
      `pane ${box.f.h} should fill stage ${box.s.h} (caption ${box.cap}, hint ${box.hint})`);
    // And never past it — the clipped bottom strip is exactly what this guards.
    assert.ok(box.f.b <= box.s.b + 1, `pane bottom ${box.f.b} must stay inside the stage ${box.s.b}`);
    assert.ok(box.f.w > box.s.w - 40, `pane ${box.f.w} should fill stage ${box.s.w}`);
    assert.ok(box.s.h > 300, `the stage should claim the free row, got ${box.s.h}`);
    assert.deepEqual(c.errors, []);
  } finally { c.close(); srv.kill(); stub.kill(); }
});

// Lost answers (2026-09-23: two shutdowns cost Destin answers he had given). Every save now
// shows whether it landed and retries until it does; a page older than the file folds the file
// in instead of being refused silently; a reload merges the browser's backup with the file.
test('a save that fails says so and retries, and a restart or a stale page loses nothing', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-save-'));
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import make_fixture; print(make_fixture(${JSON.stringify(tmp)}))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); const answersFile = join(dirname(spec), 'deck.answers.json');
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const start = () => spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: 'ignore' });
  const onDisk = () => JSON.parse(readFileSync(answersFile, 'utf8')).answers;
  const until = async (f, what) => { for (let i = 0; i < 60; i++) { if (await f()) return; await sleep(100); } assert.fail('timed out waiting for ' + what); };
  let srv = start(); const c = await cdp(await freePort(), 1280, 800);
  const url = `http://127.0.0.1:${port}/fixture.html`;
  const open = async (step) => { await c.send('Page.navigate', { url: url + '?step=' + step }); await until(() => c.evaluate('!!window.__deckReady').catch(() => false), 'the deck'); };
  const savedText = () => c.evaluate("document.querySelector('#saved').hidden ? '' : document.querySelector('#saved').textContent");
  await sleep(800); await open(2);
  await c.evaluate("document.querySelector('.ans[data-v=yes]').click()");
  await until(async () => (await savedText()) === 'Saved ✓', '"Saved"');
  // Fix (2026-11-10): "Saved ✓" is already on screen from the page LOAD, so the wait above can
  // return before this click's save has landed — the file was then read too early (ENOENT),
  // and the failed test left its browser open, hanging the whole run. Wait for the file itself.
  await until(async () => { try { return onDisk()['S-2'].v === 'yes'; } catch { return false; } }, 'the first answer to reach the file');
  assert.equal(onDisk()['S-2'].v, 'yes');
  // The server dies while the page is open: the next answer says it is NOT saved.
  await open(1);
  srv.kill(); await new Promise(r => srv.on('exit', r));
  await c.evaluate("document.querySelector('.ans[data-v=no]').click()");
  await until(async () => (await savedText()).startsWith('NOT saved'), '"NOT saved"');
  assert.equal(await c.evaluate("document.querySelector('#saved').dataset.ok"), '0');
  // It comes back on the same address; the retry lands without anyone touching the page.
  srv = start();
  try {
    await until(async () => (await savedText()) === 'Saved ✓', 'the retry to land');
    assert.equal(onDisk()['S-1'].v, 'no'); assert.equal(onDisk()['S-2'].v, 'yes');

    // A stale page: something else saved S-3 after this page loaded. The page's next save is
    // refused by the server (it would drop S-3), so the page folds the file in and saves both.
    const disk = JSON.parse(readFileSync(answersFile, 'utf8'));
    disk.answers['S-3'] = { v: 'other', note: 'from elsewhere', t: Date.now() };
    await fetch(`http://127.0.0.1:${port}/answers`, { method: 'POST', headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${port}` }, body: JSON.stringify(disk) });
    await c.evaluate("document.querySelector('.ans[data-v=yes]').click()");   // S-1 changes to yes
    await until(async () => onDisk()['S-1'].v === 'yes', 'the merged save');
    assert.equal(onDisk()['S-3'].note, 'from elsewhere', 'the answer saved elsewhere survives');
    assert.equal(await savedText(), 'Saved ✓');

    // A crash between the click and the save: the answer is only in the browser's backup.
    // Reloading the deck puts it back in the file.
    await c.evaluate(`(() => { const k = 'deck:fixture'; const s = JSON.parse(localStorage.getItem(k)); s.answers['S-4'] = { v: 'yes', t: Date.now() }; localStorage.setItem(k, JSON.stringify(s)); })()`);
    await open(1);
    await until(async () => onDisk()['S-4']?.v === 'yes', 'the backup to reach the file');
    assert.deepEqual(c.errors, []);
  } finally { c.close(); srv.kill(); }
});

test('a growing deck reopened part-way still saves, and keeps what he said on a list that asks nothing', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-reopen-'));
  const opt = (id, label) => ({ id, label, summary: 'About ' + label, pros: ['Good.'], cons: ['Bad.'] });
  const list = id => ({ id, words: true, context: true, surface: 'S', path: 'P', headline: 'Some facts', calls: [{ id: 'r', call: 'A fact.', why: 'Because.' }] });
  const page = (id, title) => ({ id, page: title, intro: 'Pick.', stage: 'design' });
  const qn = id => ({ id, words: true, surface: 'S', path: 'P', headline: 'Which one?', today: 't', problem: 'p', proposal: 'x', options: [opt('a', 'Alpha'), opt('b', 'Beta')], late: 'A test fixture.' });
  const spec = join(tmp, 'ro.json'), file = join(tmp, 'ro.answers.json');
  writeFileSync(spec, JSON.stringify({ title: 'RO', key: 'ro', out: 'ro.html', themes: ['midnight'], grows: true, goal: 'A quicker way in.', parts: [{ name: 'The first piece', state: 'current' }], tag: 'f', stage: 'design',
    steps: [page('P-1', 'One'), qn('Q-1'), list('C-1'), list('C-2'), page('P-2', 'Two'), qn('Q-2')] }));
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: 'ignore' });
  const disk = () => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return { answers: {} }; } };
  const until = async (f, what) => { for (let i = 0; i < 60; i++) { if (await f()) return; await sleep(100); } assert.fail('timed out waiting for ' + what); };
  let c;
  try {
    c = await cdp(await freePort(), 1280, 800);
    const open = async n => { await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/ro.html?step=${n}` }); await sleep(300); await until(() => c.evaluate('!!window.__deckReady').catch(() => false), 'the deck'); };
    const pick = (q, o) => c.evaluate(`document.querySelector('article.q[data-id="${q}"] .variant[data-pick="${o}"]').click()`);
    await until(() => fetch(`http://127.0.0.1:${port}/ro.html`).then(r => r.ok, () => false), 'the server');
    await open(1); await pick('Q-1', 'a');
    await c.evaluate("document.querySelector('#next').click()");
    await until(() => disk().answers['Q-1']?.v === 'pick' && disk().cur === 1, 'the first page to reach the file');
    assert.equal(disk().answers['C-1'], undefined, 'passing a list that asks nothing records nothing');
    // A file from before this: one list passed over, one he commented on.
    const d = disk(), mark = { pic: 'row r', x: 1, y: 1, w: 9, h: 9, text: 'too dark' };
    d.answers['C-1'] = { v: 'skip', seconds: 54, theme: 'midnight', t: 1 };
    d.answers['C-2'] = { v: 'skip', seconds: 54, theme: 'midnight', t: 1, marks: [mark] };
    writeFileSync(file, JSON.stringify(d));
    await open(2); await pick('Q-2', 'b');
    await until(() => disk().answers['Q-2']?.pick === 'b', 'an answer given after reopening to reach the file');
    assert.equal(await c.evaluate("document.querySelector('#saved').textContent"), 'Saved ✓');
    assert.equal(disk().answers['Q-1'].pick, 'a');
    assert.deepEqual(disk().answers['C-2'].marks, [mark], 'his comment on a list that asks nothing survives');
    assert.deepEqual(c.errors.filter(e => !/409/.test(String(e))), []);
  } finally { if (c) c.close(); srv.kill(); }
});

// WHY (submit-ticket friction, proposal 10): a tall popup's before/after (a 620×750 close-up
// shot at 1.5×) scored under the 50% floor side by side, so the page fell back to COMPACT and
// stacked the two pictures at full size — only the top of "Today" was on screen until you
// scrolled, on every ticket slide. Two tall pictures now stay side by side, shrunk to fit.
test('two tall pictures sit side by side and fit the screen instead of stacking', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-tall-'));
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import make_fixture; print(make_fixture(${JSON.stringify(tmp)}))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('deck.json'), fx.stderr);
  const mk = spawnSync('python3', ['-c', `import sys, os; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import shoot_run
for run, rect in (('before', None), ('after', (500, 300, 100, 40))):
    shoot_run(os.path.join(${JSON.stringify(tmp)}, 'sruns', run), [{'name': 'settings/sound', 'theme': t, 'rect': rect, 'scale': 1.5} for t in ('midnight', 'light')])`], { encoding: 'utf8' });
  assert.equal(mk.status, 0, mk.stderr);
  const s = JSON.parse(readFileSync(spec, 'utf8'));
  s.runs = { before: join(tmp, 'sruns', 'before'), after: join(tmp, 'sruns', 'after') };
  s.steps = [{ id: 'T-1', surface: 'Submit a ticket', path: 'Settings', crop: 'settings/sound@620x750+410+75', headline: 'A tall popup changed.', changed: 'A block was painted.', notice: 'You see it.' }];
  writeFileSync(spec, JSON.stringify(s));
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await sleep(800);
    for (const size of ['1440x900', '1512x860']) {
      const [w, h] = size.split('x').map(Number); const c = await cdp(await freePort(), w, h);
      try {
        await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/fixture.html?step=1` });
        for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
        await sleep(300);
        const m = JSON.parse(await c.evaluate(`JSON.stringify({ layout: document.body.dataset.layout, ih: innerHeight,
          imgs: [...document.querySelectorAll('#inner img')].map((i) => { const r = i.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), bottom: Math.round(r.bottom) }; }) })`));
        assert.notEqual(m.layout, 'compact', size);
        assert.equal(m.imgs.length, 2);
        assert.equal(m.imgs[0].top, m.imgs[1].top, `${size}: side by side, not stacked ${JSON.stringify(m.imgs)}`);
        assert.ok(m.imgs.every((i) => i.bottom <= m.ih), `${size}: both pictures whole on screen ${JSON.stringify(m)}`);
        assert.deepEqual(c.errors, [], size);
      } finally { c.close(); }
    }
  } finally { srv.kill(); }
});

// Close-session friction, proposals 8 and 16: a choice's designs are compared side by side.
// Composite designs (folded + opened) used to stack full width with the second under the answer
// bar; three tall designs were fitted to the height and came out ~250px wide.
async function choiceDeck(mode) {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-choice-'));
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import make_fixture; print(make_fixture(${JSON.stringify(tmp)}))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('deck.json'), fx.stderr);
  const mk = spawnSync('python3', ['-c', `import sys, os; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import shoot_run
shoot_run(os.path.join(${JSON.stringify(tmp)}, 'sruns', 'after'), [{'name': n, 'theme': t, 'rect': (500, 300, 100, 40), 'scale': 1.5} for n in ('a/x', 'a/y', 'a/z') for t in ('midnight', 'light')])`], { encoding: 'utf8' });
  assert.equal(mk.status, 0, mk.stderr);
  const s = JSON.parse(readFileSync(spec, 'utf8'));
  s.runs = { after: join(tmp, 'sruns', 'after') };
  const ids = mode === 'composite' ? ['x', 'y'] : ['x', 'y', 'z'];
  s.steps = [{ id: 'C-1', surface: 'Popup', path: 'Settings', headline: 'Which design?', variants: ids.map((id) => ({ id, label: `Design ${id}`, summary: 'A short summary of this design.',
    crop: mode === 'composite' ? [{ crop: `a/${id}@420x500+500+100`, label: 'Folded' }, { crop: `a/${id}@420x500+500+100`, label: 'Open' }] : `a/${id}@420x740+500+100` })) }];
  writeFileSync(spec, JSON.stringify(s));
  const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr + r.stdout);
  return spec;
}
async function measureChoice(spec, w, h) {
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const c = await cdp(await freePort(), w, h);
  try {
    await sleep(800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/fixture.html?step=1` });
    for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
    await sleep(300);
    assert.deepEqual(c.errors, []);
    return JSON.parse(await c.evaluate(`JSON.stringify({ layout: document.body.dataset.layout, imgs: [...document.querySelectorAll('#inner img')].map((i) => { const r = i.getBoundingClientRect(); return { top: Math.round(r.top), width: Math.round(r.width) }; }) })`));
  } finally { c.close(); srv.kill(); }
}

test('two composite designs on a choice sit side by side, not stacked', async () => {
  const spec = await choiceDeck('composite');
  for (const [w, h] of [[1440, 900], [1024, 768]]) {
    const m = await measureChoice(spec, w, h);
    assert.notEqual(m.layout, 'compact', `${w}x${h}`);
    assert.equal(m.imgs.length, 2);
    assert.equal(m.imgs[0].top, m.imgs[1].top, `${w}x${h}: side by side ${JSON.stringify(m.imgs)}`);
  }
});

test('three tall designs on a choice open at the width that fills the row', async () => {
  const spec = await choiceDeck('tall');
  const m = await measureChoice(spec, 1440, 900);
  assert.equal(m.imgs.length, 3);
  assert.ok(m.imgs.every((i) => i.top === m.imgs[0].top), JSON.stringify(m.imgs));
  assert.ok(m.imgs.every((i) => i.width >= 330), `each design at least 330px wide: ${JSON.stringify(m.imgs)}`);
});

// Close-session friction, proposal 15: a slide names the other screens a shared change reaches.
test('a slide lists the other screens its change also reaches', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-also-'));
  const fx = spawnSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import make_fixture; print(make_fixture(${JSON.stringify(tmp)}))`], { encoding: 'utf8' });
  const spec = fx.stdout.trim();
  const s = JSON.parse(readFileSync(spec, 'utf8')); s.steps[0].alsoChanges = ['Session details', 'Resume → Organize']; writeFileSync(spec, JSON.stringify(s));
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const c = await cdp(await freePort(), 1440, 900);
  try {
    await sleep(800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/fixture.html?step=1` });
    for (let i = 0; i < 40 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(250);
    const got = JSON.parse(await c.evaluate(`JSON.stringify({ head: document.querySelector('.card.also h3')?.textContent, items: [...document.querySelectorAll('.card.also li')].map((l) => l.textContent) })`));
    assert.deepEqual(got, { head: 'Also changes', items: ['Session details', 'Resume → Organize'] });
    assert.deepEqual(c.errors, []);
  } finally { c.close(); srv.kill(); }
});

// The 2026-11-09 rethink, driven like a hand would: drag an area on a picture, mark one call
// for change. Pins what Destin asked for — "rectangular drag-regions … comment on it", and a
// calls list where "each item i choose to change should have its own little text box".
test('an area dragged on a picture and a changed call are saved, and neither lights Don\'t know', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-rethink-'));
  const py = `import sys, json, zlib, struct, os; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p))
def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
row = b'\\x00' + b'\\x40\\x60\\x80' * 400
png = b'\\x89PNG\\r\\n\\x1a\\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 400, 300, 8, 2, 0, 0, 0)) + chunk(b'tEXt', b'youcoded-shot\\x00{"by": "shoot"}') + chunk(b'IDAT', zlib.compress(row * 300)) + chunk(b'IEND', b'')
open(os.path.join(os.path.dirname(p), 'pic.png'), 'wb').write(png)
raw['steps'] = [{'id': 'Q-9', 'words': True, 'surface': 'Games', 'path': 'Questions', 'headline': 'Keep this layout?',
    'today': 'The board sits left of the chat.', 'problem': 'It is cramped.', 'proposal': 'Move it above.',
    'checked': 'Opened the games screen today.', 'picture': 'pic.png', 'caption': 'The board today.'},
  {'id': 'K-1', 'words': True, 'surface': 'Games', 'path': 'Questions', 'headline': 'Calls I made for you',
    'calls': [{'id': 'size', 'call': 'The board is five rows tall.', 'why': 'It matches the other games.', 'result': 'unclear'},
              {'id': 'sound', 'call': 'A win plays no sound.', 'why': 'Nothing else plays one.', 'result': 'pass', 'picture': 'pic.png', 'before': 'pic.png'}]},
  {'id': 'S-1', 'words': True, 'surface': 'Games', 'path': 'Questions', 'headline': 'The words on the games menu', 'screen': 'menu.html'},
  {'id': 'S-2', 'words': True, 'surface': 'Games', 'path': 'Questions', 'headline': 'The words on the notice strip', 'screen': 'strip.html'}]
# A notice strip: as wide as the window, a short band of its height (2026-11-28: shown whole, it was a thin line under a blurred chat).
open(os.path.join(os.path.dirname(p), 'strip.html'), 'w').write('<!doctype html><html data-frozen-panel="0,220,400,60" data-frozen="400x300"><head><meta charset="utf-8"></head><body style="margin:0;height:300px"><div class="assistant-bubble" style="position:absolute;top:150px">a chat message</div><div class="input-bar-container" style="position:absolute;top:230px;width:400px"><div role="status"><span>Claude is waiting on something</span></div><div class="quick-chip">Journal</div></div><div style="position:fixed;top:262px;left:0;pointer-events:none"><div role="status"><span>Couldn\\'t switch</span></div></div><div style="position:absolute;top:262px;left:0;z-index:-1;font-size:8px">behind</div></body></html>')
# A still copy of a screen, as \`shoot --page\` saves one: the size it was laid out at, where its panel sits.
open(os.path.join(os.path.dirname(p), 'menu.html'), 'w').write('<!doctype html><html data-frozen-panel="10,10,200,120" data-frozen="400x300"><head><meta charset="utf-8"></head><body style="margin:0"><h1 style="margin:0;font-size:20px">Pick a game</h1><button>Start</button><input placeholder="Search games"><div class="input-bar-container"><div role="status"><span>Held back.</span></div><span class="quick-chip">Journal</span></div><div style="position:fixed;left:150px;top:2px;pointer-events:none">Saved.</div></body></html>')
json.dump(raw, open(p, 'w'))
print(p)`;
  const fx = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('questions.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await sleep(800);
    const c = await cdp(await freePort(), 1440, 900);
    try {
      // The page is short until its pictures arrive, so a loaded machine can show the screen for a moment first; then it is rightly set up.
      await c.send('Page.addScriptToEvaluateOnNewDocument', { source: `(function look() { const f = document.querySelector('.screenframe'), r = f && f.parentElement.getBoundingClientRect(); if (r && r.height && r.top < innerHeight && r.bottom > 0) window.__wasSeen = true; requestAnimationFrame(look); })()` });
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` });
      for (let i = 0; i < 40 && !(await c.evaluate("!!window.__deckReady && !!document.querySelector('.qpic img') && document.querySelector('.qpic img').complete").catch(() => false)); i++) await sleep(250);
      assert.equal(await c.evaluate("document.querySelectorAll('.how .tip').length"), 1, 'Today carries its how-it-was-checked note');
      assert.equal(await c.evaluate("document.querySelector('article.q[data-id=\"K-1\"] .n').textContent"), 'Results', 'a list carries its kind, never a "Question n of m" label');
      assert.equal(await c.evaluate("document.querySelectorAll('article.q[data-id=\"K-1\"] .note').length"), 0, 'a calls list has no shared note box');
      // Destin (Dec 21): card thumbnails are pure click-to-open (no crosshair/drag hint on the card); drag-to-comment lives inside the expanded viewer.
      assert.equal(await c.evaluate("document.querySelectorAll('article.q[data-id=\"Q-9\"] .qpic > a.markable, article.q[data-id=\"Q-9\"] .markhint').length"), 0, 'no drag box or hint on the card thumbnail');
      await c.evaluate("document.querySelector('article.q[data-id=\"Q-9\"] .qpic > a').click()"); await sleep(250);
      await c.evaluate(`(()=>{const img=document.querySelector('.viewer .markable img'),r=img.getBoundingClientRect();
        img.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,clientX:r.left+40,clientY:r.top+30}));
        document.dispatchEvent(new PointerEvent('pointermove',{clientX:r.left+200,clientY:r.top+150}));
        document.dispatchEvent(new PointerEvent('pointerup',{}));})()`);
      await sleep(100);
      await c.evaluate(`(()=>{const t=document.querySelector('.viewer .markt');t.value='too cramped';t.dispatchEvent(new Event('input',{bubbles:true}));})()`);
      assert.equal(await c.evaluate("document.querySelectorAll('.viewer .markable .mark').length"), 1, 'the area is drawn inside the expanded viewer');
      await c.evaluate("document.querySelector('.viewer .vclose').click()"); await sleep(150);
      assert.equal(await c.evaluate("document.querySelector('article.q[data-id=\"Q-9\"] .qpic .piccm').textContent"), '1 comment', 'card thumbnail shows comment count once marked');
      await c.evaluate(`(()=>{document.querySelectorAll('.calledit')[1].click();
        const b=document.querySelectorAll('.callt')[1];b.value='play the chime';b.dispatchEvent(new Event('input',{bubbles:true}));})()`);
      await sleep(900);
      assert.equal(await c.evaluate("document.querySelector('article.q[data-id=\"Q-9\"] .ans[data-v=other]').classList.contains('on')"), true, 'an area with no button pressed reads as Other');
      // Round 3: one pencil per row, no "All fine", no second button.
      assert.equal(await c.evaluate("document.querySelectorAll('article.q[data-id=\"K-1\"] .ans').length"), 0, 'a list has no answer button');
      assert.equal(await c.evaluate("document.querySelectorAll('article.q[data-id=\"K-1\"] .calledit').length"), 2, 'one pencil per row');
      // Round 4: the words are retyped on a still copy of the real screen, not in a list of boxes.
      // Waiting-notice wording pass: a screen still out of sight is not set up yet (the browser draws
      // nothing there to judge), and is the moment it scrolls into view.
      await c.evaluate("scrollTo(0, 0)"); await sleep(300);
      if (await c.evaluate("!window.__wasSeen && document.querySelector('.screenframe').parentElement.getBoundingClientRect().top >= innerHeight"))
        assert.equal(await c.evaluate("document.querySelector('.screenframe').contentDocument.querySelectorAll('[data-w]').length"), 0, 'out of sight: not set up yet');
      await c.evaluate("document.querySelector('.screenframe').scrollIntoView({block: 'center'})");
      for (let i = 0; i < 40 && !(await c.evaluate("document.querySelector('.screenframe').contentDocument.querySelectorAll('[data-w]').length === 5").catch(() => false)); i++) await sleep(250);
      // …and a notice is the app's wording even inside the typing area (its quick chip is not), and
      // even when it lets clicks fall through to what is under it.
      assert.equal(await c.evaluate("[...document.querySelector('.screenframe').contentDocument.querySelectorAll('[data-w]')].map(e=>e.matches('input')?e.value:e.textContent).join('|')"), 'Pick a game|Start|Search games|Held back.|Saved.', 'every piece of text, and a box hint, is editable');
      assert.equal(await c.evaluate("document.querySelectorAll('article.q[data-id=\"S-1\"] .ans, article.q[data-id=\"S-1\"] .note').length"), 0, 'a screen has no answer buttons or note box');
      // WHY (Destin, 2026-11-28: "text editing slides are super broken"): a full-width but short panel opens on its band, not the whole window.
      for (let i = 0; i < 40 && !(await c.evaluate("+document.querySelector('.screenframe[data-sid=\"S-2\"]').dataset.w > 0").catch(() => false)); i++) await sleep(250);
      assert.ok(await c.evaluate("(()=>{const f=document.querySelector('.screenframe[data-sid=\"S-2\"]'),wrap=f.parentElement;return wrap.clientHeight < f.getBoundingClientRect().height * 0.7})()"),
        'the strip is shown as its band, not the whole window');
      // WHY (Destin, 2026-11-28: "the text in the fields wasn't editable"): a notice inside the typing-box area, and a pop-up that lets clicks
      // pass through, are both the app's wording; the chat message, the quick chip and what lies behind the pop-up are not.
      assert.equal(await c.evaluate("[...document.querySelector('.screenframe[data-sid=\"S-2\"]').contentDocument.querySelectorAll('[data-w]')].map(e=>e.textContent).join('|')"),
        "Claude is waiting on something|Couldn't switch", 'only the two notices are editable');
      assert.equal(await c.evaluate("(()=>{const d=document.querySelector('.screenframe[data-sid=\"S-2\"]').contentDocument,e=[...d.querySelectorAll('[data-w]')][1],r=e.getBoundingClientRect(),t=d.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return t===e})()"), true, 'a click on the pop-up\'s words lands on them');
      await c.evaluate(`(()=>{const t=document.querySelector('.screenframe').contentDocument.querySelector('h1 [data-w]');t.textContent='Choose a game';t.dispatchEvent(new Event('input',{bubbles:true}));
        const b=document.querySelector('.screenframe').contentDocument.querySelector('button [data-w]');b.textContent='Go';b.dispatchEvent(new Event('input',{bubbles:true}));})()`);
      await sleep(100);
      assert.equal(await c.evaluate("document.querySelectorAll('.screenedits li').length"), 2, 'each change is listed under the screen');
      await c.evaluate("document.querySelectorAll('.screenundo')[1].click()"); await sleep(100);
      assert.equal(await c.evaluate("document.querySelector('.screenframe').contentDocument.querySelector('button').textContent"), 'Start', 'Put back restores the words on the screen');
      // A picture opens large inside the deck, not in a new tab; a click closes it.
      assert.equal(await c.evaluate("document.querySelectorAll('.qpic a[target]').length"), 0, 'no picture opens a browser tab');
      // Round 7: a row's pictures are NOT small right-hand thumbnails; they live in an Attachments card.
      assert.equal(await c.evaluate("document.querySelectorAll('.callpics, .qpic.row').length"), 0, 'no row thumbnails');
      assert.equal(await c.evaluate("document.querySelectorAll('article.q[data-id=\"K-1\"] .attcard').length"), 1, 'the row with pictures has one Attachments card');
      assert.equal(await c.evaluate("document.querySelector('.attcard.open')"), null, 'a list that is not a gallery starts with its card closed');
      assert.equal(await c.evaluate("document.querySelector('.attlabel').textContent + ' ' + document.querySelector('.attn').textContent"), 'Attachments 2', 'closed: the word and how many pictures');
      // Destin (rounds 6-7 & Dec 19): Attachments is always the full-width Deliverables-style bar at the bottom of the row, never a small pill or right-hand button.
      assert.ok(await c.evaluate("(()=>{const a=document.querySelector('article.q[data-id=\"K-1\"] .attcard').getBoundingClientRect(), r=document.querySelector('article.q[data-id=\"K-1\"] .callrow').getBoundingClientRect(); return a.top >= r.bottom - 1 && Math.abs(a.width - r.width) <= 2})()"), 'Attachments bar spans full inner row width at the bottom');
      await c.evaluate("document.querySelector('.atthead').click()"); await sleep(100);
      // Round 8 & Dec 21 (Destin: "replace the weird footer thing on images with a pill/chip that floats over the image at the top right with the little open icon").
      assert.equal(await c.evaluate("[...document.querySelectorAll('.attcard .atttile .tilechip')].map(f=>f.textContent.trim()).join()"), 'Today,Built', 'one tile per picture with a single floating top-right chip');
      assert.ok(await c.evaluate("(()=>{const t=[...document.querySelectorAll('.attcard .atttile')].map(x=>x.getBoundingClientRect());return t.length===2&&t[0].width>=300&&t[1].width>=300&&Math.abs(t[0].top-t[1].top)<1})()"), 'tiles sit side by side and are big enough to read (was the app\'s fixed 224px: Destin, "too small to read"; they now share the row, 300px at least)');
      assert.equal(await c.evaluate("document.querySelectorAll('.attcard .markable').length"), 0, 'nothing is drawn on inside the card');
      await c.evaluate("document.querySelector('.attcard .atttile').click()"); await sleep(300);
      assert.equal(await c.evaluate("document.querySelectorAll('.viewer .lbbox.markable img').length"), 1, 'a tile opens the picture window');
      assert.equal(await c.evaluate("document.querySelector('.viewer .vtitle').textContent.trim()"), 'Today', 'the viewer title uses the single non-duplicative label');
      assert.ok((await c.evaluate("document.querySelector('.viewer .vabout').textContent")).length > 5, 'the row it belongs to is described once, in the strip');
      // Destin, 2026-12-13: "remove 'true size' and make the side panel collapsible so the image fits/scales to the whole
      // window when panel collapsed". The picture fills its area along one side, nothing scrolls, and hiding the strip widens it.
      const FILLS = "(()=>{const i=document.querySelector('.viewer .lbbox img'),s=document.querySelector('.viewer .vstage'),r=i.getBoundingClientRect(),q=s.getBoundingClientRect();"
        + "const fitsW=Math.abs(r.width-(q.width-28))<4, fitsH=Math.abs(r.height-(q.height-28))<4, grown2x=Math.abs(r.width-2-2*i.naturalWidth)<3;"
        + "return i.naturalWidth>0&&(fitsW||fitsH||grown2x)&&r.right<=q.right+1&&r.bottom<=q.bottom+1&&s.scrollWidth<=s.clientWidth+1&&s.scrollHeight<=s.clientHeight+1})()";
      assert.ok(await c.evaluate(FILLS), 'the picture fills its area, with nothing to scroll');
      assert.equal(await c.evaluate("[...document.querySelectorAll('.viewer button')].some(b=>/true size|^fit$/i.test(b.textContent.trim()))"), false, 'no True size / Fit switch');
      const w0 = await c.evaluate("document.querySelector('.viewer .lbbox img').getBoundingClientRect().width");
      assert.equal(await c.evaluate("document.querySelector('.viewer .vpanel').textContent"), 'Hide comments');
      await c.evaluate("document.querySelector('.viewer .vpanel').click()"); await sleep(150);
      assert.equal(await c.evaluate("getComputedStyle(document.querySelector('.viewer .vside')).display"), 'none', 'the comments strip folds away');
      assert.equal(await c.evaluate("document.querySelector('.viewer .vpanel').getAttribute('aria-expanded')"), 'false');
      assert.ok(await c.evaluate(FILLS), 'still fills the (wider) area');
      assert.ok(await c.evaluate("document.querySelector('.viewer .lbbox img').getBoundingClientRect().width") >= w0, 'the picture is no smaller with the strip hidden');
      await c.evaluate("document.querySelector('.viewer .vpanel').click()"); await sleep(150);
      assert.notEqual(await c.evaluate("getComputedStyle(document.querySelector('.viewer .vside')).display"), 'none', 'and comes back');
      assert.equal(await c.evaluate("[...document.querySelectorAll('.viewer .vpair .segb')].map(b=>b.textContent+(b.classList.contains('on')?'*':'')).join()"), 'Today*,Built');
      await c.evaluate("document.querySelectorAll('.viewer .vpair .segb')[1].click()"); await sleep(150);
      assert.equal(await c.evaluate("document.querySelector('.viewer .vtitle').textContent.trim()"), 'Built', 'the switch shows the other picture in the same popup');
      await c.evaluate("document.querySelectorAll('.viewer .vpair .segb')[0].click()"); await sleep(150);
      assert.equal(await c.evaluate("document.querySelector('.viewer .varm').hidden"), true, 'with a mouse there is no extra button: any drag draws');
      // An area dragged on the picture in the window: its comment box sits beside the picture.
      await c.evaluate(`(()=>{const img=document.querySelector('.viewer .lbbox img'),r=img.getBoundingClientRect();
        img.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,clientX:r.left+r.width*0.2,clientY:r.top+r.height*0.2}));
        document.dispatchEvent(new PointerEvent('pointermove',{clientX:r.left+r.width*0.6,clientY:r.top+r.height*0.6}));
        document.dispatchEvent(new PointerEvent('pointerup',{}));})()`);
      await sleep(150);
      assert.equal(await c.evaluate("document.querySelectorAll('.viewer .vcomments .markt').length"), 1, 'the comment for an area sits beside its picture');
      assert.equal(await c.evaluate("document.querySelectorAll('.marklist[data-sid=\"K-1\"] .markt').length"), 0, 'and is not repeated in a list at the top of the question');
      await c.evaluate("document.querySelector('.viewer .markt').value='the old one'; document.querySelector('.viewer .markt').dispatchEvent(new Event('input',{bubbles:true}))");
      await c.evaluate("document.querySelector('.viewer .vclose').click()"); await sleep(100);
      assert.equal(await c.evaluate("(()=>{const e=document.querySelector('.atttile .tilecm');return !e.hidden&&e.textContent})()"), '1 comment', 'the tile says how many comments are on its picture');
      await c.evaluate("document.querySelector('.atthead').click()"); await sleep(50);
      assert.equal(await c.evaluate("document.querySelector('.attbody').hidden"), true, 'the card closes again');
      // A written question's own picture still enlarges, one picture only.
      await c.evaluate("document.querySelector('article.q[data-id=\"Q-9\"] .qpic > a').click()"); await sleep(100);
      assert.equal(await c.evaluate("document.querySelectorAll('.viewer .vstage img').length"), 1, 'the picture opens in the viewer, over the page');
      assert.equal(await c.evaluate("document.querySelectorAll('.viewer .vthumb, .viewer .vnav, .viewer .vstrip').length"), 0, 'no arrows, no strip of other pictures');
      // Round 4: an area drawn in the viewer keeps it open, with its comment box beside the picture.
      await c.evaluate(`(()=>{const img=document.querySelector('.viewer .lbbox img'),r=img.getBoundingClientRect();
        img.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,clientX:r.left+20,clientY:r.top+20}));
        document.dispatchEvent(new PointerEvent('pointermove',{clientX:r.left+120,clientY:r.top+90}));
        document.dispatchEvent(new PointerEvent('pointerup',{}));})()`);
      await sleep(150);
      assert.equal(await c.evaluate("document.querySelectorAll('.viewer .vcomments .markt').length"), 2, 'the earlier area and the new one both have their boxes in the viewer');
      await c.evaluate("[...document.querySelectorAll('.viewer .markx')].pop().click()"); await sleep(100);
      assert.equal(await c.evaluate("document.querySelectorAll('.viewer .vcomments .markt').length"), 1, 'a comment can be taken away in the viewer');
      await c.evaluate("document.querySelector('.viewer .vclose').click()"); await sleep(100);
      assert.equal(await c.evaluate("document.querySelectorAll('.viewer').length"), 0, 'Close closes it');
      // Notes tied to no question.
      await c.evaluate(`(()=>{const g=document.querySelector('.pnote');g.value='header is busy';g.dispatchEvent(new Event('input',{bubbles:true}));})()`);
      // Round 4: every status pill is his to change.
      await c.evaluate("document.querySelector('.result.pillbtn').click()"); await sleep(50);
      await c.evaluate("document.querySelector('.resultmenu button[data-v=fail]').click()"); await sleep(50);
      assert.equal(await c.evaluate("document.querySelector('.result.pillbtn').textContent"), 'Failed', 'the pill shows the status he set');
      assert.equal(await c.evaluate("document.querySelector('article.q[data-id=\"K-1\"] .qstate').textContent"), '3 changes', 'the card says how much he changed (a comment, an area, a status)');
      await sleep(700);
      assert.deepEqual(c.errors, []);
    } finally { await c.close(); }
    const saved = JSON.parse(readFileSync(spec.replace(/\.json$/, '.answers.json'), 'utf8'));
    assert.equal(saved.answers['Q-9'].marks[0].text, 'too cramped');
    // WHY 15 not 30: the picture now fills its card's width (Destin), so the same 160px drag covers a smaller share of it.
    assert.ok(saved.answers['Q-9'].marks[0].w > 15 && saved.answers['Q-9'].marks[0].h > 15, JSON.stringify(saved.answers['Q-9'].marks[0]));
    assert.deepEqual(saved.answers['K-1'].changes, { sound: 'play the chime' });
    assert.equal(saved.answers['K-1'].marks[0].pic, 'row sound before', 'an area on a row picture is named for its row and which picture');
    assert.equal(saved.answers['K-1'].marks[0].text, 'the old one');
    assert.deepEqual(saved.answers['S-1'].edits, { 'Pick a game': { from: 'Pick a game', to: 'Choose a game' } }, 'words retyped on the screen are saved as from and to');
    assert.equal(Object.values(saved.pageNotes)[0], 'header is busy', 'the comment at the foot of the page is saved beside the answers');
    assert.deepEqual(saved.answers['K-1'].results, { size: 'fail' }, 'a status he changed is saved against its row');
    assert.ok(saved.built && saved.built.at, 'the answers file records which build he was shown');
  } finally { srv.kill(); }
});

// Round 7 (2026-11-10): the Attachments card, pills in comment boxes, buttons that follow the design
// guide, and the card state pill. Driven like a hand would: open a card, change page and come back,
// paste a picture and a path, press an answer.
test('round 7: attachments card, pasted pills, guide-following buttons, and a state pill that is only shown when it has something to say', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-r7-'));
  const py = `import sys, json, zlib, struct, os; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p))
def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
row = b'\\x00' + b'\\x40\\x60\\x80' * 400
png = b'\\x89PNG\\r\\n\\x1a\\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 400, 300, 8, 2, 0, 0, 0)) + chunk(b'tEXt', b'youcoded-shot\\x00{"by": "shoot"}') + chunk(b'IDAT', zlib.compress(row * 300)) + chunk(b'IEND', b'')
open(os.path.join(os.path.dirname(p), 'pic.png'), 'wb').write(png)
def lst(i, h, calls, **kw): return {'id': i, 'words': True, 'surface': 'Games', 'path': 'Rows', 'headline': h, 'calls': calls, **kw}
raw['steps'] = [{'id': 'P-1', 'page': 'Rows', 'intro': 'Judge the rows.'},
  lst('G-1', 'Every screen that changed', [{'id': 'g', 'call': 'Board moved.', 'why': 'Matches.', 'before': 'pic.png', 'picture': 'pic.png'}], gallery=True),
  lst('L-2', 'Calls I made', [{'id': 'a', 'call': 'No sound.', 'why': 'None else.', 'picture': 'pic.png'}, {'id': 'b', 'call': 'Five rows.', 'why': 'Matches.'}]),
  lst('C-1', 'What exists today', [{'id': 'x', 'call': 'Fact one.', 'why': 'Read.'}, {'id': 'y', 'call': 'Fact two.', 'why': 'Read.'}], context=True),
  {'id': 'P-2', 'page': 'Questions', 'intro': 'Answer.'},
  {'id': 'Q-1', 'words': True, 'surface': 'Chats', 'path': 'Rules', 'headline': 'Which one?', 'today': 'Five run.', 'problem': 'Slow.', 'proposal': 'Pick.', 'checked': 'Read today.',
   'options': [{'id': 'lead', 'label': 'First', 'pros': ['Good.'], 'cons': ['Bad.']}, {'id': 'trail', 'label': 'Second', 'pros': ['Good.'], 'cons': ['Bad.']}]},
  {'id': 'Q-2', 'words': True, 'surface': 'Chats', 'path': 'Rules', 'headline': 'Run twice?', 'today': 'Twice.', 'problem': 'Slow.', 'proposal': 'Once.', 'checked': 'Read today.'},
  {'id': 'Q-3', 'words': True, 'surface': 'Chats', 'path': 'Rules', 'headline': 'Describe it', 'today': 'None.', 'problem': 'Unknown.', 'proposal': 'Tell me.', 'checked': 'Read today.', 'answer': 'words'}]
json.dump(raw, open(p, 'w'))
print(p)`;
  const fx = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('questions.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const ready = async c => { for (let i = 0; i < 40 && !(await c.evaluate("!!window.__deckReady").catch(() => false)); i++) await sleep(250); await sleep(300); };
  const png = `(async()=>{const c=document.createElement('canvas');c.width=90;c.height=60;const x=c.getContext('2d');x.fillStyle='#c33';x.fillRect(0,0,90,60);const b=await new Promise(r=>c.toBlob(r,'image/png'));return new File([b],'my screenshot.png',{type:'image/png'})})()`;
  const paste = (sel, kind) => `(async()=>{const el=document.querySelector(${JSON.stringify(sel)});const dt=new DataTransfer();
    ${kind === 'image' ? `dt.items.add(await ${png});` : `dt.setData('text', ${JSON.stringify(kind)});`}
    el.focus();el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));})()`;
  try {
    await sleep(800);
    const c = await cdp(await freePort(), 1440, 1000);
    try {
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` });
      await ready(c);
      // ── the card state pill: nothing until there is something to say; never on a background list ──
      const vis = sel => `(()=>{const e=document.querySelector(${JSON.stringify(sel)});return !!e && getComputedStyle(e).display!=='none' && !e.hidden})()`;
      assert.equal(await c.evaluate(vis('article.q[data-id="G-1"] .qstate')), false, 'an untouched list carries no pill');
      assert.equal(await c.evaluate(vis('article.q[data-id="L-2"] .qstate')), false);
      assert.equal(await c.evaluate(vis('article.q[data-id="C-1"] .qstate')), false, 'a background list never has one');
      assert.equal(await c.evaluate("document.body.innerText.includes('Not reviewed')"), false);
      // a background-only list: dashed from the FIRST row, nothing to press
      assert.equal(await c.evaluate("[...document.querySelectorAll('article.q[data-id=\"C-1\"] .call')].map(e=>getComputedStyle(e).borderTopStyle).join()"), 'dashed,dashed', 'the first row is dashed like the rest');
      assert.equal(await c.evaluate("[...document.querySelectorAll('article.q[data-id=\"C-1\"] .calledit')].every(e=>getComputedStyle(e).display==='none') && getComputedStyle(document.querySelector('article.q[data-id=\"C-1\"] .call')).cursor"), 'default', 'no pencil, no pointer');
      // ── attachments: a gallery's card is open by itself; another stays closed until opened ──
      assert.equal(await c.evaluate("document.querySelector('article.q[data-id=\"G-1\"] .attcard').classList.contains('open')"), true, 'the "every screen that changed" list opens its cards');
      assert.equal(await c.evaluate("document.querySelector('article.q[data-id=\"L-2\"] .attcard').classList.contains('open')"), false);
      await c.evaluate("document.querySelector('article.q[data-id=\"L-2\"] .atthead').click()");
      // typing a comment gives the list a pill that says how much it holds
      await c.evaluate("document.querySelector('article.q[data-id=\"L-2\"] .calledit').click()"); await sleep(60);
      await c.evaluate("(()=>{const b=document.querySelector('article.q[data-id=\"L-2\"] .callt');b.value='add a chime';b.dispatchEvent(new Event('input',{bubbles:true}))})()");
      assert.equal(await c.evaluate("document.querySelector('article.q[data-id=\"L-2\"] .qstate').textContent"), '1 of 2 looked at', 'round 10: a "Yours to change" list says how many rows he has looked at, in one short phrase');
      assert.equal(await c.evaluate("(()=>{const s=getComputedStyle(document.querySelector('article.q[data-id=\"L-2\"] .qstate'));return s.pointerEvents+' '+s.borderTopWidth})()"), 'none 0px', 'the pill cannot be pressed and is not drawn as a bordered control');
      // ── pictures and paths pasted into boxes become pills, saved under their box ──
      await c.evaluate(paste('article.q[data-id="L-2"] .callt', 'image')); await sleep(900);
      await c.evaluate(paste('article.q[data-id="L-2"] .callt', '/home/destin/youcoded-dev/docs/MAP.md')); await sleep(100);
      await c.evaluate(paste('article.q[data-id="L-2"] .callt', '/ this is a sentence, not a path')); await sleep(100);
      assert.equal(await c.evaluate("[...document.querySelectorAll('article.q[data-id=\"L-2\"] .attpill')].map(p=>p.textContent.replace('×','').trim()).join('|')"), 'my screenshot.png|MAP.md', 'a picture and a path are pills; a sentence that starts with a slash is left as text');
      assert.equal(await c.evaluate("document.querySelector('article.q[data-id=\"L-2\"] .attpill.file').title"), '/home/destin/youcoded-dev/docs/MAP.md', 'the full path is the tooltip');
      assert.equal(await c.evaluate("document.querySelector('article.q[data-id=\"L-2\"] .callt').value"), 'add a chime', 'the pasted path did not also land as raw text');
      assert.equal(await c.evaluate("(()=>{const i=document.querySelector('article.q[data-id=\"L-2\"] .attpill.img img');return i.complete&&i.naturalWidth>0})()"), true, 'the thumbnail loads from the deck server');
      // ── round 10, "Tick or change": a tick and a pencil on every row of a "Yours to change" list ──
      {
        const L = 'article.q[data-id="L-2"]', row = id => `${L} .call[data-call="${id}"]`;
        const q = js => c.evaluate(js);
        const pressed = (id, kind) => q(`document.querySelector('${row(id)} .${kind}').getAttribute('aria-pressed')`);
        const saved = async () => JSON.parse(await q("localStorage.getItem('deck:' + DECK.key)")).answers['L-2'];
        assert.equal(await q(`document.querySelectorAll('${L} .calltick').length`), 2, 'a tick on each row');
        assert.equal(await q(`[...document.querySelectorAll('${L} .calltick, ${L} .calledit')].every(b => b.tagName === 'BUTTON' && b.getBoundingClientRect().height >= 32 && b.getAttribute('aria-label'))`), true, 'real buttons, at least 32px, with names');
        assert.equal(await q(`document.querySelectorAll('article.q[data-id="C-1"] .calltick').length`), 0, 'a background list has no ticks');
        assert.equal(await pressed('a', 'calledit'), 'true', 'the pencil of a commented row looks selected'); assert.equal(await pressed('a', 'calltick'), 'false');
        // a tick on a commented row keeps the comment and does not tick
        await q(`document.querySelector('${row('a')} .calltick').click()`); await sleep(100);
        assert.equal(await pressed('a', 'calltick'), 'false'); assert.equal(await q(`document.querySelector('${row('a')} .callt').value`), 'add a chime');
        // ticking the other row: pressed, saved, and the pill counts it
        await q(`document.querySelector('${row('b')} .calltick').click()`); await sleep(100);
        assert.equal(await pressed('b', 'calltick'), 'true'); assert.deepEqual((await saved()).ok, { b: true }); assert.equal((await saved()).accepted, undefined, 'moving on no longer writes accepted');
        assert.equal(await q(`document.querySelector('${L} .qstate').textContent`), 'All looked at');
        // no status words, dots or coloured edge beside a row
        assert.equal(await q(`/Not looked at|Change asked|\\bFine\\b/.test(document.querySelector('${L}').innerText)`), false, 'the controls are the only status');
        // pressing a lit tick takes it off
        await q(`document.querySelector('${row('b')} .calltick').click()`); await sleep(100);
        assert.equal(await pressed('b', 'calltick'), 'false'); assert.deepEqual((await saved()).ok, {});
        // writing a comment on a ticked row clears the tick
        await q(`document.querySelector('${row('b')} .calltick').click()`); await sleep(60);
        await q(`document.querySelector('${row('b')} .calledit').click()`); await sleep(60);
        assert.equal(await pressed('b', 'calltick'), 'false', 'a comment takes the tick off'); assert.equal(await pressed('b', 'calledit'), 'true');
        await q(`document.querySelector('${row('b')} .callx').click()`); await sleep(100);
        assert.equal(await pressed('b', 'calledit'), 'false');
      }
      // leave the page and come back: the open card and the pills are still there
      await c.evaluate("document.querySelector('#save').click()"); await sleep(300);
      // ── buttons follow the design guide ──
      assert.equal(await c.evaluate("document.querySelectorAll('.card.variant .ohead .key').length"), 0, 'no option-id chips on written options');
      assert.equal(await c.evaluate("[...document.querySelectorAll('button.btn.primary')].filter(b=>b.offsetParent).length"), 1, 'one filled button in view: this is the last page, so the foot has only Back and the header\'s Submit feedback (round 11: "fill it in") is the single filled button (round 14: no second Submit feedback)');
      assert.equal(await c.evaluate("(()=>{const y=getComputedStyle(document.querySelector('article.q[data-id=\"Q-2\"] .ans[data-v=yes]')),n=getComputedStyle(document.querySelector('article.q[data-id=\"Q-2\"] .ans[data-v=no]')),b=getComputedStyle(document.querySelector('#back'));return y.borderTopColor===n.borderTopColor&&y.borderTopColor===b.borderTopColor&&y.backgroundColor===n.backgroundColor&&y.backgroundColor!==getComputedStyle(document.querySelector('#save')).backgroundColor})()"), true, 'answer buttons are outlined alike, in the same full-strength outline as Back, and not filled');
      assert.equal(await c.evaluate("(()=>{const q=document.querySelector('article.q[data-id=\"Q-2\"]');return q.querySelector('.ans[data-v=yes]').getBoundingClientRect().left>q.querySelector('.note').getBoundingClientRect().right-1})()"), true, 'the answer buttons sit at the right of their line');
      await c.evaluate("document.querySelector('article.q[data-id=\"Q-2\"] .ans[data-v=yes]').click()"); await sleep(100);
      assert.equal(await c.evaluate("(()=>{const on=document.querySelector('article.q[data-id=\"Q-2\"] .ans.on');return !!on && on.dataset.v==='yes' && getComputedStyle(on).backgroundColor!==getComputedStyle(document.querySelector('#save')).backgroundColor && getComputedStyle(on,'::before').content.includes('✓')})()"), true, 'the chosen answer shows a tick and does not become a second filled button');
      assert.match(await c.evaluate("document.querySelector('article.q[data-id=\"Q-2\"] .qstate').textContent"), /^Answered/);
      assert.equal(await c.evaluate("document.querySelector('article.q[data-id=\"Q-1\"] .qstate').textContent"), 'Not answered', 'a question still says so');
      // a picture in the typed answer, a path in the page-foot box
      await c.evaluate(paste('article.q[data-id="Q-3"] .ans-write', 'image')); await sleep(900);
      await c.evaluate(paste('#pnote', '~/system/global.md')); await sleep(100);
      assert.equal(await c.evaluate("document.querySelectorAll('article.q[data-id=\"Q-3\"] .attpill.img').length + ',' + document.querySelectorAll('.pagenote .attpill.file').length"), '1,1');
      await c.evaluate("document.querySelector('#back').click()"); await sleep(300);
      assert.equal(await c.evaluate("document.querySelector('article.q[data-id=\"G-1\"] .attcard').classList.contains('open') + ',' + document.querySelector('article.q[data-id=\"L-2\"] .attcard').classList.contains('open')"), 'true,true', 'cards he opened stay open when the page is redrawn');
      assert.equal(await c.evaluate("document.querySelectorAll('article.q[data-id=\"L-2\"] .attpill').length"), 2, 'pills come back with the page');
      await sleep(700);
    } finally { await c.close(); }
    const saved = JSON.parse(readFileSync(spec.replace(/\.json$/, '.answers.json'), 'utf8'));
    const l2 = saved.answers['L-2'].attach['change:a'];
    assert.deepEqual(l2.map(p => [p.kind, p.name]), [['image', 'my screenshot.png'], ['path', 'MAP.md']]);
    assert.equal(l2[1].path, '/home/destin/youcoded-dev/docs/MAP.md');
    assert.ok(existsSync(l2[0].path) && l2[0].path.includes('.attachments'), 'the picture is kept beside the spec');
    assert.equal(saved.answers['Q-3'].attach.text[0].kind, 'image');
    assert.equal(Object.values(saved.pageAttach)[0][0].path, '~/system/global.md');
    // a reload restores them
    const c2 = await cdp(await freePort(), 1440, 1000);
    try {
      await c2.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` }); await ready(c2);
      assert.equal(await c2.evaluate("document.querySelectorAll('article.q[data-id=\"L-2\"] .attpill').length"), 2, 'pills are restored on reload');
      if (await c2.evaluate("!document.querySelector('.pagenote .attpill')")) { await c2.evaluate("document.querySelector('#save').click()"); await sleep(300); }
      await c2.evaluate("document.querySelector('.pagenote .px').click()"); await sleep(100);
      assert.equal(await c2.evaluate("document.querySelectorAll('.pagenote .attpill').length"), 0, 'the x takes a pill away');
      await sleep(700);
    } finally { await c2.close(); }
    // opened as a plain file there is no server to keep a picture: say so
    const c3 = await cdp(await freePort(), 1440, 1000);
    try {
      await c3.send('Page.navigate', { url: 'file://' + spec.replace(/\.json$/, '.html') }); await ready(c3);
      await c3.evaluate("(()=>{const b=[...document.querySelectorAll('.pnote')][0];window.__box=b})()");
      await c3.evaluate(paste('.pnote', 'image')); await sleep(300);
      assert.match(await c3.evaluate("document.querySelector('.attpills .micerr').textContent"), /plain file.*deck server/, 'image paste says plainly that it needs the served deck');
      assert.equal(await c3.evaluate("document.querySelectorAll('.attpill').length"), 0);
    } finally { await c3.close(); }
  } finally { srv.kill(); }
});

// Round 7, second half (2026-11-10): history woven into the deck (state pill, trail, Settled fold,
// "Since last round" line, related decks with a line each), a row's More, "Built from", and video proof.
test('rounds 8-9: rows grouped by state with no badges, no Details fold (story and explanation in the open), a plain since-last-round sentence, and a video tile that cannot be dragged on', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-r7b-'));
  const py = `import sys, json, os; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p)); d = os.path.dirname(p)
open(os.path.join(d, 'proof.webm'), 'wb').write(b'\\x1a\\x45\\xdf\\xa3' + b'\\x00' * 40)
json.dump({'title': 'older', 'key': 'older', 'out': 'older.html', 'steps': []}, open(os.path.join(d, 'older.json'), 'w'))
T = [{'round': 'Round 3', 'asked': 'there is no notes button', 'built': 'A Notes button.', 'said': 'i wanted a box at the foot'}, {'round': 'Round 4', 'built': 'A box at the foot of every page.'}]
def lst(i, h, calls, **kw): return {'id': i, 'words': True, 'surface': 'Decks', 'path': 'Rows', 'headline': h, 'calls': calls, **kw}
raw['related'] = [{'title': 'Round 6 deck', 'path': 'older.json', 'how': 'Where you chose the trail.'}]
raw['steps'] = [{'id': 'P-1', 'page': 'One', 'intro': 'Judge the rows.'},
  lst('L-1', 'What you asked for', [
    {'id': 'old', 'call': 'Settled thing.', 'why': 'Done.', 'state': 'settled', 'trail': T},
    {'id': 'chg', 'call': 'Changed thing.', 'why': 'Follows you.', 'state': 'changed', 'trail': T, 'reuse': {'from': ['The pencil button'], 'new': ['The star'], 'note': 'Only the star is new.'}},
    {'id': 'new', 'call': 'New thing.', 'why': 'Fresh.', 'state': 'new', 'picture': 'proof.webm'}], fold_settled=True),
  {'id': 'P-2', 'page': 'Two', 'intro': 'Checks.'},
  lst('L-2', 'Checks', [{'id': 'c', 'call': 'Phone width.', 'why': 'Narrow page.', 'result': 'skip', 'more': {'does': 'Opens it narrow.', 'returns': 'A picture.', 'why': 'Not suggested: desktop only.'}}])]
json.dump(raw, open(p, 'w'))
print(p)`;
  const fx = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('questions.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const ready = async c => { for (let i = 0; i < 40 && !(await c.evaluate("!!window.__deckReady").catch(() => false)); i++) await sleep(250); await sleep(300); };
  try {
    await sleep(800);
    const c = await cdp(await freePort(), 1200, 1000);
    try {
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` }); await ready(c);
      const q = e => c.evaluate(e);
      // the one line at the top of the first page, and the related deck with its own line
      assert.equal(await q("document.querySelector('.since').textContent.replace(/\\s+/g, ' ')"), 'Since last round: 1 new, 1 changed, 1 settled.');
      assert.equal(await q("document.querySelectorAll('.topnotes button, .topnotes a:not(.btn)').length"), 0, 'a plain sentence: nothing in it is a link');
      assert.match(await q("document.querySelector('.reltop li').textContent"), /Round 6 deck.*Where you chose the trail\./);
      // Round 8: a row's state is its GROUP (New, Changed, Already settled), never a badge on the row.
      assert.equal(await q("document.querySelectorAll('.stpill').length"), 0, 'no state badges');
      assert.deepEqual(JSON.parse(await q("JSON.stringify([...document.querySelectorAll('.card.calls .grph')].map(h => h.textContent))")), ['New1', 'Changed1']);
      assert.deepEqual(JSON.parse(await q("JSON.stringify([...document.querySelectorAll('.card.calls > .grp > ul > li.call')].map(l => l.dataset.call))")), ['new', 'chg']);
      assert.match(await q("document.querySelector('.settledfold .foldhead').textContent"), /^Already settled\s*1$/);
      assert.equal(await q("document.querySelector('.settledfold > .foldbody').hidden"), true);
      // Round 9 (Destin, on the Details fold: "what even is the point of this?"; K-1 yes): no fold. The story is
      // plain lines above the row's words, in the open; what a design reuses is behind a small (i).
      assert.equal(await q("document.querySelectorAll('.fold.details').length"), 0, 'no Details fold anywhere');
      assert.deepEqual(JSON.parse(await q("JSON.stringify([...document.querySelectorAll('li[data-call=chg] .story .sline dt')].map(p => p.textContent))")), ['Round 3 · you', 'Round 3 · built', 'Round 3 · you', 'Round 4 · built']);
      assert.equal(await q("document.querySelector('li[data-call=chg] .story .sline.you dd').textContent"), '“there is no notes button”', 'his words are quoted');
      assert.ok(await q("(()=>{const s=document.querySelector('li[data-call=chg] .story').getBoundingClientRect(),w=document.querySelector('li[data-call=chg] .callwhat').getBoundingClientRect();return s.height>0&&s.bottom<=w.top+1})()"), 'the story is visible, above the row\'s words');
      assert.match(await q("document.querySelector('li[data-call=chg] .callhead .how .tip').textContent"), /Reused from the app.*The pencil button.*New in this design.*The star/);
      // every list says which of the three kinds of card it is
      assert.equal(await q("document.querySelector('article.q .qnum .kindline').textContent"), 'Yours to change');
      // Destin, 2026-11-23 ("no guidance for what the checkmarks mean"): the list says what a tick and the pencil do
      assert.equal(await q("document.querySelector('article.q .listhelp').textContent"), 'Tick each one that is fine as it is. Press the pencil to say what should change.');
      assert.equal(await q("[...document.querySelectorAll('#cards *')].filter(e => parseFloat(getComputedStyle(e).borderLeftWidth) > 1.5 && getComputedStyle(e).borderRightWidth !== getComputedStyle(e).borderLeftWidth).length"), 0, 'no coloured bar at the left edge of anything ("fingernail")');
      // a video is a tile like any picture; its window plays it with controls and cannot be dragged on
      await q("document.querySelector('li[data-call=new] .atthead').click()");
      await q("document.querySelector('li[data-call=new] .atttile[data-video=\"1\"]').click()"); await sleep(200);
      assert.equal(await q("(()=>{const v=document.querySelector('.viewer .lbbox video');return v && v.controls && !v.autoplay && v.paused;})()"), true);
      assert.equal(await q("document.querySelector('.viewer .lbbox').classList.contains('markable')"), false);
      await q("document.querySelector('.viewer .vclose').click()");
      // the settled group opens like any fold
      await q("document.querySelector('.settledfold .foldhead').click()"); await sleep(100);
      assert.equal(await q("document.querySelector('.settledfold > .foldbody').hidden"), false);
      // the second page: a run/skip row's fuller explanation is labelled lines under its words, in the open
      await q("document.querySelector('#save').click()"); await sleep(400);
      assert.equal(await q("document.querySelector('.topnotes') === null"), true, 'the summary is only on the first page');
      assert.deepEqual(JSON.parse(await q("JSON.stringify([...document.querySelectorAll('.morelines .mline dt')].map(d => d.textContent))")), ['What it does', 'What comes back', 'Why, for this build']);
      assert.ok(await q("document.querySelector('.morelines').getBoundingClientRect().height > 0"));
      assert.equal(await q("document.querySelector('article.q .qnum .kindline').textContent"), 'Checks');
      // nothing on the page is an underlined link or a bare disclosure triangle
      assert.equal(await q("[...document.querySelectorAll('#cards a, #cards button')].filter(e => getComputedStyle(e).textDecorationLine.includes('underline')).length"), 0);
      assert.deepEqual(c.errors, []);
    } finally { await c.close(); }
  } finally { srv.kill(); }
});

// ── Use it / Edit words (round 7b) ───────────────────────────────────────────────────────────
// Destin, 2026-11-10, on the frozen About popup: "i think the dropdown menus in that about popup
// should probably still work?" A screen step that names `liveScreen` runs the practice app in the
// frame (Use it) and freezes it as it stands (Edit words). No real practice app here: serve is
// started through a wrapper that points the build at a stand-in script printing a folder with ONE
// tiny page — it has the same `__youcodedScreens` door the real app has, a dialog with a fold row
// whose hidden sentence only exists once opened, and one chat message sitting behind the dialog.
test('Use it runs the app, Edit words freezes it as it stands, and a change keeps what was open', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-usit-'));
  const dist = join(tmp, 'dist'); mkdirSync(dist);
  writeFileSync(join(dist, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;font:14px sans-serif}
.dlg{position:fixed;left:400px;top:150px;width:420px;height:300px;background:#fff;border:1px solid #000;z-index:5}
.msg{position:absolute;left:410px;top:200px;z-index:1}</style></head><body>
<div class="msg" data-entry-key="m1">One person's own chat message, long enough to count</div><div id="root"></div>
<script>window.__youcodedScreens={list:()=>[{name:'settings/about'}],open:async()=>{root.innerHTML='<div role="dialog" class="dlg" aria-label="About"><span data-screen="settings/about" hidden></span><h2>About</h2><p>Always shown words</p><button id="f" aria-expanded="false">Your account</button><p id="hid" hidden>Hidden sentence about accounts</p></div>';
f.onclick=()=>{const o=f.getAttribute('aria-expanded')!=='true';f.setAttribute('aria-expanded',String(o));hid.hidden=!o};return {ok:true}}};</script></body></html>`);
  writeFileSync(join(tmp, 'build.mjs'), `console.log(${JSON.stringify(dist)});`);
  mkdirSync(join(tmp, 'tree', 'desktop'), { recursive: true });
  const py = `import sys, json; sys.path.insert(0, ${JSON.stringify(HERE)})
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)}); raw = json.load(open(p))
raw['live'] = {'worktree': 'w'}
raw['steps'] = [{'id': 'S-1', 'words': True, 'surface': 'Settings', 'path': 'About', 'headline': 'The words on the About popup', 'screen': 'about.html', 'liveScreen': 'settings/about'}]
open(__import__('os').path.join(__import__('os').path.dirname(p), 'about.html'), 'w').write('<!doctype html><html data-frozen="1440x900"><head><meta charset="utf-8"></head><body><h1>Saved copy words</h1></body></html>')
json.dump(raw, open(p, 'w')); print(p)`;
  const fx = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('questions.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const wrap = (extra) => `import sys, runpy; sys.path.insert(0, ${JSON.stringify(join(HERE, '..'))})
import deck.serve as sv
sv.resolve_worktree = lambda n: ${JSON.stringify(join(tmp, 'tree'))}
sv.SHOOT_BUILD_SCRIPT = ${JSON.stringify(join(tmp, 'build.mjs'))}
sys.argv = [${JSON.stringify(RC)}, 'serve', ${JSON.stringify(spec)}, '--no-build', '--timeout', '2'${extra}]
runpy.run_path(${JSON.stringify(RC)}, run_name='__main__')`;
  const servers = [];
  const start = async (extra) => { const port = await freePort(); const s = spawn('python3', ['-c', wrap(`, '--port', '${port}'${extra}`)], { stdio: ['ignore', 'pipe', 'pipe'] }); servers.push(s); await sleep(1200); return port; };
  try {
    const port = await start('');
    const c = await cdp(await freePort(), 1500, 1100);
    try {
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` });
      const until = async (js, n = 80) => { for (let i = 0; i < n && !(await c.evaluate(js).catch(() => false)); i++) await sleep(250); assert.ok(await c.evaluate(js).catch(() => false), 'timed out waiting for: ' + js); };
      await until("!!window.__deckReady && !document.querySelector('.seg').hidden");
      assert.equal(await c.evaluate("document.querySelector('.card.screen').dataset.mode"), 'edit', 'a step with a saved file opens on that file, as before');
      await c.evaluate("document.querySelector('.seg [data-mode=use]').click()");
      await until("document.querySelector('.liveframe') && document.querySelector('.liveframe')._ready");
      await c.evaluate("document.querySelector('.liveframe').contentDocument.getElementById('f').click()");
      await c.evaluate("document.querySelector('.seg [data-mode=edit]').click()");
      await until("(()=>{const f=document.querySelector('.screenframe:not(.liveframe)');return f.src.startsWith('blob:')&&f._armed&&f._armed===f.contentDocument&&document.querySelector('.card.screen').dataset.mode==='edit'})()");
      const keys = JSON.parse(await c.evaluate("JSON.stringify([...document.querySelector('.screenframe').contentDocument.querySelectorAll('[data-w]')].map(e=>e.dataset.k))"));
      assert.deepEqual(keys, ['About', 'Always shown words', 'Your account', 'Hidden sentence about accounts'], 'the sentence the fold hid is there, and the chat message behind the popup is not editable');
      await c.evaluate(`(()=>{const t=[...document.querySelector('.screenframe').contentDocument.querySelectorAll('[data-w]')].find(e=>e.dataset.k.startsWith('Hidden'));t.textContent='Shown after opening';t.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      await sleep(900);
      const saved = JSON.parse(await c.evaluate("fetch('/answers').then(r=>r.text())")).answers['S-1'].edits;
      assert.deepEqual(saved, { 'Hidden sentence about accounts': { from: 'Hidden sentence about accounts', to: 'Shown after opening', state: 'About, Your account open' } }, 'saved by its words, with what was open');
      // Back to the running app: the change stays listed; the fold is still open there. Freezing again puts it back on the screen.
      await c.evaluate("document.querySelector('.seg [data-mode=use]').click()"); await sleep(300);
      assert.equal(await c.evaluate("document.querySelectorAll('.screenedits li').length"), 1, 'the change stays listed while he is in Use it');
      assert.equal(await c.evaluate("document.querySelector('.liveframe').contentDocument.getElementById('f').getAttribute('aria-expanded')"), 'true', 'the running app kept its fold open');
      await c.evaluate("document.querySelector('.seg [data-mode=edit]').click()"); await sleep(400);
      await until("(()=>{const f=document.querySelector('.screenframe:not(.liveframe)');return f._armed&&f._armed===f.contentDocument&&[...f.contentDocument.querySelectorAll('[data-w]')].some(e=>e.textContent==='Shown after opening')})()");
      await c.evaluate("document.querySelector('.screenundo').click()"); await sleep(300);
      assert.equal(await c.evaluate("[...document.querySelector('.screenframe').contentDocument.querySelectorAll('[data-w]')].some(e=>e.textContent==='Hidden sentence about accounts')"), true, 'Put back restores the words');
      assert.deepEqual(c.errors, []);
    } finally { await c.close(); }
    // Served without the practice app: no switch, the saved file as before. (One server per spec at a time: stop the first.)
    servers[0].kill(); await sleep(600);
    const port2 = await start(", '--no-live'");
    const c2 = await cdp(await freePort(), 1500, 1100);
    try {
      await c2.send('Page.navigate', { url: `http://127.0.0.1:${port2}/questions.html` });
      for (let i = 0; i < 40 && !(await c2.evaluate("!!window.__deckReady && !!document.querySelector('.screenframe')._armed").catch(() => false)); i++) await sleep(250);
      await sleep(600);
      assert.equal(await c2.evaluate("document.querySelector('.seg').hidden"), true, 'no switch when the app cannot run');
      assert.equal(await c2.evaluate("document.querySelector('.screenframe').contentDocument.querySelector('[data-w]').dataset.k"), 'Saved copy words', 'the saved file is shown');
    } finally { await c2.close(); }
  } finally { for (const s of servers) s.kill(); }
});

// Review fixes (2026-11-10): what three reviews of the deck found, driven the way a hand would —
// a background list is never answered, the finish table names things as the page does, a second
// press of the pencil keeps a comment, a tiny drag draws nothing, a typed-answer box locks on
// Submit, and the page's summary is character-for-character the server's.
test('review fixes: context lists, finish wording, pencil, tiny drags, locked boxes, one summary', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-rf-'));
  const py = `import sys, json, zlib, struct, os; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p))
def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
row = b'\\x00' + b'\\x40\\x60\\x80' * 400
png = b'\\x89PNG\\r\\n\\x1a\\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 400, 300, 8, 2, 0, 0, 0)) + chunk(b'tEXt', b'youcoded-shot\\x00{"by": "shoot"}') + chunk(b'IDAT', zlib.compress(row * 300)) + chunk(b'IEND', b'')
open(os.path.join(os.path.dirname(p), 'pic.png'), 'wb').write(png)
def lst(i, h, calls, **kw): return {'id': i, 'words': True, 'surface': 'Games', 'path': 'Rows', 'headline': h, 'calls': calls, **kw}
raw['steps'] = [{'id': 'P-1', 'page': 'Rows', 'intro': 'Judge the rows.'},
  lst('G-1', 'Screens', [{'id': 'g', 'call': 'Board moved.', 'why': 'Matches.', 'result': 'run', 'more': {'does': 'Looks at it.', 'returns': 'A picture.', 'why': 'Cheap.'}, 'picture': 'pic.png'}, {'id': 'h', 'call': 'Second.', 'why': 'Ok.', 'result': 'run', 'more': {'does': 'Runs it.', 'returns': 'A list.', 'why': 'Cheap.'}}]),
  lst('G-2', 'Untouched', [{'id': 'u', 'call': 'Left alone.', 'why': 'Fine.'}]),
  lst('C-1', 'What exists today', [{'id': 'x', 'call': 'Fact one.', 'why': 'Read.'}], context=True),
  {'id': 'P-2', 'page': 'Questions', 'intro': 'Answer.'},
  {'id': 'Q-1', 'words': True, 'surface': 'Chats', 'path': 'Rules', 'headline': 'Which one?', 'today': 'Five run.', 'problem': 'Slow.', 'proposal': 'Pick.', 'checked': 'Read today.',
   'options': [{'id': 'lead', 'label': 'First option', 'pros': ['Good.'], 'cons': ['Bad.']}, {'id': 'trail', 'label': 'Second', 'pros': ['Good.'], 'cons': ['Bad.']}]},
  {'id': 'Q-3', 'words': True, 'surface': 'Chats', 'path': 'Rules', 'headline': 'Describe it', 'today': 'None.', 'problem': 'Unknown.', 'proposal': 'Tell me.', 'checked': 'Read today.', 'answer': 'words'}]
json.dump(raw, open(p, 'w'))
print(p)`;
  const fx = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('questions.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const c = await cdp(await freePort(), 1280, 900);
  const ev = e => c.evaluate(e);
  try {
    await sleep(800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/${basename(spec).replace(/\.json$/, '.html')}` });
    for (let i = 0; i < 40 && !(await ev('!!window.__deckReady').catch(() => false)); i++) await sleep(250); await sleep(300);
    assert.match(await ev("document.querySelector('#count').textContent"), /0 of 4 answered/, 'a background list is not counted as something to answer');
    assert.equal(await ev("document.querySelector('.qstate').hidden"), true, 'an untouched list shows no state pill (not "Accepted")');
    // The pencil: a second press keeps a saved comment; only the x takes it away.
    await ev("document.querySelector('.calledit[data-sid=\"G-1\"][data-call=\"g\"]').click()"); await sleep(100);
    await ev(`(()=>{const t=document.querySelector('.callt[data-sid="G-1"][data-call="g"]');t.value='keep me';t.dispatchEvent(new Event('input',{bubbles:true}));})()`); await sleep(100);
    await ev("document.querySelector('.calledit[data-sid=\"G-1\"][data-call=\"g\"]').click()"); await sleep(100);
    assert.equal(await ev("document.querySelector('.callt[data-sid=\"G-1\"][data-call=\"g\"]').value"), 'keep me', 'a second press of the pencil must not delete the comment');
    assert.equal(await ev("document.querySelector('.callt[data-sid=\"G-1\"][data-call=\"g\"]').closest('.callbox').hidden"), false);
    await ev("document.querySelector('.callx[data-sid=\"G-1\"][data-call=\"g\"]').click()"); await sleep(100);
    assert.equal(await ev("document.querySelector('.callt[data-sid=\"G-1\"][data-call=\"g\"]').closest('.callbox').hidden"), true, 'the small x takes the comment away');
    // A status he changes looks changed, and the header agrees with the box.
    await ev("document.querySelector('.result.pillbtn').click()"); await sleep(50);
    await ev("document.querySelector('.resultmenu button[data-v=skip]').click()"); await sleep(100);
    assert.equal(await ev("document.querySelector('.reswas').textContent"), 'changed from: Will run');
    assert.match(await ev("document.querySelector('#count').textContent"), /1 of 4 answered/);
    assert.ok(await ev("document.querySelector('.result.pillbtn').getBoundingClientRect().height >= 32"), 'the status pill is at least 32px tall');
    // Pictures: a tiny drag draws nothing, a real one does, and taking the last area away withdraws the answer.
    await ev("(()=>{const h=document.querySelector('.atthead'); if(!h.closest('.attcard').classList.contains('open')) h.click();})()"); await sleep(200);
    await ev("document.querySelector('.atttile').click()"); await sleep(400);
    const r = await ev("(()=>{const i=document.querySelector('.viewer .lbbox img').getBoundingClientRect();return {x:i.left,y:i.top,w:i.width,h:i.height}})()");
    const drag = async (a, b, d, e2) => {
      const x0 = r.x + r.w * a, y0 = r.y + r.h * b, x1 = r.x + r.w * d, y1 = r.y + r.h * e2;
      await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y: y0 });
      await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', clickCount: 1 });
      for (let i = 1; i <= 4; i++) await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + (x1 - x0) * i / 4, y: y0 + (y1 - y0) * i / 4, button: 'left', buttons: 1 });
      await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button: 'left', clickCount: 1 }); await sleep(200);
    };
    await drag(0.3, 0.3, 0.315, 0.32);
    assert.equal(await ev("document.querySelectorAll('.viewer .vcomments .markrow').length"), 0, 'a drag under 3% makes no area');
    await drag(0.3, 0.3, 0.6, 0.6);
    assert.equal(await ev("document.querySelectorAll('.viewer .vcomments .markrow').length"), 1, 'a real drag makes one');
    await ev("document.querySelector('.markx:not(.callx)').click()"); await sleep(200);
    await ev("document.querySelector('.viewer .vclose').click()"); await sleep(100);
    assert.equal(await ev("JSON.stringify(Object.keys(JSON.parse(localStorage.getItem('deck:' + DECK.key)).answers['G-1'] || {}).includes('marks'))"), 'false');
    // One summary: the page and the server agree on the same state.
    const st = { deck: 'x', submitted: '2026-11-10T10:00:00Z', notes: 'general words', notesAttach: [{ kind: 'path', name: 'a.txt', path: '/tmp/a.txt' }],
      pageNotes: { 'P-2': 'about questions', 'P-1': 'about rows' }, pageAttach: { 'P-1': [{ kind: 'image', name: 'p.png', path: '/tmp/p.png' }] },
      answers: { 'G-1': { v: 'other', results: { h: 'weird' }, changes: { g: 'x' }, marks: [{ pic: 'row g', x: 1, y: 2, w: 3, h: 4, text: 'm' }] }, 'L-2': { ok: { b: true } }, 'Q-1': { v: 'pick', pick: 'lead', note: 'n' }, 'Q-3': { v: 'wrote', text: 'hello' }, 'C-1': { v: 'yes' } } };
    const mine = await ev(`window.__deckSummaryOf(${JSON.stringify(st)})`);
    const theirs = spawnSync('python3', ['-c', `import sys, json; sys.path.insert(0, ${JSON.stringify(join(HERE, '..'))});
from deck.spec import load_spec; from deck.serve import summary
print(summary(load_spec(${JSON.stringify(spec)}), json.loads(sys.stdin.read())), end='')`], { input: JSON.stringify(st), encoding: 'utf8' });
    assert.equal(theirs.status, 0, theirs.stderr);
    assert.equal(mine, theirs.stdout, 'the page and serve.py must print the same summary for the same state');
    assert.ok(!mine.includes('undefined') && !mine.includes('C-1'), 'no "undefined", and a background list has no line');
    // Finish: labels, not ids; the numbering the page uses; a list left alone reads "Left as listed".
    await ev("document.querySelector('#save').click()"); await sleep(300);
    await ev("document.querySelector('.card.variant[data-pick=\"lead\"]').click()"); await sleep(100);
    await ev("document.querySelector('#done').click()"); await sleep(200);
    // Round 10, R-2: rows he never ticked or changed are counted and named at Done; he can still send.
    assert.equal(await ev("getComputedStyle(document.querySelector('#unlooked')).display"), 'flex');
    assert.match(await ev("document.querySelector('#unlookedn').textContent"), /not looked at/);
    assert.match(await ev("document.querySelector('#unlookedl').innerText"), /Left alone\./);
    assert.equal(await ev("document.querySelector('#submit').disabled"), false, 'he can still send');
    assert.match(await ev("document.querySelector('#feedback').value + ' ' + window.__deckSummaryOf(JSON.parse(localStorage.getItem('deck:' + DECK.key)))"), /not looked at — "Left alone\."/);
    const warn = await ev("document.querySelector('#skipn').textContent");
    assert.match(warn, /Page 2, /, warn); assert.ok(!/step 4|step \d/.test(warn), warn);
    await ev("document.querySelector('#submit').click()"); await sleep(1200);
    const rows = await ev("[...document.querySelectorAll('#responses tbody tr')].map(r => r.innerText.replace(/\\s+/g, ' '))");
    assert.ok(rows.some(t => /Untouched.*No changes · 1 not looked at/.test(t)), 'a "Yours to change" list he moved past untouched is NOT accepted: it reads "not looked at": ' + rows.join(' // '));
    assert.ok(rows.some(t => /First option/.test(t)) && !rows.some(t => /\blead\b/.test(t)), 'the option label, never its internal id: ' + rows.join(' // '));
    assert.ok(!rows.some(t => /What exists today/.test(t)), 'a background list is not in the finish table');
    assert.equal(await ev("document.querySelector('.ans-write').disabled"), true, 'the typed-answer box locks on Submit');
    assert.deepEqual(c.errors, []);
  } finally { c.close(); srv.kill(); }
});

// ── a deck that grows (round 10) ───────────────────────────────────────────────────────────
// WHY pinned (Destin, rounds 1, 8, 10: "a single deck that… keeps my earlier responses"; open topics on top,
// answered ones sink to a list with their round, one summary line of a topic's past): real files end to end.
// Round 1 is built, answered (a submitted answers file), then the SAME spec is edited and rebuilt, and `serve`
// moves the answers aside, exactly as the author's routine does.
test('a deck that grows: previously answered cards, finished stages, a steady header, rows that stand alone', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-grows-'));
  const py = `import sys, json, os; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p)); q1, q2 = raw['steps'][0], raw['steps'][1]
q1 = {**q1, 'options': q1['options'] + [{'id': 'b', 'label': 'Elsewhere', 'summary': 'Somewhere else.', 'pros': ['Quiet.'], 'cons': ['Hidden.']}]}
def q(i, h, **kw): return {**q1, 'id': i, 'headline': h, **kw}
raw['grows'] = True; raw['goal'] = 'A quicker way in.'; raw['parts'] = [{'name': 'The first piece', 'state': 'current'}]; raw['tag'] = 'feature'
raw['rounds_before'] = 3
# WHY round 1 is AT understanding (round 11): a deck is at one stage, so its only page is that stage's.
raw['stage'] = 'understanding'
raw['steps'] = [{'id': 'P-1', 'page': 'Understanding page', 'intro': 'What we understood.', 'stage': 'understanding'}, q('Q-1', 'First topic?'), q('Q-2', 'Second topic?'), q('Q-3', 'Third topic?'), q('Q-5', 'Fifth topic?')]
json.dump(raw, open(p, 'w')); print(p)`;
  const spec = spawnSync('python3', ['-c', py], { encoding: 'utf8' }).stdout.trim(); assert.ok(spec.endsWith('questions.json'));
  const out = join(dirname(spec), 'questions.html');
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  // round 1 (labelled Round 4) as he answered it: Q-2 with a LONG note, Q-3 with a note; submitted, with the build stamp he saw
  const at = /"built":\s*\{[^}]*"at":\s*"([^"]+)"/.exec(readFileSync(out, 'utf8'))[1];
  const LONG = 'a very long comment that must never be cut short '.repeat(12).trim();
  writeFileSync(join(dirname(spec), 'questions.answers.json'), JSON.stringify({ deck: 'questions-fixture', submitted: '2026-11-01T10:00:00Z', built: { at }, answers: {
    'Q-1': { v: 'pick', pick: 'a' }, 'Q-2': { v: 'pick', pick: 'a', note: LONG }, 'Q-3': { v: 'other', note: 'make it bigger please, why is it so small?' }, 'Q-5': { v: 'pick', pick: 'a' } }, pageNotes: { 'P-2': 'this page line is unclear to me' } }));
  const edit = `import json; p = ${JSON.stringify(spec)}; raw = json.load(open(p))
by = {s['id']: s for s in raw['steps']}
by['Q-2']['resolved'] = 'Made quiet in the next build.'
by['Q-3']['reopened'] = 'You asked for it bigger.'; by['Q-3']['reframed'] = 'Said what the size changes.'; by['Q-3']['trail'] = [{'round': 'Round 4', 'built': 'A small one.'}]
# Q-5 was answered in an earlier, separate deck too: one topic, two rounds
by['Q-5']['answered'] = [{'round': 'Round 2', 'answer': 'An older pick', 'notes': ['first thoughts']}]
q4 = dict(by['Q-2'], id='Q-4', headline='Fourth topic?'); q4.pop('resolved')
rows = {'id': 'L-1', 'words': True, 'surface': 'D', 'path': 'R', 'headline': 'Rows', 'calls': [{'id': 'r1', 'call': 'A row.', 'when': 'When you open it', 'then': 'It fits.', 'more': {'today': 'Where it came from: earlier.', 'change': 'Now it is different.', 'pros': ['Clear.']}}]}
q6 = dict(by['Q-2'], id='Q-6', headline='Sixth topic?'); q6.pop('resolved'); q6['answered'] = {'round': 'Round 2', 'answer': 'Yes'}
raw['stage'] = 'design'
raw['notes_handled'] = {'P-2': 'Rewrote the page line.'}   # code review F3: his page comment is acknowledged, and shown on that page
raw['steps'] = [by['P-1'], by['Q-1'], {'id': 'P-2', 'page': 'Design page', 'intro': 'Pick between the drawings.', 'stage': 'design'}, by['Q-2'], by['Q-5'], by['Q-3'], q4,
                {'id': 'P-3', 'page': 'Rows page', 'intro': 'Tick what is fine.', 'stage': 'design'}, rows,
                {'id': 'P-4', 'page': 'Settled page', 'intro': 'Nothing here needs you.', 'stage': 'design'}, q6]
for _s in raw['steps']:
    if (_s.get('options') or _s.get('variants')) and not _s.get('calls') and not _s.get('answered'): _s.setdefault('late', 'A test fixture.')  # WHY: open words questions on a Design page need 'late' since round 18
json.dump(raw, open(p, 'w'))`;
  await sleep(1200);   // the build stamp has one-second precision: round 2 must be a different build from round 1, as it always is in practice
  { const r = spawnSync('python3', ['-c', edit], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }   // a grows deck is rebuilt after he answered
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const ready = async c => { for (let i = 0; i < 40 && !(await c.evaluate("window.__deckReady === true").catch(() => false)); i++) await sleep(250); await sleep(300); };
  // The header's boxes: they must be identical on every page (Destin, round 11: "the header still re-sizes/re-arranges itself when clicking between pages").
  const HDR = "(()=>{const r=x=>{const b=document.querySelector(x).getBoundingClientRect();return [b.x,b.y,b.width,b.height].map(Math.round).join()};return [r('.top'),r('#done'),r('#stages')].join('|')})()";
  try {
    // WHY poll (a fixed 900 ms failed in the full run when the machine was busy, though the test passes alone): wait up to 15 s for serve to move the file aside.
    for (let i = 0; i < 75 && !readdirSync(dirname(spec)).some(f => /^questions\.answers\.\d+\.json$/.test(f)); i++) await sleep(200);
    assert.ok(readdirSync(dirname(spec)).some(f => /^questions\.answers\.\d+\.json$/.test(f)), 'serve moved his round-1 answers aside as a dated file');
    const c = await cdp(await freePort(), 1400, 1000);
    try {
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` }); await ready(c);
      const q = e => c.evaluate(e);
      const ids = async () => JSON.parse(await q("JSON.stringify([...document.querySelectorAll('article.q:not(.prev)')].map(a => a.dataset.id))"));
      // the page names itself with a real heading and ONE line; the header carries no title, no page count, no question numbers
      assert.equal(await q("document.querySelector('.ptitle').textContent"), 'Design page', 'lands on the first page that has an open topic');
      assert.equal(await q("document.querySelector('.pagehead .intro').textContent"), 'Pick between the drawings.');
      assert.equal(await q("document.querySelectorAll('.page-head').length"), 0, 'no separate intro card');
      assert.equal(await q("getComputedStyle(document.querySelector('.top .where')).display"), 'none', 'the page title is not in the header');
      assert.equal(await q("parseFloat(getComputedStyle(document.querySelector('.ptitle')).fontSize) > parseFloat(getComputedStyle(document.querySelector('.qh')).fontSize)"), true, 'the title is bigger than a question title');
      assert.ok(!/page\s+\d+\s+of/i.test(await q("document.querySelector('.top').innerText")), 'no "page N of M" in the header');
      assert.ok(!/\d+\s+of\s+\d+/.test(await q("document.querySelector('.top').innerText + ' ' + document.querySelector('#cards').innerText")), 'no "N of N" numbering anywhere on the page');
      // Submit feedback is one filled button
      assert.equal(await q("document.querySelector('#done').textContent"), 'Submit feedback');
      assert.equal(await q("(()=>{const t=document.createElement('i');t.style.background='var(--accent)';document.body.appendChild(t);const a=getComputedStyle(t).backgroundColor;t.remove();return getComputedStyle(document.querySelector('#done')).backgroundColor===a})()"), true, 'filled with the accent colour');
      // Destin, 2026-11-18: the header reads "FEATURE: <title>" and a bare date; no "Round N", no word "built", no version code
      assert.match(await q("document.querySelector('#deck-title').textContent"), /^FEATURE: /);
      assert.equal(await q("document.querySelector('.chip .roundtag')"), null, 'no Round label in the header');
      assert.ok(!/built|Round|[0-9a-f]{7,}/.test(await q("document.querySelector('.chip .built').textContent")), 'the date stands alone');
      assert.match(await q("document.querySelector('.chip .built').title"), /Round 5/, 'the round stays in the hover text');
      assert.equal(await q("document.querySelector('#histbtn').hidden"), true, 'no History button');
      assert.deepEqual(await ids(), ['Q-3', 'Q-4']);
      // Code review F3: his page comment from last round is shown on its page with what was done, in the quiet answered-card look
      assert.match(await q("document.querySelector('.handledgrp').innerText"), /this page line is unclear to me[\s\S]*Rewrote the page line\./);
      assert.equal(await q("document.querySelectorAll('.handledtopic').length"), 1);
      // the past is one small plain line with a text link, not a box with a chevron
      assert.match(await q("document.querySelector('.pasttext').firstChild.textContent"), /^You asked for it bigger\./);
      // Destin, 2026-11-18 ("i hate this new section… confusing as fuck visually"): a reframed topic shows ONE past line above it, never
      // "You asked: / Clearer now:" lines; the clearer question is the answer, his words sit under More.
      assert.equal(await q("document.querySelectorAll('article.q[data-id=Q-3] .pastline .pasttext').length"), 1, 'one line above a reframed question');
      assert.equal(await q("/Clearer now|You asked:/.test(document.querySelector('article.q[data-id=Q-3]').innerText)"), false, 'no note about the reframe');
      assert.equal(await q("document.querySelector('.pastline .revealbody').hidden"), true, 'the story opens on request');
      assert.equal(await q("document.querySelector('.pastline .revealbtn').textContent"), 'More');
      await q("document.querySelector('.pastline .revealbtn').click()"); await sleep(100);
      const story = await q("document.querySelector('.pastline .revealbody').innerText");
      assert.match(story, /Round 4 · built/); assert.match(story, /Round 4 · you/); assert.match(story, /make it bigger please/);
      const hdr0 = await q(HDR);
      // the stage line: finished stage = pressable with a check; current = highlighted; later = dimmed and NOT a button; no "Earlier stages" link
      assert.deepEqual(JSON.parse(await q("JSON.stringify([...document.querySelectorAll('#stages .stageflow li')].map(li => [li.textContent.trim(), li.className.replace(' viewing', ''), !!li.querySelector('button')]))")),
        [['Understanding', 'done', true], ['Design', 'on', false], ['Before build', 'later', false], ['After build', 'later', false]]);
      assert.equal(await q("document.querySelectorAll('#stages .stagebtn .stagetick').length"), 1, 'the finished stage carries a check');
      assert.equal(await q("document.querySelectorAll('#stages .recordlink, .recordbanner').length + (/Earlier stages/.test(document.body.innerText) ? 1 : 0)"), 0, 'no "Earlier stages" link or banner');
      // Previously answered: ONE folded row (title, count, chevron) at the foot of a page that has something for him; shut until pressed
      assert.equal(await q("document.querySelector('.prevfold .foldtitle').textContent"), 'Previously answered');
      assert.equal(await q("document.querySelector('.prevfold .fchip').textContent"), '2');
      assert.equal(await q("document.querySelector('.prevfold .foldbody').hidden"), true, 'folded by default');
      assert.equal(await q("document.querySelector('.prevfold .foldhead').getBoundingClientRect().height < 60"), true, 'a single row');
      assert.equal(await q("document.querySelectorAll('.prevfold .foldhead .chev').length"), 1);
      await q("document.querySelector('.prevfold .foldhead').click()"); await sleep(150);
      assert.equal(await q("document.querySelector('.prevfold .foldbody').hidden"), false, 'it opens in place');
      assert.deepEqual(JSON.parse(await q("JSON.stringify([...document.querySelectorAll('.prevtopic .anstitle')].map(e => e.textContent))")), ['Second topic?', 'Fifth topic?']);
      const card = await q("document.querySelector('.prevtopic[data-id=Q-2]').innerText");
      // WHY closed = question, round(s) + note count, his last answer (Destin, round 10 A-2: "one summary line, the rest opens on request"; round 19:
      // answered cards "3x as tall as they need to be"). His words and what was done open with Show the full card, whole, never cut.
      assert.match(card, /Second topic\?/); assert.match(card, /Round 4/); assert.match(card, /You answered/); assert.match(card, /1 note/);
      assert.doesNotMatch(card, /Made quiet in the next build\./, 'what was done waits behind Show the full card');
      await q("document.querySelectorAll('.prevtopic[data-id=Q-2] .revealbtn')[0].click(), document.querySelectorAll('.prevtopic[data-id=Q-5] .revealbtn')[0].click()"); await sleep(150);
      assert.match(await q("document.querySelector('.prevtopic[data-id=Q-2] .prevhistory').innerText"), /Made quiet in the next build\./);
      const said = await q("document.querySelector('.prevtopic[data-id=Q-2] .prevhistory .decided').textContent");
      assert.ok(said.includes(LONG) && !said.includes('…'), 'the long comment is whole: ' + said.length);
      // several rounds: both shown, oldest first
      const multi = await q("document.querySelector('.prevtopic[data-id=Q-5]').innerText");
      assert.ok(multi.includes('Round 2') && multi.includes('Round 4') && multi.indexOf('Round 2') < multi.indexOf('Round 4'), multi);
      assert.match(multi, /An older pick/); assert.match(multi, /first thoughts/);
      assert.equal(await q("document.querySelectorAll('.prevtopic .fchip, .prevtopic .qstate, .prevtopic .foldhead, .prevtopic .chev').length"), 0, 'no pills, dots or strip rows on an answered card');
      // the full card: the original question, locked, with the option labels and his pick marked
      assert.equal(await q("document.querySelector('.prevtopic[data-id=Q-2] .revealbody').hidden"), false, 'opened above');
      assert.equal(await q("document.querySelectorAll('.prevtopic[data-id=Q-2] .card.variant').length >= 2"), true, 'the option cards are drawn');
      assert.equal(await q("JSON.stringify([...document.querySelectorAll('.prevtopic[data-id=Q-2] .card.variant.on')].map(c => c.dataset.pick))"), '["a"]', 'his pick is the marked one');
      assert.equal(await q("document.querySelector('.prevtopic[data-id=Q-2] textarea.note').value"), LONG, 'his note is in the note box');
      assert.equal(await q("[...document.querySelectorAll('.prevtopic[data-id=Q-2] .ans, .prevtopic[data-id=Q-2] textarea')].filter(e => !e.disabled).length"), 0, 'nothing in it can be changed');
      await q("document.querySelector('.prevtopic[data-id=Q-2] .card.variant:not(.on)').click()"); await sleep(100);
      assert.equal(await q("JSON.stringify([...document.querySelectorAll('.prevtopic[data-id=Q-2] .card.variant.on')].map(c => c.dataset.pick))"), '["a"]', 'a press on a locked option changes nothing');
      assert.equal(await q("[...document.querySelectorAll('#cards *')].filter(e => parseFloat(getComputedStyle(e).borderLeftWidth) > 1.5 && getComputedStyle(e).borderRightWidth !== getComputedStyle(e).borderLeftWidth).length"), 0, 'no coloured bar at the left edge of anything');
      // pages (round 14): every page of the stage is its own bar. The page with nothing open comes FIRST and is green; the deck landed on the first page that needs him
      assert.equal(await q("document.querySelectorAll('#steps span').length"), 3);
      assert.deepEqual(JSON.parse(await q("JSON.stringify([...document.querySelectorAll('#steps span')].map(s => s.className.trim()))")), ['done', 'on', ''], 'finished page: green; this page: current; the other: neutral');
      assert.equal(await q("(()=>{const g=x=>getComputedStyle(document.querySelectorAll('#steps span')[x]).backgroundColor;const t=document.createElement('i');t.style.background='var(--yes)';document.body.appendChild(t);const yes=getComputedStyle(t).backgroundColor;t.remove();return [g(0)===yes,g(1)===yes,g(2)===yes].join()})()"), 'true,false,false', 'only the finished page is drawn green');
      await q("document.querySelectorAll('#steps span')[2].click()"); await sleep(250);
      assert.equal(await q("document.querySelector('.ptitle').textContent"), 'Rows page');
      assert.equal(await q(HDR), hdr0, 'the header is identical on the second page');
      // a row stands alone: bold line, plain line with inline More button, full-width Attachments card at the bottom
      assert.equal(await q("document.querySelector('.call .rowmore').hidden"), true);
      assert.equal(await q("document.querySelector('.call .src .revealbtn').textContent"), 'More');
      await q("document.querySelector('.call .src .revealbtn').click()"); await sleep(100);
      assert.equal(await q("document.querySelector('.call .rowmore').hidden"), false);
      assert.match(await q("document.querySelector('.call .rowmore').innerText"), /Where it came from: earlier\./);
      // round 14: the structured More spans the row's full inner width, the same right edge as the row's own line (it used to stop short of the tick and pencil)
      assert.equal(await q("(()=>{const r=document.querySelector('.call .rowmore').getBoundingClientRect().right, w=document.querySelector('.call .callrow').getBoundingClientRect().right; return Math.abs(r-w)<=1})()"), true, 'More reaches the right edge of the row');
      assert.equal(await q("document.querySelector('.call .src .revealbtn').textContent"), 'Less');
      // a finished stage: press its name; its page says Finished, topics are previously-answered cards with no Reopen, nothing waits
      await q("document.querySelector('#stages .stagebtn').click()"); await sleep(300);
      assert.equal(await q("document.querySelector('.ptitle').textContent"), 'Understanding page');
      assert.equal(await q("document.querySelector('.fintag').textContent"), 'Finished');
      assert.equal(await q(HDR), hdr0, 'the header is identical on a finished stage');
      assert.equal(await q("document.querySelector('.prevgrp > .qh').textContent"), 'Previously answered');
      assert.equal(await q("document.querySelectorAll('.prevtopic .reopenbtn').length"), 0, 'no Reopen in a finished stage');
      assert.equal(await q("document.querySelectorAll('.prevfold').length"), 0, 'a finished stage shows its cards, not a folded row');
      assert.equal(await q("document.querySelectorAll('#cards article.q:not(.prev), #cards .pagenote').length"), 0, 'nothing in it asks for an answer');
      assert.equal(await q("document.querySelectorAll('#steps span').length"), 1, 'the bars show the viewed stage\'s pages');
      assert.equal(await q("document.querySelector('#stages li.viewing').textContent.trim()"), 'Understanding');
      assert.match(await q("document.querySelector('#count').textContent"), /0 of \d+ answered/, 'a finished stage never counts as waiting');
      // the current stage's name leads back; a later stage is not pressable
      assert.equal(await q("document.querySelectorAll('#stages .stagebtn').length"), 2, 'the finished stage and the way back: no other stage button');
      await q("document.querySelector('#stages li.on .stagebtn').click()"); await sleep(300);
      assert.equal(await q("document.querySelector('.ptitle').textContent"), 'Rows page', 'back where he was');
      assert.equal(await q(HDR), hdr0);
      await q("document.querySelectorAll('#steps span')[1].click()"); await sleep(250);
      assert.equal(await q("document.querySelector('.ptitle').textContent"), 'Design page');
      // Reopen: the topic moves up among the open ones, is answerable, and counts again
      await q("document.querySelector('.reopenbtn[data-sid=Q-2]').click()"); await sleep(300);
      assert.deepEqual(await ids(), ['Q-2', 'Q-3', 'Q-4']);
      assert.equal(await q("document.querySelectorAll('.prevtopic').length"), 1);
      assert.ok(await q("document.querySelectorAll('article.q[data-id=Q-2] .ans').length > 0"), 'a reopened topic can be answered');
      assert.match(await q("document.querySelector('#count').textContent"), /0 of 4 answered/);
      assert.equal(await q("JSON.parse(localStorage.getItem('deck:' + DECK.key)).reopened['Q-2']"), true, 'kept in the saved state');
      assert.equal(await q("[...document.querySelectorAll('.leavebtn')].filter(b => b.offsetParent).length"), 1, 'a reopened topic he has not answered can be put back');
      await q("document.querySelector('.leavebtn').click()"); await sleep(300);
      assert.deepEqual(await ids(), ['Q-3', 'Q-4'], 'Leave as answered puts it back');
      // Round 14: a finished page is its own page, before the pages that need him. Back from the landing page goes into it; it shows its answered cards
      // directly (no folded row, no "Everything answered earlier"), with Reopen; reopening makes it need him again (its bar turns neutral).
      assert.equal(await q("document.querySelectorAll('.earlierfold').length + (/Everything answered earlier/.test(document.body.innerText) ? 1 : 0)"), 0, 'that row is gone');
      assert.equal(await q("document.querySelectorAll('.prevfold').length"), 1, 'this page has open topics AND answered ones: the one folded row');
      assert.equal(await q("document.querySelector('#back').disabled"), false, 'Back leads into the finished page');
      await q("document.querySelector('#back').click()"); await sleep(300);
      assert.equal(await q("document.querySelector('.ptitle').textContent"), 'Settled page');
      assert.equal(await q("document.querySelector('.fintag').textContent"), 'Finished');
      assert.equal(await q("document.querySelectorAll('.prevfold').length"), 0, 'a finished page shows its cards directly');
      assert.equal(await q("document.querySelectorAll('.prevtopic').length"), 1);
      assert.equal(await q("document.querySelectorAll('.prevtopic .reopenbtn').length"), 1, 'Reopen is there on a finished page of the current stage');
      assert.equal(await q(HDR), hdr0, 'the header is identical on the finished page');
      assert.equal(await q("document.querySelector('#steps span').className.trim()"), 'done on', 'its bar is green and outlined while he is on it');
      await q("document.querySelector('.reopenbtn').click()"); await sleep(300);
      assert.equal(await q("document.querySelector('#steps span').classList.contains('done')"), false, 'reopened: the page needs him again, so its bar is neutral');
      await q("document.querySelector('.leavebtn').click()"); await sleep(300);
      assert.equal(await q("document.querySelector('#steps span').classList.contains('done')"), true, 'put back: green again');
      await q("document.querySelector('#next').click()"); await sleep(300);
      assert.equal(await q("document.querySelector('.ptitle').textContent"), 'Design page', 'Next walks on to the pages that need him');
      await q("document.querySelectorAll('#steps span')[2].click()"); await sleep(250);
      assert.equal(await q("document.querySelector('#save').hidden"), true, 'the last page: the foot has no Submit feedback of its own');
      assert.equal(await q("[...document.querySelectorAll('button')].filter(b => b.offsetParent && /Submit feedback/.test(b.textContent)).length"), 1, 'exactly one Submit feedback button is on screen');
      assert.equal(await q("document.querySelector('#back').offsetParent !== null"), true, 'Back stays');
      assert.equal(await q("document.querySelectorAll('#cards .rowmore .card.part').length"), 2, 'a row\'s More is labelled parts (today, change)');
      assert.equal(await q("document.querySelectorAll('#cards .rowmore .pcbox').length"), 1, 'and its good points');
      await q("document.querySelectorAll('#steps span')[1].click()"); await sleep(250);
      // a phone: no sideways scroll, same header on every page, the finished stage fits too
      const m = await cdp(await freePort(), 390, 800);
      try {
        await m.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` }); await ready(m);
        const fit = "document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth && document.querySelector('#cards').scrollWidth <= document.querySelector('#cards').clientWidth + 1";
        assert.equal(await m.evaluate(fit), true, 'no sideways scrolling at 390px');
        const h0 = await m.evaluate(HDR);
        await m.evaluate("document.querySelectorAll('#steps span')[2].click()"); await sleep(250);
        assert.equal(await m.evaluate(HDR), h0, 'the header is identical on the second page at 390px');
        assert.equal(await m.evaluate(fit), true);
        await m.evaluate("document.querySelector('#stages .stagebtn').click()"); await sleep(300);
        assert.equal(await m.evaluate(HDR), h0, 'and on a finished stage');
        assert.equal(await m.evaluate(fit), true, 'a finished stage fits a phone');
        assert.equal(await m.evaluate("getComputedStyle(document.querySelector('.stagecompact')).display !== 'none' && getComputedStyle(document.querySelector('.stageflow')).display === 'none'"), true, 'a phone shows the current stage with "N/4"');
        assert.match(await m.evaluate("document.querySelector('.stagecompact').innerText"), /\d\/4/);
        // WHY (round 17): "After build" was cut to "After bu…" at 390px. The button now takes its name's width, so the name on screen must not be cut, and the button must still sit inside the one-row header.
        assert.equal(await m.evaluate("(()=>{const n=document.querySelector('.stagecompact .scn.on');return n.scrollWidth<=n.clientWidth+0.5 && n.getBoundingClientRect().width>=n.scrollWidth-0.5})()"), true, 'a phone shows the whole stage name, none cut with an ellipsis');
        assert.equal(await m.evaluate("(()=>{const t=document.querySelector('.top').getBoundingClientRect();return [...document.querySelectorAll('#stages,#steps,#done')].every(e=>{const b=e.getBoundingClientRect();return b.top>=t.top-1&&b.bottom<=t.bottom+1})})()"), true, 'one row at 390px: bars, stage and Submit all inside the header');
        assert.deepEqual(m.errors, []);
      } finally { m.close(); }
      assert.deepEqual(c.errors, []);
    } finally { c.close(); }
    // Round 13 (Destin: the new round opened on page 9 full of last round's answers because the browser's old copy was restored): a copy saved by another
    // build is dropped; a copy from THIS build is restored; and nothing that is not an open topic is ever saved or sent.
    const stale = async (builtAt, pre) => {
      const n = await cdp(await freePort(), 1400, 1000);
      try {
        await n.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` }); await ready(n);
        await n.evaluate(`fetch('/answers').then(r => r.json()).then(d => {const at = ${JSON.stringify(builtAt)} || DECK.built.at; localStorage.setItem('deck:' + DECK.key, JSON.stringify({ deck: DECK.key, started: d.started || '2026-11-01T00:00:00Z', cur: 1, built: { at }, answers: ${JSON.stringify(pre)}, pageNotes: { 'P-9': 'old note', 'P-2': 'kept note' } })); return 1})`);
        await n.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` }); await ready(n);
        return n;
      } catch (e) { n.close(); throw e; }
    };
    {
      const n = await stale('2026-11-12T11:26:42Z', { 'Q-2': { v: 'pick', pick: 'a', t: 1 }, 'Q-1': { v: 'yes', t: 1 }, 'GONE-1': { v: 'yes', t: 1 }, 'Q-3': { v: 'pick', pick: 'a', t: 1 } });
      try {
        assert.notEqual(await n.evaluate("document.querySelector('.ptitle').textContent"), 'Settled page', 'he is never dropped on a page that needs nothing from him');
        await n.evaluate("document.querySelectorAll('#steps span')[1].click()"); await sleep(300);
        assert.equal(await n.evaluate("document.querySelectorAll('article.q[data-id=Q-3] .ans.on, article.q[data-id=Q-3] .card.variant.on').length"), 0, 'and none of its answers are put back');
        assert.equal(await n.evaluate("document.querySelector('#pnote').value"), '', 'nor its page notes');
      } finally { n.close(); }
    }
    {
      const FUT = 9999999999999;   // newer than anything the first pass saved, so the browser's copy wins as it does after a real re-serve
      const n = await stale('', { 'Q-2': { v: 'pick', pick: 'a', t: FUT }, 'GONE-1': { v: 'yes', t: FUT }, 'Q-3': { v: 'pick', pick: 'a', t: FUT } });
      try {
        assert.equal(await n.evaluate("document.querySelectorAll('article.q[data-id=Q-3] .card.variant.on').length"), 1, 'a copy from THIS build is restored (a re-serve keeps his answers)');
        assert.equal(await n.evaluate("document.querySelector('#pnote').value"), 'kept note', 'its page note comes back too');
        // the pruned state is what gets saved and sent: no settled topic, no id this deck does not have
        await n.evaluate("(()=>{const p=document.querySelector('#pnote');p.value='hello';p.dispatchEvent(new Event('input',{bubbles:true}))})()"); await sleep(900);
        const saved = JSON.parse(await n.evaluate("localStorage.getItem('deck:' + DECK.key)"));
        assert.deepEqual(Object.keys(saved.answers).filter(k => !['Q-3', 'Q-4', 'L-1'].includes(k)), [], 'only open topics are kept: ' + Object.keys(saved.answers));
        assert.equal(saved.answers['Q-3'].pick, 'a');
        const disk = JSON.parse(await n.evaluate("fetch('/answers').then(r => r.text())"));
        assert.deepEqual(Object.keys(disk.answers || {}).filter(k => !['Q-3', 'Q-4', 'L-1'].includes(k)), [], 'and only those are in the answers file');
        assert.deepEqual(Object.keys(disk.pageNotes || {}), ['P-2'], 'page notes only for pages of this deck');
        assert.equal(await n.evaluate("(window.__deckSummaryOf(JSON.parse(localStorage.getItem('deck:' + DECK.key)))).includes('Q-2 ')"), false, 'a settled topic is not in the summary');
      } finally { n.close(); }
    }
    // Round 14 (Destin, round 13: a comment typed in the PREVIOUS round showed up in this round's box): an old tab of the old page had kept saving into the
    // answers file, and the new page loaded it. Seed exactly that, both in the browser and in the file.
    {
      const live = join(dirname(spec), 'questions.answers.json');
      const old = { deck: 'questions-fixture', started: '2026-11-12T11:29:08.899Z', cur: 2, built: { at: '2026-11-12T11:26:42Z' },
        answers: { 'Q-3': { v: 'pick', pick: 'a', t: 9999999999999 }, 'Q-4': { v: 'yes', t: 9999999999999 } }, pageNotes: { 'P-2': 'LAST ROUND page comment', 'P-3': 'another old one', 'P-4': 'and one more' }, notes: 'old general note' };
      writeFileSync(live, JSON.stringify(old));
      const n = await cdp(await freePort(), 1400, 1000);
      try {
        await n.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` }); await ready(n);
        await n.evaluate(`localStorage.setItem('deck:' + DECK.key, ${JSON.stringify(JSON.stringify(old))})`);   // and the browser holds the same old copy
        await n.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` }); await ready(n);
        assert.equal(await n.evaluate("document.querySelector('.ptitle').textContent"), 'Design page', 'lands on the first page that needs him, not where the old copy was');
        const pages = await n.evaluate("document.querySelectorAll('#steps span').length");
        for (let i = 0; i < pages; i++) {
          await n.evaluate(`document.querySelectorAll('#steps span')[${i}].click()`); await sleep(250);
          assert.equal(await n.evaluate("document.querySelector('#pnote').value"), '', 'page ' + i + ': the comment box is empty');
        }
        await n.evaluate("document.querySelectorAll('#steps span')[1].click()"); await sleep(250);
        assert.equal(await n.evaluate("document.querySelectorAll('article.q[data-id=Q-3] .card.variant.on, article.q[data-id=Q-3] .ans.on').length"), 0, 'no old answer is put back');
        // what this page saves is its own: the old file is kept aside, and the live one holds none of the old words
        await n.evaluate("(()=>{const p=document.querySelector('#pnote');p.value='this round';p.dispatchEvent(new Event('input',{bubbles:true}))})()"); await sleep(1000);
        const now = JSON.parse(readFileSync(live, 'utf8'));
        assert.deepEqual(now.pageNotes, { 'P-2': 'this round' }); assert.equal(now.notes, undefined);
        assert.equal(now.built.at, await n.evaluate("DECK.built.at"));
        const kept = readdirSync(dirname(spec)).filter(f => f.includes('.unsent.'));
        assert.equal(kept.length, 1, 'the old copy is kept, not lost');
        assert.equal(JSON.parse(readFileSync(join(dirname(spec), kept[0]), 'utf8')).pageNotes['P-2'], 'LAST ROUND page comment');
        // and an old tab still open is refused by the server, not folded in
        const r = JSON.parse(await n.evaluate("fetch('/answers', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ deck: DECK.key, built: { at: '2026-11-12T11:26:42Z' }, answers: {}, pageNotes: { 'P-2': 'from the old tab' } }) }).then(async r => JSON.stringify([r.status, (await r.json()).reason]))"));
        assert.deepEqual(r, [409, 'old-build']);
        assert.equal(JSON.parse(readFileSync(live, 'utf8')).pageNotes['P-2'], 'this round', 'nothing from the old tab was written');
        // Code review F5: a tab of an OLD page that tries to save must not overwrite the browser backup the new page keeps.
        await n.evaluate("DECK.built.at = '2026-11-12T11:26:42Z'");   // from here this tab behaves as a tab of the old page
        await n.evaluate("(()=>{const p=document.querySelector('#pnote');p.value='typed in the old tab';p.dispatchEvent(new Event('input',{bubbles:true}))})()"); await sleep(1000);
        assert.equal(JSON.parse(await n.evaluate("localStorage.getItem('deck:' + DECK.key)")).pageNotes['P-2'], 'this round', 'the old tab left the new page\'s browser backup alone');
        assert.equal(JSON.parse(readFileSync(live, 'utf8')).pageNotes['P-2'], 'this round', 'and the file');
      } finally { n.close(); }
    }
    // Code review F12: "Leave as answered" must hold when an older copy (browser backup or file) still says the topic is reopened. The control run
    // (a copy that says reopened, nothing says it was left) shows the count really moves, so the assertion cannot pass by accident.
    {
      const live = join(dirname(spec), 'questions.answers.json');
      const count = async (fileExtra, localExtra) => {
        const n = await cdp(await freePort(), 1400, 1000);
        try {
          await n.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` }); await ready(n);
          const at = await n.evaluate('DECK.built.at'), started = '2026-11-18T01:00:00Z';
          writeFileSync(live, JSON.stringify({ deck: 'questions-fixture', started, built: { at }, answers: {}, ...fileExtra }));
          await n.evaluate(`localStorage.setItem('deck:' + DECK.key, ${JSON.stringify(JSON.stringify({ deck: 'questions-fixture', started, built: { at }, answers: {}, ...localExtra }))})`);
          await n.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` }); await ready(n);
          return await n.evaluate("document.querySelector('#count').textContent");
        } finally { n.close(); }
      };
      const base = await count({}, {}), reopened = await count({}, { reopened: { 'Q-2': true } }), left = await count({ left: { 'Q-2': 5 } }, { reopened: { 'Q-2': true } });
      assert.notEqual(reopened, base, 'control: a reopened topic is counted as open again');
      assert.equal(left, base, 'a topic he put back stays put when an older copy says reopened');
    }
  } finally { srv.kill(); }
});

// Round 14 (Destin, round 13: "just commenting on an image should count as a response/pencil/edit click"): an area drawn on a row's picture IS that row's
// comment on a list he ticks or changes. Pencil pressed, tick off, counted as looked at, shown under the row, listed in the summary; removing it undoes it.
test('a comment on a row\'s picture counts as his response to that row', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-markrow-'));
  const py = `import sys, json, zlib, struct, os; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p))
def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
row = b'\\x00' + b'\\x40\\x60\\x80' * 400
png = b'\\x89PNG\\r\\n\\x1a\\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 400, 300, 8, 2, 0, 0, 0)) + chunk(b'tEXt', b'youcoded-shot\\x00{"by": "shoot"}') + chunk(b'IDAT', zlib.compress(row * 300)) + chunk(b'IEND', b'')
open(os.path.join(os.path.dirname(p), 'pic.png'), 'wb').write(png)
raw['steps'] = [{'id': 'L-2', 'words': True, 'surface': 'Games', 'path': 'Rows', 'headline': 'Calls I made', 'gallery': True,
  'calls': [{'id': 'a', 'call': 'No sound.', 'why': 'None else.', 'picture': 'pic.png'}, {'id': 'b', 'call': 'Five rows.', 'why': 'Matches.'}]}]
json.dump(raw, open(p, 'w')); print(p)`;
  const spec = spawnSync('python3', ['-c', py], { encoding: 'utf8' }).stdout.trim(); assert.ok(spec.endsWith('questions.json'));
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await sleep(800);
    const c = await cdp(await freePort(), 1440, 1000);
    const ev = e => c.evaluate(e);
    try {
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` });
      for (let i = 0; i < 40 && !(await ev("!!window.__deckReady").catch(() => false)); i++) await sleep(250);
      const row = k => `(()=>{const li=document.querySelector('li.call[data-call=${k}]');return JSON.stringify([li.querySelector('.calledit').getAttribute('aria-pressed'), li.querySelector('.calltick').getAttribute('aria-pressed'), li.classList.contains('chg'), (li.querySelector('.markline')||{}).textContent||''])})()`;
      const pill = "document.querySelector('article.q .qstate').textContent";
      await ev("document.querySelector('li.call[data-call=b] .calltick').click()"); await sleep(100);
      assert.equal(await ev(pill), '1 of 2 looked at');
      await ev("document.querySelector('.atttile').click()"); await sleep(400);
      const r = await ev("(()=>{const i=document.querySelector('.viewer .lbbox img').getBoundingClientRect();return {x:i.left,y:i.top,w:i.width,h:i.height}})()");
      const x0 = r.x + r.w * 0.3, y0 = r.y + r.h * 0.3, x1 = r.x + r.w * 0.6, y1 = r.y + r.h * 0.6;
      await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y: y0 });
      await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', clickCount: 1 });
      for (let i = 1; i <= 4; i++) await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + (x1 - x0) * i / 4, y: y0 + (y1 - y0) * i / 4, button: 'left', buttons: 1 });
      await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button: 'left', clickCount: 1 }); await sleep(200);
      await ev("(()=>{const t=document.querySelector('.viewer .markt');t.value='too quiet';t.dispatchEvent(new Event('input',{bubbles:true}))})()"); await sleep(200);
      await ev("document.querySelector('.viewer .vclose').click()"); await sleep(150);
      // the row is now changed, exactly as if he had typed a pencil comment
      assert.deepEqual(JSON.parse(await ev(row('a'))), ['true', 'false', true, 'On the picture: “too quiet”'], 'pencil pressed, no tick, his words under the row');
      assert.equal(await ev(pill), 'All looked at', 'it counts as looked at');
      await ev("document.querySelector('li.call[data-call=a] .calltick').click()"); await sleep(100);
      assert.equal(JSON.parse(await ev(row('a')))[1], 'false', 'a stray press of the tick does nothing to a commented row');
      const st = JSON.parse(await ev("localStorage.getItem('deck:' + DECK.key)"));
      assert.equal(st.answers['L-2'].v, 'other'); assert.deepEqual(st.answers['L-2'].ok, { b: true });
      // the summary lists it as a comment on that row, and not as "not looked at"
      const mine = await ev(`window.__deckSummaryOf(${JSON.stringify(st)})`);
      assert.match(mine, /area 1 on row a \("No sound\."\)/); assert.doesNotMatch(mine, /not looked at/);
      const theirs = spawnSync('python3', ['-c', `import sys, json; sys.path.insert(0, ${JSON.stringify(join(HERE, '..'))});
from deck.spec import load_spec; from deck.serve import summary
print(summary(load_spec(${JSON.stringify(spec)}), json.loads(sys.stdin.read())))`], { input: JSON.stringify(st), encoding: 'utf8' }).stdout;
      for (const line of mine.split('\n').filter(l => /area 1|ticked/.test(l))) assert.ok(theirs.includes(line.trim()), 'the server prints it the same way: ' + line);
      // taking the mark away undoes it: the row is not looked at again
      await ev("document.querySelector('.atttile').click()"); await sleep(400);
      await ev("document.querySelector('.viewer .markx').click()"); await sleep(200);
      await ev("document.querySelector('.viewer .vclose').click()"); await sleep(150);
      assert.deepEqual(JSON.parse(await ev(row('a'))), ['false', 'false', false, '']);
      assert.equal(await ev(pill), '1 of 2 looked at');
      assert.deepEqual(c.errors, []);
    } finally { c.close(); }
  } finally { srv.kill(); }
});

test('a picture on an information list takes comments, which are never lost', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-markinfo-'));
  const py = `import sys, json, zlib, struct, os; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p))
def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
row = b'\\x00' + b'\\x40\\x60\\x80' * 400
png = b'\\x89PNG\\r\\n\\x1a\\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 400, 300, 8, 2, 0, 0, 0)) + chunk(b'tEXt', b'youcoded-shot\\x00{"by": "shoot"}') + chunk(b'IDAT', zlib.compress(row * 300)) + chunk(b'IEND', b'')
open(os.path.join(os.path.dirname(p), 'pic.png'), 'wb').write(png)
raw['steps'] = [{'id': 'L-2', 'words': True, 'surface': 'Games', 'path': 'Rows', 'headline': 'Other screens', 'gallery': True, 'context': True,
  'calls': [{'id': 'a', 'call': 'No sound.', 'why': 'None else.', 'picture': 'pic.png'}, {'id': 'b', 'call': 'Five rows.', 'why': 'Matches.'}]}]
json.dump(raw, open(p, 'w')); print(p)`;
  const spec = spawnSync('python3', ['-c', py], { encoding: 'utf8' }).stdout.trim(); assert.ok(spec.endsWith('questions.json'));
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await sleep(800);
    const c = await cdp(await freePort(), 1440, 1000);
    const ev = e => c.evaluate(e);
    try {
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` });
      for (let i = 0; i < 40 && !(await ev("!!window.__deckReady").catch(() => false)); i++) await sleep(250);
      assert.match(await ev("document.querySelector('.listhelp').textContent"), /open it and drag/, 'it says how to comment');
      await ev("document.querySelector('.atttile').click()"); await sleep(400);
      const r = await ev("(()=>{const i=document.querySelector('.viewer .lbbox img').getBoundingClientRect();return {x:i.left,y:i.top,w:i.width,h:i.height}})()");
      const x0 = r.x + r.w * 0.3, y0 = r.y + r.h * 0.3, x1 = r.x + r.w * 0.6, y1 = r.y + r.h * 0.6;
      await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y: y0 });
      await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', clickCount: 1 });
      for (let i = 1; i <= 4; i++) await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + (x1 - x0) * i / 4, y: y0 + (y1 - y0) * i / 4, button: 'left', buttons: 1 });
      await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button: 'left', clickCount: 1 }); await sleep(200);
      await ev("(()=>{const t=document.querySelector('.viewer .markt');t.value='too quiet';t.dispatchEvent(new Event('input',{bubbles:true}))})()"); await sleep(200);
      await ev("document.querySelector('.viewer .vclose').click()"); await sleep(150);
      assert.equal(await ev("document.querySelector('.atttile .tilecm').textContent"), '1 comment');
      const st = JSON.parse(await ev("localStorage.getItem('deck:' + DECK.key)"));
      assert.equal(st.answers['L-2'].marks[0].text, 'too quiet');
      const mine = await ev(`window.__deckSummaryOf(${JSON.stringify(st)})`);
      assert.match(mine, /area 1 on row a \("No sound\."\)/); assert.match(mine, /0 other/, 'an information list is still not counted as answered');
      const theirs = spawnSync('python3', ['-c', `import sys, json; sys.path.insert(0, ${JSON.stringify(join(HERE, '..'))});
from deck.spec import load_spec; from deck.serve import summary
print(summary(load_spec(${JSON.stringify(spec)}), json.loads(sys.stdin.read())))`], { input: JSON.stringify(st), encoding: 'utf8' }).stdout;
      for (const line of mine.split('\n').filter(l => /area 1|ticked/.test(l))) assert.ok(theirs.includes(line.trim()), 'the server prints it the same way: ' + line);
      // the next round must say what became of it
      const kept = spawnSync('python3', ['-c', `import sys, json; sys.path.insert(0, ${JSON.stringify(join(HERE, '..'))});
from deck.grows import is_plain_acceptance
print(is_plain_acceptance({'id': 'L-2', 'context': True, 'calls': [{'id': 'a', 'call': 'No sound.'}]}, json.loads(sys.stdin.read())['answers']['L-2']))`], { input: JSON.stringify(st), encoding: 'utf8' });
      assert.equal(kept.stdout.trim(), 'False', kept.stderr);
      assert.deepEqual(c.errors, []);
    } finally { c.close(); }
  } finally { srv.kill(); }
});

// What the wording editor leaves behind, recorded with no chat to look it up in.
const wordsRead = (spec, ...pics) => {
  const r = spawnSync('python3', [RC, 'worded', spec, ...pics.map(p => join(dirname(spec), p)), '--no-changes'], { encoding: 'utf8', env: { ...process.env, CLAUDE_CODE_SESSION_ID: '' } });
  assert.equal(r.status, 0, r.stderr);
};

test('round 15: a pick between pictures in a growing deck shows its pictures once answered, with his pick and his marks, and the picture opens', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-pickpic-'));
  const py = `import sys, json, zlib, struct, os; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p)); q1 = raw['steps'][0]
def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
row = b'\\x00' + b'\\x40\\x60\\x80' * 400
png = b'\\x89PNG\\r\\n\\x1a\\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 400, 300, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(row * 300)) + chunk(b'IEND', b'')
for n in ('a.png', 'b.png'): open(os.path.join(os.path.dirname(p), n), 'wb').write(png)
opts = [{'id': 'a', 'label': 'Hover', 'pros': ['Clean.'], 'cons': ['No phone.'], 'picture': 'a.png', 'shows': 'proposed', 'caption': 'On hover.'},
        {'id': 'b', 'label': 'Always', 'pros': ['Visible.'], 'cons': ['Busy.'], 'picture': 'b.png', 'shows': 'proposed', 'caption': 'Always shown.'}]
given = {'v': 'pick', 'pick': 'b', 'marks': [{'pic': 'option a', 'x': 10, 'y': 10, 'w': 30, 'h': 30, 'text': 'too busy'}]}
old = {**q1, 'id': 'Q-1', 'headline': 'Which look do you want?', 'visual': True, 'options': opts, 'answered': [{'round': 'Round 1', 'given': given}]}
new = {**q1, 'id': 'Q-2', 'headline': 'Another look?', 'visual': True, 'options': opts}
raw['grows'] = True; raw['goal'] = 'A quicker way in.'; raw['parts'] = [{'name': 'The first piece', 'state': 'current'}]; raw['not_the_app'] = 'plain test squares'; raw['tag'] = 'feature'; raw['stage'] = 'design'
raw['steps'] = [{'id': 'P-1', 'page': 'Looks', 'intro': 'Pick one.', 'stage': 'design'}, old, new]
for _s in raw['steps']:
    if (_s.get('options') or _s.get('variants')) and not _s.get('calls') and not _s.get('answered'): _s.setdefault('late', 'A test fixture.')  # WHY: open words questions on a Design page need 'late' since round 18
json.dump(raw, open(p, 'w')); print(p)`;
  const spec = spawnSync('python3', ['-c', py], { encoding: 'utf8' }).stdout.trim(); assert.ok(spec.endsWith('questions.json'));
  wordsRead(spec, 'a.png', 'b.png');
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await sleep(800);
    const c = await cdp(await freePort(), 1440, 1000);
    const ev = e => c.evaluate(e);
    try {
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` });
      for (let i = 0; i < 40 && !(await ev("!!window.__deckReady").catch(() => false)); i++) await sleep(250);
      // the open question draws a picture in each option; clicking the picture opens the viewer WITHOUT picking the option behind it
      assert.deepEqual(await ev("[...document.querySelectorAll('article.q[data-id=\"Q-2\"] .variant .qpic .notapp')].map(p => p.innerText)"), Array(2).fill('Not the app: plain test squares'), 'he reads what a picture is when it is not the app');
      assert.equal(await ev("document.querySelectorAll('article.q[data-id=\"Q-2\"] .card.variant .qpic img').length"), 2, 'an open pick between pictures shows both pictures');
      await ev("document.querySelector('article.q[data-id=\"Q-2\"] .card.variant[data-pick=a] .qpic > a').click()"); await sleep(200);
      assert.equal(await ev("document.querySelectorAll('.viewer .vstage img').length"), 1, 'clicking an option picture opens the viewer');
      assert.equal(await ev("document.querySelectorAll('article.q[data-id=\"Q-2\"] .card.variant.on').length"), 0, 'inspecting an option picture does not silently select it');
      await ev("document.querySelector('.viewer .vclose').click()"); await sleep(100);
      // answered: fold open, full card open
      await ev("[...document.querySelectorAll('button')].find(b => /Previously answered/.test(b.textContent)).click()"); await sleep(200);
      await ev("[...document.querySelectorAll('button')].find(b => /Show the full card/.test(b.textContent)).click()"); await sleep(300);
      assert.equal(await ev("document.querySelectorAll('article.q[data-id=\"Q-1\"] .card.variant .qpic img').length"), 2, 'the answered card still shows both pictures');
      assert.equal(await ev("[...document.querySelectorAll('article.q[data-id=\"Q-1\"] .card.variant.on')].map(x => x.dataset.pick).join()"), 'b', 'his pick is marked');
      assert.equal(await ev("document.querySelector('article.q[data-id=\"Q-1\"] .card.variant[data-pick=a] .qpic .piccm').textContent"), '1 comment', 'the answered card shows the comment count on its picture');
      // the picture opens (it threw before: a locked card has no headline element to read) with the question named and his area read-only
      await ev("document.querySelector('article.q[data-id=\"Q-1\"] .card.variant[data-pick=a] .qpic > a').click()"); await sleep(400);
      assert.equal(await ev("document.querySelector('.viewer .vabout').textContent"), 'Which look do you want?');
      assert.equal(await ev("document.querySelectorAll('.viewer .mark').length"), 1);
      assert.equal(await ev("(() => { const t = document.querySelector('.viewer .markt'); return t.value + '|' + t.disabled })()"), 'too busy|true');
      assert.deepEqual(c.errors, []);
    } finally { c.close(); }
  } finally { srv.kill(); }
});

test('round 15: wide pictures fill their tile readably, one Submit feedback button, and a compact progress bar on a phone with many pages', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-r15-'));
  const py = `import sys, json, zlib, struct, os; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p)); q1 = raw['steps'][0]
def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
def png(name, w, h):
    data = b'\\x89PNG\\r\\n\\x1a\\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'tEXt', b'youcoded-shot\\x00{"by": "shoot"}') + chunk(b'IDAT', zlib.compress((b'\\x00' + b'\\x40\\x60\\x80' * w) * h)) + chunk(b'IEND', b'')
    open(os.path.join(os.path.dirname(p), name), 'wb').write(data)
png('strip.png', 1400, 300); png('normal.png', 400, 300)
raw['grows'] = True; raw['goal'] = 'A quicker way in.'; raw['parts'] = [{'name': 'The first piece', 'state': 'current'}]; raw['tag'] = 'feature'; raw['rounds_before'] = 3; raw['stage'] = 'design'
rows = {'id': 'L-1', 'words': True, 'surface': 'D', 'path': 'R', 'headline': 'Rows', 'gallery': True, 'calls': [{'id': 'a', 'call': 'A row.', 'when': 'When you open it', 'then': 'It fits.', 'picture': 'strip.png', 'shows': 'today'}, {'id': 'b', 'call': 'Another.', 'when': 'When you open it', 'then': 'It fits.', 'picture': 'normal.png', 'shows': 'today'}]}
steps = []
for i in range(1, 13):
    steps.append({'id': 'P-%d' % i, 'page': 'Page %d' % i, 'intro': 'Intro.', 'stage': 'design'})
    steps.append(rows if i == 1 else {**q1, 'id': 'Q-%d' % i, 'headline': 'Topic %d?' % i})
raw['steps'] = steps
for _s in raw['steps']:
    if (_s.get('options') or _s.get('variants')) and not _s.get('calls') and not _s.get('answered'): _s.setdefault('late', 'A test fixture.')  # WHY: open words questions on a Design page need 'late' since round 18
json.dump(raw, open(p, 'w')); print(p)`;
  const spec = spawnSync('python3', ['-c', py], { encoding: 'utf8' }).stdout.trim(); assert.ok(spec.endsWith('questions.json'));
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const ready = async c => { for (let i = 0; i < 40 && !(await c.evaluate("window.__deckReady === true").catch(() => false)); i++) await sleep(250); await sleep(500); };
  const HDR = "(()=>{const r=x=>{const b=document.querySelector(x).getBoundingClientRect();return [b.x,b.y,b.width,b.height].map(Math.round).join()};return [r('.top'),r('#done'),r('.nav')].join('|')})()";
  try {
    await sleep(800);
    // a laptop: the very wide picture's tile is cropped to fill (class wide); the ordinary one is left as it was
    const c = await cdp(await freePort(), 1400, 900);
    try {
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` }); await ready(c);
      assert.equal(await c.evaluate("document.querySelectorAll('#steps span').length"), 12);
      assert.equal(await c.evaluate("document.querySelector('#stepsum').hidden"), true, 'a laptop has room for one bar per page');
      await c.evaluate("document.querySelector('.atttile') && document.querySelector('.atttile').scrollIntoView()"); await sleep(1200);
      assert.deepEqual(JSON.parse(await c.evaluate("JSON.stringify([...document.querySelectorAll('.tilepv')].map(t => t.classList.contains('wide')))")), [true, false], 'only the 1400x300 picture is a wide tile');
      assert.equal(await c.evaluate("getComputedStyle(document.querySelector('.tilepv.wide img')).objectFit"), 'cover');
      assert.equal(await c.evaluate("getComputedStyle(document.querySelector('.tilepv:not(.wide) img')).objectFit"), 'contain');
      // the popup still shows the whole picture
      await c.evaluate("document.querySelector('.atttile').click()"); await sleep(500);
      assert.equal(await c.evaluate("(()=>{const i=document.querySelector('.viewer .lbbox img');return Math.abs(i.getBoundingClientRect().width / i.getBoundingClientRect().height - 1400 / 300) < 0.05})()"), true, 'the whole picture, uncropped, in the viewer');
      await c.evaluate("document.querySelector('.viewer .vclose').click()"); await sleep(200);
      // one Submit feedback button everywhere; the last page's foot has Back only
      await c.evaluate("document.querySelectorAll('#steps span')[11].click()"); await sleep(400);
      assert.equal(await c.evaluate("[...document.querySelectorAll('button')].filter(b => b.offsetParent && /Submit feedback/.test(b.textContent)).length"), 1, 'one Submit feedback on the last page');
      assert.equal(await c.evaluate("document.querySelector('#save').hidden"), true);
      assert.equal(await c.evaluate("document.querySelector('#back').offsetParent !== null"), true);
      // the header button still submits: it opens the dialog, and after Submit it reads Submitted
      await c.evaluate("document.querySelector('#done').click()"); await sleep(400);
      assert.equal(await c.evaluate("document.querySelector('#veil').classList.contains('on')"), true, 'the header button opens the submit dialog');
      assert.equal(await c.evaluate("getComputedStyle(document.querySelector('#unlooked')).display !== 'none' || getComputedStyle(document.querySelector('#skipped')).display !== 'none'"), true, 'the not-yet-answered warning still shows');
      assert.deepEqual(c.errors, []);
    } finally { c.close(); }
    // a phone with 12 pages: one compact bar and "n/12" instead of hair-thin bars; same header on every page; no sideways scroll
    const m = await cdp(await freePort(), 390, 800);
    try {
      await m.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` }); await ready(m);
      const fit = "document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth";
      assert.equal(await m.evaluate("document.querySelector('#stepsum').hidden"), false, 'compact progress shown');
      assert.equal(await m.evaluate("document.querySelector('#steps').hidden"), true, 'the hair-thin bars are not');
      assert.equal(await m.evaluate("document.querySelector('.sumbar').getBoundingClientRect().width >= 16"), true, 'the compact bar is wide enough to see');
      assert.equal(await m.evaluate(fit), true, 'no sideways scrolling');
      // (the page opens where the laptop left it, on the last page: press the bar's left end for page 1)
      const press = x => m.evaluate(`(()=>{const r=document.querySelector('.sumbar').getBoundingClientRect();document.querySelector('.sumbar').dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:${x === 'left' ? 'r.left+1' : 'r.right-1'},clientY:r.top+3}))})()`);
      await press('left'); await sleep(400);
      const h0 = await m.evaluate(HDR);
      assert.equal(await m.evaluate("document.querySelector('.sumtext').textContent"), '1/12');
      assert.equal(await m.evaluate("document.querySelector('.summark').getBoundingClientRect().width > 0"), true, 'the page being viewed is outlined');
      assert.match(await m.evaluate("document.querySelector('.sumbar').style.background"), /linear-gradient/);
      // pressing the bar's right end jumps to the last page
      await press('right'); await sleep(400);
      assert.equal(await m.evaluate("document.querySelector('.sumtext').textContent"), '12/12', 'it jumped');
      assert.equal(await m.evaluate(HDR), h0, 'the header is the same size on every page');
      assert.equal(await m.evaluate(fit), true);
      assert.equal(await m.evaluate("(()=>{const t=document.querySelector('.top').getBoundingClientRect();return [...document.querySelectorAll('#stages,#stepsum,#done')].every(e=>{const b=e.getBoundingClientRect();return b.top>=t.top-1&&b.bottom<=t.bottom+1})})()"), true, 'one row');
      assert.equal(await m.evaluate("(()=>{const s=document.querySelector('#stepsum').getBoundingClientRect(),d=document.querySelector('#done').getBoundingClientRect();return s.right<=d.left+1})()"), true, 'the progress never runs under Submit feedback');
      assert.deepEqual(m.errors, []);
    } finally { m.close(); }
  } finally { srv.kill(); }
});

// ── "New" tags on a growing deck, and an early mockup screen (round 16) ─────────────────────────
// WHY pinned (Destin, round 15: "if a full page is new, a big NEW tag next to the title without tags on individual cards; if the page is carried
// on with already-answered questions, only the new cards get the tag"): real files end to end, the last round's build recorded its topic ids.
test('round 16: a wholly new page gets one big New tag by its title, an old page tags only its new cards, and a mockup can be a screen step', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-r16-'));
  const py = `import sys, json, os; sys.path.insert(0, ${JSON.stringify(HERE)})
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p)); q1 = raw['steps'][0]
def q(i, h, **kw): return {**q1, 'id': i, 'headline': h, **kw}
raw['grows'] = True; raw['goal'] = 'A quicker way in.'; raw['parts'] = [{'name': 'The first piece', 'state': 'current'}]; raw['tag'] = 'feature'; raw['stage'] = 'design'
os.makedirs(os.path.join(os.path.dirname(p), 'mock'), exist_ok=True)
open(os.path.join(os.path.dirname(p), 'mock', 'menu.html'), 'w').write('<!doctype html><html data-frozen="600x400"><head><meta charset="utf-8"></head><body><div><p>Pick a game</p></div></body></html>')
mock = {'id': 'S-1', 'words': True, 'surface': 'Menu', 'path': 'Mockup', 'headline': 'The words on the menu mockup', 'screen': 'mock/menu.html'}
raw['steps'] = [{'id': 'P-1', 'page': 'Old page', 'intro': 'Carried on.', 'stage': 'design'}, q('Q-1', 'Answered earlier?'), q('Q-2', 'Still open?'), q('Q-3', 'Added since?'),
                {'id': 'P-2', 'page': 'Brand new page', 'intro': 'All of it is new.', 'stage': 'design'}, q('Q-4', 'Fresh one?'), mock]
for _s in raw['steps']:
    if (_s.get('options') or _s.get('variants')) and not _s.get('calls') and not _s.get('answered'): _s.setdefault('late', 'A test fixture.')  # WHY: open words questions on a Design page need 'late' since round 18
json.dump(raw, open(p, 'w')); print(p)`;
  const spec = spawnSync('python3', ['-c', py], { encoding: 'utf8' }).stdout.trim(); assert.ok(spec.endsWith('questions.json'));
  // the last round: submitted, answered only Q-1, and its build recorded the topics it showed
  writeFileSync(join(dirname(spec), 'questions.answers.json'), JSON.stringify({ deck: 'questions-fixture', submitted: '2026-11-01T10:00:00Z', built: { at: '2026-11-01T09:00:00Z', ids: ['Q-1', 'Q-2'] }, answers: { 'Q-1': { v: 'pick', pick: 'a' } } }));
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const ready = async c => { for (let i = 0; i < 40 && !(await c.evaluate("window.__deckReady === true").catch(() => false)); i++) await sleep(250); await sleep(300); };
  try {
    await sleep(900);
    for (const [w, h] of [[1400, 900], [390, 800]]) {
      const c = await cdp(await freePort(), w, h);
      try {
        await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html?step=0` }); await ready(c);
        const q = e => c.evaluate(e);
        // the old page: one small tag, on the card that is new, none by the title
        assert.equal(await q("document.querySelector('.ptitle').textContent"), 'Old page');
        assert.equal(await q("document.querySelectorAll('.pagehead .newtag').length"), 0, w + ': an old page has no tag by its title');
        assert.equal(await q("[...document.querySelectorAll('article.q .newtag')].map(t => t.closest('article.q').dataset.id).join()"), 'Q-3', w + ': only the new card');
        assert.equal(await q("document.querySelector('article.q[data-id=Q-3] .qhrow .newtag').textContent"), 'New');
        assert.equal(await q("document.querySelector('article.q[data-id=Q-3] .qh').textContent"), 'Added since?', 'the title text is only the title');
        assert.equal(await q("(() => { const t = document.querySelector('.newtag'), h = document.querySelector('article.q[data-id=Q-3] .qh'); return Math.abs((t.getBoundingClientRect().top + t.getBoundingClientRect().bottom) / 2 - (h.getBoundingClientRect().top + h.getBoundingClientRect().bottom) / 2) < 14 })()"), true, w + ': beside the title');
        assert.equal(await q("document.documentElement.scrollWidth <= window.innerWidth"), true, w + ': no sideways scroll');
        // the accent colour, sentence case, no dot or left bar
        assert.equal(await q("(()=>{const i=document.createElement('i');i.style.color='var(--accent)';document.body.appendChild(i);const a=getComputedStyle(i).color;i.remove();return getComputedStyle(document.querySelector('.newtag')).color===a})()"), true, 'accent colour');
        assert.equal(await q("getComputedStyle(document.querySelector('.newtag'),'::before').content"), 'none');
        // the new page: one big tag beside its title, none on its cards
        await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html?step=2` }); await ready(c);
        assert.equal(await q("document.querySelector('.ptitle').textContent"), 'Brand new page');
        assert.equal(await q("document.querySelector('.ptitlerow .newtag.big').textContent"), 'New');
        assert.equal(await q("document.querySelectorAll('article.q .newtag').length"), 0, w + ': no tags on the cards of a wholly new page');
        assert.equal(await q("parseFloat(getComputedStyle(document.querySelector('.newtag.big')).fontSize) > 11"), true, 'the page tag is the bigger one');
        // the mockup is an ordinary screen step: its words can be retyped (once it is in view)
        await q("document.querySelector('.screenframe').scrollIntoView({block: 'center'}), true");
        for (let i = 0; i < 30 && !(await q("(()=>{const f=document.querySelector('.screenframe');return !!(f && f._armed && f.contentDocument && f.contentDocument.querySelector('[data-w]'))})()")); i++) await sleep(250);
        assert.equal(await q("[...document.querySelector('.screenframe').contentDocument.querySelectorAll('[data-w]')].map(e => e.dataset.k).join()"), 'Pick a game', 'the mockup frame shows its text, editable');
        assert.deepEqual(c.errors, [], w + ' console');
      } finally { c.close(); }
    }
  } finally { srv.kill(); }
});

// Destin, 2026-11-18: "It feels like it keeps resetting rows/questions on me with no clear indication of what (if anything) actually changed."
test('a reopened list shows what changed and keeps the ticks he gave on unchanged rows; a reopened question shows what he picked', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-rd-'));
  const py = `import sys, json, os, hashlib; sys.path.insert(0, ${JSON.stringify(HERE)})
tmp = ${JSON.stringify(tmp)}
def row(i, call, why='Because.'): return {'id': i, 'call': call, 'why': why}
def lst(rows, **kw): return {'id': 'L-1', 'words': True, 'surface': 'S', 'path': 'P', 'headline': 'The list', 'calls': rows, **kw}
def opt(i, label): return {'id': i, 'label': label, 'summary': 'About ' + label, 'pros': ['Good.'], 'cons': ['Bad.']}
def qn(opts, **kw): return {'id': 'Q-1', 'words': True, 'surface': 'S', 'path': 'P', 'headline': 'Which one?', 'today': 't', 'problem': 'p', 'proposal': 'x', 'options': opts, 'late': 'A test fixture.', **kw}
def deck(steps): return {'title': 'RD', 'key': 'rd', 'out': 'rd.html', 'themes': ['midnight'], 'grows': True, 'tag': 'f', 'stage': 'design', 'steps': [{'id': 'P-1', 'page': 'Design', 'intro': 'Pick.', 'stage': 'design'}] + steps}
old = deck([lst([row('keep', 'Kept row.'), row('edit', 'Old wording row.'), row('gone', 'Dropped row.')]), qn([opt('a', 'Alpha'), opt('b', 'Beta')])])
raw = json.dumps(old).encode(); sha = hashlib.sha256(raw).hexdigest()
open(os.path.join(tmp, 'rd.as-built.' + sha[:12] + '.json'), 'wb').write(raw)
open(os.path.join(tmp, 'rd.answers.20261101.json'), 'w').write(json.dumps({'deck': 'rd', 'submitted': '2026-11-01T10:00:00Z', 'built': {'at': '2026-11-01T09:00:00Z', 'spec_sha256': sha},
  'answers': {'L-1': {'v': 'other', 'ok': {'keep': True}, 'changes': {'edit': 'say it plainer'}}, 'Q-1': {'v': 'pick', 'pick': 'a', 'note': 'nearly'}}}))
new = deck([lst([row('keep', 'Kept row.'), row('edit', 'New wording row.'), row('fresh', 'Fresh row.')], reopened='Two rows changed.'),
            qn([opt('a', 'Alpha'), opt('c', 'Gamma')], reopened='A new option.')])
p = os.path.join(tmp, 'rd.json'); json.dump(new, open(p, 'w')); print(p)`;
  const spec = spawnSync('python3', ['-c', py], { encoding: 'utf8' }).stdout.trim(); assert.ok(spec.endsWith('rd.json'));
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const ready = async c => { for (let i = 0; i < 40 && !(await c.evaluate("window.__deckReady === true").catch(() => false)); i++) await sleep(250); await sleep(500); };
  const saved = () => { try { return JSON.parse(readFileSync(join(dirname(spec), 'rd.answers.json'), 'utf8')); } catch (e) { return {}; } };
  try {
    await sleep(900);
    for (const [w, h] of [[1400, 900], [390, 800]]) {
      const c = await cdp(await freePort(), w, h);
      try {
        await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/rd.html?step=1` }); await ready(c);
        const q = e => c.evaluate(e), L = 'article.q[data-id="L-1"]', R = id => `${L} li.call[data-call="${id}"]`;
        assert.equal(await q(`${JSON.stringify(L)} && document.querySelector('${L} .pastline.diff .pasttext').textContent`), '1 new · 1 changed · 1 unchanged');
        // the kept row starts ticked, with no label; the changed row says what it was and what he said; the new row is tagged New
        assert.equal(await q(`document.querySelector('${R('keep')} .calltick').getAttribute('aria-pressed')`), 'true', w + ': carried tick is pressed');
        assert.equal(await q(`document.querySelector('${R('edit')} .calltick').getAttribute('aria-pressed')`), 'false');
        assert.equal(await q(`document.querySelector('${R('keep')}').textContent.includes('ticked this before')`), false, 'no label on a carried tick');
        assert.equal(await q(`document.querySelector('${R('edit')} .callhead .fintag').textContent`), 'Changed');
        assert.match(await q(`document.querySelector('${R('edit')}').textContent`), /Before: Old wording row\./);
        assert.match(await q(`document.querySelector('${R('edit')}').textContent`), /You said: “say it plainer”/);
        assert.equal(await q(`document.querySelector('${R('fresh')} .callhead .newtag').textContent`), 'New');
        assert.equal(await q(`document.querySelector('${L}').textContent.includes('Taken out since you last saw it: Dropped row.')`), true);
        // the tick is written into the answers (so the record and the done gate see it)
        for (let i = 0; i < 20 && !((saved().answers || {})['L-1'] || {}).ok; i++) await sleep(250);
        assert.deepEqual(((saved().answers || {})['L-1'] || {}).ok, { keep: true }, w + ': carried tick saved');
        // the question: what he picked and noted, options tagged, nothing preselected
        // Destin, 2026-11-18: no "You picked before / You said" block above a question; the option tags carry it
        assert.equal(await q(`document.querySelectorAll('article.q[data-id="Q-1"] .pastline.diff').length`), 0, 'no repeat block above the question');
        assert.deepEqual(await q(`[...document.querySelectorAll('article.q[data-id="Q-1"] .variant')].map(o => o.dataset.pick + ':' + [...o.querySelectorAll('.ohead .newtag, .ohead .fintag')].map(t => t.textContent).join('/'))`), ['a:Your pick before', 'c:New']);
        assert.equal(await q(`document.querySelectorAll('article.q[data-id="Q-1"] .variant.on, article.q[data-id="Q-1"] .variant.picked').length`), 0, 'his old pick is not preselected');
        // untick works and stays unticked after a reload (a tick he took off is never put back)
        await q(`document.querySelector('${R('keep')} .calltick').click()`); await sleep(400);
        assert.equal(await q(`document.querySelector('${R('keep')} .calltick').getAttribute('aria-pressed')`), 'false', w + ': untick works');
        await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/rd.html?step=1` }); await ready(c);
        assert.equal(await q(`document.querySelector('${R('keep')} .calltick').getAttribute('aria-pressed')`), 'false', w + ': stays unticked after reload');
        assert.equal(await q("document.documentElement.scrollWidth <= window.innerWidth"), true, w + ': no sideways scroll');
        assert.deepEqual(c.errors, [], w + ' console');
        // reset for the second size: put the carried tick back by clearing this round's saved state
        if (w === 1400) { try { writeFileSync(join(dirname(spec), 'rd.answers.json'), '{}'); } catch (e) { /* none */ } await c.evaluate("localStorage.clear()"); }
      } finally { c.close(); }
    }
  } finally { srv.kill(); }
});

// The hands-off route — Destin, 2026-11-18: "I just tell a session: do all of this without me ... I just want to see it at the very end."
test('hands-off deck: his own words are quoted on the first page and the three earlier stages are shown skipped (dimmed, not buttons, no check)', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-handsoff-'));
  const py = `import sys, json, os; sys.path.insert(0, ${JSON.stringify(HERE)})
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p))
def lst(i, h, kind, calls): return {'id': i, 'words': True, 'surface': 'App', 'path': 'Somewhere', 'headline': h, 'list': kind, 'calls': calls}
raw['grows'] = True; raw['goal'] = 'A quicker way in.'; raw['parts'] = [{'name': 'The first piece', 'state': 'current'}]; raw['tag'] = 'feature'; raw['stage'] = 'after'; raw['hands_off'] = 'do all of this without me please'
raw['steps'] = [{'id': 'P-1', 'page': 'What you asked for', 'intro': 'Your words, then what you asked for.', 'stage': 'after'},
  lst('L-1', 'What you asked for', 'asked-for', [{'id': 'a1', 'call': 'Searches can be saved.', 'why': 'A star saves them.'}]),
  {'id': 'P-2', 'page': 'Choices I made for you', 'intro': 'Everything I decided in your place.', 'stage': 'after'},
  lst('L-2', 'Choices I made for you', 'choices-made', [{'id': 'c1', 'call': 'The star sits at the right.', 'when': 'When you save a search', 'then': 'It is where the other buttons are.'}]),
  {'id': 'P-3', 'page': 'What changed', 'intro': 'What moved, and what the review found.', 'stage': 'after'},
  lst('L-3', 'What changed while building', 'changed-while-building', [{'id': 'b1', 'call': 'Star at the right.', 'why': 'As planned.', 'built': 'as planned'}]),
  lst('L-4', 'Found in review', 'found-in-review', [{'id': 'f1', 'call': 'Nothing found.', 'why': 'Read every file.', 'none_found': True}])]
json.dump(raw, open(p, 'w')); print(p)`;
  const spec = spawnSync('python3', ['-c', py], { encoding: 'utf8' }).stdout.trim(); assert.ok(spec.endsWith('questions.json'));
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const ready = async c => { for (let i = 0; i < 40 && !(await c.evaluate("window.__deckReady === true").catch(() => false)); i++) await sleep(250); await sleep(300); };
  try {
    await sleep(900);
    for (const [w, h] of [[1400, 900], [390, 800]]) {
      const c = await cdp(await freePort(), w, h);
      try {
        await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html?step=1` }); await ready(c);
        const q = e => c.evaluate(e);
        assert.equal(await q("document.querySelector('.handsoff p').textContent"), 'do all of this without me please', w + ': his words quoted on the first page');
        assert.equal(await q("document.querySelector('.ptitle').textContent"), 'What you asked for');
        // the stage line (always in the page; the phone shows its compact button, the list sits behind it)
        assert.deepEqual(JSON.parse(await q("JSON.stringify([...document.querySelectorAll('#stages .stageflow li')].map(li => [li.textContent.trim(), li.className.replace(' viewing', ''), !!li.querySelector('button'), li.title]))")),
          [['Understanding', 'skipped', false, 'Skipped: you asked me to go ahead without you'], ['Design', 'skipped', false, 'Skipped: you asked me to go ahead without you'],
           ['Before build', 'skipped', false, 'Skipped: you asked me to go ahead without you'], ['After build', 'on', false, '']], w + ': three skipped stages, After build current');
        assert.equal(await q("document.querySelectorAll('#stages .stagetick').length"), 0, 'no check on a skipped stage');
        // WHY (round 17): the After build deck on a phone cut its stage name to "After bu…"; the name must show whole, at both sizes.
        assert.equal(await q("(()=>{const b=document.querySelector('.stagecompact');if(getComputedStyle(b).display==='none')return document.querySelector('#stages li.on').textContent.trim()==='After build';const n=b.querySelector('.scn.on');return n.textContent==='After build'&&n.scrollWidth<=n.clientWidth+0.5})()"), true, w + ': the stage name After build is shown whole');
        assert.equal(await q("getComputedStyle(document.querySelector('#stages li.skipped')).opacity < 0.8"), true, 'dimmed');
        assert.equal(await q("document.documentElement.scrollWidth <= window.innerWidth"), true, w + ': no sideways scroll');
        // his words are quoted on the FIRST page only
        await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html?step=2` }); await ready(c);
        assert.equal(await q("document.querySelectorAll('.handsoff').length"), 0, 'not repeated on the second page');
        assert.deepEqual(c.errors, [], w + ' console');
      } finally { c.close(); }
    }
  } finally { srv.kill(); }
});

// ── review-deck rethink: a pick between pictures in a growing deck, one "Answered earlier" page, picture labels, the finish dialog ──
// WHY one deck for many assertions: each build + Chrome start costs seconds. The spec: P-0 is a finished (earlier stage) page, P-1 and P-2 hold only answered
// topics (they must fold into ONE page), P-3 holds a pick between pictures (words + variants) and a one-picture question, K-1 holds a before/after row and a row with `shows`.
const growSpecPy = tmp => `import sys, json, zlib, struct, os; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)})
raw = json.load(open(p)); d = os.path.dirname(p)
def chunk(t, x): return struct.pack('>I', len(x)) + t + x + struct.pack('>I', zlib.crc32(t + x) & 0xffffffff)
def png(w, h, rgb): return b'\\x89PNG\\r\\n\\x1a\\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress((b'\\x00' + bytes(rgb) * w) * h)) + chunk(b'IEND', b'')
for n, rgb in (('a.png', (200, 210, 230)), ('b.png', (210, 230, 205))): open(os.path.join(d, n), 'wb').write(png(1000, 560, rgb))
for n in ('before.png', 'after.png'): open(os.path.join(d, n), 'wb').write(png(600, 380, (220, 220, 220)))
def q(i, h, **kw): return {'id': i, 'words': True, 'surface': 'Chat', 'path': 'Chat', 'headline': h, 'today': 'Plain today.', 'problem': 'Hard to find.', 'proposal': 'Make it clearer.', 'checked': 'read it', **kw}
def done(i, h): return q(i, h, answered=[{'round': 'Round 1', 'given': {'v': 'yes'}}])
raw['grows'] = True; raw['goal'] = 'A quicker way in.'; raw['parts'] = [{'name': 'The first piece', 'state': 'current'}]; raw['not_the_app'] = 'plain test squares'; raw['tag'] = 'feature'; raw['stage'] = 'design'
raw['steps'] = [
  {'id': 'P-0', 'page': 'Understood', 'intro': 'Facts.', 'stage': 'understanding'},
  {'id': 'F-0', 'words': True, 'surface': 'Chat', 'path': 'Chat', 'headline': 'What exists', 'list': 'x', 'context': True, 'calls': [{'id': 'f1', 'call': 'A fact.', 'why': 'Seen.'}]},
  {'id': 'P-1', 'page': 'First', 'intro': 'Settled.', 'stage': 'design'}, done('Q-1', 'Is the first thing right?'),
  {'id': 'P-2', 'page': 'Menu', 'intro': 'Settled too.', 'stage': 'design'}, done('Q-2', 'Is the menu name right?'), done('Q-3', 'Should the menu close itself?'),
  {'id': 'P-3', 'page': 'Looks', 'intro': 'Pick one.', 'stage': 'design'},
  q('Q-4', 'Which look do you want?', picture='a.png', shows='today', matched='look', variants=[
    {'id': 'a', 'label': 'Hover', 'summary': 'On hover.', 'picture': 'a.png', 'shows': 'proposed'},
    {'id': 'b', 'label': 'Always', 'summary': 'Always.', 'picture': 'b.png', 'shows': 'proposed'}]),
  q('Q-5', 'Is this right?', picture='after.png', shows='built'),
  {'id': 'K-1', 'words': True, 'surface': 'Chat', 'path': 'Chat', 'headline': 'Changes', 'list': 'x', 'calls': [
    {'id': 'r1', 'call': 'Moved', 'when': 'When you open it', 'then': 'It sits beside.', 'picture': 'after.png', 'before': 'before.png'},
    {'id': 'r2', 'call': 'New tip', 'when': 'The first time', 'then': 'A tip shows once.', 'picture': 'b.png', 'shows': 'proposed'}]}]
import hashlib
sha = lambda n: hashlib.sha256(open(os.path.join(d, n), 'rb').read()).hexdigest()[:20]
json.dump({'references': {'look': {'code': 'x', 'chat': '', 'new': ['a round dial'], 'screens': [{'picture': n, 'label': 'Settings', 'take': 'the spacing', 'sha': sha(n), 'taken': None} for n in ('a.png', 'b.png', 'before.png')]}}}, open(p[:-5] + '.helpers.json', 'w'))
json.dump(raw, open(p, 'w')); print(p)`;

test('rethink: finished pages fold into one page, a pick between pictures answers with None of these, every picture is labelled, the finish dialog names each page once', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-rethink-'));
  const spec = spawnSync('python3', ['-c', growSpecPy(tmp)], { encoding: 'utf8' }).stdout.trim(); assert.ok(spec.endsWith('questions.json'));
  wordsRead(spec, 'a.png', 'b.png', 'after.png');
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await sleep(800);
    const c = await cdp(await freePort(), 1440, 1000);
    const ev = e => c.evaluate(e);
    try {
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` });
      for (let i = 0; i < 40 && !(await ev("!!window.__deckReady").catch(() => false)); i++) await sleep(250);
      const matched = "document.querySelector('article.q[data-id=\"Q-4\"] .matched";
      assert.equal(await ev(matched + " p').innerText"), 'New in this design: a round dial', 'what the app does not have yet is in view');
      assert.equal(await ev(matched + " details').open"), false, 'the screens it was matched to are folded');
      assert.deepEqual(await ev("[...document.querySelectorAll('article.q[data-id=\"Q-4\"] .matched figcaption')].map(f => f.textContent)"), Array(3).fill('Settings: the spacing'));
      await ev("document.querySelectorAll('#steps span')[0].click()"); await sleep(300);   // the deck opens on the first page that needs him; go back to the folded one
      // ITEM 4: two settled pages and one open page are TWO pages (one bar each); the first is "Answered earlier" with a section per folded page.
      assert.equal(await ev("document.querySelectorAll('#steps span').length"), 2, 'the two settled pages share one bar');
      assert.equal(await ev("document.querySelector('.ptitle').textContent"), 'Answered earlier');
      assert.equal(await ev("[...document.querySelectorAll('.foldsec .foldsectitle')].map(x => x.textContent).join()"), 'First,Menu');
      assert.equal(await ev("document.querySelectorAll('.foldsec .prevtopic').length"), 3);
      assert.equal(await ev("[...document.querySelectorAll('.kindline')].map(x => x.parentElement.parentElement.parentElement.className + ':' + x.textContent).join()"), '', 'no near-empty "nothing needed" page');
      // Reopen still works from inside the folded page
      await ev("document.querySelector('.foldsec .reopenbtn').click()"); await sleep(300);
      assert.equal(await ev("document.querySelectorAll('.foldsec article.q:not(.prev)').length"), 1, 'a reopened topic is drawn open in its own section');
      // ITEM 1 + 8: the pick between pictures
      await ev("document.querySelectorAll('#steps span')[1].click()"); await sleep(400);
      assert.equal(await ev("[...document.querySelectorAll('article.q[data-id=\"Q-4\"] .ans')].map(b => b.textContent).join('|')"), 'None of these|Other');
      assert.equal(await ev("document.querySelectorAll('article.q[data-id=\"Q-4\"] .card.variant .qpic img').length"), 2);
      assert.equal(await ev("[...document.querySelectorAll('article.q .qpic .picshows')].map(x => x.textContent).join()"), 'Today,Proposed,Proposed,Built', 'every picture carries its label');
      // ITEM 3: the picture fills its card (the old fixed width left dead space beside it)
      assert.ok(await ev("(()=>{const f=document.querySelector('article.q[data-id=\"Q-4\"] .card.variant .qpic'),i=f.querySelector('img');return i.getBoundingClientRect().width > f.getBoundingClientRect().width * 0.9})()"), 'an option picture is as wide as its card');
      // ITEM 7: the reopened topic (page 1) and the two open ones on page 2 are unanswered: the dialog names each page ONCE, with its count
      await ev("document.querySelector('#done').click()"); await sleep(300);
      assert.equal(await ev("document.querySelector('#skipn').textContent"), '3 steps have no answer (Page 1, Answered earlier; Page 2, Looks (2)).');
      await ev("document.querySelector('#cancel').click()"); await sleep(150);
      await ev("document.querySelector('article.q[data-id=\"Q-4\"] .ans[data-v=no]').click()"); await sleep(200);
      assert.equal(await ev("document.querySelector('article.q[data-id=\"Q-4\"] .ans[data-v=no]').classList.contains('on')"), true, '"None of these" can be chosen');
      // the viewer carries the label too
      await ev("document.querySelector('article.q[data-id=\"Q-5\"] .qpic > a').click()"); await sleep(400);
      assert.equal(await ev("document.querySelector('.viewer .vtitle .picshows').textContent"), 'Built');
      await ev("document.querySelector('.viewer .vclose').click()"); await sleep(150);
      // row tiles: a before/after pair defaults to Today / Built; tiles are readable and fill the row (ITEM 3)
      await ev("document.querySelector('article.q[data-id=\"K-1\"] .atthead').click()"); await sleep(150);
      assert.equal(await ev("[...document.querySelectorAll('article.q[data-id=\"K-1\"] li.call:first-child .atttile .picshows')].map(x => x.textContent).join()"), 'Today,Built');
      assert.ok(await ev("(()=>{const t=[...document.querySelectorAll('article.q[data-id=\"K-1\"] li.call:first-child .atttile')].map(x=>x.getBoundingClientRect()),s=document.querySelector('article.q[data-id=\"K-1\"] li.call:first-child .attstrip').getBoundingClientRect();return t.length===2&&t[0].width>=300&&t[0].width+t[1].width>s.width*0.9})()"), 'tiles are at least 300px and fill the row');
      assert.deepEqual(c.errors, []);
    } finally { c.close(); }
  } finally { srv.kill(); }
});

test('rethink: a finished stage never promises a comment box, and the wording hint is said once per page', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-rethink2-'));
  const spec = spawnSync('python3', ['-c', growSpecPy(tmp) + `
raw = json.load(open(p))
for n in ('s1.html', 's2.html'): open(os.path.join(d, n), 'w').write('<!doctype html><html data-frozen="400x300"><head><meta charset="utf-8"></head><body><h1>Words</h1></body></html>')
raw['steps'] = raw['steps'][:2] + [{'id': 'P-9', 'page': 'Wording', 'intro': 'Words.', 'stage': 'design'},
  {'id': 'S-1', 'words': True, 'surface': 'Chat', 'path': 'Chat', 'headline': 'First screen', 'screen': 's1.html'},
  {'id': 'S-2', 'words': True, 'surface': 'Chat', 'path': 'Chat', 'headline': 'Second screen', 'screen': 's2.html'}]
json.dump(raw, open(p, 'w'))`], { encoding: 'utf8' }).stdout.trim(); assert.ok(spec.endsWith('questions.json'));
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await sleep(800);
    const c = await cdp(await freePort(), 1440, 1000);
    const ev = e => c.evaluate(e);
    try {
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` });
      for (let i = 0; i < 40 && !(await ev("!!window.__deckReady").catch(() => false)); i++) await sleep(250);
      // the current page's own background list still says where to comment (that page has the box)...
      // ...the wording page says the editing hint on its FIRST screen only
      assert.equal(await ev("[...document.querySelectorAll('.screenbar .hint')].map(h => getComputedStyle(h).display === 'none' ? 'hidden' : 'shown').join()"), 'shown,hidden');
      // a finished stage: open Understanding from the stage line
      await ev("document.querySelector('#stages .stagebtn[data-stage=understanding]').click()"); await sleep(400);
      assert.equal(await ev("document.body.classList.contains('finview')"), true);
      assert.equal(await ev("(() => { const m = document.querySelector('#cards').textContent.match(/.{40}comment box.{20}/); return m ? m[0] : ''; })()"), '', 'a finished page has no comment box, so it never mentions one');
      assert.equal(await ev("document.querySelectorAll('#pnote').length"), 0);
      assert.deepEqual(c.errors, []);
    } finally { c.close(); }
  } finally { srv.kill(); }
});

test('rethink: the pick-one-picture footer is one tidy row at any width, never an empty cell', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-rethink3-'));
  const py = `import sys, json; sys.path.insert(0, ${JSON.stringify(HERE)});
from fixture import make_fixture
p = make_fixture(${JSON.stringify(tmp)}); s = json.load(open(p))
s['steps'] = [{'id': 'C-1', 'surface': 'Home', 'path': 'Chat', 'headline': 'Which block?', 'notice': 'You see one.', 'variants': [
  {'id': 'A', 'label': 'Plain', 'crop': 'c', 'summary': 'No box.'}, {'id': 'B', 'label': 'Boxed', 'crop': 'c', 'summary': 'A box.'}]}]
json.dump(s, open(p, 'w')); print(p)`;
  const spec = spawnSync('python3', ['-c', py], { encoding: 'utf8' }).stdout.trim(); assert.ok(spec.endsWith('deck.json'));
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await sleep(800);
    for (const [w, h] of [[1100, 800], [700, 800], [480, 800]]) {
      const c = await cdp(await freePort(), w, h);
      const ev = e => c.evaluate(e);
      try {
        await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/fixture.html` });
        for (let i = 0; i < 40 && !(await ev("!!window.__deckReady").catch(() => false)); i++) await sleep(250);
        // the footer of the narrow, one-column layout (what a zoomed browser falls into)
        await ev("(document.querySelector('#content').className = 'content compact', document.querySelector('#step').classList.add('compact-step'), 1)"); await sleep(200);
        assert.equal(await ev("getComputedStyle(document.querySelector('#controls')).display"), 'flex', w + ': no three-column grid');
        // every control sits inside the bar, none on top of another, and Save & Next ends at the bar's right edge
        const m = JSON.parse(await ev("JSON.stringify([...document.querySelectorAll('#controls .ans, #controls .note, #controls #save')].map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }))"));
        const bar = JSON.parse(await ev("(() => { const r = document.querySelector('#controls').getBoundingClientRect(); return JSON.stringify([r.left, r.right]); })()"));
        assert.ok(m.length >= 4, 'None of these, Other, the note and Save & Next are all there');
        for (let i = 0; i < m.length; i++) {
          assert.ok(m[i][0] >= bar[0] - 1 && m[i][2] <= bar[1] + 1, w + ': inside the bar');
          for (let j = i + 1; j < m.length; j++) assert.ok(m[i][2] <= m[j][0] + 1 || m[j][2] <= m[i][0] + 1 || m[i][3] <= m[j][1] + 1 || m[j][3] <= m[i][1] + 1, w + ': no two controls overlap');
        }
        assert.ok(bar[1] - m[m.length - 1][2] <= 20, w + ': Save & Next sits at the right edge');
        if (w === 1100) assert.equal(new Set(m.map(x => x[1])).size, 1, 'one row when there is room');
        assert.deepEqual(c.errors, [], w);
      } finally { c.close(); }
    }
  } finally { srv.kill(); }
});

// Destin, 2026-12-13, on the wording screen: "still having issue with some other scrollable type menus and some
// forms of message/copy/buttons/warnings/etc. often the wrong text is editable and the right text in question is
// inaccessible/unclickable." What is editable must be exactly what a person SEES in the panel: words a scrolled
// list has pushed out of its box, a collapsed label faded to nothing, text hidden for screen readers must not
// count as visible, while a button under a see-through layer, and the readable start of a cut-off line, must stay
// editable. A list saved mid-scroll must open where it was (data-frozen-scroll).
test('wording screen: editable is exactly the text a person sees (scrolled lists, hidden labels, see-through layers)', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-seen-'));
  const py = `import sys, json, os; sys.path.insert(0, ${JSON.stringify(HERE)})
from fixture import words_spec
p = words_spec(${JSON.stringify(tmp)}); raw = json.load(open(p))
raw['steps'] = [{'id': 'S-1', 'words': True, 'surface': 'Menu', 'path': 'A menu', 'headline': 'The words on the menu', 'screen': 'seen.html'}]
html = '<!doctype html><html data-frozen-panel="10,10,380,330" data-frozen="400x350"><head><meta charset="utf-8"></head><body style="margin:0;font:14px sans-serif">' \\
 '<div style="position:absolute;left:10px;top:10px;width:380px;height:330px;background:#fff">' \\
 '<h1 style="margin:0;font-size:16px">Menu title</h1>' \\
 '<div style="height:40px;overflow:auto"><div style="height:20px">Alpha</div><div style="height:20px">Beta</div><div style="height:20px">Gamma below the fold</div></div>' \\
 '<div data-frozen-scroll="0,40" style="height:40px;overflow:auto"><div style="height:20px">Row1</div><div style="height:20px">Row2</div><div style="height:20px">Row3</div><div style="height:20px">Row4</div><div style="height:20px">Row5</div></div>' \\
 '<span style="display:inline-block;max-width:0;opacity:0;overflow:hidden;white-space:nowrap">Faded label</span>' \\
 '<span style="display:block;width:70px;overflow:hidden;white-space:nowrap">A long sentence the box cuts off</span>' \\
 '<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">Screen reader only</span>' \\
 '<div style="position:relative;margin-top:8px"><button>Save</button><div style="position:absolute;left:0;top:0;right:0;bottom:0"></div></div>' \\
 '</div></body></html>'
open(os.path.join(os.path.dirname(p), 'seen.html'), 'w').write(html)
json.dump(raw, open(p, 'w')); print(p)`;
  const fx = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('questions.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await sleep(800);
    const c = await cdp(await freePort(), 1440, 900);
    try {
      await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/questions.html` });
      for (let i = 0; i < 40 && !(await c.evaluate("!!window.__deckReady").catch(() => false)); i++) await sleep(250);
      await c.evaluate("document.querySelector('.screenframe').scrollIntoView({block: 'center'})");
      for (let i = 0; i < 40 && !(await c.evaluate("document.querySelector('.screenframe').contentDocument.querySelectorAll('[data-w]').length > 0").catch(() => false)); i++) await sleep(250);
      assert.equal(await c.evaluate("[...document.querySelector('.screenframe').contentDocument.querySelectorAll('[data-w]')].map(e=>e.textContent).join('|')"),
        'Menu title|Alpha|Beta|Row3|Row4|A long sentence the box cuts off|Save',
        'only what shows: not the row scrolled out of the menu, not the list saved mid-scroll above its position, not the faded or screen-reader-only words; the see-through layer does not lock the button');
    } finally { c.close(); }
  } finally { srv.kill(); }
});

// Destin, 2026-12-13: "cant click save and next on deck sometimes if i dont want to change a reivew row away from skip and have no other
// changes". A list whose every row already carries a status is answered by leaving it: Save & Next is live, and pressing it records "yes".
test('a list of checks left as suggested can be saved and moved past', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-status-'));
  const fx = spawnSync('python3', ['-c', `import sys, json; sys.path.insert(0, ${JSON.stringify(HERE)}); from fixture import mixed_spec; p = mixed_spec(${JSON.stringify(tmp)}); s = json.load(open(p))
s['steps'].append({'id': 'C-1', 'words': True, 'surface': 'Checks', 'path': 'Before the build', 'headline': 'Which checks run', 'calls': [
  {'id': 'review', 'call': 'Code review', 'why': 'Reads the change.', 'result': 'skip', 'more': {'does': 'Reads it.', 'why': 'Small change.'}}]})
json.dump(s, open(p, 'w')); print(p)`], { encoding: 'utf8' });
  const spec = fx.stdout.trim(); assert.ok(spec.endsWith('mixed.json'), fx.stderr);
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const c = await cdp(await freePort(), 1440, 900);
  try {
    await sleep(800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/mixed.html?step=4` });
    for (let i = 0; i < 40 && !(await c.evaluate('window.__deckReady === true').catch(() => false)); i++) await sleep(150);
    await sleep(300);
    assert.equal(await c.evaluate("document.querySelector('#save').disabled"), false, 'Save & Next is live with the suggested statuses untouched');
    await c.evaluate("document.querySelector('#save').click()"); await sleep(300);
    const saved = JSON.parse(readFileSync(spec.replace(/\.json$/, '.answers.json'), 'utf8'));
    assert.equal(saved.answers['C-1'].v, 'yes', 'leaving the statuses is saved as accepted');
    assert.equal(saved.answers['C-1'].results, undefined, 'no status was changed');
  } finally { c.close(); srv.kill(); }
});

// Destin, 2026-12-13, on an after-build deck: "i shouldnt be wasting time re-confirming things i already confirmed". Rows he ticked before the build,
// unchanged since, sit in one closed "Built as you approved it" fold, carry his tick, and are never reported as "not looked at".
test('after the build, rows he already approved fold shut and keep his tick', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-after-'));
  const py = `import sys, json, os, hashlib; sys.path.insert(0, ${JSON.stringify(HERE)})
d = ${JSON.stringify(tmp)}
def lst(i, rows): return {'id': i, 'words': True, 'surface': 'S', 'path': 'P', 'headline': 'What you asked for', 'calls': rows}
def row(i, w, **kw): return {'id': i, 'call': w, 'why': 'Because.', **kw}
def deck(steps, stage): return {'title': 'D', 'key': 'd', 'out': 'd.html', 'themes': ['midnight'], 'grows': True, 'tag': 'f', 'stage': stage, 'steps': steps}
before = [{'id': 'PB', 'page': 'Before', 'intro': 'x', 'stage': 'before'}, lst('WB', [row('a', 'Pictures in any chat.'), row('b', 'A spending limit.')])]
raw = json.dumps(deck(before, 'before')).encode(); sha = hashlib.sha256(raw).hexdigest()
open(os.path.join(d, 'd.as-built.' + sha[:12] + '.json'), 'wb').write(raw)
json.dump({'deck': 'd', 'submitted': '2026-12-01T10:00:00Z', 'built': {'at': 'x', 'spec_sha256': sha}, 'answers': {'WB': {'v': 'yes', 'ok': {'a': True, 'b': True}}}}, open(os.path.join(d, 'd.answers.20261201.json'), 'w'))
after = before + [{'id': 'PA', 'page': 'After', 'intro': 'x', 'stage': 'after'}, lst('WA', [row('a', 'Pictures in any chat.', **{'from': 'WB/a'}), row('b', 'A spending limit, per chat.', **{'from': 'WB/b'})]), {'id': 'WC', 'words': True, 'surface': 'S', 'path': 'P', 'headline': 'What changed while building', 'list': 'changed-while-building', 'calls': [row('x', 'The limit is per chat.', built='adjusted', why='One limit per chat was clearer to read.')]}]
p = os.path.join(d, 'd.json'); json.dump(deck(after, 'after'), open(p, 'w')); print(p)`;
  const spec = spawnSync('python3', ['-c', py], { encoding: 'utf8' }).stdout.trim(); assert.ok(spec.endsWith('d.json'));
  { const r = spawnSync('python3', [RC, 'build', spec], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const c = await cdp(await freePort(), 1440, 900);
  try {
    await sleep(800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/d.html` });
    for (let i = 0; i < 40 && !(await c.evaluate('window.__deckReady === true').catch(() => false)); i++) await sleep(150);
    await sleep(300);
    const seen = JSON.parse(await c.evaluate(`JSON.stringify((() => { const art = document.querySelector('article[data-id="WA"]');
      const fold = art.querySelector('.settledfold'); const body = fold && fold.querySelector('.foldbody');
      return { title: fold && fold.querySelector('.foldtitle').textContent, n: fold && fold.querySelector('.fchip').textContent, shut: !!body && body.hidden,
        inFold: body ? [...body.querySelectorAll('li.call')].map(l => l.dataset.call) : [], open: [...art.querySelectorAll(':scope .grp:first-child li.call')].map(l => l.dataset.call) }; })())`));
    assert.equal(seen.title, 'Built as you approved it');
    assert.equal(seen.n, '1');
    assert.ok(seen.shut, 'the fold is shut by default');
    assert.deepEqual(seen.inFold, ['a']);
    assert.deepEqual(seen.open, ['b'], 'only the row that changed mid-build is open');
    await sleep(400);
    const saved = JSON.parse(readFileSync(join(tmp, 'd.answers.json'), 'utf8'));
    assert.equal(saved.answers.WA.ok.a, true, 'his earlier tick comes with the row');
    assert.ok(!(saved.answers.WA.ok || {}).b, 'the changed row is still his to look at');
  } finally { c.close(); srv.kill(); }
});

test('designs: the goal and parts open the deck, screens sit side by side, and a finished screen beside the approved one never says "no differences" unless they were compared', async () => {
  const py = `import sys; sys.path[:0] = [${JSON.stringify(HERE)}, ${JSON.stringify(join(HERE, '..'))}]
import test_designs as t
c = t.Compared('test_no_differences_only_when_it_ran_and_found_none'); c.setUp()
c.shot('new', draw='rectangle 10,10 20,20'); c.shot('f-empty', size='90x60')
c.load(c.after(differs='A white square was added.', not_compared='This window cannot be made the same width.'))
code, said = c.cli('build', c.path); assert code == 0, said
print(c.path)`;
  const r = spawnSync('python3', ['-c', py], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
  const spec = r.stdout.trim();
  const port = await freePort();
  const srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: 'ignore' });
  const c = await cdp(await freePort(), 1440, 1000);
  const ev = e => c.evaluate(e);
  try {
    await sleep(800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/d.html` });
    for (let i = 0; i < 40 && !(await ev('window.__deckReady === true').catch(() => false)); i++) await sleep(150);
    assert.equal(await ev("document.querySelector('.overview').innerText.replace(/\\s+/g, ' ')"), 'Find any chat in one press. Done The list Now Search Next Filters');
    assert.equal(await ev("document.querySelector('.call .src').innerText.trim()"), 'When you open a chat: Long names fit.');
    assert.deepEqual(await ev("[...document.querySelectorAll('.call > .cmps .cmpsaid')].map(p => p.innerText)"), ['With chats: 1 place differs', 'Empty: not compared, the two pictures were taken at different widths']);
    assert.equal(await ev("document.querySelector('.cmpsame summary').innerText"), 'No differences: Loading, Something went wrong, On a phone', 'a pair that was not compared is never in this line');
    assert.equal(await ev("document.querySelectorAll('.call > .cmps .diffbox').length"), 1);
    // The box is drawn on the finished picture, over the place that differs.
    assert.ok(await ev("(() => { const b = document.querySelector('.diffbox').getBoundingClientRect(), i = document.querySelector('.diffbox').parentElement.querySelector('img').getBoundingClientRect(); const x = (b.x - i.x) / i.width; return document.querySelector('.diffbox').closest('.qpic').innerText.includes('Finished') && x > 0 && x < .13; })()"));
    // Opened large: the outline comes along, and the approved one is one press away.
    await ev("document.querySelector('.diffbox').closest('a').click()"); await sleep(400);
    assert.equal(await ev("document.querySelectorAll('.diffbox').length - document.querySelectorAll('#cards .diffbox').length"), 1);
    assert.equal(await ev("document.querySelector('.diffbox').closest('a').dataset.pk"), 'row r finished 1', 'the name an area drawn on it is saved under');
    assert.deepEqual(await ev("[...document.querySelectorAll('[data-sib]')].map(b => b.innerText)"), ['You approved', 'Finished']);
    await ev("document.querySelector('[data-sib=\"0\"]').click()"); await sleep(300);
    assert.equal(await ev("document.querySelectorAll('.diffbox').length - document.querySelectorAll('#cards .diffbox').length"), 0, 'the approved picture has nothing outlined');
  } finally { c.close(); srv.kill(); }
});

test('a fact page he has not seen keeps its place, opens the deck and turns green once passed; a skippable box holds nothing up; a preview saves nothing', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'deck-facts-')), spec = join(tmp, 'fa.json');
  const page = (id, title) => ({ id, page: title, intro: 'Read.', stage: 'understanding' }), base = { words: true, surface: 'S', path: 'P' };
  writeFileSync(spec, JSON.stringify({ title: 'FA', key: 'fa', out: 'fa.html', themes: ['midnight'], grows: true, goal: 'A quicker way in.', parts: [{ name: 'The first piece', state: 'current' }], tag: 'f', stage: 'understanding', steps: [
    page('P-1', 'How it did'), { ...base, id: 'F-1', context: true, headline: 'What was found', calls: [{ id: 'r', call: 'A fact.', why: 'Because.' }] },
    page('P-2', 'Your picture of it'), { ...base, id: 'B-1', headline: 'How do you picture it?', today: 't', problem: 'p', proposal: 'x', answer: 'words', optional: true },
    page('P-3', 'More facts'), { ...base, id: 'F-2', context: true, headline: 'What else', calls: [{ id: 'r', call: 'A fact.', why: 'Because.' }] }] }));
  { const r = spawnSync('python3', [RC, 'preview', spec, '--sizes', '900x700'], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); }
  assert.ok(!existsSync(join(tmp, 'fa.answers.json')), 'the preview answered nothing for him');
  const port = await freePort(), srv = spawn('python3', [RC, 'serve', spec, '--no-build', '--port', String(port), '--timeout', '2'], { stdio: 'ignore' });
  let c;
  try {
    for (let i = 0; i < 60 && !(await fetch(`http://127.0.0.1:${port}/fa.html`).then(r => r.ok, () => false)); i++) await sleep(100);
    c = await cdp(await freePort(), 1280, 800);
    await c.send('Page.navigate', { url: `http://127.0.0.1:${port}/fa.html` });
    for (let i = 0; i < 60 && !(await c.evaluate('!!window.__deckReady').catch(() => false)); i++) await sleep(100);
    const title = () => c.evaluate("document.querySelector('.ptitle').textContent"), green = () => c.evaluate("[...document.querySelectorAll('#steps span')].map(s => s.classList.contains('done'))");
    assert.equal(await title(), 'How it did');
    assert.deepEqual(await green(), [false, false, false]);
    await c.evaluate("document.querySelector('#save').click()"); await sleep(200);
    assert.equal(await title(), 'Your picture of it');
    assert.equal(await c.evaluate("document.querySelector('.qstate').textContent"), 'You can skip this');
    await c.evaluate("document.querySelector('#save').click()"); await sleep(200);
    assert.deepEqual(await green(), [true, true, false]);
    // a picture alone answers the box; taking it away leaves it open again
    await c.evaluate("document.querySelector('#back').click()"); await sleep(200);
    await c.evaluate("(()=>{const b=document.querySelector('.ans-write'),d=new DataTransfer();d.items.add(new File([new Uint8Array([137,80,78,71,13,10,26,10,0,0])],'sketch.png',{type:'image/png'}));b.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))})()"); await sleep(900);
    const saved = () => JSON.parse(readFileSync(join(tmp, 'fa.answers.json'), 'utf8')).answers['B-1'];
    assert.equal(saved().v, 'wrote');
    assert.match(await c.evaluate("document.querySelector('.qstate').textContent"), /^Answered/);
    await c.evaluate("document.querySelector('.attpill .px').click()"); await sleep(500);
    assert.notEqual(saved().v, 'wrote');
    assert.equal(await c.evaluate("document.querySelector('.qstate').textContent"), 'You can skip this');
    assert.deepEqual(c.errors, []);
  } finally { if (c) c.close(); srv.kill(); }
});
