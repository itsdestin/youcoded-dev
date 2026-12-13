#!/usr/bin/env node
// compare.mjs <run folder> — turns a before/ + after/ shoot run into changes.json.
//   node scripts/shoot/what-changed/compare.mjs <run> [--before-label v1.3.3] [--after-label master]
// Contract: ./FORMAT.md. Pure Node; pngjs and diff (jsdiff) come from the app's node_modules
// (no new packages — npm install is blocked in worktrees).
//
// How a screen is judged, in order:
//   1. Match the two element lists (same role+name first, then by overlap + name likeness, so a
//      renamed button is a `text` change and not "removed + added").
//   2. Classify each pair: wording, moved/resized, restyled. One shared up/down offset (a row was
//      inserted above) is reported once as `shift`, not as many `moved`.
//   3. Compare the pictures pixel by pixel (forgiving of anti-aliasing), throw away every changed
//      pixel an element change already explains, and report what is left as `pixels`.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const WORKSPACE = resolve(HERE, '..', '..', '..');
const req = createRequire(join(WORKSPACE, 'youcoded', 'desktop', 'package.json'));
const { PNG } = req('pngjs');
const { diffWords } = req('diff');

// ─── Words ───────────────────────────────────────────────────────────────────
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** [{ same }, { old, new }, { old }, { new }]: what changed word by word. */
export function wordDiff(oldText, newText) {
  const out = []; let o = [], n = [];
  const flush = () => { if (o.length || n.length) { const e = {}; if (o.length) e.old = o.join(' '); if (n.length) e.new = n.join(' '); out.push(e); } o = []; n = []; };
  const same = [];
  const flushSame = () => { if (same.length) { out.push({ same: same.join(' ') }); same.length = 0; } };
  for (const p of diffWords(norm(oldText), norm(newText))) {
    const v = p.value.trim(); if (!v) continue;
    if (p.added) { flushSame(); n.push(v); } else if (p.removed) { flushSame(); o.push(v); } else { flush(); same.push(v); }
  }
  flush(); flushSame();
  return out;
}

// ─── Matching ────────────────────────────────────────────────────────────────
const groupOf = (e) => (e.kind === 'text' ? 'text' : e.kind === 'image' ? 'image' : 'ctl');
const keyOf = (e) => {
  const g = groupOf(e);
  if (g === 'text') return `text|${norm(e.text ?? e.name)}`;
  if (!norm(e.name)) return null;
  return `${g}|${e.role ?? ''}|${norm(e.name)}`;
};
const cx = (b) => b.x + b.w / 2, cy = (b) => b.y + b.h / 2;
const dist = (a, b) => Math.hypot(cx(a) - cx(b), cy(a) - cy(b));
function iou(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  const i = w * h; return i / (a.w * a.h + b.w * b.h - i);
}
/** 0..1 likeness of two strings (character pairs), 1 = same. */
export function similarity(a, b) {
  a = norm(a).toLowerCase(); b = norm(b).toLowerCase();
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const pairs = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const p = s.slice(i, i + 2); m.set(p, (m.get(p) ?? 0) + 1); } return m; };
  const A = pairs(a), B = pairs(b); let hit = 0;
  for (const [p, c] of A) hit += Math.min(c, B.get(p) ?? 0);
  return (2 * hit) / (a.length - 1 + b.length - 1);
}
const labelOf = (e) => norm(e.text ?? e.name);

/**
 * Pairs the elements of two lists. Returns { pairs: [{b, a, exact}], removed, added, shift }
 * where shift is the shared vertical offset in CSS px (0 when there is none).
 */
export function matchElements(before, after) {
  const pairs = []; const usedB = new Set(), usedA = new Set();
  // Pass 1: same role + name (or same words). Several alike (three "Delete" buttons): nearest first.
  const groups = new Map();
  before.forEach((e, i) => { const k = keyOf(e); if (k) { if (!groups.has(k)) groups.set(k, { b: [], a: [] }); groups.get(k).b.push(i); } });
  after.forEach((e, i) => { const k = keyOf(e); if (k && groups.has(k)) groups.get(k).a.push(i); });
  for (const { b, a } of groups.values()) {
    const cand = [];
    for (const i of b) for (const j of a) cand.push([dist(before[i].box, after[j].box), i, j]);
    cand.sort((x, y) => x[0] - y[0]);
    for (const [, i, j] of cand) if (!usedB.has(i) && !usedA.has(j)) { usedB.add(i); usedA.add(j); pairs.push({ b: before[i], a: after[j], exact: true }); }
  }
  // The shared offset: the most common non-zero change in top edge among exact pairs.
  const shift = findShift(pairs);
  // Pass 2: what is left, by overlap (also as it would sit after the shift) and name likeness.
  const cand = [];
  before.forEach((eb, i) => { if (usedB.has(i)) return; after.forEach((ea, j) => {
    if (usedA.has(j) || groupOf(eb) !== groupOf(ea)) return;
    const shifted = { ...eb.box, y: eb.box.y + shift };
    const ov = Math.max(iou(eb.box, ea.box), iou(shifted, ea.box));
    const sim = similarity(labelOf(eb), labelOf(ea));
    const sameRole = (eb.role ?? '') === (ea.role ?? '');
    const near = Math.min(dist(eb.box, ea.box), dist(shifted, ea.box));
    // Sure: sitting on top of each other. Likely: overlapping a little with a similar name, or a
    // renamed control of the same kind in the same place.
    let score = 0;
    if (ov >= 0.5 && sameRole) score = 2 + ov;
    else if (ov >= 0.15 && sim >= 0.3) score = 1 + sim;
    else if (sim >= 0.6 && near < 120 && sameRole) score = sim;
    if (score) cand.push([score, i, j]);
  }); });
  cand.sort((x, y) => y[0] - x[0]);
  for (const [, i, j] of cand) if (!usedB.has(i) && !usedA.has(j)) { usedB.add(i); usedA.add(j); pairs.push({ b: before[i], a: after[j], exact: false }); }
  return { pairs, removed: before.filter((_, i) => !usedB.has(i)), added: after.filter((_, i) => !usedA.has(i)), shift };
}

function findShift(pairs) {
  if (pairs.length < 2) return 0;
  const buckets = new Map();
  for (const p of pairs) { const dy = Math.round(p.a.box.y - p.b.box.y); if (Math.abs(dy) > 2) buckets.set(dy, (buckets.get(dy) ?? []).concat(p)); }
  let best = null;
  for (const [dy, ps] of buckets) {
    // Neighbouring values (±1) are the same shift measured on a half pixel.
    const n = [...buckets].filter(([k]) => Math.abs(k - dy) <= 1).reduce((s, [, v]) => s + v.length, 0);
    if (!best || n > best.n) best = { dy, n };
  }
  if (!best) return 0;
  return best.n >= 3 || (best.n >= 2 && best.n >= pairs.length * 0.5) ? best.dy : 0;
}

