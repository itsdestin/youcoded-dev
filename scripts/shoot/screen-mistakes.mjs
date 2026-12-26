// Screen mistakes — the simple things a script can see on the drawn screen before Destin looks at a picture.
// The rules are the design guide's (docs/active/design/2026-10-13-ui-design-guide.md); README.md → "Screen
// mistakes" lists them and the format. `parts-agree.mjs` stays the check for rows the app marks.
//
// There is no ignore list and no off switch: a finding that is fine means the RULE here is wrong. Fix it and
// add the case to tests/screen-mistakes.test.mjs.
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { inPage } from './explore-page.mjs';
import { MEASURE_PARTS, PARTS_SELECTOR, partsProblems } from './parts-agree.mjs';

/** Raise when a rule changes what it finds, so a reader can tell an old result from a current one. */
export const MISTAKES_VERSION = 3;
/** As long as shoot gives a busy page to answer its other questions: a slow computer must not read as a broken check. */
const CHECK_MS = 20_000;

/**
 * Runs INSIDE the page (no imports, no closures). Returns [{kind, say, at: [x, y, w, h]}], boxes in CSS pixels.
 * Only what a person can see counts: a point covered by a popup or its dimmed background is skipped.
 */
export function findMistakes(marked) {
  const W = innerWidth, H = innerHeight, found = [];
  const styles = new Map();
  const css = (e) => { let s = styles.get(e); if (!s) styles.set(e, s = getComputedStyle(e)); return s; };
  const px = (v) => parseFloat(v) || 0;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
  const pen = canvas.getContext('2d', { willReadFrequently: true }); const colours = new Map();
  /** Any CSS colour → [r, g, b, alpha 0-1]. */
  const rgba = (c) => {
    if (!colours.has(c)) {
      pen.clearRect(0, 0, 1, 1); pen.fillStyle = 'transparent'; pen.fillStyle = c; pen.fillRect(0, 0, 1, 1);
      const d = pen.getImageData(0, 0, 1, 1).data; colours.set(c, [d[0], d[1], d[2], d[3] / 255]);
    }
    return colours.get(c);
  };
  const apart = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const words = (e) => (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
  const short = (t, n = 40) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : document.elementFromPoint(x, y));
  /** Is `e` what a person sees at this point (itself, or something inside it)? */
  const seenAt = (e, x, y) => { const h = at(x, y); return !!h && (h === e || e.contains(h)); };
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && css(e).visibility !== 'hidden' && seenAt(e, r.left + r.width / 2, r.top + r.height / 2); };
  const report = (kind, say, l, t, w, h) => found.push({ kind, say, at: [l, t, w, h].map(Math.round) });
  const POPUP = '[role=dialog],[role=alertdialog]';
  /** Where on the screen, in a person's words. */
  const place = (e) => { const d = e.closest(POPUP); const n = d && (d.getAttribute('aria-label') || words(d.querySelector('h1,h2,[role=heading]') || d)); return n ? ` in "${short(n)}"` : ''; };
  // Things the design guide does not rule, or that are not the app's own words and lines: tool cards, permission and
  // question cards (in a chat entry, or waiting under it), a rendered document, the terminal.
  const NOT_RULED = '[data-entry-key],[data-tool-use-id],.xterm';
  /** A piece of a rendered document (a README, a memory file): its neighbours are plain document tags too, not the app's own boxes. */
  const DOCUMENT = 'h1,h2,h3,h4,h5,h6,hr,table,pre,blockquote,p,ul,ol';
  const inDocument = (e) => { const near = e.parentElement ? [...e.parentElement.children] : []; return e.matches(DOCUMENT) && near.length > 1 && !near.some((n) => n.matches('button')) && near.filter((n) => n.matches(DOCUMENT)).length > near.length / 2; };
  const all = document.body.querySelectorAll('*');

  const inView = [];
  for (const e of all) {
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 0.5 || r.right <= 0 || r.bottom <= 0 || r.left >= W || r.top >= H || css(e).visibility === 'hidden') continue;
    inView.push([e, r]);
  }

  // ── 1. A line across a box ────────────────────────────────────────────────────────────────────
  // A solid line from one side of a card or popup to the other, with the SAME surface above and below it. Two
  // different surfaces meeting (a picture over its caption bar) is an edge, not a dividing line; the tapered line
  // is a gradient, so it is never "solid" here.
  const isBox = (e) => {
    if (e.matches(POPUP)) return true;
    const s = css(e); if (px(s.borderTopLeftRadius) < 4) return false;
    return (px(s.borderLeftWidth) > 0 && px(s.borderTopWidth) > 0) || rgba(s.backgroundColor)[3] > 0.02 || s.boxShadow !== 'none';
  };
  const surfaceAt = (x, y, box) => {
    if (at(x, y)?.matches('iframe,canvas,img,video,embed,object')) return null;   // what it shows is its own surface, and cannot be read
    let c = [128, 128, 128]; const layers = [];
    for (let e = at(x, y); e; e = e.parentElement) { const b = rgba(css(e).backgroundColor); if (b[3] > 0) layers.push(b); if (e === box) break; }
    for (const b of layers.reverse()) c = c.map((v, i) => v * (1 - b[3]) + b[i] * b[3]);
    return c;
  };
  const line = (e, left, right, y) => {
    let box = e.parentElement; while (box && box !== document.body && !isBox(box)) box = box.parentElement;
    if (!box || box === document.body) return;
    const b = box.getBoundingClientRect(), s = css(box);
    const inner = [b.left + px(s.borderLeftWidth), b.right - px(s.borderRightWidth)];
    if (left > inner[0] + 1.5 || right < inner[1] - 1.5 || y - b.top < 6 || b.bottom - y < 6) return;
    // Only where the line itself shows: a button floating over it is one surface above and below, and says nothing.
    const xs = [0.06, 0.28, 0.5, 0.72, 0.94].map((f) => left + (right - left) * f).filter((x) => [y, y - 0.5].some((v) => { const h = at(x, v); return h && box.contains(h) && (e.contains(h) || h.contains(e)); }));   // Chrome rounds the middle of a 1px line to the row below it
    const same = xs.filter((x) => { const [above, below] = [y - 3, y + 3].map((v) => at(x, v) && surfaceAt(x, v, box)); return above && below && apart(above, below) < 6; }).length;
    if (same < 2 || same <= xs.length / 2) return;
    const beside = short(words(e) || words(e.nextElementSibling ?? box) || words(box), 30);
    report('line', `a line runs across the whole width of a box${place(e)}${beside && `, at "${beside}"`}. Use space or the tapered line`, left, y - 1, right - left, 2);
  };
  for (const [e, r] of inView) {
    if (r.width < 80 || e.closest(NOT_RULED)) continue;
    const s = css(e);
    if (inDocument(e)) continue;
    if (r.height <= 2.5 && rgba(s.backgroundColor)[3] > 0.05) line(e, r.left, r.right, r.top + r.height / 2);
    if (px(s.borderLeftWidth) || px(s.borderRightWidth)) continue;
    const top = px(s.borderTopWidth), bottom = px(s.borderBottomWidth);
    if (top && !bottom && rgba(s.borderTopColor)[3] > 0.05) line(e, r.left, r.right, r.top + top / 2);
    if (bottom && !top && rgba(s.borderBottomColor)[3] > 0.05) line(e, r.left, r.right, r.bottom - bottom / 2);
  }

  // ── 2. A scrolling area that cuts off sharply ─────────────────────────────────────────────────
  // Something is hidden past an edge, that edge is really what a person sees (not under a bar, not the window's own
  // edge), and nothing fades there: no mask on the scroller, on a wrapper of the same size, or on a layer laid over it.
  const fades = (e) => css(e).maskImage !== 'none' || css(e).webkitMaskImage !== 'none';
  for (const [e, r] of inView) {
    const s = css(e);
    if (e.closest('.xterm') || r.width < 40 || r.height < 24) continue;
    const left = Math.max(r.left + px(s.borderLeftWidth), 0), top = Math.max(r.top + px(s.borderTopWidth), 0);
    const right = Math.min(r.left + e.clientLeft + e.clientWidth, W), bottom = Math.min(r.top + e.clientTop + e.clientHeight, H);
    const down = /auto|scroll/.test(s.overflowY) && e.scrollHeight - e.clientHeight > 6, across = /auto|scroll/.test(s.overflowX) && e.scrollWidth - e.clientWidth > 6;
    if (!down && !across) continue;
    let faded = fades(e);
    for (let p = e.parentElement, i = 0; p && i < 3 && !faded; p = p.parentElement, i++) { const q = p.getBoundingClientRect(); if (Math.abs(q.width - r.width) < 40 && Math.abs(q.height - r.height) < 40) faded = fades(p); }
    if (faded) continue;
    // Frosted things inside would lose their glass under a fade, on every wallpaper theme: the app fades those another way or not at all.
    if (e.querySelector('.layer-surface,.panel-glass,.assistant-bubble,.user-bubble') || [...e.children].some((c) => /blur/.test(css(c).backdropFilter))) continue;
    const cutAt = (points) => points.filter(([x, y]) => { const h = at(x, y); return h && h !== e && e.contains(h); }).length > 0;
    const mid = [0.1, 0.3, 0.5, 0.7, 0.9];
    const edges = [
      down && e.scrollHeight - e.clientHeight - e.scrollTop > 6 && bottom < H - 2 && ['bottom', mid.map((f) => [left + (right - left) * f, bottom - 2])],
      down && e.scrollTop > 6 && top > 2 && ['top', mid.map((f) => [left + (right - left) * f, top + 2])],
      across && e.scrollWidth - e.clientWidth - e.scrollLeft > 6 && right < W - 2 && ['right', mid.map((f) => [right - 2, top + (bottom - top) * f])],
      across && e.scrollLeft > 6 && left > 2 && ['left', mid.map((f) => [left + 2, top + (bottom - top) * f])],
    ].filter(Boolean).filter(([, points]) => cutAt(points));
    if (edges.length) report('cutoff', `a scrolling area cuts off sharply at its ${edges.map(([n]) => n).join(' and ')} edge${place(e)} instead of fading. Give it the app's scroll fade`, left, top, right - left, bottom - top);
  }

  // ── 3. Button order, and 4. uneven heights ────────────────────────────────────────────────────
  const root = css(document.documentElement);
  const theme = (name) => rgba(root.getPropertyValue(name).trim() || 'transparent');
  const filledWith = [theme('--accent'), theme('--destructive'), theme('--color-amber-700')].filter((c) => c[3] > 0);
  const CHOICE = '[role=tab],[role=radio],[role=switch],[role=checkbox],[role=option],[role^=menuitem],[aria-pressed],[aria-selected],[aria-checked]';
  const look = (b) => {
    const s = css(b), bg = rgba(s.backgroundColor);
    if (bg[3] > 0.5 && filledWith.some((c) => apart(c, bg) < 12)) return 'filled';
    return px(s.borderLeftWidth) > 0 && px(s.borderTopWidth) > 0 && rgba(s.borderLeftColor)[3] > 0.05 && bg[3] < 0.5 ? 'outlined' : 'other';
  };
  /** The part of a row a person sees: a wrapper with no look of its own around one thing is looked through. */
  const CONTROL = 'button,a[href],input,select,textarea,[role=button],[role=combobox]';
  const bare = (e) => !px(css(e).borderLeftWidth) && rgba(css(e).backgroundColor)[3] < 0.05;
  const inner = (e) => { while (!e.matches(CONTROL) && e.children.length === 1 && bare(e) && ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) e = e.children[0]; return e; };
  const level = (a, b) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.height, b.height) / 2;
  for (const [row] of inView) {
    if (row.children.length < 2 || !/flex|grid/.test(css(row).display) || row.closest(NOT_RULED)) continue;
    const parts = [...row.children].map(inner).filter((e) => css(e).position !== 'absolute' && seen(e));
    const buttons = parts.filter((e) => e.matches('button,[role=button]') && !e.matches(CHOICE) && words(e) && /\p{L}{2}/u.test(e.innerText || '')).map((e) => ({ e, r: e.getBoundingClientRect(), look: look(e), says: short(words(e)) }));
    const filled = buttons.filter((b) => b.look === 'filled'), rest = buttons.filter((b) => b.look === 'outlined');
    if (filled.length === 1 && rest.length) {
      const [f] = filled;
      const after = rest.find((b) => level(b.r, f.r) && b.r.left > f.r.left);
      const above = rest.find((b) => !level(b.r, f.r) && b.r.bottom <= f.r.top + 1 && Math.abs(b.r.left - f.r.left) < 3 && Math.abs(b.r.right - f.r.right) < 3);
      const say = after ? `the filled button "${f.says}" is left of "${after.says}"${place(f.e)}. The filled one goes on the right` : above ? `the filled button "${f.says}" is under "${above.says}"${place(f.e)}. Stacked, the filled one goes on top` : null;
      if (say) report('order', say, f.r.left, f.r.top, f.r.width, f.r.height);
    }
    // One line of controls is one height. A box you type several lines in, and a row or card you press, are not such controls;
    // neither is a picture or an icon on its own (its size is the picture's).
    // A row the app marks is parts-agree.mjs's, with its own tighter limit.
    const controls = row.matches(marked) ? [] : parts.map((e) => ({ e, r: e.getBoundingClientRect() })).filter(({ e, r }) => r.height >= 16 && r.height <= 48 && !bare(e)
      && !e.matches('textarea,[role=switch],[role=checkbox],[role=radio]') && (e.matches(CONTROL + ',[role=tablist]') ? /\p{L}{2}|\p{N}/u.test(e.innerText || e.value || e.placeholder || '') : !!e.querySelector('input:not([type=checkbox]):not([type=radio])')));
    for (const [i, a] of controls.entries()) {
      const line = controls.filter((c) => level(a.r, c.r)); if (line[0] !== a || line.length < 2 || controls.slice(0, i).some((c) => level(a.r, c.r))) continue;
      const low = line.reduce((m, c) => (c.r.height < m.r.height ? c : m)), high = line.reduce((m, c) => (c.r.height > m.r.height ? c : m));
      if (high.r.height - low.r.height <= 2) continue;
      const name = ({ e }) => short((e.matches('[role=tablist]') && `${words(e.firstElementChild ?? e)} and the other tabs`) || words(e) || e.placeholder || e.querySelector('input')?.placeholder || e.querySelector('input')?.getAttribute('aria-label') || 'a box', 30);
      const l = Math.min(...line.map((c) => c.r.left)), t = Math.min(...line.map((c) => c.r.top));
      report('height', `controls on one line have different heights${place(row)}: "${name(low)}" is ${Math.round(low.r.height)}px, "${name(high)}" is ${Math.round(high.r.height)}px`, l, t, Math.max(...line.map((c) => c.r.right)) - l, Math.max(...line.map((c) => c.r.bottom)) - t);
    }
  }

  // A filled button on its own at the bottom-left of a popup, card or notice: words above it, no other control beside or
  // under it, and empty space to its right. A page is not a box, so a button in a page's flow is never looked at.
  const hasWords = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const isPage = (e, r) => !e.matches(POPUP) && r.width > W * 0.7 && r.height > H * 0.7;
  for (const [e, r] of inView) {
    if (!e.matches('button,[role=button]') || e.matches(CHOICE) || e.closest(NOT_RULED + ',.assistant-bubble,.user-bubble,[role=toolbar],[role=tablist]')) continue;
    if (!/\p{L}{2}/u.test(e.innerText || '') || look(e) !== 'filled' || !seen(e)) continue;
    let box = e.parentElement; while (box && box !== document.body && !isBox(box)) box = box.parentElement;
    if (!box || box === document.body || isPage(box, box.getBoundingClientRect())) continue;
    const parts = [...box.querySelectorAll('*')].filter((n) => !e.contains(n) && !n.contains(e) && css(n).visibility !== 'hidden' && (n.matches(CONTROL + ',img,svg,video,canvas') || hasWords(n)))
      .map((n) => ({ n, r: n.getBoundingClientRect() })).filter((p) => p.r.width > 1 && p.r.height > 1 && !(p.n.matches('button') && p.r.width <= 12 && p.r.height <= 12));   // a banner's page dots neither balance a button nor follow it
    const control = (n) => !!n.closest(CONTROL);
    if (parts.some((p) => level(p.r, r) && (p.r.left >= r.right - 1 || control(p.n) || hasWords(p.n)))) continue;
    const under = parts.filter((p) => p.r.top >= r.bottom - 1);
    if (!parts.some((p) => p.r.bottom <= r.top + 1 && hasWords(p.n)) || under.some((p) => control(p.n)) || under.filter((p) => hasWords(p.n)).length > 1) continue;
    // The column it sits in: the first thing around it that holds anything else. A chip among wrapped chips has them in its own row.
    let row = e, column = e.parentElement;
    while (column !== box && !parts.some((p) => column.contains(p.n))) { row = column; column = column.parentElement; }
    if (css(column).flexWrap !== 'nowrap' && [...column.children].some((c) => c !== row && c.matches('button,[role=button]'))) continue;
    const c = column.getBoundingClientRect(), s = css(column);
    const before = r.left - c.left - px(s.paddingLeft) - px(s.borderLeftWidth), after = c.right - px(s.paddingRight) - px(s.borderRightWidth) - r.right;
    if (before > 12 || after < 24) continue;
    report('order', `the filled button "${short(words(e))}" sits alone at the bottom-left${place(e)}. Put it at the right, or make it full width`, r.left, r.top, r.width, r.height);
  }

  // ── 5. A label written as a question ──────────────────────────────────────────────────────────
  // A heading, a field's name or a setting's name. Fine when the box it sits in offers the answers (two or more
  // buttons with words): that is a yes-or-no question. Names people gave their own things sit in rows and are not labels.
  for (const [e, r] of inView) {
    if (e.closest(NOT_RULED) || inDocument(e) || e.closest('button,[role=button],[role=option],[role^=menuitem],[role=row],[role=listitem],[role=tooltip],a,li,p,table')) continue;
    const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').replace(/\s+/g, ' ').trim();
    if (!/\p{L}.*\?$/u.test(own) || own.length > 80 || own !== words(e)) continue;
    if (!e.closest('h1,h2,h3,h4,h5,h6,[role=heading],label,legend') && Number(css(e).fontWeight) < 500) continue;
    if (!seenAt(e, r.left + Math.min(12, r.width / 2), r.top + r.height / 2)) continue;
    const answers = (box) => [...box.querySelectorAll('button,[role=button]')].filter((b) => /\p{L}{2}/u.test(b.innerText || '') && !b.matches(CHOICE) && !bare(b)).length;
    let box = e.parentElement; while (box && box !== document.body && !isBox(box)) box = box.parentElement;
    let answered = !!box && box !== document.body && answers(box) >= 2;
    // A switch answers yes or no, so its own name may ask: the nearest control to the words is the switch. A heading is never a switch's name.
    let near = e.parentElement; while (near && near !== document.body && !near.querySelector('button,[role=button],input,select,textarea,[role=switch]')) near = near.parentElement;
    if (near && near !== document.body && !e.closest('h1,h2,h3,h4,h5,h6,[role=heading]') && near.querySelector('[role=switch]')) answered = true;
    // A popup's own title asks for the whole popup, which may answer it with a switch and one button.
    const popup = e.closest(POPUP);
    if (!answered && popup && popup.querySelector('h1,h2,h3,[role=heading]') === e.closest('h1,h2,h3,[role=heading]')) answered = answers(popup) + popup.querySelectorAll('[role=switch]').length >= 2;
    if (!answered) report('question', `the label "${own}" is written as a question${place(e)}. Only a yes-or-no popup or a switch may ask one`, r.left, r.top, r.width, r.height);
  }
  return found;
}

