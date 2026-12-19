#!/usr/bin/env node
// review-deck.mjs — the release's look at the screens, as a review deck (the surface Destin already answers everything on).
//
//   node scripts/shoot/what-changed/review-deck.mjs <run folder> [--candidate <commit>] [--out <folder>] [--no-build]
//       makes <out>/release-review.json (+ the page beside it) from a what-changed run. <out> defaults to <run>/release-review.
//   node scripts/shoot/what-changed/review-deck.mjs --collect <answers.json> [--run <run folder>]
//       turns his submitted answers into <run>/decisions.json, so release-check.mjs reads them unchanged.
//
// WHY a separate deck (Destin, 2026-12-13: "this should be an entirely separate interaction surface from my main day-to-day
// screens tab ... i dont want an always-on keep button on each screens page"): the Screens tab is for looking. Answering
// Keep / Not this happens once per release, here, on the same deck page he answers every other review on.
// What he is asked (his picks, same day): every CHANGED screen on its own slide, one by one (a change that shows in many
// places is one slide, the other places named on it); every NEW screen grouped by area, one slide and one answer per area
// (Keep = keep all of them; Not this or Other flags the whole area).
// What is asked is never taken from a client: the list comes from the run itself (the Screens tab's own grouping, read
// from the page), and release-check.mjs still derives, from the run's data, every screen that must be answered.
import { execFile, spawnSync } from 'node:child_process';
import { promisify } from 'node:util';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeServer } from '../../manage.mjs';
import { applyUpdate, inReview, readChanges } from './decisions.mjs';
import { prepareBoard } from './answer.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const WS = resolve(HERE, '..', '..', '..');
const SPEC_NAME = 'release-review';
export const MAP_FILE = `${SPEC_NAME}.map.json`;