// ─── Classifying ─────────────────────────────────────────────────────────────
const BRAILLE = /^[\u2800-\u28ff\s]+$/;
const DURATION = /\b\d+\s?(?:d|h|m|s)\b/g;
// The mic's elapsed time is drawn as "0 : 11" (minutes and seconds in separate pieces), so spaces may sit around the colon.
const CLOCK = /\b\d{1,2} ?: ?\d{2}(?: ?: ?\d{2})?\s?(?:[AaPp][Mm])?/g;
const SPINNER = /[\u2800-\u28ff]/g;
// WHY two more (what-changed run 9, 2026-11-08): a running timer reads "For 9m 58s" in one picture and "For 10m"
// in the other (one duration became two words), and a progress line read "41% of 24,000 tokens" against "39%".
// Both count on from when the page opened, so they differ between any two pictures. A run of durations is one
// duration, and a bare percentage is progress; the words around them still count.
const PERCENT = /\b\d{1,3}(?:\.\d+)?%/g;
const steady = (t) => t.replace(SPINNER, '').replace(CLOCK, '#').replace(DURATION, '#').replace(PERCENT, '#').replace(/#(?:\s*#)+/g, '#').replace(/\s+/g, ' ').trim();
/** Words that change by themselves: a spinner glyph, a countdown or a clock time. True when the two texts are the same without those. */
export function volatileText(o, n) {
  return o !== n && (steady(o) === steady(n) || (RANDOM_PHRASES.has(o) && RANDOM_PHRASES.has(n)));
}
// WHY (what-changed run 2, 2026-11-03): the thinking line shows a phrase picked at random. shoot --freeze fixes
// the random sequence, but the two versions draw a different number of random numbers first, so "Calibrating"
// still faced "Perplexing" on the same screen. A swap between two of those phrases is not a change; the list is
// read from each side's own ThinkingIndicator.tsx so a phrase added or removed in the app is still known.
const RANDOM_PHRASES = new Set();
export function randomPhrasesFrom(source) {
  const list = /THINKING_LINES[^=]*=\s*\[([\s\S]*?)\]/.exec(source ?? '')?.[1] ?? '';
  return [...list.matchAll(/'([^']+)'|"([^"]+)"/g)].map((m) => m[1] ?? m[2]);
}
export function rememberRandomPhrases(phrases) { for (const p of phrases) RANDOM_PHRASES.add(p); }
const MOVE_TOL = 2;   // CSS px: smaller moves are rounding, not changes
const STYLE_PROPS = ['color', 'background', 'border', 'radius', 'font', 'opacity'];
const sameStyle = (p, a, b) => p === 'opacity' ? Math.abs(Number(a) - Number(b)) < 0.02 : a === b;

/** Changes for the matched pairs, plus the removed / added elements. */
export function classify({ pairs, removed, added, shift }) {
  const changes = [];
  const slid = [];     // `moved` changes, kept to spot a row pushed sideways as a whole
  const ignored = [];  // boxes of things that change by themselves: their pixels are explained too
  const fromY = [];   // after-side top edges of elements that rode along with the shift
  for (const { b, a } of pairs) {
    // A spinner is animation, not content: its glyph and colour differ between any two pictures.
    if (BRAILLE.test(b.text ?? '') && BRAILLE.test(a.text ?? '')) { ignored.push(a.box, b.box); continue; }
    const base = { role: a.role ?? b.role ?? null, name: a.name || b.name || '' };
    let wording = false;
    for (const field of ['text', 'title', 'placeholder']) {
      const o = norm(b[field]), n = norm(a[field]);
      if (o === n) continue;
      // A control whose words are empty on one side and an icon on the other is not a wording change we can show.
      if (field === 'text' && !o && !n) continue;
      // WHY skipped: a countdown ("resets in 2h 59m") and a braille spinner change on their own
      // between two pictures taken minutes apart; they are not changes to the app.
      wording = true;
      if (field === 'text' && volatileText(o, n)) { ignored.push(a.box, b.box); continue; }
      changes.push({ kind: 'text', ...base, ...(field === 'text' ? {} : { field }), oldText: o, newText: n, words: wordDiff(o, n), side: 'after', box: a.box, beforeBox: b.box });
    }
    const dy = a.box.y - b.box.y, dx = a.box.x - b.box.x;
    const rode = shift && Math.abs(dy - shift) <= 1.5;
    if (rode) fromY.push(a.box.y);
    // Wording changes resize and re-centre their own box: only a vertical move counts then.
    const moved = wording ? Math.abs(dy - (rode ? shift : 0)) > MOVE_TOL
      : Math.abs(dx) > MOVE_TOL || Math.abs(dy - (rode ? shift : 0)) > MOVE_TOL || Math.abs(a.box.w - b.box.w) > MOVE_TOL || Math.abs(a.box.h - b.box.h) > MOVE_TOL;
    // WHY not when the words changed too (2026-11-07 review: the same sentence was quoted twice, once as new words
    // and once as "is 172 px wider"): new words resize their own box; the words line already says what changed
    if (moved && !wording) {
      const m = { kind: 'moved', ...base, side: 'after', box: a.box, beforeBox: b.box };
      // Candidates for the sideways ride-along below: same size, same row, only pushed left/right.
      slid.push({ m, dx, plain: !wording && Math.abs(dy - (rode ? shift : 0)) <= MOVE_TOL && Math.abs(a.box.w - b.box.w) <= MOVE_TOL && Math.abs(a.box.h - b.box.h) <= MOVE_TOL });
      changes.push(m);
    }
    const styleChanges = STYLE_PROPS.filter((p) => !sameStyle(p, a.style?.[p], b.style?.[p])).map((p) => ({ prop: p, from: b.style?.[p], to: a.style?.[p] }));
    if (styleChanges.length) changes.push({ kind: 'restyled', ...base, styleChanges, side: 'after', box: a.box, beforeBox: b.box });
  }
  // WHY (what-changed run 5, chat#statusbar-cc): a clock reading changed width ("6:42pm" to "7:04pm"), so
  // every chip after it slid sideways by the same amount — one cause, seven `moved`. Elements that only slid
  // by one shared distance are the same kind of ride-along as the vertical shift: dropped from the list.
  const byDx = new Map();
  for (const x of slid) if (x.plain) { const k = Math.round(x.dx); const near = [...byDx.keys()].find((q) => Math.abs(q - k) <= 1) ?? k; byDx.set(near, (byDx.get(near) ?? []).concat(x)); }
  for (const group of byDx.values()) if (group.length >= 2) for (const x of group) { ignored.push(x.m.box, x.m.beforeBox); changes.splice(changes.indexOf(x.m), 1); }
  // `key` lets scrolledNotGone find the piece in the other side's out-of-view list; it is dropped there
  for (const e of removed) changes.push({ kind: 'removed', role: e.role ?? null, name: e.name, ...(e.text ? { oldText: e.text } : {}), side: 'before', box: e.box, key: keyOf(e) });
  for (const e of added) changes.push({ kind: 'added', role: e.role ?? null, name: e.name, ...(e.text ? { newText: e.text } : {}), side: 'after', box: e.box, key: keyOf(e) });
  return { changes: sameWordsMoved(changes), ignored, shift: shift || 0, shiftFromY: fromY.length ? Math.min(...fromY) : 0 };
}

// WHY (real v1.3.4 run, 2026-12-13): when the words of one button moved to another element (the phone header's session
// name went from its own button into the "Open menu" button), the matcher paired "Open menu" with the old name's place and
// reported the same words twice: once as new words on a button that had none, once as the old button gone. That read as two
// changes ("Words changed on a button" and "Gone: a button") on ~34 phone screens. Words that leave one element and appear
// in another on the same screen are one change: the words moved.
export function sameWordsMoved(changes) {
  const out = [...changes];
  const same = (a, b) => norm(a) && norm(a) === norm(b);
  for (const t of changes) {
    if (t.kind !== 'text' || t.field || t.hidden) continue;
    const gone = !t.newText && t.oldText ? 'removed' : !t.oldText && t.newText ? 'added' : null;
    if (!gone) continue;
    const words = gone === 'removed' ? t.oldText : t.newText;
    // the element that really appeared/vanished carries the same words
    const twin = out.find((x) => x.kind === (gone === 'removed' ? 'added' : 'removed') && same(gone === 'removed' ? x.newText ?? x.name : x.oldText ?? x.name, words));
    if (!twin) continue;
    out.splice(out.indexOf(t), 1);
    out.splice(out.indexOf(twin), 1, { kind: 'moved', role: twin.role ?? t.role ?? null, name: words, side: 'after', box: gone === 'added' ? t.box : twin.box, beforeBox: gone === 'added' ? twin.box : t.beforeBox });
  }
  return out;
}

// ─── Pixels ──────────────────────────────────────────────────────────────────
// Colour distance in the YIQ space (the measure pixelmatch uses), alpha blended over white.
function delta(d1, i1, d2, i2) {
  let r1 = d1[i1], g1 = d1[i1 + 1], b1 = d1[i1 + 2]; const a1 = d1[i1 + 3];
  let r2 = d2[i2], g2 = d2[i2 + 1], b2 = d2[i2 + 2]; const a2 = d2[i2 + 3];
  if (a1 < 255) { const f = a1 / 255; r1 = 255 + (r1 - 255) * f; g1 = 255 + (g1 - 255) * f; b1 = 255 + (b1 - 255) * f; }
  if (a2 < 255) { const f = a2 / 255; r2 = 255 + (r2 - 255) * f; g2 = 255 + (g2 - 255) * f; b2 = 255 + (b2 - 255) * f; }
  const y = (r1 - r2) * 0.29889531 + (g1 - g2) * 0.58662247 + (b1 - b2) * 0.11448223;
  const i = (r1 - r2) * 0.59597799 - (g1 - g2) * 0.2741761 - (b1 - b2) * 0.32180189;
  const q = (r1 - r2) * 0.21147017 - (g1 - g2) * 0.52261711 + (b1 - b2) * 0.31114694;
  return 0.5053 * y * y + 0.299 * i * i + 0.1957 * q * q;
}

/** Is this pixel unlike one of its four neighbours (a glyph edge, a border) rather than part of a flat area? */
function isEdge(d, i, w, x, y, h, limit) {
  if (x > 0 && delta(d, i, d, i - 4) > limit) return true;
  if (x < w - 1 && delta(d, i, d, i + 4) > limit) return true;
  if (y > 0 && delta(d, i, d, i - w * 4) > limit) return true;
  if (y < h - 1 && delta(d, i, d, i + w * 4) > limit) return true;
  return false;
}

/**
 * Which pixels of `A` really differ from `B`. A pixel counts only when it matches nothing in the
 * 3×3 neighbourhood on the other side, in either direction: that forgives anti-aliasing and a
 * one-pixel nudge of an edge, but not a new colour or a new line. Rows from `fromY` down are
 * compared against `B` shifted by `dyPx` (a row inserted above). Returns { mask, count }.
 */
export function diffPixels(A, B, { threshold = 0.1, dyPx = 0, fromY = 0 } = {}) {
  const w = A.width, h = A.height; const mask = new Uint8Array(w * h); let count = 0;
  const limit = 35215 * threshold * threshold;
  const da = A.data, db = B.data;
  for (let y = 0; y < h; y++) {
    // WHY skip the band a row was inserted into (dyPx rows ending at fromY): it holds new content with
    // nothing in the old picture to compare to — the `added` change already reports it.
    if (dyPx > 0 && y >= fromY - dyPx && y < fromY) continue;
    const ys = dyPx && y >= fromY ? y - dyPx : y;
    if (ys < 0 || ys >= B.height) continue;           // nothing to compare with (pushed in / out of view)
    for (let x = 0; x < w && x < B.width; x++) {
      const ia = (y * w + x) * 4, ib = (ys * B.width + x) * 4;
      if (da[ia] === db[ib] && da[ia + 1] === db[ib + 1] && da[ia + 2] === db[ib + 2] && da[ia + 3] === db[ib + 3]) continue;
      if (delta(da, ia, db, ib) <= limit) continue;
      // WHY two strengths: on a glyph edge (a pixel unlike its own neighbours) a sub-pixel text nudge
      // moves anti-aliased greys by ~40/255, so the neighbour test is looser there (measured on
      // settings/sound, where invisible 0.1 px text offsets lit up 1 000 pixels). In a flat area any
      // colour change beyond the strict limit counts.
      const edge = isEdge(da, ia, w, x, y, h, limit) || isEdge(db, ib, B.width, x, ys, B.height, limit);
      const lim = edge ? limit * 6 : limit;
      let aMatches = false, bMatches = false;
      for (let oy = -1; oy <= 1 && !(aMatches && bMatches); oy++) for (let ox = -1; ox <= 1; ox++) {
        const xb = x + ox, yb = ys + oy, xa = x + ox, ya = y + oy;
        if (!aMatches && xb >= 0 && xb < B.width && yb >= 0 && yb < B.height && delta(da, ia, db, (yb * B.width + xb) * 4) <= lim) aMatches = true;
        if (!bMatches && xa >= 0 && xa < w && ya >= 0 && ya < h && delta(db, ib, da, (ya * w + xa) * 4) <= lim) bMatches = true;
      }
      if (!(aMatches && bMatches)) { mask[y * w + x] = 1; count++; }
    }
  }
  return { mask, count };
}

/** Clears mask pixels inside the given boxes (picture pixels) and returns how many were cleared. */
function clearBoxes(mask, w, h, boxes) {
  let cleared = 0;
  for (const b of boxes) {
    const x0 = Math.max(0, Math.floor(b.x)), y0 = Math.max(0, Math.floor(b.y)), x1 = Math.min(w, Math.ceil(b.x + b.w)), y1 = Math.min(h, Math.ceil(b.y + b.h));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (mask[y * w + x]) { mask[y * w + x] = 0; cleared++; }
  }
  return cleared;
}

/** Groups the remaining pixels into regions (pixels within `gap` of each other join) and drops specks. */
export function regions(mask, w, h, { gap = 8, minPixels = 12, cell = 4 } = {}) {
  const cw = Math.ceil(w / cell), ch = Math.ceil(h / cell);
  const cells = new Int32Array(cw * ch).fill(-1); const stats = [];
  const on = new Uint8Array(cw * ch);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) on[Math.floor(y / cell) * cw + Math.floor(x / cell)] = 1;
  const reach = Math.max(1, Math.round(gap / cell));
  for (let c = 0; c < on.length; c++) {
    if (!on[c] || cells[c] >= 0) continue;
    const id = stats.length; stats.push({ x0: w, y0: h, x1: 0, y1: 0, count: 0 });
    const stack = [c]; cells[c] = id;
    while (stack.length) {
      const k = stack.pop(); const kx = k % cw, ky = (k / cw) | 0;
      for (let oy = -reach; oy <= reach; oy++) for (let ox = -reach; ox <= reach; ox++) {
        const nx = kx + ox, ny = ky + oy; if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
        const n = ny * cw + nx; if (on[n] && cells[n] < 0) { cells[n] = id; stack.push(n); }
      }
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) {
    const s = stats[cells[Math.floor(y / cell) * cw + Math.floor(x / cell)]];
    s.count++; if (x < s.x0) s.x0 = x; if (y < s.y0) s.y0 = y; if (x + 1 > s.x1) s.x1 = x + 1; if (y + 1 > s.y1) s.y1 = y + 1;
  }
  return stats.filter((s) => s.count >= minPixels).map((s) => ({ x: s.x0, y: s.y0, w: s.x1 - s.x0, h: s.y1 - s.y0, count: s.count }));
}

/**
 * WHY a shift found from the pixels (Destin, 2026-11-07, the spreadsheet that showed "159 spots" because the
 * sheet sat 12 px lower: "we should figure out this and similar cases"): content drawn inside an embedded
 * editor or canvas has no element list, so the element-based shift (findShift) never sees it move, and every
 * cell edge became its own box. Each picture row is summed into one number; the vertical offset that makes
 * the two pictures' rows line up again below the first difference is the shift. Returns { dy, fromY } in
 * picture pixels, or null. Kept only when re-comparing with that shift leaves under a fifth of the
 * differences (checked by the caller).
 */
function pixelShift(A, B, topY, maxDy = 60) {
  const w = Math.min(A.width, B.width);
  const sig = (P) => { const s = new Float64Array(P.height); for (let y = 0; y < P.height; y++) { let t = 0; for (let x = 0; x < w; x += 2) { const i = (y * P.width + x) * 4; t += P.data[i] + P.data[i + 1] + P.data[i + 2]; } s[y] = t; } return s; };
  const a = sig(A), b = sig(B);
  let best = 0, bestE = Infinity;
  // nearest offsets first, and only a strictly better one replaces it: of equally good offsets (a repeating
  // pattern of rows) the smallest move wins
  for (let k = 1; k <= 2 * maxDy; k++) {
    const dy = k % 2 ? (k + 1) / 2 : -k / 2;
    let e = 0, n = 0;
    for (let y = Math.max(topY, topY + dy); y < A.height && y - dy < B.height; y++) { e += Math.abs(a[y] - b[y - dy]); n++; }
    if (n > 20) { e /= n; if (e < bestE - 1e-9) { bestE = e; best = dy; } }
  }
  return best ? { dy: best, fromY: topY + Math.max(best, 0) } : null;
}

/**
 * WHY (2026-11-07 release audit: Browser settings listed "Saved sign-ins" as removed — a new section had only
 * pushed it below the dialog's edge): a piece that left the picture but is still in the screen, scrolled out of
 * view, is `scrolled`, not `removed`; one that came into view from below is `scrolled` too, not `added`.
 */
export function scrolledNotGone(changes, outBefore = [], outAfter = []) {
  // WHY close words count too (2026-11-07 review: "youcoded … 4 ▸" was pushed out of view, and the fixture's
  // count had become "7 ▸"): the same row with a number changed is still the same row
  const keys = (list) => (list ?? []).map((e) => ({ k: keyOf(e), g: groupOf(e), l: labelOf(e) })).filter((x) => x.k);
  const hidAfter = keys(outAfter), hidBefore = keys(outBefore);
  const has = (list, key, c) => list.some((x) => x.k === key || (x.g === (c.role ? 'ctl' : 'text') && similarity(x.l, norm(c.oldText ?? c.newText ?? c.name)) >= 0.7));
  return changes.map(({ key, ...c }) => {
    if (c.kind === 'removed' && key && has(hidAfter, key, c)) return { ...c, kind: 'scrolled', way: 'out' };
    if (c.kind === 'added' && key && has(hidBefore, key, c)) return { ...c, kind: 'scrolled', way: 'in' };
    return c;
  });
}

// ─── One screen ──────────────────────────────────────────────────────────────
const PAD = 3;   // CSS px of slack around an explained element
/**
 * before/after: { elements: [...]|null, png: PNG|null, bytes?: Buffer }. scale: picture px per CSS px.
 * Returns { changes, shift, mask?: { data, w, h } }.
 */
export function compareScreen(before, after, scale = 1, repeat = {}, opts = {}) {
  let changes = [], ignored = [], shift = 0, shiftFromY = 0, unstable = 0;
  const haveEls = Array.isArray(before.elements) && Array.isArray(after.elements);
  let matched = null;
  if (haveEls) { matched = matchElements(before.elements, after.elements); ({ changes, ignored, shift, shiftFromY } = classify(matched)); }
  changes = scrolledNotGone(changes, before.outOfView, after.outOfView);
  if (!before.png || !after.png) return { changes, shift };
  if (before.bytes && after.bytes && before.bytes.equals(after.bytes)) return { changes, shift };
  const A = after.png, B = before.png;
  if (A.width !== B.width || A.height !== B.height) {
    changes.push({ kind: 'pixels', role: null, name: 'picture size differs', side: 'after', box: { x: 0, y: 0, w: A.width / scale, h: A.height / scale } });
    return { changes, shift };
  }
  let { mask, count } = diffPixels(A, B, { dyPx: Math.round(shift * scale), fromY: Math.floor((shiftFromY - PAD) * scale) });
  // WHY "differs both ways" for a shift the elements found too (2026-11-07 review: the chat's content slid 12 px
  // over a wallpaper that stayed put, and ~40 boxes landed on unchanged scenery): what moved matches the moved
  // picture, what stayed (a wallpaper, a side panel) matches the unmoved one; only a pixel matching neither is new.
  if (shift && count) {
    const still = diffPixels(A, B);
    count = 0; for (let i = 0; i < mask.length; i++) { if (mask[i] && still.mask[i]) count++; else mask[i] = 0; }
  }
  if (!count) return { changes, shift };
  // What elements already explain: their boxes on both sides (and the before boxes as they sit after the shift).
  const boxes = [];
  for (const c of changes) for (const b of [c.box, c.beforeBox]) if (b) {
    for (const dy of c.beforeBox === b || c.side === 'before' ? [0, shift] : [0]) boxes.push({ x: (b.x - PAD) * scale, y: (b.y + dy - PAD) * scale, w: (b.w + 2 * PAD) * scale, h: (b.h + 2 * PAD) * scale });
  }
  // WHY (2026-11-07 review, the chat over its wallpaper): a small piece that rode along with the shift unchanged
  // is see-through in places, so the fixed wallpaper behind it matches neither the moved nor the unmoved picture.
  // Inside such a piece the shift explains it. Small only: a large container would hide real changes inside it.
  if (shift && matched) {
    const area = A.width * A.height / (scale * scale);
    for (const { a: ea, b: eb } of matched.pairs) {
      const rode = Math.abs(ea.box.y - eb.box.y - shift) <= 1 && Math.abs(ea.box.x - eb.box.x) <= 1 && Math.abs(ea.box.w - eb.box.w) <= 1 && Math.abs(ea.box.h - eb.box.h) <= 1;
      // RIDE: the bubble or card around a piece of text is not an element of its own, but its see-through
      // padding and soft shadow moved with the text (measured on the Meadow Mist chat: glass message bubbles over
      // a wallpaper; 14 px left the shadows above each bubble marked, 24 px covers them)
      const RIDE = 24;
      if (rode && ea.box.w * ea.box.h < 0.05 * area) boxes.push({ x: (ea.box.x - RIDE) * scale, y: (ea.box.y - RIDE) * scale, w: (ea.box.w + 2 * RIDE) * scale, h: (ea.box.h + 2 * RIDE) * scale });
    }
  }
  // WHY wider sideways (2026-11-07: the thinking bubble's random phrase is ignored as words, yet the bubble around
  // it grew with the longer phrase and its edge was marked): words that change by themselves take their bubble
  // (24 px sideways, 12 px up and down: the bubble's padding; measured on the Meadow Mist thinking bubble)
  const SIDE = 24, UPDOWN = 12;
  for (const b of ignored) boxes.push({ x: (b.x - SIDE) * scale, y: (b.y - UPDOWN) * scale, w: (b.w + 2 * SIDE) * scale, h: (b.h + 2 * UPDOWN) * scale });
  clearBoxes(mask, A.width, A.height, boxes);
  let found = regions(mask, A.width, A.height);
  // Many scattered differences and no shift from the elements: try a shift found from the pixels.
  let pixMoved = 0;
  if (!shift && found.length && (found.length >= 8 || count >= 0.01 * A.width * A.height)) {
    const top = Math.min(...found.map((r) => r.y));
    const bottom = Math.max(...found.map((r) => r.y + r.h));
    const ps = pixelShift(A, B, top);
    // WHY the height test: a large enough offset "explains" any one new block by skipping over it (the rows a
    // shift opens up are not compared). A real shift moves far more content than the gap it opens.
    if (ps && bottom - top > 3 * Math.abs(ps.dy)) {
      // WHY "differs both ways": often only part of the window moved (the sheet slid down while the side
      // panels stayed), so a pixel is explained when it matches either the unmoved or the moved picture.
      const again = diffPixels(A, B, { dyPx: ps.dy, fromY: ps.fromY });
      let both = 0; for (let i = 0; i < mask.length; i++) { if (mask[i] && again.mask[i]) both++; else again.mask[i] = 0; }
      // two thirds: a moved sheet above a bar that stayed put leaves an honest strip where they meet
      if (both < count / 3) {
        pixMoved = count - both;
        mask = again.mask; count = both; clearBoxes(mask, A.width, A.height, boxes); found = regions(mask, A.width, A.height);
        shift = round1(ps.dy / scale); shiftFromY = round1(ps.fromY / scale);
      }
    }
  }
  // WHY (Office editor caret): the editor draws a blinking text cursor on its own canvas, which no style
  // can hide. A region a few pixels wide and one text line tall on an office screen is that cursor.
  // The terminal's block cursor is wider than a text caret, so its limit is wider (2026-11-07: chat/terminal).
  // WHY 48 on Office (v1.3.4 run, 2026-11-26): the cursor beside a document's heading is 43 px tall; 26 let it through.
  if (opts.ignoreCaret) { const wide = opts.ignoreCaret === 'block' ? 12 : 5; const n = found.length; const tall = opts.ignoreCaret === 'line' ? 48 : 26; found = found.filter((r) => !(r.w <= wide * scale && r.h <= tall * scale)); unstable += n - found.length; }
  const inElAny = (r) => opts.els.some((e) => r.x / scale < e.box.x + e.box.w && e.box.x < (r.x + r.w) / scale && r.y / scale < e.box.y + e.box.h && e.box.y < (r.y + r.h) / scale);
  // WHY (2026-11-07: a 4 px speck drifting in the Halftone backdrop marked two status-bar screens): a speck this
  // small that touches no piece of the screen is backdrop. One inside a piece (a status dot on a button) stays.
  if (opts.els) {
    // WHY (2026-11-07 review: "Other visual changes in 17 places" on trees and sky behind the glass bubbles of a
    // chat that slid 12-26 px): after a shift, a difference that touches no piece of the screen is the wallpaper
    // showing through what moved, not a change
    if (shift) { const n = found.length; found = found.filter((r) => inElAny(r)); unstable += n - found.length; }
    const inEl = (r) => opts.els.some((e) => r.x / scale < e.box.x + e.box.w && e.box.x < (r.x + r.w) / scale && r.y / scale < e.box.y + e.box.h && e.box.y < (r.y + r.h) / scale);
    const n = found.length; found = found.filter((r) => !(r.w <= 5 * scale && r.h <= 5 * scale && !inEl(r))); unstable += n - found.length;
  }
  // WHY (flicker filter): `repeat.before/after` are a second picture of the same screen from the
  // SAME side. Where a side's own two pictures differ, that side is unstable (a glow, a blinking
  // thing, a late-loading image), so a difference there says nothing about the release. A change
  // touching such a spot is dropped and counted — pixel regions and element changes alike.
  const flicker = repeat.before || repeat.after ? flickerMask(A, B, repeat) : null;
  // WHY: a shift found from the pixels where a side's own two pictures also differ below it is the page
  // still settling (measured: the Meadow Mist spreadsheet slid 18 px between two pictures of the SAME code),
  // so it is not a change between versions.
  if (flicker && pixMoved) {
    let shaky = 0; const y0 = Math.floor(shiftFromY * scale) * A.width;
    for (let i = y0; i < flicker.length; i++) if (flicker[i]) shaky++;
    if (shaky > pixMoved / 5) { shift = 0; shiftFromY = 0; unstable += 1; }
  }
  if (flicker) {
    // WHY 12 CSS px (2026-11-07: the thinking bubble's spinner dots sat just beside its flickering phrase and were
    // marked): a spot this close to one that changes by itself belongs to the same moving thing
    const near = Math.round(12 * scale);
    const kept = found.filter((r) => !touches(flicker, A.width, A.height, r, near));
    unstable += found.length - kept.length; found = kept;
    const css = (b) => ({ x: b.x * scale, y: b.y * scale, w: b.w * scale, h: b.h * scale });
    // WHY whole pictures (v1.3.4 run, 2026-11-26: the welcome mascot, which sways by script that no style can pause, left
    // 8 specks on its hands and feet after 3 others were dropped as flicker): when a side's own two pictures differ
    // anywhere inside a picture on the screen, that picture moves by itself, so every speck inside it is the same motion.
    const moving = (opts.els ?? []).filter((e) => e.kind === 'image' && e.box && touches(flicker, A.width, A.height, css(e.box), 0));
    if (moving.length) {
      const inside = (r, e) => r.x >= e.box.x * scale - 2 && r.y >= e.box.y * scale - 2 && r.x + r.w <= (e.box.x + e.box.w) * scale + 2 && r.y + r.h <= (e.box.y + e.box.h) * scale + 2;
      const n = found.length; found = found.filter((r) => !moving.some((e) => inside(r, e))); unstable += n - found.length;
    }
    const stays = (c) => !(c.box && touches(flicker, A.width, A.height, css(c.box), 4)) && !(c.beforeBox && touches(flicker, A.width, A.height, css(c.beforeBox), 4));
    const keptEls = changes.filter((c) => c.kind === 'pixels' || stays(c));
    unstable += changes.length - keptEls.length; changes = keptEls;
  }
  if (!found.length) return { changes, shift, shiftFromY, unstable };
  // Only the surviving regions stay in the mask picture.
  const keep = new Uint8Array(mask.length);
  for (const r of found) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (mask[y * A.width + x]) keep[y * A.width + x] = 1;
  for (const r of found) changes.push({ kind: 'pixels', role: null, name: '', side: 'after', box: { x: round1((r.x - 1) / scale), y: round1((r.y - 1) / scale), w: round1((r.w + 2) / scale), h: round1((r.h + 2) / scale) } });
  return { changes, shift, shiftFromY, unstable, mask: { data: keep, w: A.width, h: A.height } };
}

/** Pixels where a side's picture differs from its own repeat (same size only). */
function flickerMask(A, B, repeat) {
  const out = new Uint8Array(A.width * A.height);
  for (const [pic, again] of [[A, repeat.after], [B, repeat.before]]) {
    if (!again || again.width !== pic.width || again.height !== pic.height) continue;
    const { mask } = diffPixels(pic, again);
    for (let i = 0; i < mask.length; i++) if (mask[i]) out[i] = 1;
  }
  return out;
}
function touches(mask, w, h, r, pad) {
  for (let y = Math.max(0, r.y - pad); y < Math.min(h, r.y + r.h + pad); y++) for (let x = Math.max(0, r.x - pad); x < Math.min(w, r.x + r.w + pad); x++) if (mask[y * w + x]) return true;
  return false;
}
const round1 = (n) => Math.round(n * 10) / 10;

function writeMask(file, { data, w, h }) {
  const png = new PNG({ width: w, height: h });
  for (let i = 0; i < data.length; i++) { const o = i * 4; if (data[i]) { png.data[o] = 255; png.data[o + 1] = 40; png.data[o + 2] = 120; png.data[o + 3] = 255; } }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, PNG.sync.write(png));
}

