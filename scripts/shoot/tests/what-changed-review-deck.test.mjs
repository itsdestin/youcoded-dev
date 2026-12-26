// The release review deck (review-deck.mjs): the slides it makes, how his answers become decisions.json, and the skip.
// Run: node --test scripts/shoot/tests/what-changed-review-deck.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildSpec, collect, makeDeck, main as deckMain } from '../what-changed/review-deck.mjs';
import { evaluate, readSkip } from '../what-changed/decisions.mjs';
import { main as releaseCheck } from '../what-changed/release-check.mjs';

// A pretend run: two changed screens, three new ones in one area. Entries are given by hand (the real ones come from the
// Screens tab's page in a headless browser).
function makeRun(commit = 'abc1234') {
  const run = fs.mkdtempSync(path.join(os.tmpdir(), 'rd-run-'));
  const screens = [];
  for (const [name, status] of [['a/one', 'changed'], ['a/two', 'changed'], ['a/n1', 'new'], ['a/n2', 'new'], ['b/n3', 'new']]) {
    for (const theme of ['meadow-mist', 'halftone-dimension']) {
      const rel = `after/${name}/${theme}.png`;
      fs.mkdirSync(path.dirname(path.join(run, rel)), { recursive: true });
      fs.writeFileSync(path.join(run, rel), `${name}-${theme}`);
      screens.push({ name, theme, status, after: rel, changes: status === 'changed' ? [{ kind: 'text', name: 'Save', oldText: 'Save', newText: 'Save now' }] : [] });
    }
  }
  fs.writeFileSync(path.join(run, 'changes.json'), JSON.stringify({ before: { label: 'v1.3.4', commit: 'old' }, after: { label: 'b', commit }, generatedAt: 'g1', themes: ['meadow-mist', 'halftone-dimension'], screens }));
  fs.writeFileSync(path.join(run, 'run.json'), JSON.stringify({ before: { commit: 'old' }, after: { commit } }));
  return run;
}
const ENTRIES = [
  { key: 'one|a/one', places: ['a/one'], names: ['One'], label: 'One', kind: 'change', area: 'Chat', name: 'One', rep: 'a/one', said: [['Words changed on a button', '“Save” is now “Save now”']] },
  { key: 'wide|x|2', places: ['a/one', 'a/two'], names: ['One', 'A very long screen name that goes on and on'], label: 'New button', kind: 'change', area: 'Chat', name: 'One', rep: 'a/two', said: [['New button “Go”', 'Not there in 1.3.4.'], ['New text “Hi”', 'Not there in 1.3.4.']] },
  { key: 'new|a/n1', places: ['a/n1'], names: ['N1'], label: 'N1 (new)', kind: 'new', area: 'Settings', name: 'N1', said: [['x', '']] },
  { key: 'new|a/n2', places: ['a/n2'], names: ['N2'], label: 'N2 (new)', kind: 'new', area: 'Settings', name: 'N2', said: [['x', '']] },
  { key: 'new|b/n3', places: ['b/n3'], names: ['N3'], label: 'N3 (new)', kind: 'new', area: 'Social', name: 'N3', said: [['x', '']] },
];
const spec = (entries = ENTRIES, run = '/r') => buildSpec(entries, { runDir: run, specDir: path.join(run, 'release-review'), themes: ['meadow-mist', 'halftone-dimension'], release: '1.3.4', runName: 'r' });

test('one slide per changed entry, Keep / Not this, the tab\'s own picture, other places named in six words at most', () => {
  const { spec: s, map } = spec();
  const c = s.steps.filter((x) => x.id.startsWith('C-'));
  assert.equal(c.length, 2);
  assert.equal(c[0].yes, 'Keep'); assert.equal(c[0].no, 'Not this');
  assert.equal(c[1].crop, 'a/two', 'uses the picture the Screens tab shows for the change');
  assert.deepEqual(c[1].alsoChanges, ['A very long screen name that']);
  assert.ok(c[1].alsoChanges.every((n) => n.split(' ').length <= 6));
  assert.doesNotMatch(c[1].changed, /Not there in/, 'the same tail is not repeated for every part');
  assert.deepEqual(map['C-1'].keys, ['one|a/one']);
  assert.deepEqual(s.themes, ['meadow-mist', 'halftone-dimension']);
  assert.match(s.runs.after, /after$/);
});

test('new screens: one slide per area with every entry of the area behind its one answer', () => {
  const { spec: s, map, counts } = spec();
  const n = s.steps.filter((x) => x.id.startsWith('N-'));
  assert.equal(n.length, 2);
  assert.equal(n[0].yes, 'Keep all');
  assert.equal(n[0].new, true);
  assert.deepEqual(n[0].runs, ['after']);
  assert.equal(n[0].crop.length, 2, 'both new Settings screens in one picture');
  assert.equal(typeof n[1].crop, 'string', 'a single new screen is a single picture');
  assert.deepEqual(map['N-1'].keys, ['new|a/n1', 'new|a/n2']);
  assert.equal(counts.fresh, 3);
});

