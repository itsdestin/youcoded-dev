#!/usr/bin/env node
// shoot — photograph named screens of the practice app. No clicking: every screen
// opens directly by name (the screen list lives in the app,
// desktop/src/renderer/dev/workbench/screens/). Spec:
// docs/archive/specs/2026-09-24-shoot-and-explore.md.
//
//   shoot settings/*                                  every Settings screen, the default themes
//   shoot settings/sound settings/about --themes all  any names, every theme
//   shoot --tag dialog --width 390                    by tag, at phone width
//   shoot settings/* --before master --after <wt>     side by side, each side from its own checkout
//   shoot settings/about --before-file desktop/src/renderer/components/ui/FoldRow.tsx@HEAD   before = this checkout with that one file from HEAD
//   shoot --list                                      every screen name, with tags
//   shoot --all                                       everything
//   shoot --check [names]                             open every (or each named) screen once (one theme), press Escape once; exit 1 on any failure,
//                                                     75 = no result (overloaded). A full pass is reused on an identical app; --fresh runs it anyway
//
//   shoot settings/about --page                       also save the screen as one still web page (words editable on a deck)
// Options: --worktree <name|branch|path> (default: the checkout this script sits in, else
// the main one) · --themes a,b | all · --width N [--height N] · --contrast · --collect <classes.json> · --out <dir>
//
// A picture only counts when its screen proved it is showing (the <ScreenMark> inside its
// panel is on screen and not covered). Anything else is listed with a reason, never shown.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureBuild, openPool, poolSize, resolveCheckout, runQueue, serve, setShotScale, shotScale } from './engine.mjs';
import { CONTRAST_PROBE } from '../ui-review/cdp-helpers.mjs';
import { inPage, listLayers } from './explore-page.mjs';
import { makeDriver, markOf, openSteps, pointerRestsOnClick, splitForSide, stepText } from './driver.mjs';
import { ensureOfficeEditor } from './office-editor.mjs';
import { MEASURE_PARTS, partsFindings } from './parts-agree.mjs';
import { mergeManifest, readManifest } from './manifest.mjs';
import { parseBeforeFile, prepareBeforeCopy } from './before-file.mjs';
import { allThemes, builtinThemeSlugs, COMMUNITY_THEMES } from './themes.mjs';
import { FREEZE, packRemoteSheets } from './freeze.mjs';
import { markShot } from './shotmark.mjs';
import { HEAVY_PICTURES, NO_RESULT, NO_RESULT_SAY, openGate, overloadGuard, thumbsAlike } from './check-gate.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const WORKSPACE = resolve(HERE, '..', '..');
// Destin, 2026-09-24: the two hardest themes (wallpaper, glass) are the default.
const DEFAULT_THEMES = ['meadow-mist', 'halftone-dimension'];
const CHECK_THEME = 'light';
// Two pictures are "the same" when a 480-px-wide grey copy differs by under 0.01% on average (dim text on dark themes moves little).
// WHY this fine: states that differ by one line of text (OpenRouter's 'key expired' vs
// 'key not accepted') passed as identical at 96 px / 0.1%.
const LOOKALIKE = 0.0001;
const THUMB_W = 480;

// ─── Arguments ───────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const opt = { names: [], tags: [], themes: null, width: 1440, height: null, contrast: false, collect: null, out: null, worktree: null, before: null, after: null, beforeFiles: [], list: false, all: false, check: false, page: false, fresh: false };
for (let i = 0; i < args.length; i++) {
  const a = args[i]; const next = () => { const v = args[++i]; if (v === undefined) die(`${a} needs a value`); return v; };
  if (a === '--tag') opt.tags.push(next());
  else if (a === '--themes') opt.themes = next();
  else if (a === '--width') opt.width = Number(next());
  else if (a === '--height') opt.height = Number(next());
  else if (a === '--contrast') opt.contrast = true;
  else if (a === '--collect') opt.collect = JSON.parse(readFileSync(resolve(next()), 'utf8'));
  else if (a === '--out') opt.out = resolve(next());
  else if (a === '--worktree') opt.worktree = next();
  else if (a === '--before') opt.before = next();
  else if (a === '--after') opt.after = next();
  else if (a === '--before-file') opt.beforeFiles.push(parseBeforeFile(next()));
  else if (a === '--list') opt.list = true;
  else if (a === '--all') opt.all = true;
  else if (a === '--check') opt.check = true;
  else if (a === '--fresh') opt.fresh = true;
  else if (a === '--page') opt.page = true;
  // WHY (phone-page-surface review, 2026-12-14): one theme in each of the app's three layouts (Settings → Appearance →
  // Layout: default = Framed, floating = Floating bars, float = Minimalist); the workbench seeds the user's own choice.
  else if (a === '--layout') opt.layout = next();
  else if (a === '-h' || a === '--help') { console.log(readHelp()); process.exit(0); }
  else if (a.startsWith('--')) die(`unknown option ${a} (see shoot --help)`);
  // WHY (submit-ticket friction, proposal 17): a zsh variable holding several names arrives as
  // ONE argument ("a/b c/d"); no screen name has a space, so say so instead of shooting nothing.
  else if (/\s/.test(a)) die(`"${a}" has a space in it — no screen name does. Several names in one argument? Pass each as its own argument (in zsh: \${=VAR} or an array).`);
  else opt.names.push(a);
}
function die(msg) { console.error(`shoot: ${msg}`); process.exit(2); }
function readHelp() { return spawnSync('sed', ['-n', '2,19p', fileURLToPath(import.meta.url)], { encoding: 'utf8' }).stdout.replace(/^\/\/ ?/gm, ''); }