// ─── A whole run ─────────────────────────────────────────────────────────────
function findPictures(root) {
  const found = new Map();   // "name|theme" -> png path
  if (!existsSync(root)) return found;
  const walk = (dir) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (!n.endsWith('.png') || n.endsWith('.elements.json') || n.startsWith('sheet-')) continue;
      found.set(`${relative(root, dirname(p)).split(/[\\/]/).join('/')}|${n.slice(0, -4)}`, p);
    }
  };
  walk(root);
  return found;
}
const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };

function failures(side) {
  const m = readJson(join(side, 'manifest.json')); const out = new Map();
  for (const r of Array.isArray(m) ? m : []) out.set(`${r.name}|${r.theme}`, r.ok ? null : r.reason || 'not taken');
  return out;
}
/** Which pictures the screen list marks as new in the app (shoot writes `newIn` into the record). */
function newMarks(side) {
  const m = readJson(join(side, 'manifest.json')); const out = new Map();
  for (const r of Array.isArray(m) ? m : []) if (r.newIn) out.set(`${r.name}|${r.theme}`, r.newIn);
  return out;
}
/** The screen list's plain sentence for each new picture (shoot writes `whatsNew` beside `newIn`). */
function whatsNewOf(side) {
  const m = readJson(join(side, 'manifest.json')); const out = new Map();
  for (const r of Array.isArray(m) ? m : []) if (r.whatsNew) out.set(`${r.name}|${r.theme}`, r.whatsNew);
  return out;
}
/** Each picture's panel box (CSS pixels): the part of the window that IS this screen (shoot's mark). */
function panels(side) {
  const m = readJson(join(side, 'manifest.json')); const out = new Map();
  for (const r of Array.isArray(m) ? m : []) if (r.ok && r.panel) out.set(`${r.name}|${r.theme}`, r.panel);
  return out;
}