const fresh = (name, area = 'Chat') => ({ key: `new|${name}`, places: [name], names: [name], label: `${name} (new)`, kind: 'new', area, name, said: [['', '']] });

test('a slide never covers more screens than it draws: a big area splits by path, then into numbered parts, small parts pack together', () => {
  const entries = [
    ...Array.from({ length: 20 }, (_, i) => fresh(`chat/files#s${i}`)),   // too big for one slide: 3 numbered parts
    ...Array.from({ length: 5 }, (_, i) => fresh(`chat/find#s${i}`)),     // packs with the small parts below (5 + 2 + 1 = 8)
    fresh('chat/tags#a'), fresh('chat/tags#b'), fresh('chat/voice#a'),    // small parts pack together
  ];
  const { spec: s, map } = spec(entries);
  const n = s.steps.filter((x) => x.id.startsWith('N-'));
  for (const st of n) assert.ok((Array.isArray(st.crop) ? st.crop.length : 1) <= 8, 'no slide draws more than 8');
  // every slide draws exactly the screens its one answer covers
  for (const st of n) assert.equal(Array.isArray(st.crop) ? st.crop.length : 1, map[st.id].keys.length);
  assert.deepEqual(n.map((x) => x.surface), ['Chat · files (1 of 3)', 'Chat · files (2 of 3)', 'Chat · files (3 of 3)', 'Chat · find, tags and more']);
  assert.equal(new Set(Object.values(map).flatMap((m) => m.keys)).size, 28, 'every new screen is on exactly one slide');
});

test('a big area with a part per screen is packed into slides of at most 8', () => {
  const many = Array.from({ length: 30 }, (_, i) => fresh(`s/${i}`));
  const { spec: s, map } = spec(many);
  const n = s.steps.filter((x) => x.id.startsWith('N-'));
  assert.equal(n.length, 4);
  assert.ok(Object.values(map).every((m) => m.keys.length <= 8));
});

async function deckFor(run) {
  const out = path.join(run, 'release-review');
  const d = await makeDeck(run, { entries: ENTRIES, out });
  return { out, specFile: d.specFile };
}
const answers = (a, submitted = true) => ({ deck: 'k', submitted: submitted ? 'now' : undefined, answers: a });

test('his answers become decisions.json and the release check passes only when every slide is Keep', async () => {
  const run = makeRun();
  const { out } = await deckFor(run);
  const f = path.join(out, 'release-review.answers.json');
  fs.writeFileSync(f, JSON.stringify(answers({ 'C-1': { v: 'yes' }, 'C-2': { v: 'yes' }, 'N-1': { v: 'yes' } })));
  const r = collect(f);
  assert.equal(r.kept, 4); // one + wide + the two Settings screens
  assert.equal(r.unanswered.length, 1); // Social not answered
  const log = []; const o = { log: (x) => log.push(x), error: (x) => log.push(x) };
  assert.equal(releaseCheck([run], o), 1, 'an unanswered slide still blocks');
  fs.writeFileSync(f, JSON.stringify(answers({ 'C-1': { v: 'yes' }, 'C-2': { v: 'yes' }, 'N-1': { v: 'yes' }, 'N-2': { v: 'yes', note: 'looks right' } })));
  collect(f);
  assert.equal(releaseCheck([run, '--candidate', 'abc1234'], o), 0, log.join('\n'));
});

test('No and Other mark the whole slide Not this, a note rides along, and the check blocks', async () => {
  const run = makeRun();
  const { out } = await deckFor(run);
  const f = path.join(out, 'release-review.answers.json');
  fs.writeFileSync(f, JSON.stringify(answers({ 'C-1': { v: 'yes' }, 'C-2': { v: 'other', note: 'wrong colour' }, 'N-1': { v: 'no', note: 'half of these are broken' }, 'N-2': { v: 'yes' } })));
  const r = collect(f);
  assert.equal(r.notThis, 3);
  const e = evaluate(run);
  assert.equal(e.counts.notThis, 3);
  assert.ok(e.problems.some((p) => p.kind === 'not-this' && /wrong colour/.test(p.text)));
});

test('answers that are not submitted, or belong to another run, are refused', async () => {
  const run = makeRun();
  const { out } = await deckFor(run);
  const f = path.join(out, 'release-review.answers.json');
  fs.writeFileSync(f, JSON.stringify(answers({ 'C-1': { v: 'yes' } }, false)));
  assert.throws(() => collect(f), /not pressed Submit/);
  fs.writeFileSync(f, JSON.stringify(answers({ 'C-1': { v: 'yes' } })));
  assert.throws(() => collect(f, { run: makeRun() }), /belong to the run/);
  assert.throws(() => collect(path.join(os.tmpdir(), 'nope.answers.json')), /ENOENT|no such file/i);
});

