// scripts/perf-lab/lane-page.mjs — the in-page helper for lane-run.mjs (menus and chat switching).
//
// `lanePage` is injected with `(${lanePage})()` and must stay SELF-CONTAINED (it runs inside the app's window).
// It is deliberately thin and passive, like realism-page.mjs: it finds the thing to press, remembers when the press
// happened (the browser's own event timestamp) and, after the press, watches for the result with requestAnimationFrame.
// The press itself is a real mouse press sent over the debugging protocol by lane-run.mjs, never el.click(), so the page's
// Event Timing recorder sees it as a person's press.
//
// Every finder returns null when it cannot find its target. lane-run reports that as "could not open", never as a fast result:
// the app's markup changes between builds and a missing menu must read as missing, not as zero milliseconds.
export function lanePage() {
  const L = (window.__lane = window.__lane || {});
  // The browser timestamp of the most recent pointer press: the start of every "press to result" measure.
  L.t0 = 0;
  if (!L.listening) {
    window.addEventListener('pointerdown', (e) => { L.t0 = e.timeStamp; L.t1 = 0; }, { capture: true, passive: true });
    // WHY the release too (2026-11-30): a menu opens on the click, i.e. when the button is LET GO, and the lane's simulated
    // finger holds it 60-140 ms. Press-to-painted alone therefore counted the hold as the app's time; release-to-painted is
    // what the app itself spends.
    window.addEventListener('pointerup', (e) => { L.t1 = e.timeStamp; }, { capture: true, passive: true });
    L.listening = true;
  }
  const visible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight; };
  const centre = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; };
  const firstVisible = (list) => [...list].find(visible) || null;

  // What each menu is, how to find the thing to press and how to tell it is open. The strip's "All sessions" arrow has no label,
  // so it is recognised by its chevron drawing; the model chip carries data-model-chip; the ||| button has aria-label "Open menu".
  const MENUS = {
    session: {
      // Document-wide, but only buttons in the header band (the folder list uses the same chevron further down the page).
      trigger: () => firstVisible([...document.querySelectorAll('button')].filter((b) => b.querySelector('svg path[d="M19 9l-7 7-7-7"]') && b.getBoundingClientRect().top < 90)),
      open: () => !!document.querySelector('.session-menu:not([data-warmup])'),
    },
    model: {
      trigger: () => firstVisible(document.querySelectorAll('[data-model-chip]')),
      open: () => !!document.querySelector('[aria-label="Model"], [aria-label="Model and effort"]'),
    },
    // WHY two shapes (2026-11-29, first full desktop run: "main menu button not found" on every leg): the ||| menu exists only
    // below 640 px; a wide window shows the Settings gear in its place, which slides out the settings drawer. Either is
    // "the main menu" for timing.
    main: {
      trigger: () => firstVisible(document.querySelectorAll('button[aria-label="Open menu"]'))
        || firstVisible([...document.querySelectorAll('button')].filter((b) => b.querySelector('svg path[d^="M10.325 4.317"]') && b.getBoundingClientRect().top < 90)),
      open: () => !!document.querySelector('[role="menu"]') || !!document.querySelector('div.fixed.w-80.translate-x-0'),
    },
    // The folder picker lives inside the session menu's new-session form: its trigger is a button in the open menu that,
    // when pressed, shows the folder list (data-folder-switcher-portal). Found by probeFolder.
    folder: {
      trigger: () => { const menu = document.querySelector('.session-menu:not([data-warmup])'); if (!menu) return null; return L.folderTrigger && visible(L.folderTrigger) ? L.folderTrigger : null; },
      open: () => !!document.querySelector('[data-folder-switcher-portal]'),
    },
  };
  L.menuNames = Object.keys(MENUS);
  L.box = (name) => { const m = MENUS[name]; const el = m && m.trigger(); return el ? centre(el) : null; };
  L.isOpen = (name) => !!MENUS[name] && MENUS[name].open();
  // Find the folder-picker trigger. WHY not "press every button" (the old probe, which never found it): the picker exists only
  // in the session menu's new-session form, and pressing buttons at random can switch chats or close the menu. So: press the
  // menu's "New session" button, then take the field button that carries the folder drawing.
  L.probeFolder = async () => {
    const menu = document.querySelector('.session-menu:not([data-warmup])');
    if (!menu) return false;
    const pause = () => new Promise((r) => setTimeout(r, 300));
    const findTrigger = () => firstVisible([...menu.querySelectorAll('button')].filter((b) => b.querySelector('svg path[d^="M3 7v10a2 2 0 002 2h14"]')));
    if (!findTrigger()) {
      const add = firstVisible([...menu.querySelectorAll('button')].filter((b) => /^\+?\s*New session$/.test(b.textContent.trim())));
      if (!add) return false;
      add.click(); await pause();
    }
    const t = findTrigger();
    if (!t) return false;
    L.folderTrigger = t;
    return true;
  };
  // After a press: ms from the press to "open AND painted" (two animation frames after it first reads open). null = never opened.
  const twoFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  // Also sets L.releaseMs: the same end point measured from the release (null when no release was seen).
  L.opened = (name, timeoutMs = 4000) => new Promise((resolve) => {
    const start = performance.now();
    L.releaseMs = null;
    const tick = async () => {
      if (L.isOpen(name)) { await twoFrames(); const end = performance.now(); performance.mark('lane-opened'); L.releaseMs = L.t1 ? Math.round((end - L.t1) * 10) / 10 : null; return resolve(Math.round((end - L.t0) * 10) / 10); }
      if (performance.now() - start > timeoutMs) return resolve(null);
      requestAnimationFrame(tick);
    };
    tick();
  });
  L.closed = (name, timeoutMs = 3000) => new Promise((resolve) => {
    const start = performance.now();
    const tick = () => { if (!L.isOpen(name)) return resolve(true); if (performance.now() - start > timeoutMs) return resolve(false); setTimeout(tick, 50); };
    tick();
  });
  // Switching chats: ms from the press to the target chat being the visible one for two frames in a row. null = never.
  L.visibleAfter = (id, timeoutMs = 4000) => new Promise((resolve) => {
    const start = performance.now();
    const shown = () => { const el = document.querySelector('[data-chat-session-id="' + id + '"]'); return !!el && !el.hasAttribute('aria-hidden'); };
    const tick = async () => {
      if (shown()) { await twoFrames(); if (shown()) return resolve(Math.round((performance.now() - L.t0) * 10) / 10); }
      if (performance.now() - start > timeoutMs) return resolve(null);
      requestAnimationFrame(tick);
    };
    tick();
  });
  L.now = () => performance.now();
  L.epochNow = () => performance.timeOrigin + performance.now();
  return true;
}