/**
 * WHY (2026-11-07: Browser settings marked "Saved sign-ins" and the new heading as 5 px slivers peeking in at the
 * dialog's bottom edge, where no one can read them): a piece shown less than 8 px, or less than half, inside its
 * screen's panel is at the edge, not on the picture. Its change is dropped and counted; a shift is kept.
 */
/**
 * WHY (2026-11-07 review: Full auto listed its title and close button "moved 10 px up" because the dialog grew one
 * sentence taller and re-centred): when a screen has a real change, small moves (under 12 px every way) are its
 * knock-on effects, not news. A screen whose only changes are small moves keeps them.
 */
export function dropSmallMoves(changes) {
  const small = (c) => c.kind === 'moved' && c.box && c.beforeBox && ['x', 'y', 'w', 'h'].every((k) => Math.abs(c.box[k] - c.beforeBox[k]) < 12);
  if (changes.every((c) => small(c) || c.kind === 'pixels')) return { changes, small: 0 };
  const kept = changes.filter((c) => !small(c));
  return { changes: kept, small: changes.length - kept.length };
}

export function dropEdgeSlivers(changes, panelBefore, panelAfter) {
  const seen = (b, p) => { if (!b || !p) return true; const h = Math.min(b.y + b.h, p.y + p.h) - Math.max(b.y, p.y); return h >= 8 && h >= b.h / 2; };
  const kept = [];
  for (const c of changes) {
    if (c.kind === 'pixels' || seen(c.box, (c.side === 'before' ? panelBefore : panelAfter)) || (c.beforeBox && seen(c.beforeBox, panelBefore) && c.kind !== 'added')) { kept.push(c); continue; }
    // WHY (2026-11-08 review: the browser settings' new "Sites where it can send forms" section showed only the top
    // of its heading at the bottom edge, and the screen read "unchanged"): words only one side has are still news
    // when barely in view; they are listed as below the visible part, without a mark on a sliver.
    const words = c.kind === 'added' ? c.newText ?? c.name : c.kind === 'removed' ? c.oldText ?? c.name : '';
    if (words && norm(words).length > 3) { const { box, beforeBox, ...rest } = c; kept.push({ ...rest, hidden: true }); }
  }
  return { changes: kept, edge: changes.length - kept.length };
}