// WHY 1.5× by default for review pictures (marketplace-detail friction, proposal 1): Destin
// works at 1.5×, and a clipped chip border (M5-3) was invisible in every 1× picture read for
// five rounds. Kept at 1× where boxes are read by a machine rather than a person: --check
// (speed; nothing looks at the pixels), --collect (the design check crops by CSS-pixel boxes)
// and --contrast (its report measures element boxes). SHOOT_SCALE in the environment wins.
setShotScale(process.env.SHOOT_SCALE ? Number(process.env.SHOOT_SCALE) : (opt.check || opt.collect || opt.contrast) ? 1 : 1.5);

// `--themes all` is filled in from the app itself once its first tab is open (themes.mjs).
let themes = opt.check ? [CHECK_THEME] : opt.themes === 'all' ? null : opt.themes ? opt.themes.split(',') : DEFAULT_THEMES;
const width = opt.width; const height = opt.height ?? (width < 640 ? 844 : 900);
const log = (m) => console.error(`[shoot] ${m}`);
// Where this run's Office editor listens (office-editor.mjs) — told to the app as ?officePort=.
let officePort = null;

// This checkout by default: inside a session worktree that is <worktree>/youcoded.
function defaultCheckout() {
  const local = join(WORKSPACE, 'youcoded');
  return existsSync(join(local, 'desktop')) ? local : resolveCheckout('');
}

// ─── One side: build, serve, list, shoot ─────────────────────────────────────
async function side(checkout, outDir, pick, which = null) {
  const dist = await ensureBuild(checkout, log);
  const server = await serve(dist);
  const base = `http://127.0.0.1:${server.port}/index.html`;
  let pool, editor, gate;
  try {
    // One tab reads the screen list from the app itself, so the CLI never keeps a copy.
    const probe = await openPool({ tabs: 1, browsers: 1 });
    let screens;
    try {
      const t = probe.tabs[0];
      await t.prepare({ theme: 'light', width: 1440, height: 900 });
      await t.navigate(`${base}?mode=workbench&child=1&latency=0`);
      screens = await waitFor(t, 'window.__youcodedScreens && window.__youcodedScreens.list()', 20_000);
      // Every theme this app can show: its built-in themes + the practice backend's community ones.
      if (!themes) {
        themes = allThemes(builtinThemeSlugs(checkout), await t.evaluate(COMMUNITY_THEMES, 10_000).catch(() => []));
        log(`--themes all: ${themes.length} themes (${themes.join(', ')})`);
      }
    } finally { probe.close(); }
    if (!screens) return { missingList: true, results: [], server };
    const picked = pick(screens);
    const { take: chosen, skip } = splitForSide(picked, which, opt.beforeFiles.length > 0);
    for (const s of skip) log(`skipped on the ${which} side: ${s.name} (new in the after side)`);
    if (opt.list) return { screens, results: [], server };
    if (!chosen.length) return { screens, results: [], server, empty: !skip.length };
    const jobs = chosen.flatMap((s) => themes.map((theme) => ({ screen: s, theme })));
    // Reuse a full pass on an identical app, or wait for a turn when the job is big (check-gate.mjs).
    gate = await openGate({ kind: opt.check && !opt.names.length ? 'screens' : null, label: `${opt.check ? 'screen check' : 'pictures'}, ${jobs.length}`, heavy: jobs.length > HEAVY_PICTURES, dist, checkout, options: `${width}x${height} ${themes.join(',')}`, fresh: opt.fresh, onAbandon: () => { pool?.close(); } });
    if (gate.reused) return { screens, results: [], server, reused: true };
    // The Office editor, for the screens that show one (office-editor.mjs says why shoot owns it).
    if (chosen.some((s) => s.tags.includes('office'))) {
      try { editor = await ensureOfficeEditor(checkout, log); officePort = editor.port; } catch (e) { die(`the Office screens need the editor: ${e.message}`); }
    }
    const size = poolSize(jobs.length);
    log(`${chosen.length} screen(s) × ${themes.length} theme(s) = ${jobs.length} picture(s), ${size.browsers} browser(s) × ${Math.ceil(size.tabs / size.browsers)} tab(s)`);
    pool = await openPool({ ...size, width, height });
    const t0 = Date.now();
    const guard = overloadGuard(async (tab, job) => { const r = await shootOne(tab, base, job, outDir); gate.progress(); return r; });
    const results = await runQueue(pool, jobs, guard.work);
    log(`pictures taken in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    return { screens, results, server, gate, overloaded: guard.overloaded };
  } finally { pool?.close(); server.close(); editor?.stop(); }
}

// WHY (2026-11-18, load-flaky-tests): the mark probe used to be a bare 5 s evaluate that THREW on a timeout. At load
// 60-150 a busy page needs longer than 5 s to answer a one-line query (office/presentation failed "Runtime.evaluate
// timed out after 5s" while opening in seconds alone). A probe that gets no answer is "not showing yet", not a failure:
// the loops that poll it already have their own deadlines, and a screen that never shows still fails with the reason.
const MARK_PROBE_MS = 20_000;
const markNow = (tab, screen) => tab.evaluate(MARK_CHECK(markOf(screen)), MARK_PROBE_MS).catch((e) => `the page gave no answer: ${e.message}`);

async function waitFor(tab, expr, ms) {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await new Promise((r) => setTimeout(r, 50))) {
    const v = await tab.evaluate(`(() => { try { return ${expr}; } catch { return null; } })()`, 5000).catch(() => null);
    if (v) return v;
  }
  return null;
}

// Waits until `selector` exists inside the Page iframe. The frame is sandboxed (opaque origin), so the outer document cannot
// read it: it is its own Chrome target, reached by auto-attach (same route as ui-review/record.mjs) and read over the browser connection.
async function waitForFrame(tab, selector, ms) {
  let session = null;
  const off = tab.on((m) => { if (m.method === 'Target.attachedToTarget' && m.params.targetInfo.type === 'iframe') session = m.params.sessionId; });
  try {
    await tab.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
    for (const t0 = Date.now(); Date.now() - t0 < ms; await new Promise((r) => setTimeout(r, 100))) {
      if (!session) continue;
      const r = await tab.browser.send('Runtime.evaluate', { expression: `!!document.querySelector(${JSON.stringify(selector)})`, returnByValue: true }, session).catch(() => null);
      if (r?.result?.value === true) return true;
    }
    // WHY say what the frame held (2026-12-17): `#menu-open` failed here now and then in a full --check only, and "never drew" did not
    // tell a list that never opened from a keyboard that never arrived.
    if (session) {
      const r = await tab.browser.send('Runtime.evaluate', { expression: `JSON.stringify({ menu: !!document.querySelector('.yc-menu'), keyboard: document.activeElement?.id || document.activeElement?.tagName, focused: document.hasFocus() })`, returnByValue: true }, session).catch(() => null);
      return r?.result?.value ?? 'no answer from the frame';
    }
    return 'no frame';
  } finally { off(); await tab.send('Target.setAutoAttach', { autoAttach: false, waitForDebuggerOnStart: false, flatten: true }).catch(() => {}); }
}

// WHY (2026-12-17, Chrome 159): a Page's demo menu (`pagesMenu`) takes focus for its frame with a plain `focus()` call inside the frame. Newer Chrome
// DROPS that call for a cross-process frame unless it comes with a user gesture, so focus never reached the frame: the screen's own hold
// (mock-shim.ts, which waits for the outer page to see the frame focused) ran its whole 30 s cap and the --check wait ran another 30 s
// (it only ever passed by luck, then failed in two full checks). A real person's click carries that gesture; the practice page's synthetic
// press does not. So the tool does what the click would: it focuses the menu's control in the frame WITH a gesture, as soon as the frame
// exists, and the hold and the check wait then end on the real signal (the frame holding focus) within a second. Background loop; `stop()` ends it.
function assistFrameFocus(tab, selector) {
  let session = null; let stopped = false;
  const off = tab.on((m) => { if (m.method === 'Target.attachedToTarget' && m.params.targetInfo.type === 'iframe') session = m.params.sessionId; });
  const done = (async () => {
    await tab.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }).catch(() => {});
    for (const t0 = Date.now(); !stopped && Date.now() - t0 < 60_000; await new Promise((r) => setTimeout(r, 100))) {
      if (!session) continue;
      if (await tab.evaluate(`document.activeElement?.tagName === 'IFRAME'`, 5000).catch(() => false)) return;
      await tab.browser.send('Runtime.evaluate', { expression: `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (e) e.focus(); })()`, userGesture: true }, session).catch(() => {});
    }
  })();
  return { stop: async () => { stopped = true; await done.catch(() => {}); off(); await tab.send('Target.setAutoAttach', { autoAttach: false, waitForDebuggerOnStart: false, flatten: true }).catch(() => {}); } };
}