/** Runs INSIDE the page: every visible block of words with its box, for `wordFindings`. */
export function readWords() {
  const out = [], done = new Set(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    let e = walk.currentNode.parentElement; if (!e || !walk.currentNode.textContent.trim()) continue;
    while (e.parentElement && getComputedStyle(e).display === 'inline') e = e.parentElement;
    if (done.has(e)) continue; done.add(e);
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue;
    const h = document.elementFromPoint(Math.min(Math.max(r.left + Math.min(12, r.width / 2), 0), innerWidth - 1), Math.min(Math.max(r.top + Math.min(8, r.height / 2), 0), innerHeight - 1));
    if (h && (h === e || e.contains(h))) out.push({ text: (e.innerText || '').replace(/\s+/g, ' ').trim(), at: [r.left, r.top, r.width, r.height].map(Math.round) });
  }
  return out.filter((b) => b.text.length <= 600);
}

// ── 6. Changes to words he typed ────────────────────────────────────────────────────────────────

/** The wordings he typed over the app's own, from a decisions page: [{id, from, to}]. Only entries the deck tool wrote from
 *  its edit-the-words step ("He reworded “…” to:") say for certain that a quote is text for the screen. */
export function rewordings(page) {
  const out = []; let id = null, from = null, to = [];
  const end = () => { if (from && to.length) out.push({ id, from, to: to.join(' ').replace(/\s+/g, ' ').trim() }); from = null; to = []; };
  for (const l of page.split('\n')) {
    const head = /^- (D\d+) \|/.exec(l), re = /^  He reworded “(.*)”.* to:/.exec(l) ?? /^  .*He reworded “(.*)”.* to:/.exec(l);
    if (head || l.startsWith('## ')) { end(); id = head?.[1] ?? null; } else if (re) from = re[1]; else if (from && l.startsWith('  > ')) to.push(l.slice(4));
  }
  end(); return out;
}