const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/**
 * WHY (Destin, 2026-11-05, a theme popup flagged "Changed" for a speck in the blurred page behind it:
 * "we're attributing the change to the wrong page"): a popup's picture also shows the page under it, and
 * that page is its own screen with its own comparison. When the screen's panel covers well under the whole
 * window (a popup, a menu, a card), only changes touching that panel on either side belong to this screen;
 * the rest are dropped and counted as `outside`. A full-window screen, or a panel box too small to be real
 * (a 12 px mark is a misplaced mark, not the screen), keeps everything rather than guessing.
 */
export function keepInsidePanel(changes, panelBefore, panelAfter, vw, vh) {
  const ps = [panelBefore, panelAfter].filter((p) => p && p.w >= 40 && p.h >= 40);
  if (!ps.length || !vw || !vh || ps.every((p) => p.w * p.h >= 0.6 * vw * vh)) return { changes, outside: 0 };
  const PADC = 4; // a change hugging the panel's edge (its shadow, its border) still belongs to it
  const grow = (p) => ({ x: p.x - PADC, y: p.y - PADC, w: p.w + 2 * PADC, h: p.h + 2 * PADC });
  // WHY half, for pixel spots (what-changed run 9, 2026-11-08: office/versions marked a 41 px smudge of the blurred
  // page beside the popup because its last pixel touched the popup's edge): an element belongs to the popup when it
  // touches it, but a spot of pixels only when most of it lies on the popup.
  const share = (b, p) => { const w = Math.min(b.x + b.w, p.x + p.w) - Math.max(b.x, p.x), h = Math.min(b.y + b.h, p.y + p.h) - Math.max(b.y, p.y); return w > 0 && h > 0 ? (w * h) / (b.w * b.h || 1) : 0; };
  const on = (c, b, p) => (c.kind === 'pixels' ? share(b, grow(p)) >= 0.5 : hits(b, grow(p)));
  const kept = changes.filter((c) => [c.box, c.beforeBox].some((b) => b && ps.some((p) => on(c, b, p))));
  return { changes: kept, outside: changes.length - kept.length };
}