// Is the screen's mark on screen? Its surface is the nearest dialog / layer / drawer around it.
// Returns the panel's box when it is, or the reason it is not.
// A screen can be mounted more than once (one chat per session), so every copy of the mark
// is tried: the first one that is showing wins, otherwise the first copy's reason is returned.
const MARK_CHECK = (name) => `(() => {
  const marks = [...document.querySelectorAll('[data-screen="${name.replace(/"/g, '')}"]')];
  if (!marks.length) return 'its mark is not on the page';
  const check = (m) => {
  // The mark's own section first: a screen inside a scrolling panel (an editor under a
  // list) is scrolled to, and must itself have size — the panel around it is not enough.
  const own = m.parentElement;
  if (own) { own.scrollIntoView({ block: 'nearest' }); const o = own.getBoundingClientRect(); if (o.width < 2 || o.height < 2) return 'its own section has no size'; }
  const s = m.closest('[role=dialog], .layer-surface, .settings-drawer') || m.parentElement;
  const r = s.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return 'its panel has no size';
  if (r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight) return 'its panel is off screen';
  for (let e = s; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return 'its panel is hidden'; }
  const x = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 2), y = Math.min(Math.max(r.top + Math.min(r.height / 2, 60), 1), innerHeight - 2);
  const hit = document.elementFromPoint(x, y);
  if (!hit || !s.contains(hit)) return 'its panel is covered by ' + (hit ? hit.tagName.toLowerCase() + (hit.getAttribute('aria-label') ? ' "' + hit.getAttribute('aria-label') + '"' : '') : 'nothing');
  // The panel's box, clipped to the window: review decks draw their highlight from it.
  const x0 = Math.max(0, r.left), y0 = Math.max(0, r.top);
  return { panel: { x: Math.round(x0), y: Math.round(y0), w: Math.round(Math.min(innerWidth, r.right) - x0), h: Math.round(Math.min(innerHeight, r.bottom) - y0) } };
  };
  const results = marks.map(check);
  return results.find((x) => x && x.panel) || results[0];
})()`;

