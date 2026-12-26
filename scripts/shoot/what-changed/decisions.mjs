// decisions.mjs — Destin's Keep / Not this answers for one what-changed run, and the verdict on them.
//
// WHY (Destin, 2026-11-01/02 deck 1 Q-10, 2026-11-12 deck 3 Q-8, 2026-12-13 takeover Q-3): before each release every
// changed or new screen gets Keep or Not this from him, in both themes, and the release waits until every one is
// answered. The first version (a stand-alone viewer) saved a file nobody read, so "the release waits" was never true.
// This file is the one place that knows the file's shape; the board's save route (scripts/manage.mjs) writes through
// it and the release check (release-check.mjs) reads through it, so they cannot disagree.
//
// File: <run>/decisions.json
//   { run, generatedAt, after, required: { <key>: { places: [<screen name>…], label, kind: 'change'|'new' } },
//     answers: { <key>: { verdict: 'keep'|'not-this', note, places, fingerprint, decidedAt } } }
// - A key is one entry on the Screens tab: one change (it can show in many places) or one new situation. The tab
//   works the keys out (it alone knows which differences are too small to ask about) and sends them as `required`.
// - `fingerprint` is a hash of the "after" pictures of the entry's places. If a picture is retaken and differs, the old
//   answer stops counting: he answered a different picture.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const DECISIONS_FILE = 'decisions.json';
export const VERDICTS = ['keep', 'not-this'];