/**
 * Words that exist only out of view, on one side: below the visible part of the screen's own scrolling panel.
 * Returns changes with `hidden: true` and no box (they are not on the picture).
 *
 * WHY (what-changed run 9, 2026-11-08 review: About's stats gained a paragraph below its fold and the screen read
 * "unchanged"): the pictures only show the top of a scrolling panel, so a change further down was invisible to
 * the comparison. Only words scrolled away inside the screen's own panel count (`why: 'scrolled'`, its scrolling
 * area mostly on the panel): what a popup covers, or the page behind it scrolled away, is that page's business.
 * A word on either side, in view or not, that the other side also has is no change; a near match is a rewording.
 */
export function hiddenChanges(b, a, panelB, panelA, vw, vh) {
  const small = (p) => p && p.w >= 40 && p.h >= 40 && p.w * p.h < 0.6 * vw * vh;
  const share = (r, p) => { const w = Math.min(r.x + r.w, p.x + p.w + 4) - Math.max(r.x, p.x - 4), h = Math.min(r.y + r.h, p.y + p.h + 4) - Math.max(r.y, p.y - 4); return w > 0 && h > 0 ? (w * h) / (r.w * r.h || 1) : 0; };
  const ours = (e, p) => e.why === 'scrolled' && e.area && (!small(p) || share(e.area, p) >= 0.8);
  const word = (e) => norm(e.text ?? e.name);
  const all = (d) => new Set([...(d.elements ?? []), ...(d.outOfView ?? [])].map(word).filter(Boolean).map(steady));
  const only = (d, p, other) => {
    const seen = all(other);
    const list = [...new Set((d.outOfView ?? []).filter((e) => ours(e, p)).map(word).filter((t) => t.length > 3 && !seen.has(steady(t)) && !RANDOM_PHRASES.has(t)))];
    // A block's words are also its pieces' words: keep the pieces, drop a block that contains one of them.
    return list.filter((t) => !list.some((u) => u !== t && t.includes(u)));
  };
  const gone = only(b, panelB, a), fresh = only(a, panelA, b);
  const out = [], used = new Set();
  for (const n of fresh) {
    let best = null, bs = 0.5;
    // A line that only grew ("Offline" → "Offline · Last used Oct 11") is a rewording too.
    for (const o of gone) { if (used.has(o)) continue; const sc = n.startsWith(o) || n.endsWith(o) || o.startsWith(n) || o.endsWith(n) ? 0.9 : similarity(o, n); if (sc > bs) { bs = sc; best = o; } }
    if (best) { used.add(best); out.push({ kind: 'text', role: null, name: n, oldText: best, newText: n, words: wordDiff(best, n), side: 'after', hidden: true }); }
    else out.push({ kind: 'added', role: null, name: n, newText: n, side: 'after', hidden: true });
  }
  for (const o of gone) if (!used.has(o)) out.push({ kind: 'removed', role: null, name: o, oldText: o, side: 'before', hidden: true });
  return out;
}