const words = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const firstWords = (s, n) => { const w = words(s).split(' '); return w.length <= n ? w.join(' ') : w.slice(0, n).join(' ') + ' …'; };
// a screen name on an "Also changes" card is six words at most (the builder refuses longer)
const six = (s) => words(s).split(' ').slice(0, 6).join(' ');
const sentence = (s) => { s = words(s); return s && !/[.!?…”"]$/.test(s) ? s + '.' : s; };

/** The entries the Screens tab would list for this run (one change once, one new situation each), read from the tab's own
 *  page in a headless browser: only that page knows how changes group. Throws in plain words when it cannot. */
export async function getEntries(run) {
  prepareBoard(run);
  const srv = makeServer(WS, { useGit: false, tidy: false, changes: run });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const tmp = mkdtempSync(join(tmpdir(), 'review-entries-'));
  try {
    // WHY not the shared profile: a throwaway profile folder, so this never touches Destin's own browser or the app
    // WHY async, not spawnSync: the board server runs in this same process, and a blocked process cannot answer the browser
    const r = await promisify(execFile)('google-chrome-stable', ['--headless=new', '--disable-gpu', '--no-sandbox', `--user-data-dir=${tmp}`, '--virtual-time-budget=60000', '--dump-dom', `http://127.0.0.1:${srv.address().port}/?entries=1`], { maxBuffer: 1 << 28, timeout: 300000 }).catch((e) => ({ stdout: '', error: e }));
    const m = /<script type="application\/json" id="release-entries">([\s\S]*?)<\/script>/.exec(r.stdout || '');
    if (!m) throw new Error(`Could not read the list of changes from the board page (${r.error?.message || 'the page did not finish'}). Is Google Chrome installed?`);
    return JSON.parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
  } finally { srv.close(); rmSync(tmp, { recursive: true, force: true }); }
}

/** Drop the screens that are left out of the release review (decisions.mjs inReview: the developer toast gallery). An entry that
 *  shows in left-out places AND real ones keeps only the real ones; an entry with none left is dropped. Pure. */
export function leaveOut(entries) {
  return entries.flatMap((e) => {
    const places = e.places.filter(inReview);
    if (!places.length) return [];
    if (places.length === e.places.length) return [e];
    return [{ ...e, places, rep: e.rep && places.includes(e.rep) ? e.rep : places[0] }];
  });
}

// WHY 8: the most pictures one slide can draw side by side and still be read
const NEW_SHOWN = 8;
const themeName = (t) => String(t).replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/** One approve slide per changed entry, one brief slide per area of new entries. Returns { spec, map } where map says which
 *  entry keys each slide stands for (written beside the deck; `--collect` reads it back). Pure: no files, no browser. */
export function buildSpec(entries, { runDir, specDir, themes, release, candidate, runName }) {
  const rel = (p) => relative(specDir, p).split('\\').join('/');
  const steps = [], map = {};
  const changed = entries.filter((e) => e.kind === 'change');
  const fresh = entries.filter((e) => e.kind === 'new');

  changed.forEach((e, i) => {
    const id = `C-${i + 1}`;
    const said = (e.said || []).filter((s) => s && words(s[0]));
    const head = said.length ? words(said[0][0]) : words(e.label);
    // WHY the "Not there in 1.3.4" tail is dropped: three new parts on one screen read as the same sentence three times
    const plain = (s) => (/^Not there in /.test(words(s[1])) ? '' : words(s[1]));
    // WHY "; " between parts: a part ending in a closing quote got no full stop, so two parts ran into one another
    const detail = sentence(said.map((s) => words(s[0]) + (plain(s) ? ': ' + plain(s) : '')).join('; '));
    const others = (e.names || []).filter((n) => n !== e.name).map(six);
    steps.push({
      id, surface: e.area || 'The app', path: e.name || e.label,
      // WHY the tab's own picture for the change (the one with most of it in view), not just the first place
      crop: e.rep && e.places.includes(e.rep) ? e.rep : e.places[0],
      headline: firstWords(head || 'This screen looks different', 25),
      changed: firstWords(detail || 'This screen looks different from the last release.', 70),
      notice: e.places.length > 1
        ? `The same change shows on ${e.places.length} screens. Both pictures are shown in each look; switch look at the top.`
        : 'Both pictures are shown in each look; switch look at the top. What differs is boxed.',
      yes: 'Keep', no: 'Not this',
      ...(others.length ? { alsoChanges: others.slice(0, 10).concat(others.length > 10 ? [`and ${others.length - 10} more`] : []) } : {}),
    });
    map[id] = { kind: 'change', keys: [e.key], label: e.label };
  });

  // New screens (Destin, 2026-12-13: "every new screen still passes your eye"): a slide never covers more pictures than it
  // shows. An area of up to NEW_SHOWN screens is one slide; a bigger area is split by the next level of the screen's path
  // (chat/files, chat/model-picker ...), a part still too big is cut into numbered slides ("Chat · files (1 of 3)"), and small
  // parts of one area are packed together so a handful of one-screen parts do not each need a slide.
  const baseOf = (e) => String(e.places[0]).split('#')[0];
  const groups = [];
  for (const area of [...new Set(fresh.map((e) => e.area || 'The app'))]) {
    const inArea = fresh.filter((e) => (e.area || 'The app') === area);
    if (inArea.length <= NEW_SHOWN) { groups.push({ title: area, area, list: inArea }); continue; }
    const bases = [...new Set(inArea.map(baseOf))].sort();
    let pack = [], packBases = [];
    const flush = () => { if (pack.length) groups.push({ title: `${area} · ${packBases.slice(0, 2).map((b) => (b.includes('/') ? b.split('/').pop() : 'main')).join(', ')}${packBases.length > 2 ? ' and more' : ''}`, area, list: pack }); pack = []; packBases = []; };
    for (const b of bases) {
      const part = inArea.filter((e) => baseOf(e) === b);
      if (part.length > NEW_SHOWN) {
        flush();
        const n = Math.ceil(part.length / NEW_SHOWN), size = Math.ceil(part.length / n);
        for (let k = 0; k < n; k++) groups.push({ title: `${b.includes('/') ? `${area} · ${b.split('/').pop()}` : area}${n > 1 ? ` (${k + 1} of ${n})` : ''}`, area, list: part.slice(k * size, (k + 1) * size) });
      } else {
        if (pack.length + part.length > NEW_SHOWN) flush();
        pack.push(...part); packBases.push(b);
      }
    }
    flush();
  }
  groups.forEach((g, i) => {
    const { title, area, list: group } = g;
    const id = `N-${i + 1}`;
    const pieces = group.map((e) => ({ crop: e.places[0], label: firstWords(e.name || e.label, 4) }));
    const slide = {
      id, surface: title, path: `${group.length} new ${group.length === 1 ? 'screen' : 'screens'}`,
      headline: `${group.length === 1 ? 'One new screen' : group.length + ' new screens'} in ${title}.`,
      changed: group.length === 1 ? `${words(group[0].name)} is new since ${release}.` : `${group.length} screens in ${title} did not exist in ${release}. All of them are shown.`,
      notice: 'Keep all says yes to every screen shown. Not this, or Other with a note, flags all of them.',
      yes: 'Keep all', no: 'Not this',
      new: true, runs: ['after'],
    };
    slide.crop = pieces.length >= 2 ? pieces : pieces[0].crop;
    steps.push(slide);
    map[id] = { kind: 'new', keys: group.map((e) => e.key), label: `${title}: ${group.length} new` };
  });
  const areas = groups;

  const spec = {
    title: `Screens check for the ${release} release`,
    key: `release-screens-${runName}`,
    out: `${SPEC_NAME}.html`,
    images: `images/${SPEC_NAME}`,
    runs: { before: rel(join(runDir, 'before')), after: rel(join(runDir, 'after')) },
    themes,
    steps,
  };
  return { spec, map, counts: { changed: changed.length, areas: areas.length, fresh: fresh.length } };
}

function runInfo(run) {
  const changes = readChanges(run);
  let info = null;
  try { info = JSON.parse(readFileSync(join(run, 'run.json'), 'utf8')); } catch { /* older run: changes.json carries it */ }
  return { changes, commit: info?.after?.commit ?? changes.after?.commit ?? null, release: String(changes.before?.label ?? 'the last release').replace(/^v/, '') };
}

/** Write the deck's spec and map files for a run. Returns what it wrote and how many slides of each kind. */
export async function makeDeck(run, { candidate, out, entries } = {}) {
  const { changes, commit, release } = runInfo(run);
  if (candidate && commit && !(candidate.startsWith(commit) || commit.startsWith(candidate))) {
    throw new Error(`This run photographed ${commit}, not this release's code (${candidate.slice(0, 9)}). Make a new run for it first.`);
  }
  // WHY leaveOut on the entries a caller hands in too: the deck and the release check must agree on what is asked
  entries = leaveOut(entries ?? await getEntries(run));
  const specDir = resolve(out ?? join(run, 'release-review'));
  mkdirSync(specDir, { recursive: true });
  const themes = changes.themes?.length ? changes.themes : ['meadow-mist', 'halftone-dimension'];
  const { spec, map, counts } = buildSpec(entries, { runDir: run, specDir, themes, release, candidate, runName: basename(run).toLowerCase().replace(/[^a-z0-9]+/g, '-') });
  const specFile = join(specDir, `${SPEC_NAME}.json`);
  writeFileSync(specFile, JSON.stringify(spec, null, 2) + '\n');
  // WHY the map holds the run's own folder and commit: --collect checks them, so answers to one run cannot be filed under another
  writeFileSync(join(specDir, MAP_FILE), JSON.stringify({ run: resolve(run), commit, candidate: candidate ?? null, slides: map, entries: Object.fromEntries(entries.map((e) => [e.key, { places: e.places, label: e.label, kind: e.kind }])) }, null, 1) + '\n');
  return { specFile, specDir, counts, themes: themes.map(themeName) };
}

/** Turn his submitted answers into <run>/decisions.json. Keep (yes) keeps the slide's entries; No and Other mark them Not this;
 *  a slide he did not answer stays unanswered, so the release check still waits. Throws in plain words when the files do not fit. */
export function collect(answersFile, { run: runArg } = {}) {
  const answers = JSON.parse(readFileSync(answersFile, 'utf8'));
  const mapFile = join(dirname(resolve(answersFile)), MAP_FILE);
  if (!existsSync(mapFile)) throw new Error(`${MAP_FILE} is not beside the answers file. It is written when the deck is made.`);
  const m = JSON.parse(readFileSync(mapFile, 'utf8'));
  const run = resolve(runArg ?? m.run);
  if (runArg && resolve(runArg) !== resolve(m.run)) throw new Error(`These answers belong to the run ${m.run}, not ${runArg}.`);
  if (!answers.submitted) throw new Error('He has not pressed Submit on this deck yet, so there is nothing final to read.');
  const changes = readChanges(run);
  const names = new Set(changes.screens.map((s) => s.name));
  // WHY the list to ask is rewritten from the map, then every place is checked against the run: applyUpdate refuses a screen
  // the run does not have, so a map from another run cannot file anything.
  const required = Object.entries(m.entries).map(([key, e]) => ({ key, places: e.places.filter((p) => names.has(p)).length ? e.places : e.places, label: e.label, kind: e.kind }));
  applyUpdate(run, { required });
  const out = { kept: 0, notThis: 0, unanswered: [] };
  for (const [id, slide] of Object.entries(m.slides)) {
    const a = answers.answers?.[id];
    const note = words(a?.note).slice(0, 300);
    const verdict = a?.v === 'yes' ? 'keep' : (a?.v === 'no' || a?.v === 'other') ? 'not-this' : null;
    if (!verdict) { out.unanswered.push(slide.label); continue; }
    for (const key of slide.keys) applyUpdate(run, { answer: { key, verdict, note } });
    if (verdict === 'keep') out.kept += slide.keys.length; else out.notThis += slide.keys.length;
  }
  return { run, ...out };
}

function usage(out) { out.error('Usage: node scripts/shoot/what-changed/review-deck.mjs <run folder> [--candidate <commit>] [--out <folder>] [--no-build]\n       node scripts/shoot/what-changed/review-deck.mjs --collect <answers.json> [--run <run folder>]'); return 2; }

export async function main(argv, out = console) {
  const flag = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const valued = new Set(['--candidate', '--out', '--collect', '--run']);
  try {
    if (argv.includes('--collect')) {
      const f = flag('--collect');
      if (!f) return usage(out);
      const r = collect(resolve(f), { run: flag('--run') });
      out.log(`Read his answers into ${join(r.run, 'decisions.json')}: ${r.kept} kept, ${r.notThis} marked Not this, ${r.unanswered.length} slide${r.unanswered.length === 1 ? '' : 's'} not answered.`);
      for (const u of r.unanswered.slice(0, 8)) out.log(`  not answered: ${u}`);
      out.log('Now run release-check.mjs for the verdict.');
      return 0;
    }
    const run = argv.find((a, i) => !a.startsWith('--') && !valued.has(argv[i - 1]));
    if (!run) return usage(out);
    const d = await makeDeck(resolve(run), { candidate: flag('--candidate'), out: flag('--out') });
    out.log(`Deck: ${d.specFile}\n${d.counts.changed} changed screens (one slide each), ${d.counts.fresh} new screens in ${d.counts.areas} slides (none covers more than it shows), both looks: ${d.themes.join(', ')}.`);
    if (!argv.includes('--no-build')) {
      const cards = join(WS, 'scripts', 'ui-review', 'review-cards.py');
      let b = spawnSync('python3', [cards, 'build', d.specFile], { encoding: 'utf8', maxBuffer: 1 << 26 });
      // WHY a second build: where the pixels that differ cover nearly the whole picture (the page shifted), a box around "what
      // changed" is the whole screen and says nothing; the builder asks for the screen's own panel there, so give it that.
      const both = `${b.stdout || ''}\n${b.stderr || ''}`;
      const whole = [...new Set([...both.matchAll(/(?:warning|missing): ([CN]-\d+): (?:the change covers|nothing differs)/g)].map((m) => m[1]))];
      if (whole.length) {
        const spec = JSON.parse(readFileSync(d.specFile, 'utf8'));
        for (const st of spec.steps) if (whole.includes(st.id)) st.highlight = 'panel';
        writeFileSync(d.specFile, JSON.stringify(spec, null, 2) + '\n');
        b = spawnSync('python3', [cards, 'build', d.specFile], { encoding: 'utf8', maxBuffer: 1 << 26 });
      }
      out.log((b.stdout || '').trim());
      if (b.status !== 0) { out.error((b.stderr || '').trim()); return 1; }
    }
    out.log(`Serve it with: python3 scripts/ui-review/review-cards.py serve ${d.specFile}   (in the background; put the link last in chat)\nAfter he submits: node scripts/shoot/what-changed/review-deck.mjs --collect ${d.specFile.replace(/\.json$/, '.answers.json')}`);
    return 0;
  } catch (e) { out.error(String(e.message || e)); return 2; }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) process.exit(await main(process.argv.slice(2)));