// WHY the same list as pages/work-board/renderer/make_changes.py NOT_SHIPPED: the board never shows these screens, so
// a failed picture of one must not hold up a release (nobody could answer or retake it from the board).
const NOT_SHIPPED = [/^pages\/(page|focus)\/page-/, /^dev\/(icons|pills|open-tasks)(#|$)/];
export const shipped = (name) => !NOT_SHIPPED.some((r) => r.test(name));

// WHY (Destin, 2026-12-19: "Leave them out"): the developer notification (toast) gallery is a page for developers; they stay on the
// Screens tab but are not put to him in the release deck, so the release check must not wait on an answer for them either.
// ONE list for both: the deck generator (review-deck.mjs) and evaluate() below read it, so they cannot disagree.
const LEFT_OUT_OF_REVIEW = [/^dev\/toast(#|$)/];
export const inReview = (name) => !LEFT_OUT_OF_REVIEW.some((r) => r.test(name));

export function readChanges(run) {
  const file = join(run, 'changes.json');
  if (!existsSync(file)) throw new Error(`${run} has no changes.json: it is not a what-changed run (make one with node scripts/shoot/what-changed.mjs).`);
  return JSON.parse(readFileSync(file, 'utf8'));
}

function readRunInfo(run) {
  try { return JSON.parse(readFileSync(join(run, 'run.json'), 'utf8')); } catch { return null; }
}

// WHY a cache by file and modified time: one wide change names 100+ situations; hashing their pictures on every click
// would take seconds. A retaken picture has a new modified time, so it is hashed again.
const HASHES = new Map();
function hashFile(file) {
  if (!file || !existsSync(file)) return '-';
  const st = statSync(file);
  const hit = HASHES.get(file);
  if (hit && hit.mtime === st.mtimeMs && hit.size === st.size) return hit.hash;
  const hash = createHash('sha1').update(readFileSync(file)).digest('hex');
  HASHES.set(file, { mtime: st.mtimeMs, size: st.size, hash });
  return hash;
}

/** A hash of what the entry's places look like now (their "after" pictures and status, in every theme). */
export function fingerprint(run, changes, places) {
  const want = new Set(places);
  const lines = changes.screens.filter((s) => want.has(s.name))
    .map((s) => `${s.name}|${s.theme}|${s.status}|${hashFile(s.after ? join(run, s.after) : null)}`).sort();
  return createHash('sha1').update(lines.join('\n')).digest('hex');
}

export function readDecisions(run) {
  try {
    const d = JSON.parse(readFileSync(join(run, DECISIONS_FILE), 'utf8'));
    return { required: d.required && typeof d.required === 'object' ? d.required : {}, answers: d.answers && typeof d.answers === 'object' ? d.answers : {}, generatedAt: d.generatedAt ?? null };
  } catch { return { required: {}, answers: {}, generatedAt: null }; }
}

function write(run, changes, state) {
  const info = readRunInfo(run);
  const out = { run: run.split(/[\\/]/).filter(Boolean).pop(), generatedAt: changes.generatedAt ?? null, after: info?.after?.commit ?? changes.after?.commit ?? null, updatedAt: new Date().toISOString(), required: state.required, answers: state.answers };
  // WHY write beside then rename: a crash half-way through must not leave a torn file that reads as "nothing answered"
  const file = join(run, DECISIONS_FILE);
  writeFileSync(file + '.tmp', JSON.stringify(out, null, 1));
  renameSync(file + '.tmp', file);
}

/** The answers that still count: the picture of every place is the one that was answered. */
export function currentAnswers(run, changes, state) {
  const valid = {}, stale = [];
  for (const [key, a] of Object.entries(state.answers)) {
    const req = state.required[key];
    if (!req) continue;
    if (a.fingerprint === fingerprint(run, changes, req.places)) valid[key] = a; else stale.push(key);
  }
  return { answers: valid, stale };
}

const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

/** Apply one save from the board: `{ required: [...] }` (what is to be answered) and/or `{ answer: { key, verdict, note } }`.
 *  verdict null takes an answer back. Refuses what it cannot make sense of with a plain message. */
export function applyUpdate(run, body) {
  const changes = readChanges(run);
  const state = readDecisions(run);
  const names = new Set(changes.screens.map((s) => s.name));
  if (body.required !== undefined) {
    if (!Array.isArray(body.required)) throw new Error('"required" must be a list.');
    const required = {};
    for (const r of body.required) {
      const key = clean(r?.key, 300);
      const places = Array.isArray(r?.places) ? [...new Set(r.places.map(String))] : [];
      if (!key || !places.length) throw new Error('Every item needs a key and at least one screen.');
      // WHY refuse a name the run does not have: an answer about a screen that was never photographed can never go stale
      const missing = places.filter((p) => !names.has(p));
      if (missing.length) throw new Error(`These screens are not in this run: ${missing.slice(0, 3).join(', ')}.`);
      required[key] = { places, label: clean(r.label, 200), kind: r.kind === 'new' ? 'new' : 'change' };
    }
    state.required = required;
    state.generatedAt = changes.generatedAt ?? null;
  }
  if (body.answer !== undefined) {
    const { key, verdict } = body.answer ?? {};
    const req = state.required[key];
    if (!req) throw new Error('That item is not on this run\'s list. Reload the page and try again.');
    if (verdict === null) delete state.answers[key];
    else if (!VERDICTS.includes(verdict)) throw new Error('The answer must be Keep or Not this.');
    else state.answers[key] = { verdict, note: clean(body.answer.note, 300), places: req.places, fingerprint: fingerprint(run, changes, req.places), decidedAt: new Date().toISOString() };
  }
  write(run, changes, state);
  const { answers, stale } = currentAnswers(run, changes, state);
  return { answers, stale, total: Object.keys(state.required).length };
}

/** What the board needs on load: the answers that still count. */
export function loadForBoard(run) {
  const changes = readChanges(run);
  const state = readDecisions(run);
  const { answers, stale } = currentAnswers(run, changes, state);
  return { answers, stale, total: Object.keys(state.required).length };
}

// WHY the release derives "must be answered" from the run's own data (fresh review 2026-12-13, F4): the board page sends the
// list of what to ask, and a page bug (or any POST) with a short list used to make every uncovered screen count as
// "too small to ask", so the check passed. A screen is only allowed to go unasked when the run data itself says nothing
// readable changed on it: a changed screen whose differences are all moves, restyles, bare pixels or words out of sight.
// A new or removed screen is never too small. Words are what a person reads, so a change with words (or a new/removed
// part) keeps its screen on the must-answer list whatever the page sent.
const hasWords = (s) => /[\p{L}\p{N}]/u.test(String(s ?? ''));
const readable = (c) => ['text', 'added', 'removed'].includes(c.kind) && !c.hidden && (hasWords(c.newText) || hasWords(c.oldText) || hasWords(c.name));
export function mustAnswer(rows) {
  if (rows.some((s) => s.status === 'new' || s.status === 'removed')) return true;
  return rows.some((s) => s.status === 'changed' && (s.changes ?? []).some(readable));
}

const upto = (list, n = 8) => list.slice(0, n).join('; ') + (list.length > n ? `; and ${list.length - n} more` : '');

/** The release's verdict on a run. `ok` only when the run belongs to this candidate, every picture was taken, every
 *  change and new situation has an answer for its current picture, and nothing is marked Not this. */
export function evaluate(run, { candidate } = {}) {
  const changes = readChanges(run);
  const state = readDecisions(run);
  const problems = [];
  const info = readRunInfo(run);

  // (a) the run was made for this candidate. WHY: answers about pictures of other code say nothing about this release.
  const ran = info?.after?.commit ?? changes.after?.commit ?? null;
  if (candidate) {
    if (!ran) problems.push({ kind: 'candidate', text: 'The run does not say which code it photographed, so it cannot be tied to this release.' });
    else if (!(candidate.startsWith(ran) || ran.startsWith(candidate))) problems.push({ kind: 'candidate', text: `The run photographed ${ran}, not this release's code (${candidate.slice(0, 9)}). Make a new run for it.` });
  }

  // (d) a picture that was not taken is unreviewed, never fine
  const failed = [...new Set(changes.screens.filter((s) => s.status === 'failed' && shipped(s.name)).map((s) => s.name))];
  if (failed.length) problems.push({ kind: 'failed', text: `${failed.length} picture${failed.length === 1 ? ' was' : 's were'} not taken (${upto(failed)}). Take them again with --retake.`, names: failed });

  const asked = new Set(changes.screens.filter((s) => ['changed', 'new', 'removed'].includes(s.status) && shipped(s.name) && inReview(s.name)).map((s) => s.name));
  // WHY also filtered here: a list saved by an older deck or the board may still carry the left-out screens; they are not asked
  const keys = Object.keys(state.required).filter((k) => (state.required[k].places ?? []).some(inReview));
  const counts = { asked: keys.length, answered: 0, notThis: 0, unanswered: 0, stale: 0, failed: failed.length, tooSmall: 0, noPicture: new Set(changes.screens.filter((s) => s.status === 'nobefore' && shipped(s.name)).map((s) => s.name)).size };

  // (b)+(c) every entry answered for the current picture, none marked Not this
  const fresh = state.generatedAt != null && state.generatedAt === (changes.generatedAt ?? null);
  if (!keys.length || !fresh) {
    // WHY: the board writes the list of what to answer when it opens the run. Without it nobody has looked yet.
    counts.unanswered = asked.size;
    if (asked.size) problems.push({ kind: 'unanswered', text: `Nobody has answered yet: ${asked.size} changed or new screen${asked.size === 1 ? '' : 's'} are waiting. Open them with: node scripts/shoot/what-changed/answer.mjs ${run}` });
  } else {
    const { answers, stale } = currentAnswers(run, changes, state);
    const covered = new Set(keys.flatMap((k) => state.required[k].places));
    // WHY (F4): every uncovered screen is judged from changes.json here, never trusted to the page's list
    const uncovered = [...asked].filter((n) => !covered.has(n));
    const missed = uncovered.filter((n) => mustAnswer(changes.screens.filter((s) => s.name === n)));
    counts.tooSmall = uncovered.length - missed.length;
    counts.unanswered += missed.length;
    if (missed.length) problems.push({ kind: 'unanswered', text: `${missed.length} changed or new screen${missed.length === 1 ? ' is' : 's are'} missing from the list to answer (${upto(missed)}). Open the run again to refresh it: node scripts/shoot/what-changed/answer.mjs ${run}`, names: missed });
    const left = [], notThis = [];
    for (const k of keys) {
      const label = state.required[k].label || k;
      const a = answers[k];
      if (!a) { left.push(stale.includes(k) ? `${label} (picture changed since you answered)` : label); if (stale.includes(k)) counts.stale++; }
      else if (a.verdict === 'not-this') notThis.push(a.note ? `${label}: ${a.note}` : label);
      else counts.answered++;
    }
    counts.notThis = notThis.length;
    counts.answered += notThis.length;
    counts.unanswered += left.length;
    if (left.length) problems.push({ kind: 'unanswered', text: `${left.length} of ${keys.length} not answered yet (${upto(left)}). Answer them with: node scripts/shoot/what-changed/answer.mjs ${run}` });
    if (notThis.length) problems.push({ kind: 'not-this', text: `${notThis.length} marked Not this (${upto(notThis)}). Fix it, make a new run, and answer again.` });
  }
  return { ok: problems.length === 0, problems, counts, run: ran };
}

// ---- Skipping the screen check (Destin, 2026-12-13: "i should have the option to skip the screen check altogether if i so choose")
// A skip is HIS choice for one release, with his reason, written beside the run. It is not an override of a failure: nothing was
// reviewed, and the check says so every time it passes this way.
export const SKIP_FILE = 'screen-check-skipped.json';

/** Record that Destin chose to skip the screen check for this run. `reason` is his, in his words, and is required. */
export function recordSkip(run, { reason, candidate } = {}) {
  const why = String(reason ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 500);
  if (!why) throw new Error('A skip needs his reason, in his words. Ask him why he is skipping the screen check.');
  // WHY no run needed: he can choose to skip BEFORE the long photo run is made, which is the point of skipping
  let ran = null;
  try { ran = readRunInfo(run)?.after?.commit ?? readChanges(run).after?.commit ?? null; } catch { /* no run yet */ }
  mkdirSync(run, { recursive: true });
  const out = { skipped: true, reason: why, candidate: candidate ?? null, run: ran, skippedAt: new Date().toISOString() };
  writeFileSync(join(run, SKIP_FILE), JSON.stringify(out, null, 1));
  return out;
}

/** The recorded skip for this run, or null. With a candidate given, a skip recorded for a different one does not count. */
export function readSkip(run, { candidate } = {}) {
  try {
    const d = JSON.parse(readFileSync(join(run, SKIP_FILE), 'utf8'));
    if (!d.skipped || !d.reason) return null;
    if (candidate && d.candidate && !(candidate.startsWith(d.candidate) || d.candidate.startsWith(candidate))) return null;
    return d;
  } catch { return null; }
}