/**
 * Drops wording changes whose words a side's own repeat picture does not show. Returns { changes, dropped }.
 *
 * WHY (what-changed run 9, 2026-11-08): screens of something in progress (voice typing word by word with its
 * timer, a model loading) catch a different moment in every picture: "0 : 13" against "0 : 11", "Preparing"
 * against "Loading". The pixel flicker check missed them because growing text lands in new places. A screen's
 * second picture of the SAME code is the test: words that are not in it change by themselves, not between
 * versions. Without a repeat picture (or element list) nothing is dropped.
 */
export function dropUnsteadyWords(changes, beforeAgain, afterAgain) {
  const texts = (els) => (els ? new Set(els.flatMap((e) => [e.text, e.name, e.title, e.placeholder]).filter(Boolean).map((t) => String(t).replace(/\s+/g, ' ').trim())) : null);
  const tb = texts(beforeAgain), ta = texts(afterAgain);
  const missing = (set, t) => set && t && !set.has(String(t).replace(/\s+/g, ' ').trim());
  const kept = changes.filter((c) => {
    if (c.kind === 'text') return !(missing(tb, c.oldText) || missing(ta, c.newText));
    if (c.kind === 'added') return !missing(ta, c.newText ?? c.name);
    if (c.kind === 'removed') return !missing(tb, c.oldText ?? c.name);
    return true;
  });
  return { changes: kept, dropped: changes.length - kept.length };
}