const tokens = (t) => t.toLowerCase().replace(/[’']/g, '').match(/[\p{L}\p{N}]+/gu) ?? [];
/** Letters to change to turn one word into the other. */
function letters(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return row[b.length];
}
/** The words that differ, in order: [removed, added] pairs. */
function wordDiff(a, b) {
  const n = a.length, m = b.length, t = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out = []; let gone = [], added = [], i = 0, j = 0;
  const flush = () => { if (gone.length || added.length) out.push([gone, added]); gone = []; added = []; };
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { flush(); i++; j++; } else if (j >= m || (i < n && t[i + 1][j] >= t[i][j + 1])) gone.push(a[i++]); else added.push(b[j++]);
  }
  flush(); return { same: t[0][0], out };
}

/**
 * Which visible texts are his wording with a word changed, or the wording he replaced. Sentences of six words or more only:
 * a short label ("Continue here") is rightly used in several places. Capitals, punctuation, spelling and names filled in are fine.
 */
export function wordFindings(blocks, pairs) {
  const out = [];
  for (const { id, from, to } of pairs) {
    const his = tokens(to), old = tokens(from); if (his.length < 6) continue;
    if (blocks.some((b) => ` ${tokens(b.text).join(' ')} `.includes(` ${his.join(' ')} `))) continue;
    for (const b of blocks) {
      const now = tokens(b.text); if (now.length < 5) continue;
      if (old.length >= 6 && now.join(' ') === old.join(' ')) { out.push({ kind: 'words', say: `"${b.text}" is the wording he replaced (${id}). He typed: "${to}"`, at: b.at }); continue; }
      const { same, out: changed } = wordDiff(his, now);
      if (same / Math.max(his.length, now.length) < 0.7) continue;
      const names = new Set([...to.matchAll(/(?<=\S\s)\p{Lu}[\p{L}\p{N}]*|\p{N}+/gu)].flatMap((m) => tokens(m[0])));
      const real = changed.filter(([gone, added]) => !(gone.length === added.length && gone.every((w, i) => names.has(w) || letters(w, added[i]) <= Math.max(1, Math.floor(w.length / 4)))));
      if (real.length) out.push({ kind: 'words', say: `his words were changed (${id}): the screen says "${b.text}", he typed "${to}"`, at: b.at });
    }
  }
  return out;
}

/** The decisions page a run belongs to: the one named, else the nearest one above the folder the pictures go to, else the page
 *  this chat is on (scripts/ui-review/deck/decisions.py → WHICH PAGE A CHAT IS ON). */
export function findDecisions(named, outDir) {
  if (named) return resolve(named);
  for (let d = resolve(outDir); ; d = dirname(d)) { const f = join(d, 'decisions.md'); if (existsSync(f)) return f; if (dirname(d) === d || existsSync(join(d, '.git'))) break; }
  const states = process.env.YOUCODED_DECISIONS_STATE || join(process.env.XDG_STATE_HOME || join(homedir(), '.local/state'), 'youcoded/decision-pages');
  try { const { page } = JSON.parse(readFileSync(join(states, `${(process.env.CLAUDE_CODE_SESSION_ID || '').replace(/[^\w.-]/g, '-')}.json`), 'utf8')); return page && existsSync(page) ? page : null; } catch { return null; }
}
/** null when no page is known: his words were then not checked, which is not the same as none being wrong. */
export const readRewordings = (file) => (file ? rewordings(readFileSync(file, 'utf8')) : null);

/**
 * Every check on the tab as it stands → the record a picture carries: {v, ran: [kinds looked for], mistakes: [{kind, say, at}]}.
 * `at` is in PICTURE pixels, not the page's. A check that could not run sets `failed` beside whatever the others found.
 */
export async function checkScreen(tab, { pairs = null } = {}) {
  const parts = [], mistakes = [], ran = []; let failed, scale = 1;
  const step = async (work) => { try { await work(); return true; } catch (e) { failed ??= String(e.message ?? e).split('\n')[0].slice(0, 200) || 'no reason given'; return false; } };
  await step(async () => { scale = await tab.evaluate('devicePixelRatio', CHECK_MS); });
  const rows = await step(async () => { parts.push(...partsProblems(await tab.evaluate(MEASURE_PARTS, CHECK_MS))); mistakes.push(...parts.map((p) => ({ kind: 'height', ...p }))); });
  if (await step(async () => mistakes.push(...await tab.evaluate(inPage(findMistakes, PARTS_SELECTOR), CHECK_MS)))) ran.push(...(rows ? ['height'] : []), 'line', 'cutoff', 'order', 'question');
  if (pairs && await step(async () => { const seen = await tab.evaluate(inPage(readWords), CHECK_MS); mistakes.push(...wordFindings(seen, pairs)); })) ran.push('words');
  return { parts: parts.map((p) => p.say), checks: { v: MISTAKES_VERSION, ran, ...(failed && { failed }), mistakes: mistakes.map((m) => ({ ...m, at: m.at.map((n) => Math.round(n * scale)) })) } };
}

/** One line per taken picture whose checks could not all run. */
export const notChecked = (results) => results.filter((r) => r.ok && r.checks?.failed).map((r) => `${r.name} · ${r.theme} — ${r.checks.failed}`);