const COLLECT = (classes) => `(() => {
  const want = new Set(${JSON.stringify(classes)}); const els = [];
  for (const el of document.querySelectorAll('[class]')) {
    const cl = el.classList; if (!cl || !cl.length || els.length >= 2000) continue;
    if (![...cl].some((c) => want.has(c))) continue;
    const b = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (b.width < 1 || b.height < 1 || b.bottom <= 0 || b.right <= 0 || b.top >= innerHeight || b.left >= innerWidth || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    els.push({ c: el.getAttribute('class'), r: { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) } });
  }
  return els;
})()`;

const THUMB = (b64) => `(async () => { const img = new Image(); img.src = 'data:image/png;base64,${b64}'; await img.decode();
  const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, img.width, img.height).data; const out = new Array(d.length / 4);
  for (let i = 0; i < d.length; i += 4) out[i / 4] = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0; return out; })()`;

async function shootOne(tab, base, { screen, theme }, outDir) {
  const t0 = Date.now();
  const r = { name: screen.name, theme, ok: false, reason: '', file: null, ms: 0, errors: [], scale: shotScale() };
  let frameFocus = null;
  try {
    // An entry may carry its own window (a phone screen); --width/--height apply otherwise.
    const w = screen.viewport?.width ?? width, h = screen.viewport?.height ?? height;
    await tab.prepare({ theme, width: w, height: h });
    const q = new URLSearchParams({ mode: 'workbench', child: '1', latency: '0', scenario: screen.scenario ?? 'default', ...(officePort ? { officePort: String(officePort) } : {}), ...(screen.params ?? {}) });
    // WHY: use the renderer's explicit workbench theme route as well as the storage mirror;
    // a capture must not be labelled Dark/Halftone while actually showing Light.
    q.set('theme', theme);
    if (opt.layout) q.set('layout', opt.layout);
    // WHY (2026-11-10, card #146): a desktop window now remembers its chat in sessionStorage so a reload reopens it.
    // This tab is reused for every screen, so the chat the PREVIOUS screen left selected would be restored on the next
    // one, and that screen's opener would find its own chat (or project) not showing. A person opening a screen gets
    // a fresh window, so each picture starts with this tab's per-window storage empty. (Cleared on the old page,
    // same origin, before navigating; about:blank on the first screen throws, hence the catch.)
    await tab.evaluate('try{sessionStorage.clear()}catch(e){}').catch(() => {});
    await tab.navigate(`${base}?${q}`);
    if (!(await waitFor(tab, "window.__youcodedScreens && document.body.innerText.trim().length > 20", 20_000))) throw new Error('the app did not start within 20 s');
    await tab.still(3000);
    // Up to 3 presses of "open": a screen whose content arrives late (the first conversation
    // in a list that is still loading) has nothing to open on the first press. Openers are
    // idempotent, so a second press on an open screen changes nothing.
    // pagesMenu=kind opens the kit page's Meal list (mock-shim.ts / kit-pieces-page.ts): its control is #k-meal
    frameFocus = screen.params?.pagesMenu === 'kind' ? assistFrameFocus(tab, '#k-meal') : null;
    let why = '';
    for (let attempt = 0; attempt < 3 && !why?.panel; attempt++) {
      const opened = await tab.evaluate(`window.__youcodedScreens.open(${JSON.stringify(screen.name)})`, 20_000);
      if (!opened?.ok) throw new Error(opened?.reason ?? 'open failed');
      for (const t1 = Date.now(); Date.now() - t1 < 2500;) {
        // WHY hand the frame focus (2026-12-16): Chrome 159 drops a focus() an embedded page makes for itself before anyone has
        // clicked in it, so the demo menu's own retries ran their whole 30 s on every run and --check failed. A person's click does this.
        if (screen.params?.pagesMenu) await tab.evaluate(`document.querySelector('iframe')?.focus()`, 5000).catch(() => {});
        await tab.still(1500);
        why = await markNow(tab, screen);   // a #state is marked as its plain screen, unless it names its own `mark`
        if (why?.panel) break;
      }
    }
    // WHY keep looking, without opening again, up to 20 s from the first open (2026-10-12):
    // the Office screens mark themselves only once the editor has drawn the file, and under a
    // full `--check` at load ~20-60 the ~8 s the three presses above allow ran out — six
    // Office screens failed "not showing" in verify and all opened in under 5 s alone. A
    // screen that is truly missing still fails, just later; one that shows is unaffected.
    for (const t2 = Date.now(); !why?.panel && Date.now() - t2 < 12_000;) {
      await tab.still(1500);
      why = await markNow(tab, screen);
    }
    if (!why?.panel) throw new Error(`not showing: ${why}`);
    // "Open this first" (screen list `open`): clicks replayed like a journey once the screen
    // shows — a menu opened, a card unfolded — then the mark is checked again, so a step that
    // closed or covered the screen fails here rather than photographing the wrong thing.
    const steps = openSteps(screen.open);
    if (steps.length) {
      const driver = makeDriver(tab, { width: w, height: h });
      for (const s of steps) {
        try { await driver.perform(s); } catch (e) { throw new Error(`open step ${stepText(s)} failed: ${e.message}`); }
      }
      // The pointer would rest on the last thing clicked and paint its hover look into the
      // picture (submit-ticket friction, proposal 14) — move it off the page. A `hover` step
      // ending the list is kept: that hover is what the picture is for.
      if (pointerRestsOnClick(steps)) { await driver.pointerAway(); await tab.still(1000); }
      why = await markNow(tab, screen);
      if (!why?.panel) throw new Error(`not showing after its open steps: ${why}`);
    }
    // `waitMs` (screen list): a state that changes by itself is photographed LATER, on purpose —
    // e.g. proving a failed-install notice is still there after its old 6-second timer. The mark
    // is checked and the panel measured AFTER the wait (submit-ticket friction, proposal 16): the
    // manifest held the pre-wait spinner's box, and the deck boxed the wrong size.
    if (screen.waitMs) {
      await new Promise((res) => setTimeout(res, screen.waitMs));
      await tab.still(1500);
      why = await markNow(tab, screen);
      if (!why?.panel) throw new Error(`not showing after its ${screen.waitMs} ms wait: ${why}`);
    }
    // WHY (frameReady): the mark above is the app's; a Page's own content is drawn by its iframe a moment later (under load, a
    // long moment). Wait on the thing itself — the selector appearing inside the frame — never a fixed sleep. Refuse, not skip.
    if (screen.frameReady) {
      const drawn = await waitForFrame(tab, screen.frameReady, 30_000);
      if (drawn !== true) throw new Error(`the page frame never drew ${screen.frameReady} within 30 s, so the picture would show an unfinished page (frame: ${drawn})`);
    }
    r.panel = why.panel;
    // WHY wait on the theme's font (2026-10-02): a before/after of an UNCHANGED screen came
    // back with the theme's font on one side and the fallback on the other, at random. A
    // theme font (meadow-mist's Nunito) is a Google Fonts stylesheet fetched over the network,
    // and its family list falls back to a monospace font, so a shot taken before it lands
    // shows a different typeface. `document.fonts.status` alone is not enough: before the
    // stylesheet arrives no font is pending, so it already reads 'loaded'.
    await waitFor(tab, `(() => {
      const l = document.getElementById('theme-google-font');
      if (l && !l.sheet) return false;
      const fam = getComputedStyle(document.documentElement).getPropertyValue('--font-sans').split(',')[0].trim();
      if (fam) document.fonts.load('16px ' + fam);
      return document.fonts.status === 'loaded' && (!fam || document.fonts.check('16px ' + fam));
    })()`, 10_000);
    await tab.still(500);
    const png = await tab.png();
    const dir = join(outDir, ...screen.name.split('/')); mkdirSync(dir, { recursive: true });
    r.file = join(dir, `${theme}.png`);
    // WHY the label (shotmark.mjs): a deck accepts a design picture only when it proves it is the real app.
    writeFileSync(r.file, markShot(png, { by: 'shoot', screen: screen.name, theme }));
    // --page: the same screen as one still web page beside its picture, for a deck's
    // edit-the-words-in-place step (freeze.mjs says why). A failure here is reported on the
    // record and does not cost the picture.
    if (opt.page) {
      try {
        // Where the screen's own panel sits (the popup, the menu) rides in the file, so the
        // deck can open zoomed on it instead of showing a small popup in a large window.
        const box = r.panel ? ` data-frozen-panel="${[r.panel.x, r.panel.y, r.panel.w, r.panel.h].map(Math.round).join(',')}"` : '';
        r.page = join(dir, `${theme}.html`);
        // WHY packRemoteSheets: the page may not download a theme's Google font itself (freeze.mjs says why); it is fetched here.
        const packed = await packRemoteSheets(await tab.evaluate(FREEZE, 60_000));
        if (packed.missed.length) r.pageNote = 'left out (could not fetch): ' + packed.missed.join(', ');
        writeFileSync(r.page, packed.html.replace(' data-frozen="', `${box} data-frozen="`));
      }
      catch (e) { r.page = null; r.pageError = String(e.message || e); }
    }
    const small = await tab.png({ clip: { x: 0, y: 0, width: w, height: h, scale: THUMB_W / w } });
    r.thumb = await tab.evaluate(THUMB(small.toString('base64')), 10_000).catch(() => null);
    if (opt.contrast) r.contrastFails = JSON.parse(await tab.evaluate(CONTRAST_PROBE, 15_000));
    // Parts agree (parts-agree.mjs): marked chip and button rows — one height, room inside a clip.
    r.parts = partsFindings((await tab.evaluate(MEASURE_PARTS, 10_000).catch(() => null)) ?? []);
    // --collect <classes.json>: every visible element carrying one of those classes, with its
    // full class list and box — the design check (scripts/ui-review/design-check/) matches a
    // lint warning to its element by the whole class combination on the warned source line.
    if (opt.collect) r.collectedEls = await tab.evaluate(COLLECT(opt.collect), 15_000).catch(() => null);
    // --check also presses Escape once: exactly the top layer must close — not nothing, not
    // the panel under it, not two at once. WHY (2026-09-26): ten dialogs got this wrong
    // before the shell took it over, and nothing noticed until a sweep like this one.
    if (opt.check) {
      // Tooltips and live status strips are not layers Escape closes. WHY status too (2026-10-05):
      // the Marketplace footer strip ("Couldn't install …", role=status) reports the same failure
      // the detail page shows, and closing the page puts that failure away (marketplace-context),
      // so the strip rightly goes with it — that is the page closing, not a second layer.
      const layersNow = async () => (await tab.evaluate(inPage(listLayers), 10_000)).layers.filter((l) => l.kind !== 'tooltip' && l.kind !== 'status');
      const label = (ls) => ls.map((l) => `${l.kind} "${l.name}"`);
      // WHY wait (2026-10-21): a Page's demo menu (`pagesMenu`) opens on the frame's own `load`, after the screen's
      // mark shows; on a busy machine Escape landed first and closed the panel instead of the menu.
      // WHY a harmless key and not the page's word that its list is open (2026-12-21, reproduced 3/3): a focus handed over just as that word
      // was on its way left the page believing it held the keyboard while keys went to the app, and Escape closed the whole page. So F13 is
      // pressed until the page answers two in a row with its list open (fixtures/kit-pieces-page.ts); Escape then takes the same road. WHY
      // blur then focus when it stays silent: a focus given before Chrome attached the frame's own process is lost, and a plain second
      // focus() does nothing. A menu that never opens is reported as that, never as a wrong Escape.
      if (screen.params?.pagesMenu) {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        await tab.evaluate(`void addEventListener('message', (e) => { if (e.data?.demoMenuHeard) window.__demoMenuHeard = (window.__demoMenuHeard ?? 0) + 1; if (e.data?.demoMenuOpen && !e.data.answersKeys) window.__demoMenuOld = true; })`);
        let inARow = 0, silent = 0;
        for (const until = Date.now() + 30_000; inARow < 2 && Date.now() < until;) {
          await tab.evaluate('void (window.__demoMenuHeard = 0)');
          for (const type of ['rawKeyDown', 'keyUp']) await tab.send('Input.dispatchKeyEvent', { type, key: 'F13', code: 'F13', windowsVirtualKeyCode: 124 });
          await wait(150);
          if (await tab.evaluate('window.__demoMenuHeard > 0')) { inARow++; silent = 0; continue; }
          // An app checkout from before this answers no key; its word that the list is open has to do, as it did then.
          if (await tab.evaluate('!!window.__demoMenuOld')) { inARow = 2; break; }
          inARow = 0;
          if (++silent % 6 === 0) { await tab.evaluate(`(() => { const f = document.querySelector('iframe'); f?.blur(); f?.focus(); })()`); await wait(300); }
        }
        if (inARow < 2) throw new Error(`the page's demo menu (pagesMenu=${screen.params.pagesMenu}) never opened with the keyboard in it within 30 s, so the Escape check could not run`);
      }
      const beforeLs = await layersNow();
      const before = label(beforeLs);
      if (before.length) {
        await tab.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        await tab.still(2000);
        const afterLs = await layersNow();
        const after = label(afterLs);
        // Same layers by IDENTITY (explore-page.mjs `uid`), not by name: a layer still loading
        // may rename itself during the 2 s wait without being a different layer.
        // `escapeStepsBack` (small-fixes-1): a step INSIDE a popup that owns Escape and its own ✕ —
        // the add-a-backup wizard inside Backup & sync — goes back to the popup's main view, so
        // every layer stays open. Checked as exactly that, not skipped.
        if (screen.escapeStepsBack) {
          const kept = afterLs.length === beforeLs.length && afterLs.every((l, i) => l.uid === beforeLs[i].uid);
          if (!kept) throw new Error(`Escape should step back inside ${before[0]} and leave every layer open (${screen.escapeStepsBack}); open before: ${before.join(' › ')} — after: ${after.join(' › ') || 'nothing'}`);
        } else {
          const same = afterLs.length === beforeLs.length - 1 && afterLs.every((l, i) => l.uid === beforeLs[i + 1].uid);
          if (!same) throw new Error(`Escape should close ${before[0]} only; open before: ${before.join(' › ')} — after: ${after.join(' › ') || 'nothing'}`);
        }
      }
    }
    r.ok = true;
  } catch (e) { r.reason = e.message; }
  await frameFocus?.stop(); // the helper's frame listener must not outlive this screen on a reused tab
  r.errors = tab.takeErrors(); r.ms = Date.now() - t0;
  console.error(`${r.ok ? 'ok  ' : 'FAIL'} ${screen.name} · ${theme} (${(r.ms / 1000).toFixed(1)}s)${r.ok ? '' : ' — ' + r.reason}`);
  return r;
}