export function compareRun(run, { beforeLabel, afterLabel } = {}) {
  run = resolve(run);
  const meta = readJson(join(run, 'run.json')) ?? {};
  for (const dir of [meta.before?.dir, meta.after?.dir]) {
    try { rememberRandomPhrases(randomPhrasesFrom(readFileSync(join(dir, 'desktop/src/renderer/components/ThinkingIndicator.tsx'), 'utf8'))); } catch { /* no checkout recorded: the phrases stay unknown */ }
  }
  const B = findPictures(join(run, 'before')), A = findPictures(join(run, 'after'));
  // Second pictures from each side (the flicker filter): before-2/ and after-2/, present only when the wrapper took them.
  const B2 = findPictures(join(run, 'before-2')), A2 = findPictures(join(run, 'after-2'));
  const failB = failures(join(run, 'before')), failA = failures(join(run, 'after'));
  const panB = panels(join(run, 'before')), panA = panels(join(run, 'after'));
  const newA = newMarks(join(run, 'after'));
  const wnA = whatsNewOf(join(run, 'after'));
  const keys = new Set([...B.keys(), ...A.keys(), ...[...failB].filter(([, v]) => v).map(([k]) => k), ...[...failA].filter(([, v]) => v).map(([k]) => k)]);
  const screens = [];
  for (const key of [...keys].sort()) {
    const [name, theme] = key.split('|');
    const rel = (side, p) => (p ? join(side, name, `${theme}.png`) : undefined);
    const entry = { name, theme };
    if (failA.get(key)) { screens.push({ ...entry, status: 'failed', reason: `after: ${failA.get(key)}` }); continue; }
    // WHY first, before any comparing (run 3, 2026-12-08: 303 of 362 "changed" pictures were screens the list marks
    // new): the release's practice page still opens for a state it has never heard of and shows its plain page, so
    // a new notice was compared with an empty page and read as a change, or failed on a button the release lacks.
    // A screen the list marks new is NEW whatever the release side managed to photograph.
    if (newA.get(key) === 'after' && A.has(key)) {
      const label = beforeLabel ?? meta.before?.label ?? 'the before side', what = wnA.get(key);
      screens.push({ ...entry, status: 'new', reason: `new since ${label}`, ...(what ? { whatsNew: what } : {}), after: rel('after', true) }); continue;
    }
    // WHY two kinds of release failure (2026-11-08 review): a release that has no way to open a screen (its code
    // predates the screen's photo switch, or the part is not in it) can never be pictured — that is "no release
    // picture", with the real reason. A time-out or a crash is a failed picture, to take again.
    if (failB.get(key) && A.has(key)) {
      const why = failB.get(key), label = beforeLabel ?? meta.before?.label ?? 'the before side';
      if (/no opener registered|its mark is not on the page|is not in this release/.test(why)) {
        // WHY (2026-11-27): a screen marked new that the release tried and could not open is NEW; unmarked, it is only "no release picture".
        const isNew = newA.get(key) === 'after', what = isNew ? wnA.get(key) : null;
        screens.push({ ...entry, status: isNew ? 'new' : 'nobefore', reason: isNew ? `new since ${label}` : `${label} cannot open it for a picture (${why})`, ...(what ? { whatsNew: what } : {}), after: rel('after', true) }); continue;
      }
      screens.push({ ...entry, status: 'failed', reason: `before: ${why}` }); continue;
    }
    // WHY two kinds (2026-11-07 review: ~80% of "new" screens existed in the release but were only added to the
    // photo list later): `new` only when the screen list marks the screen new (newIn: 'after'); otherwise the
    // release simply has no picture of it, `nobefore`, which is not a change and not news.
    if (!B.has(key) && A.has(key)) {
      const label = beforeLabel ?? meta.before?.label ?? 'the before side';
      const isNew = newA.get(key) === 'after';
      const what = isNew ? wnA.get(key) : null;
      screens.push({ ...entry, status: isNew ? 'new' : 'nobefore', reason: isNew ? `new since ${label}` : `no picture of it from ${label} (not on its photo list)`, ...(what ? { whatsNew: what } : {}), after: rel('after', true) }); continue;
    }
    if (B.has(key) && !A.has(key)) { screens.push({ ...entry, status: 'removed', reason: 'not in the after side', before: rel('before', true) }); continue; }
    if (!B.has(key) && !A.has(key)) continue;
    const side = (map, dir) => {
      const png = map.get(key); const bytes = readFileSync(png);
      const meta = readJson(png.replace(/\.png$/, '.elements.json'));
      return { bytes, png: PNG.sync.read(bytes), elements: meta?.elements ?? null, outOfView: meta?.outOfView ?? [], meta };
    };
    const b = side(B, 'before'), a = side(A, 'after');
    const scale = a.meta?.scale ?? meta.scale ?? 1.5;
    const again = (map) => (map.has(key) ? PNG.sync.read(readFileSync(map.get(key))) : null);
    // A repeat's out-of-view words count too: a word below the fold is still on its screen.
    const againEls = (map) => { const m = map.has(key) ? readJson(map.get(key).replace(/\.png$/, '.elements.json')) : null; return m?.elements ? [...m.elements, ...(m.outOfView ?? [])] : null; };
    const r = compareScreen(b, a, scale, { before: again(B2), after: again(A2) }, { ignoreCaret: name.startsWith('office/') ? 'line' : name.startsWith('chat/terminal') ? 'block' : false, els: [...(b.elements ?? []), ...(a.elements ?? [])] });
    const vp = a.meta?.viewport ?? { w: a.png.width / scale, h: a.png.height / scale };
    const inside = keepInsidePanel(r.changes, panB.get(key), panA.get(key), vp.w, vp.h);
    // A shift that lies outside the panel (the page behind moved) is the page's business too.
    if (inside.outside && !inside.changes.length) r.shift = 0;
    const edge = dropEdgeSlivers(inside.changes, panB.get(key), panA.get(key));
    r.changes = dropSmallMoves(edge.changes).changes;
    r.changes.push(...hiddenChanges(b, a, panB.get(key), panA.get(key), vp.w, vp.h));
    const steadyWords = dropUnsteadyWords(r.changes, againEls(B2), againEls(A2));
    r.changes = steadyWords.changes; r.unstable = (r.unstable ?? 0) + steadyWords.dropped;
    // WHY (2026-11-07 audit: office/presentation, document and spreadsheet settle into one of two layouts, 10-18 px
    // apart, between pictures of the SAME code): on an Office screen a shift with nothing else is that settling
    // WHY proven, not assumed (independent audit, 2026-12-08: presentation, document-comments and spreadsheet-comments
    // read "unchanged" while their pictures differed by 160-380 thousand pixels, and nothing had checked): the shift is
    // dismissed only when a side's OWN second picture shows it settling differently. With no second pictures yet the
    // screen stays "changed", which is what makes the repeat pass take them; with both sides steady it is a real move.
    if (name.startsWith('office/') && r.shift && !r.changes.length) {
      const settles = (first, map, label) => {
        if (!map.has(key)) return false;
        const s2 = side(map, label);
        if (s2.png.width !== first.png.width || s2.png.height !== first.png.height) return true;
        const rr = compareScreen(first, s2, scale, {}, { ignoreCaret: 'line', els: [...(first.elements ?? []), ...(s2.elements ?? [])] });
        return !!(rr.shift || rr.changes.length);
      };
      if (settles(b, B2, 'before-2') || settles(a, A2, 'after-2')) { r.shift = 0; r.unstable = (r.unstable ?? 0) + 1; }
    }
    // WHY the repeat pair gets a vote (v1.3.4 run, 2026-11-26): some screens show a state that moves on by itself (a
    // "Reconnecting…" line that becomes "Can't reach your computer", an install that finishes). On a busy machine one
    // side was caught earlier than the other and the pair read as a change; each side's own two pictures can agree
    // (both early, or both late) so the flicker check above saw nothing. A real change shows in EVERY pair. When the
    // second pictures of the two sides show no difference at all, the first pair's difference was the moment, not the code.
    if ((r.changes.length || r.shift) && B2.has(key) && A2.has(key)) {
      const b2 = side(B2, 'before-2'), a2 = side(A2, 'after-2');
      if (b2.png.width === a2.png.width && b2.png.height === a2.png.height) {
        const r2 = compareScreen(b2, a2, scale, {}, { ignoreCaret: name.startsWith('office/') ? 'line' : name.startsWith('chat/terminal') ? 'block' : false, els: [...(b2.elements ?? []), ...(a2.elements ?? [])] });
        // WHY the words below the fold vote too (run 3, 2026-12-08: the new "Model folders" section, below the fold of
        // local model settings, was wiped as a passing moment because this second look only compared what is in view).
        const hid2 = hiddenChanges(b2, a2, panB.get(key), panA.get(key), vp.w, vp.h);
        if (!r2.changes.length && !r2.shift && !hid2.length) { r.unstable = (r.unstable ?? 0) + r.changes.length + (r.shift ? 1 : 0); r.changes = []; r.shift = 0; r.mask = null; }
      }
    }
    const row = { ...entry, status: r.changes.length || r.shift ? 'changed' : 'unchanged', before: rel('before', true), after: rel('after', true), scale, ...(r.shift ? { shift: { y: r.shift, ...(r.shiftFromY ? { fromY: r.shiftFromY } : {}) } } : {}), changes: r.changes, ...(r.unstable ? { unstable: r.unstable } : {}), ...(inside.outside ? { outside: inside.outside } : {}), ...(edge.edge ? { edge: edge.edge } : {}) };
    if (!b.elements || !a.elements) row.reason = 'no element lists beside the pictures: pixels only';
    if (r.mask) { const mf = join('diff', name, `${theme}.mask.png`); writeMask(join(run, mf), r.mask); row.mask = mf; }
    screens.push(row);
  }
  const git = (dir) => { try { return spawnSync('git', ['-C', dir, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim() || undefined; } catch { return undefined; } };
  const out = {
    before: { label: beforeLabel ?? meta.before?.label ?? 'before', commit: meta.before?.commit ?? (meta.before?.dir ? git(meta.before.dir) : undefined) },
    after: { label: afterLabel ?? meta.after?.label ?? 'after', commit: meta.after?.commit ?? (meta.after?.dir ? git(meta.after.dir) : undefined) },
    generatedAt: new Date().toISOString(), themes: [...new Set(screens.map((s) => s.theme))].sort(), screens,
  };
  writeFileSync(join(run, 'changes.json'), JSON.stringify(out, null, 1));
  return out;
}

export function summaryLine(out) {
  const n = (s) => out.screens.filter((x) => x.status === s).length;
  return `${n('changed')} changed · ${n('unchanged')} unchanged · ${n('new')} new · ${n('nobefore')} with no release picture · ${n('removed')} removed · ${n('failed')} failed (${out.screens.length} pictures)`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
  const beforeLabel = flag('--before-label'), afterLabel = flag('--after-label');
  if (!args[0]) { console.error('usage: compare.mjs <run folder> [--before-label X] [--after-label Y]'); process.exit(2); }
  const t0 = Date.now(); const out = compareRun(args[0], { beforeLabel, afterLabel });
  console.log(`${summaryLine(out)} · compared in ${((Date.now() - t0) / 1000).toFixed(1)}s → ${join(resolve(args[0]), 'changes.json')}`);
}
