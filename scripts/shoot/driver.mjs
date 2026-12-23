// Driving one tab of the app like a person: real mouse, keys and drags, controls found by
// what a person sees (role + label), and "expect" checks on the result. Shared by `explore`
// (one step at a time) and `journeys.mjs` (saved journeys, many at once), so a step means
// exactly the same thing in both.
import { hits, inPage, layoutSignature, listControls, listLayers, locate } from './explore-page.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// How long an `expect` waits. WHY it is a quiet time, not a fixed 10 s (2026-09-30 one-core
// R3-4): a scripted reply streams word by word on real timers, and on a busy machine the
// words arrive slowly while still arriving. permission-approve failed under load with the
// reply half-typed on screen ("Now the" / "invites.") when a flat 10 s ran out. So the
// clock only counts time in which the page's text stood still — a page still changing is
// still working. A check on a page that has really stopped fails after EXPECT_MS as before;
// EXPECT_CAP_MS keeps a page that changes forever (a ticking clock) from waiting for ever.
const EXPECT_MS = 10_000;
const EXPECT_CAP_MS = 90_000;

/** The practice app's address for a start block ({ scenario, latency, params }). */
export function appUrl(base, start) {
  const q = new URLSearchParams({ mode: 'workbench', child: '1', latency: String(start.latency ?? 0), scenario: start.scenario ?? 'default' });
  for (const [k, v] of new URLSearchParams(start.params ?? '')) q.set(k, v);
  return `${base}?${q}`;
}

/** Loads the practice app in `tab` as `start` describes, ready for the first step.
 *  `reducedEffects` turns on the app's Reduce visual effects setting first (see journeys.mjs). */
export async function openApp(tab, base, start, { reducedEffects = false } = {}) {
  await tab.prepare({ theme: start.theme ?? 'meadow-mist', width: start.width ?? 1440, height: start.height ?? 900, reducedEffects });
  await tab.navigate(appUrl(base, start));
  for (const t0 = Date.now(); ; await sleep(50)) {
    if (await tab.evaluate('!!window.__youcodedScreens && document.body.innerText.trim().length > 20', 5000).catch(() => false)) break;
    if (Date.now() - t0 > 20_000) throw new Error('the app did not start within 20 s');
  }
  await tab.still(3000);
  if (start.screen) await openScreen(tab, start.screen);
}

export async function openScreen(tab, name) {
  const r = await tab.evaluate(`window.__youcodedScreens ? window.__youcodedScreens.open(${JSON.stringify(name)}) : { ok: false, reason: 'named screens exist only in the practice app, not the dev window' }`, 20_000);
  if (!r?.ok) throw new Error(`could not open ${name}: ${r?.reason ?? 'no answer'}`);
  await tab.still(3000);
}

/** A screen entry's `open` steps (the screen list's "open this first"), as driver steps.
 *  A plain string is a click on the button a person sees with that label — `'Your status:
 *  Online'` — because that is nearly every case; anything else is written as a journey step
 *  (`{ do: 'click', target: { role, label } }`, `{ do: 'key', key: 'ArrowDown' }`).
 *  WHY (games-social friction, proposal 9): every OPENED state (a menu, a popup, a folded card
 *  opened) needed its own workbench switch in the app's production code (`?statusMenu=1`) —
 *  code that exists only so a picture can be taken. A click replayed before the picture needs
 *  none, and it opens the state the way a person does. */
export function openSteps(open) {
  if (open == null) return [];
  if (!Array.isArray(open)) throw new Error('"open" is a list of steps (a button label, or a journey step)');
  return open.map((s, i) => {
    if (typeof s === 'string') {
      if (!s.trim()) throw new Error(`open step ${i + 1} is an empty label`);
      // `'Recent logs…'` (ending in "…") = the button whose name STARTS with that.
      if (s.endsWith('…') && s.length > 1) return { do: 'click', target: { role: 'button', labelStarts: s.slice(0, -1), nth: 1 } };
      return { do: 'click', target: { role: 'button', label: s, nth: 1 } };
    }
    if (!s || typeof s !== 'object' || typeof s.do !== 'string') throw new Error(`open step ${i + 1} needs "do" (or is a button label)`);
    if (s.do === 'expect') throw new Error(`open step ${i + 1}: "expect" belongs in a journey — an open step only gets the screen ready`);
    return s;
  });
}