// ─── Picking screens ─────────────────────────────────────────────────────────
function picker(screens) {
  if (opt.all || (opt.check && !opt.names.length)) return screens; // names narrow --check: it used to ignore them and open all 775
  const unknown = [];
  const byName = opt.names.flatMap((n) => {
    const hit = n.endsWith('/*') ? screens.filter((s) => s.name === n.slice(0, -2) || s.name.startsWith(n.slice(0, -1))) : n.includes('*') ? screens.filter((s) => new RegExp('^' + n.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$').test(s.name)) : screens.filter((s) => s.name === n);
    if (!hit.length) unknown.push(n);
    return hit;
  });
  if (unknown.length) die(`no screen named ${unknown.join(', ')} — shoot --list shows every name`);
  const byTag = opt.tags.length ? screens.filter((s) => opt.tags.every((t) => s.tags.includes(t))) : [];
  const seen = new Set();
  return [...byName, ...byTag].filter((s) => !seen.has(s.name) && seen.add(s.name));
}

// ─── Reports ─────────────────────────────────────────────────────────────────
// WHY a second, full-size look before calling two screens alike (marketplace-detail friction,
// proposal 11): the 480px thumbnails cannot see a 40px button change — four real like-button
// designs came back "LOOK-ALIKE" and needed a `sameAs` that described two different screens as
// the same. Only a pair the thumbnails already call alike is compared again, pixel for pixel at
// full size (2% grey tolerance for anti-aliasing): more than LOOKALIKE_PIXELS different pixels
// means they differ. Without ImageMagick the thumbnail verdict stands.
const LOOKALIKE_PIXELS = 50;
function fullSizeAlike(a, b) {
  // Pixels whose grey difference is over 2% (`compare -metric AE` reports in colour units on
  // ImageMagick 7, not pixels, so the count is taken directly).
  const r = spawnSync('magick', [a, b, '-compose', 'difference', '-composite', '-colorspace', 'gray', '-threshold', '2%', '-format', '%[fx:round(mean*w*h)]', 'info:'], { encoding: 'utf8' });
  if (r.error || r.status !== 0) return true;
  const n = Number(String(r.stdout).trim());
  return !(n > LOOKALIKE_PIXELS);
}

function lookalikes(results, screens) {
  const same = new Map(screens.filter((s) => s.sameAs).map((s) => [s.name, s.sameAs.name]));
  // WHY follow the chain to its end (2026-11-11, chat-engine batch): a screen can name only ONE
  // sameAs. `dev/toast#none` names `chat#queue-idle-after`, which names `chat`, so all three are
  // one picture on purpose; comparing direct partners only flagged `chat = dev/toast#none` in
  // some runs and turned verify.sh red on a branch that had not touched any of them.
  const root = (n) => { const seen = new Set(); while (same.has(n) && !seen.has(n)) { seen.add(n); n = same.get(n); } return n; };
  const expected = (a, b) => same.get(a) === b || same.get(b) === a || root(a) === root(b);
  const out = [];
  for (const theme of themes) {
    const got = results.filter((r) => r.ok && r.theme === theme && r.thumb);
    for (let i = 0; i < got.length; i++) for (let j = i + 1; j < got.length; j++) {
      const a = got[i].thumb, b = got[j].thumb; if (a.length !== b.length) continue;
      if (thumbsAlike(a, b, LOOKALIKE) && !expected(got[i].name, got[j].name) && fullSizeAlike(got[i].file, got[j].file)) out.push(`${got[i].name} = ${got[j].name} (${theme})`);
    }
  }
  return out;
}

function sheet(results, outDir) {
  if (spawnSync('magick', ['-version']).status !== 0) return [];
  const made = [];
  for (const theme of themes) {
    const ok = results.filter((r) => r.ok && r.theme === theme);
    if (ok.length < 2) continue;
    const file = join(outDir, `sheet-${theme}.jpg`);
    const argv = ['montage', ...ok.flatMap((r) => ['-label', r.name, r.file]), '-tile', '4x', '-geometry', '480x300+8+8', '-pointsize', '14', '-background', '#222', '-fill', '#eee', '-quality', '85', file];
    if (spawnSync('magick', argv).status === 0) made.push(file);
  }
  return made;
}

function summarize(label, { results, screens }, outDir) {
  const ok = results.filter((r) => r.ok); const bad = results.filter((r) => !r.ok);
  const ms = results.map((r) => r.ms).sort((a, b) => a - b);
  console.log(`${label}${ok.length}/${results.length} pictures${ms.length ? ` · median ${(ms[ms.length >> 1] / 1000).toFixed(1)}s each` : ''}`);
  for (const r of bad) console.log(`  NOT TAKEN  ${r.name} · ${r.theme} — ${r.reason}`);
  const same = lookalikes(results, screens);
  for (const s of same) console.log(`  LOOK-ALIKE ${s} — different screens, same picture. If that is expected, add sameAs to the screen list.`);
  // A part that disagrees fails --check like a screen that did not open: it is a defect a
  // person would see, found before anyone looks (parts-agree.mjs says which rows are read).
  const parts = ok.flatMap((r) => (r.parts ?? []).map((p) => `${r.name} · ${r.theme} — ${p}`));
  for (const p of parts) console.log(`  PARTS      ${p}`);
  const errs = ok.filter((r) => r.errors.length);
  for (const r of errs) console.log(`  PAGE ERROR ${r.name} · ${r.theme} — ${r.errors[0].split('\n')[0].slice(0, 160)}`);
  // A re-shoot into an existing run folder keeps that folder's other pictures in the manifest
  // (manifest.mjs says why: a partial re-shoot used to drop them from the deck, silently).
  const mf = join(outDir, 'manifest.json');
  const { records, kept } = mergeManifest(readManifest(mf), results.map(({ thumb, ...r }) => r));
  writeFileSync(mf, JSON.stringify(records, null, 2));
  if (kept) console.log(`  kept ${kept} earlier picture(s) of this folder in its manifest (re-shot ones replaced)`);
  // --contrast: the painted-pixel report beside the pictures (text too faint on its own
  // background, per theme). Same report the old sweep wrote; it reads this manifest.
  if (opt.contrast) {
    const rep = spawnSync(process.execPath, [join(WORKSPACE, 'scripts', 'ui-review', 'contrast-report.mjs'), outDir], { encoding: 'utf8' });
    writeFileSync(join(outDir, 'contrast.md'), rep.stdout || rep.stderr);
    log(`contrast report: ${join(outDir, 'contrast.md')}`);
  }
  return { bad: bad.length, same: same.length, parts: parts.length };
}

// ─── Before / after ─────────────────────────────────────────────────────────
function compare(before, after, outDir) {
  if (spawnSync('magick', ['-version']).status !== 0) { console.log('  (install ImageMagick for side-by-side pictures)'); return; }
  const dir = join(outDir, 'compare'); mkdirSync(dir, { recursive: true });
  const key = (r) => `${r.name}|${r.theme}`;
  const B = new Map(before.results.map((r) => [key(r), r])); const A = new Map(after.results.map((r) => [key(r), r]));
  const placeholder = (text) => ['-size', `${Math.round(width * shotScale())}x${Math.round(height * shotScale())}`, 'xc:#333', '-gravity', 'center', '-fill', '#ddd', '-pointsize', '36', '-annotate', '0', text];
  for (const k of new Set([...B.keys(), ...A.keys()])) {
    const [name, theme] = k.split('|'); const b = B.get(k); const a = A.get(k);
    const leftSrc = b?.ok ? [b.file] : placeholder(b ? `Before: not taken\n${b.reason.slice(0, 60)}` : 'Not on the before side');
    const rightSrc = a?.ok ? [a.file] : placeholder(a ? `After: not taken\n${a.reason.slice(0, 60)}` : 'Not on the after side');
    const file = join(dir, `${name.replace(/\//g, '__')}--${theme}.png`);
    spawnSync('magick', ['(', ...leftSrc, '-gravity', 'north', '-splice', '0x40', '-pointsize', '24', '-annotate', '+0+8', 'BEFORE', ')', '(', ...rightSrc, '-gravity', 'north', '-splice', '0x40', '-pointsize', '24', '-annotate', '+0+8', 'AFTER', ')', '+append', file]);
  }
  console.log(`  side by side: ${dir}`);
}

// ─── Main ───────────────────────────────────────────────────────────────────
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const outDir = opt.out ?? join(WORKSPACE, 'scratch', 'shoot', stamp);
if (!opt.list && !opt.all && !opt.check && !opt.names.length && !opt.tags.length) die('name some screens (shoot --list), or pass --all / --check');

const t0 = Date.now();
// --before-file <path>@<ref> (repeatable): the before side is the after checkout (default:
// this one) with only those files from <ref> — before-file.mjs says why.
if (opt.beforeFiles.length) {
  if (opt.before) die('--before-file makes its own before side; leave out --before');
  const afterCheckout = opt.after ? resolveCheckout(opt.after) : defaultCheckout();
  try { opt.before = prepareBeforeCopy(afterCheckout, opt.beforeFiles, join(WORKSPACE, 'scratch', 'shoot-before-file')); } catch (e) { die(e.message); }
  opt.after = afterCheckout;
  log(`before = ${afterCheckout} with ${opt.beforeFiles.map((f) => `${f.path}@${f.ref}`).join(', ')} (copy at ${opt.before})`);
}
if (opt.before || opt.after) {
  if (!opt.before || !opt.after) die('--before and --after go together');
  const results = {};
  for (const which of ['before', 'after']) {
    const checkout = resolveCheckout(opt[which]);
    const out = join(outDir, which); mkdirSync(out, { recursive: true });
    const r = await side(checkout, out, picker, which);
    if (r.missingList) die(`the ${which} side (${checkout}) has no screen list yet — until phase 1 of shoot is merged there, compare with scripts/ui-review/record-pair.sh / montage-ab.sh`);
    if (r.empty) die(`nothing matched on the ${which} side — no pictures taken`);
    results[which] = r;
    r.gate?.finish({ ok: r.results.every((x) => x.ok), overloaded: r.overloaded, count: `${r.results.length} pictures` });
    if (r.overloaded) { console.log(NO_RESULT_SAY); process.exit(NO_RESULT); }
  }
  summarize('before: ', results.before, join(outDir, 'before'));
  summarize('after:  ', results.after, join(outDir, 'after'));
  compare(results.before, results.after, outDir);
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s → ${outDir}`);
  process.exit(0);
}

const checkout = opt.worktree ? resolveCheckout(opt.worktree) : defaultCheckout();
if (!opt.list) mkdirSync(outDir, { recursive: true });
const r = await side(checkout, outDir, picker);
if (r.missingList) die(`${checkout} has no screen list (it predates shoot phase 1)`);
if (opt.list) {
  for (const s of r.screens) console.log(`${s.name.padEnd(40)} ${s.tags.join(', ')}${s.scenario && s.scenario !== 'default' ? `  [scenario ${s.scenario}]` : ''}`);
  process.exit(0);
}
if (r.empty) die('nothing matched');
if (r.reused) process.exit(0);
const { bad, same, parts } = summarize('', r, outDir);
if (!opt.check) for (const f of sheet(r.results, outDir)) console.log(`  contact sheet: ${f}`);
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s → ${outDir}`);
const failed = bad > 0 || same > 0 || parts > 0;
r.gate?.finish({ ok: !failed, overloaded: r.overloaded, count: `${r.results.length} screens` });
if (r.overloaded) { console.log(NO_RESULT_SAY); process.exit(NO_RESULT); }
process.exit(opt.check && failed ? 1 : 0);