test('the deck refuses a run made for other code, and a slide id the deck never had files nothing', async () => {
  const run = makeRun('abc1234');
  await assert.rejects(makeDeck(run, { entries: ENTRIES, candidate: 'ffff000', out: path.join(run, 'x') }), /not this release's code/);
  const { out } = await deckFor(run);
  const f = path.join(out, 'release-review.answers.json');
  fs.writeFileSync(f, JSON.stringify(answers({ 'C-99': { v: 'yes' } })));
  const r = collect(f);
  assert.equal(r.kept, 0);
  assert.equal(evaluate(run).ok, false);
});

test('skip: needs his reason, passes, is remembered, and does not cover another release', () => {
  const run = makeRun();
  const log = []; const o = { log: (x) => log.push(x), error: (x) => log.push(x) };
  assert.equal(releaseCheck([run, '--candidate', 'abc1234'], o), 1, 'unreviewed blocks');
  assert.equal(releaseCheck([run, '--skip', '   '], o), 2, 'no reason, no skip');
  assert.equal(releaseCheck([run, '--candidate', 'abc1234', '--skip', 'small fix, no screens touched'], o), 0);
  assert.match(log.join('\n'), /SKIPPED by Destin's choice[\s\S]*small fix, no screens touched/);
  assert.equal(readSkip(run).reason, 'small fix, no screens touched');
  assert.equal(releaseCheck([run, '--candidate', 'abc1234'], o), 0, 'a later check passes the same way');
  assert.equal(releaseCheck([run, '--candidate', 'zzz9999'], o), 1, 'another candidate is not covered');
});

test('skip works before any run exists', () => {
  const run = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rd-none-')), 'not-yet');
  const o = { log() {}, error() {} };
  assert.equal(releaseCheck([run, '--skip', 'no time'], o), 0);
  assert.equal(releaseCheck([run], o), 0);
});

test('command line: no arguments is a usage error', async () => {
  assert.equal(await deckMain([], { log() {}, error() {} }), 2);
});

test('the developer toast gallery is left out of the deck, and the release check does not wait on it', async () => {
  // WHY (Destin, 2026-12-19: "Leave them out"): toast screens stay on the Screens tab but are not asked; one list (decisions.mjs inReview) serves both sides
  const run = makeRun();
  const c = JSON.parse(fs.readFileSync(path.join(run, 'changes.json'), 'utf8'));
  for (const theme of ['meadow-mist', 'halftone-dimension']) c.screens.push({ name: 'dev/toast#n-save-tag', theme, status: 'new', after: 'after/a/n1/meadow-mist.png', changes: [] });
  fs.writeFileSync(path.join(run, 'changes.json'), JSON.stringify(c));
  const toast = { key: 'new|dev/toast#n-save-tag', places: ['dev/toast#n-save-tag'], names: ['Toast'], label: 'Toast (new)', kind: 'new', area: 'Developer', name: 'Toast', said: [['x', '']] };
  const mixed = { ...ENTRIES[1], key: 'mixed', places: ['a/one', 'dev/toast#n-save-tag'], rep: 'dev/toast#n-save-tag' };
  const d = await makeDeck(run, { entries: [...ENTRIES, toast, mixed] });
  const sp = JSON.parse(fs.readFileSync(d.specFile, 'utf8'));
  assert.ok(!JSON.stringify(sp).includes('toast'), 'no toast screen on any slide');
  assert.equal(sp.steps.filter((s) => s.id.startsWith('N-')).length, 2, 'the Developer area slide is gone (Settings, Social remain)');
  assert.equal(sp.steps.filter((s) => s.id.startsWith('C-')).length, 3, 'the mixed entry stays, with only its real place');
  const m = JSON.parse(fs.readFileSync(path.join(d.specDir, 'release-review.map.json'), 'utf8'));
  assert.ok(!('new|dev/toast#n-save-tag' in m.entries) && m.entries.mixed.places.join() === 'a/one');
  // answer everything the deck asked, then the check passes though a toast screen is new and was never answered
  const answers = { submitted: true, answers: Object.fromEntries(Object.keys(m.slides).map((id) => [id, { v: 'yes' }])) };
  fs.writeFileSync(path.join(d.specDir, 'release-review.answers.json'), JSON.stringify(answers));
  collect(path.join(d.specDir, 'release-review.answers.json'));
  assert.equal(evaluate(run).ok, true);
  // and a stale list that still carries the toast (an older deck, the board) is not waited on either
  const dec = JSON.parse(fs.readFileSync(path.join(run, 'decisions.json'), 'utf8'));
  dec.required['new|dev/toast#n-save-tag'] = { places: ['dev/toast#n-save-tag'], label: 'Toast', kind: 'new' };
  fs.writeFileSync(path.join(run, 'decisions.json'), JSON.stringify(dec));
  assert.equal(evaluate(run).ok, true);
});