export const describe = (t) => `${t.role} ${t.labelStarts !== undefined ? `"${t.labelStarts}…"` : `"${t.label}"`}${t.nth > 1 ? ` (#${t.nth})` : ''}`;

/** Does control `c` (from listControls) match a step's target? `label` is the whole accessible
 *  name; `labelStarts` its beginning. WHY the prefix (submit-ticket friction, proposal 15): a
 *  row's name is its title AND its hint, so giving a fold header a hint renamed it ("Optional AI
 *  help Your assistant can…") and broke every test and open step that clicked it by name. */
export function labelMatches(c, t) {
  if (c.role !== t.role) return false;
  // `spoken` (explore-page.mjs): the name without aria-hidden text — the browser's own name.
  const names = [c.label, c.spoken].filter((n) => typeof n === 'string');
  return t.labelStarts !== undefined ? names.some((n) => n.startsWith(t.labelStarts)) : names.includes(t.label);
}

/** The screen mark a screen entry is checked by: its own `mark` when it names one, else its
 *  plain name (a `#state` is marked as its plain screen). WHY `mark` (submit-ticket friction,
 *  proposal 18): a dialog that hands over to another (the ticket → Contribute) ends on the
 *  OTHER dialog's mark, which the state could only be photographed under by borrowing a prop. */
export function markOf(screen) {
  return screen.mark || screen.name.split('#')[0];
}

/** The screens one side of a before/after takes, and the ones it skips. Only a `--before-file` copy
 *  (new screen list, one old file) can list a state its code cannot open, marked `newIn: 'after'`.
 *  A `--before` checkout lists its own screens, so a mark left from an earlier feature is ignored. */
export function splitForSide(screens, side, beforeIsFileCopy = false) {
  if (side !== 'before' || !beforeIsFileCopy) return { take: screens, skip: [] };
  return { take: screens.filter((s) => s.newIn !== 'after'), skip: screens.filter((s) => s.newIn === 'after') };
}

const POINTER_STEPS = new Set(['click', 'double-click', 'right-click', 'hover', 'drag', 'scroll', 'type']);
/** After these open steps, is the pointer resting on something it did not mean to hover?
 *  True when the last step that moved the pointer was anything but a `hover`. WHY (proposal 14):
 *  the clicked fold header kept its hover tint in the picture, which read as a selected row. */
export function pointerRestsOnClick(steps) {
  const last = [...steps].reverse().find((s) => POINTER_STEPS.has(s.do) && (s.do !== 'type' || s.target));
  return !!last && last.do !== 'hover';
}

/** One step, in words — for step lines and failure reports. */
export function stepText(s) {
  if (s.do === 'wait-scroll-idle') return `wait for ${s.area} scrolling to settle`;
  if (s.do === 'check') return `check ${s.file ?? 'a script'}`;
  if (s.do === 'expect') return `expect${s.not ? ' NOT' : ''} ${s.control ? describe(s.control) : s.screen ? `screen ${s.screen}` : `"${s.text}"`}`;
  if (s.target) return `${s.do}${s.dir ? ` ${s.dir}${s.times > 1 ? ` ×${s.times}` : ''} over` : ''} ${describe(s.target)}${s.to ? ` to ${describe(s.to)}` : ''}${s.text ? ` "${s.text}"` : ''}`;
  return `${s.do} ${s.key ?? (s.text !== undefined ? `"${s.text}"` : null) ?? s.screen ?? `${s.dir}${s.times > 1 ? ` ×${s.times}` : ''}`}`;
}

// The readiness observer is intentionally self-contained because CDP evaluates it in-page.
// Stability is scoped to the visible chat scroller and resets on its scroll or geometry changes.
function waitForChatScrollStability({ quietMs = 500, timeoutMs = 8_000 } = {}) {
  return new Promise((resolve, reject) => {
    let target; let resize; let mutations; let quietTimer; let deadlineTimer; let finished = false; let previous;
    const cleanup = () => {
      clearTimeout(quietTimer); clearTimeout(deadlineTimer);
      if (target) target.removeEventListener('scroll', changed);
      resize?.disconnect(); mutations?.disconnect();
    };
    const finish = (error) => { if (finished) return; finished = true; cleanup(); error ? reject(error) : resolve(); };
    const visible = () => {
      if (!target.isConnected) return false;
      const r = target.getBoundingClientRect(); const s = getComputedStyle(target);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    };
    const signature = () => { const r = target.getBoundingClientRect(); return [target.scrollTop, target.scrollHeight, target.clientHeight, r.x, r.y, r.width, r.height].join(':'); };
    const check = (forceReset = false) => {
      if (finished) return;
      try {
        if (!visible()) { finish(new Error('visible chat scroller became hidden or disconnected')); return; }
        const next = signature();
        const relevantChange = next !== previous;
        if (relevantChange) previous = next;
        if (forceReset || relevantChange) {
          clearTimeout(quietTimer);
          quietTimer = setTimeout(() => { try { if (!visible()) finish(new Error('visible chat scroller became hidden or disconnected')); else if (signature() !== previous) { previous = signature(); check(true); } else finish(); } catch (error) { finish(error); } }, quietMs);
        }
      } catch (error) { finish(error); }
    };
    const changed = () => check(true);
    // WHY: cosmetic/hidden descendant mutations must not postpone a stable scroller.
    const observedChange = () => check();
    try {
      target = [...document.querySelectorAll('.chat-scroll')].find((el) => {
        const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
        return el.isConnected && r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
      });
      if (!target) { finish(new Error('visible chat scroller not found')); return; }
      previous = signature();
      target.addEventListener('scroll', changed, { passive: true });
      resize = new ResizeObserver(observedChange); resize.observe(target);
      mutations = new MutationObserver(observedChange); mutations.observe(target, { subtree: true, childList: true, attributes: true });
      deadlineTimer = setTimeout(() => finish(new Error('visible chat scroller did not stabilize before 8 s')), timeoutMs);
      check(true);
    } catch (error) { finish(error); }
  });
}

export function makeDriver(tab, { width = 1440, height = 900 } = {}) {
  let pointer = { x: 0, y: 0 };

  // ─── Real input ──────────────────────────────────────────────────────────
  const mouse = (type, x, y, extra = {}) => tab.send('Input.dispatchMouseEvent', { type, x, y, pointerType: 'mouse', ...extra });
  async function moveTo(x, y, buttons = 0) {
    // A few in-between points, so hover styles and drag-over targets see the pointer travel.
    const n = Math.max(1, Math.min(8, Math.round(Math.hypot(x - pointer.x, y - pointer.y) / 40)));
    for (let i = 1; i <= n; i++) await mouse('mouseMoved', pointer.x + ((x - pointer.x) * i) / n, pointer.y + ((y - pointer.y) * i) / n, { buttons });
    pointer = { x, y };
  }
  async function press(x, y, button = 'left', clickCount = 1) {
    await moveTo(x, y);
    const buttons = button === 'right' ? 2 : 1;
    for (let c = 1; c <= clickCount; c++) {
      await mouse('mousePressed', x, y, { button, buttons, clickCount: c });
      await mouse('mouseReleased', x, y, { button, buttons: 0, clickCount: c });
    }
  }

  const KEYS = { Enter: [13, '\r'], Escape: [27], Tab: [9], Backspace: [8], Delete: [46], Space: [32, ' '], ArrowLeft: [37], ArrowUp: [38], ArrowRight: [39], ArrowDown: [40], Home: [36], End: [35], PageUp: [33], PageDown: [34] };
  const MODS = { Alt: 1, Ctrl: 2, Control: 2, Meta: 4, Cmd: 4, Shift: 8 };
  async function key(combo) {
    const parts = combo.split('+'); const k = parts.pop(); let modifiers = 0;
    for (const m of parts) { if (!(m in MODS)) throw new Error(`unknown modifier "${m}" (Ctrl, Shift, Alt, Meta)`); modifiers |= MODS[m]; }
    let code, keyName = k, vk, text;
    if (KEYS[k]) { [vk, text] = KEYS[k]; code = k === 'Space' ? 'Space' : k; if (k === 'Space') keyName = ' '; }
    else if (/^F([1-9]|1[0-2])$/.test(k)) { vk = 111 + Number(k.slice(1)); code = k; }
    else if (k.length === 1) {
      vk = k.toUpperCase().charCodeAt(0); code = /[a-z]/i.test(k) ? `Key${k.toUpperCase()}` : /\d/.test(k) ? `Digit${k}` : undefined;
      keyName = modifiers & 8 ? k.toUpperCase() : k; text = modifiers & ~8 ? undefined : keyName;
    } else throw new Error(`unknown key "${k}" (Enter, Escape, Tab, Backspace, Delete, Space, Arrow…, Home, End, PageUp, PageDown, F1–F12, or one character)`);
    if (modifiers & ~8) text = undefined;   // Ctrl+K types nothing
    await tab.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers, text, unmodifiedText: text });
    await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
  }
  async function typeText(s) {
    for (const ch of s) {
      if (ch === '\n') { await key('Enter'); continue; }
      await tab.send('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, text: ch, unmodifiedText: ch });
      await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch });
    }
  }

  async function drag(from, to) {
    // Native drags (a draggable element) never start from synthetic mouse events alone, so
    // Chrome is asked to hand the drag over and it is played as drag events instead.
    let dragData = null;
    const off = tab.on((m) => { if (m.method === 'Input.dragIntercepted') dragData = m.params.data; });
    await tab.send('Input.setInterceptDrags', { enabled: true });
    try {
      await moveTo(from.x, from.y);
      await mouse('mousePressed', from.x, from.y, { button: 'left', buttons: 1, clickCount: 1 });
      const steps = 12;
      for (let i = 1; i <= steps; i++) {
        const x = from.x + ((to.x - from.x) * i) / steps, y = from.y + ((to.y - from.y) * i) / steps;
        if (dragData) await tab.send('Input.dispatchDragEvent', { type: i === 1 ? 'dragEnter' : 'dragOver', x, y, data: dragData });
        else await mouse('mouseMoved', x, y, { buttons: 1 });
        pointer = { x, y };
        await sleep(16);
      }
      await sleep(150);   // a hand rests on the target before letting go
      if (dragData) await tab.send('Input.dispatchDragEvent', { type: 'drop', x: to.x, y: to.y, data: dragData });
      await mouse('mouseReleased', to.x, to.y, { button: 'left', buttons: 0, clickCount: 1 });
    } finally { off(); await tab.send('Input.setInterceptDrags', { enabled: false }).catch(() => {}); }
  }

  // ─── Waiting for the page ────────────────────────────────────────────────
  // "Still" (engine) sees fetches and animations, not a row that a timer adds late. So the
  // controls are read until two readings 150 ms apart agree (at most 3 s).
  async function settle() {
    await tab.still(3000);
    let prev = null;
    for (const t0 = Date.now(); Date.now() - t0 < 3000; await sleep(150)) {
      await tab.evaluate(inPage(listLayers));
      await tab.evaluate(inPage(listControls, {}));
      const sig = await tab.evaluate(inPage(layoutSignature));
      if (sig === prev) return;
      prev = sig;
    }
  }

  // ─── Finding a control ───────────────────────────────────────────────────
  // By number from the last list (explore). If that element was redrawn since — or there is
  // no number (a journey) — it is found by what a person sees: role and label, and which of
  // equals it was. The point is checked against what is really under it just before use: a
  // row that arrived late once pushed the message box down, and the click hit a quick chip.
  async function where(target, n) {
    if (n) { const p = await tab.evaluate(inPage(locate, n)); if (p && await tab.evaluate(inPage(hits, n, p.x, p.y))) return p; }
    // A journey step may run before the control has arrived: look again for up to 5 s.
    let controls = [];
    for (const t0 = Date.now(); ; await sleep(250)) {
      await settle();
      await tab.evaluate(inPage(listLayers));
      ({ controls } = await tab.evaluate(inPage(listControls, { all: true })));
      const same = controls.filter((c) => labelMatches(c, target));
      const hit = same[(target.nth ?? 1) - 1] ?? same[0];
      if (hit) { const p = await tab.evaluate(inPage(locate, hit.n)); if (p && await tab.evaluate(inPage(hits, hit.n, p.x, p.y))) return p; }
      if (Date.now() - t0 > 5000) break;
    }
    const shown = controls.slice(0, 60).map((c) => `${c.role} "${c.label}"`).join(', ');
    throw new Error(`${describe(target)} is not on screen. On screen: ${shown}${controls.length > 60 ? ', …' : ''}`);
  }

  // The page's words, as one comparable value: a streaming reply changes it, a stalled page does not.
  const pageSignature = () => tab.evaluate('(() => { const t = document.body.innerText; return t.length + ":" + t.slice(-80); })()').catch(() => null);
  // Time an expect has spent with the page standing still, and time overall (see EXPECT_MS).
  function quietClock() {
    const t0 = Date.now(); let quietFrom = t0; let last;
    return {
      live: () => Date.now() - quietFrom < EXPECT_MS && Date.now() - t0 < EXPECT_CAP_MS,
      see: (sig) => { if (sig !== last) { last = sig; quietFrom = Date.now(); } },
      spent: () => Math.round((Date.now() - t0) / 1000),
    };
  }

  // What a person would check with their eyes: some words are showing (or not), or a named
  // screen is showing. Waits up to EXPECT_MS — a reply or a closing animation takes a moment.
  async function expect(step) {
    if (step.control) {
      // A control a person can see, by role and label (labels can be split across elements,
      // so the page's text alone would miss "Haiku | Auto Effort").
      const clock = quietClock();
      for (; clock.live(); await sleep(200)) {
        await tab.evaluate(inPage(listLayers));
        const { controls } = await tab.evaluate(inPage(listControls, {}));
        const there = controls.some((c) => labelMatches(c, step.control));
        if (there !== Boolean(step.not)) return;
        clock.see(await pageSignature());
      }
      throw new Error(`${step.not ? 'still showing' : 'not showing'} after ${clock.spent()} s: ${describe(step.control)}`);
    }
    const probe = step.screen
      // Showing = some copy's section is in the window and visible. A closed drawer stays
      // mounted just off the edge (Settings at x −320), which must not count as showing.
      ? `[...document.querySelectorAll('[data-screen=${JSON.stringify(step.screen)}]')].some((m) => { const p = m.parentElement; if (!p) return false; const r = p.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.right <= 0 || r.bottom <= 0 || r.left >= innerWidth || r.top >= innerHeight) return false; for (let e = p; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false; } return true; })`
      // WHY whitespace is collapsed on both sides (R3-4): a sentence a person reads as one line
      // can be two blocks in the page — under load permission-approve's reply landed as "…Now
      // the" and "invites." in separate bubbles, which innerText joins with a newline, so the
      // plain match failed on a screen that read correctly.
      : `document.body.innerText.replace(/\\s+/g, ' ').includes(${JSON.stringify(String(step.text).replace(/\s+/g, ' '))})`;
    const clock = quietClock();
    for (; clock.live(); await sleep(200)) {
      if (Boolean(await tab.evaluate(probe).catch(() => false)) !== Boolean(step.not)) return;
      clock.see(await pageSignature());
    }
    // WHY the page's words go in the message (R3-4): "not showing" alone could not tell a slow
    // reply from words split across two bubbles — the picture showed one, the log the other.
    const words = step.screen ? '' : await tab.evaluate('document.body.innerText.slice(-400)').catch(() => '');
    throw new Error(`${step.not ? 'still showing' : 'not showing'} after ${clock.spent()} s: ${step.screen ? `screen ${step.screen}` : `"${step.text}"`}${words ? `\n  the page's last words: ${JSON.stringify(words)}` : ''}`);
  }

  // ─── Doing one step ──────────────────────────────────────────────────────
  async function perform(step, n) {
    switch (step.do) {
      case 'wait-scroll-idle':
        if (step.area !== 'chat') throw new Error('wait-scroll-idle supports only area "chat"');
        // WHY: startup chat scrolling dismissed the correctly opened comment menu in the photo renderer.
        await tab.evaluate(`(${waitForChatScrollStability.toString()})()`, 10_000);
        return;
      case 'click': case 'double-click': case 'right-click': case 'hover': {
        let p = await where(step.target, n);
        await moveTo(p.x, p.y);
        // WHY look again after the move (2026-09-27): the travel crosses other controls,
        // and one it rests on can react and move the target. Under load a mouse step over
        // the header's last session dot outlasted its hover dwell, the dot opened its name,
        // the centred row shifted, and the click meant for "All Sessions" hit the dot.
        if (step.do !== 'hover') {
          p = await where(step.target, n);
          await press(p.x, p.y, step.do === 'right-click' ? 'right' : 'left', step.do === 'double-click' ? 2 : 1);
        }
        break;
      }
      case 'type': {
        if (step.target) { const p = await where(step.target, n); await press(p.x, p.y); await tab.still(1000); }
        await typeText(step.text);
        break;
      }
      case 'key': await key(step.key); break;
      case 'drag': await drag(await where(step.target, n), await where(step.to, step.toN)); break;
      case 'scroll': {
        const p = step.target ? await where(step.target, n) : { x: width / 2, y: height / 2 };
        await moveTo(p.x, p.y);
        for (let i = 0; i < (step.times ?? 1); i++) { await mouse('mouseWheel', p.x, p.y, { deltaX: 0, deltaY: step.dir === 'up' ? -400 : 400 }); await sleep(30); }
        break;
      }
      case 'open': await openScreen(tab, step.screen); break;
      // A MEASUREMENT the other steps cannot express (scroll stability needs layout numbers, frame by frame).
      // `expression` (journeys.mjs fills it from `file`) is an async JS expression run in the page; it answers
      // { ok, why, report }. A failure says why and shows the numbers. Used by first-draw-stability.
      case 'check': {
        const r = await tab.evaluate(step.expression, step.timeoutMs ?? 120_000);
        if (!r || r.ok !== true) throw new Error(`${r?.why ?? 'the check gave no answer'}${r?.report ? `\n  numbers: ${JSON.stringify(r.report)}` : ''}`);
        return;
      }
      case 'expect': await expect(step); return;
      default: throw new Error(`unknown step "${step.do}"`);
    }
    await tab.still(3000);
  }

  /** Moves the pointer off the page, so nothing keeps a hover look in the next picture. */
  async function pointerAway() {
    await mouse('mouseMoved', -1, -1);
    pointer = { x: -1, y: -1 };
  }

  return { perform, settle, where, pointerAway };
}
