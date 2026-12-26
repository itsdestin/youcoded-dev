// Keep / Not this: the saved answers (decisions.mjs) and the release check; the Screens tab must NOT carry the buttons.
// Run: node --test scripts/shoot/tests/what-changed-decisions.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyUpdate, evaluate, loadForBoard } from '../what-changed/decisions.mjs';
import { main as releaseCheck } from '../what-changed/release-check.mjs';

// A pretend run: two changed screens, one new, one not photographed, one the same. Pictures are plain bytes: only their
// hash matters here.
function makeRun({ commit = 'abc1234' } = {}) {
  const run = fs.mkdtempSync(path.join(os.tmpdir(), 'dec-run-'));
  const pic = (rel, bytes) => { const f = path.join(run, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, bytes); return rel; };
  const screens = [];
  for (const [name, status] of [['a/one', 'changed'], ['a/two', 'changed'], ['a/new', 'new'], ['a/same', 'unchanged']]) {
    for (const theme of ['youcoded', 'halftone-dimension']) screens.push({ name, theme, status, after: pic(`after/${name}/${theme}.png`, `${name}-${theme}-v1`) });
  }
  screens.push({ name: 'a/lost', theme: 'youcoded', status: 'failed', reason: 'timed out' });
  fs.writeFileSync(path.join(run, 'changes.json'), JSON.stringify({ before: { label: 'v1', commit: 'old' }, after: { label: 'master', commit }, generatedAt: '2026-12-13T00:00:00Z', themes: ['youcoded', 'halftone-dimension'], screens }));
  fs.writeFileSync(path.join(run, 'run.json'), JSON.stringify({ before: { commit: 'old' }, after: { commit } }));
  return run;
}
const REQUIRED = [
  { key: 'one|a/one', places: ['a/one'], label: 'One', kind: 'change' },
  { key: 'one|a/two', places: ['a/two'], label: 'Two', kind: 'change' },
  { key: 'new|a/new', places: ['a/new'], label: 'New thing', kind: 'new' },
];
const kinds = (r) => r.problems.map((p) => p.kind);

test('an answer is saved to decisions.json and comes back', () => {
  const run = makeRun();
  applyUpdate(run, { required: REQUIRED });
  const r = applyUpdate(run, { answer: { key: 'one|a/one', verdict: 'keep', note: 'looks right' } });
  assert.equal(r.answers['one|a/one'].verdict, 'keep');
  assert.equal(r.total, 3);
  const onDisk = JSON.parse(fs.readFileSync(path.join(run, 'decisions.json'), 'utf8'));
  assert.deepEqual(onDisk.answers['one|a/one'].places, ['a/one']);
  assert.ok(onDisk.answers['one|a/one'].fingerprint);
  assert.deepEqual(Object.keys(loadForBoard(run).answers), ['one|a/one']);
  assert.equal(fs.existsSync(path.join(run, 'decisions.json.tmp')), false, 'no torn temp file left behind');
});

test('an answer can be taken back, and nonsense is refused in plain words', () => {
  const run = makeRun();
  applyUpdate(run, { required: REQUIRED });
  applyUpdate(run, { answer: { key: 'one|a/one', verdict: 'keep' } });
  assert.deepEqual(applyUpdate(run, { answer: { key: 'one|a/one', verdict: null } }).answers, {});
  assert.throws(() => applyUpdate(run, { answer: { key: 'one|a/one', verdict: 'maybe' } }), /Keep or Not this/);
  assert.throws(() => applyUpdate(run, { answer: { key: 'nope', verdict: 'keep' } }), /not on this run's list/);
  assert.throws(() => applyUpdate(run, { required: [{ key: 'x', places: ['no/such'] }] }), /not in this run/);
});

test('a retaken picture makes its answer unanswered again', () => {
  const run = makeRun();
  applyUpdate(run, { required: REQUIRED });
  applyUpdate(run, { answer: { key: 'one|a/one', verdict: 'keep' } });
  fs.writeFileSync(path.join(run, 'after/a/one/youcoded.png'), 'a different picture');
  assert.deepEqual(loadForBoard(run).answers, {});
  assert.deepEqual(loadForBoard(run).stale, ['one|a/one']);
});

test('check: nobody has looked yet blocks, and says how to open it', () => {
  const run = makeRun();
  const r = evaluate(run);
  assert.equal(r.ok, false);
  assert.deepEqual(kinds(r).sort(), ['failed', 'unanswered']);
  assert.match(r.problems.find((p) => p.kind === 'unanswered').text, /3 changed or new screens.*answer\.mjs/);
});

test('check: unanswered, Not this and not-photographed each block; all Keep with every picture taken passes', () => {
  const run = makeRun();
  fs.writeFileSync(path.join(run, 'changes.json'), JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(run, 'changes.json'), 'utf8')), screens: JSON.parse(fs.readFileSync(path.join(run, 'changes.json'), 'utf8')).screens.filter((s) => s.status !== 'failed') }));
  applyUpdate(run, { required: REQUIRED });
  applyUpdate(run, { answer: { key: 'one|a/one', verdict: 'keep' } });
  applyUpdate(run, { answer: { key: 'one|a/two', verdict: 'not-this', note: 'button too wide' } });
  const r = evaluate(run);
  assert.deepEqual(kinds(r).sort(), ['not-this', 'unanswered']);
  assert.match(r.problems.find((p) => p.kind === 'not-this').text, /Two: button too wide/);
  assert.match(r.problems.find((p) => p.kind === 'unanswered').text, /1 of 3 not answered yet \(New thing\)/);
  applyUpdate(run, { answer: { key: 'one|a/two', verdict: 'keep' } });
  applyUpdate(run, { answer: { key: 'new|a/new', verdict: 'keep' } });
  const ok = evaluate(run);
  assert.equal(ok.ok, true);
  assert.equal(ok.counts.answered, 3);
});

// WHY (fresh review F4): a short list from the browser must never let the release through.
function dropFailedAndGiveWords(run, wordsOn) {
  const f = path.join(run, 'changes.json'); const c = JSON.parse(fs.readFileSync(f, 'utf8'));
  c.screens = c.screens.filter((s) => s.status !== 'failed').map((s) => (s.name === wordsOn ? { ...s, changes: [{ kind: 'text', name: 'Save', oldText: 'Save', newText: 'Keep it' }] } : s));
  fs.writeFileSync(f, JSON.stringify(c));
}
test('check: a short list from the browser cannot hide a screen whose words changed', () => {
  const run = makeRun(); dropFailedAndGiveWords(run, 'a/two');
  const short = REQUIRED.filter((r) => r.key !== 'one|a/two');
  applyUpdate(run, { required: short });
  for (const r of short) applyUpdate(run, { answer: { key: r.key, verdict: 'keep' } });
  const r = evaluate(run);
  assert.equal(r.ok, false);
  assert.match(r.problems.find((p) => p.kind === 'unanswered').text, /missing from the list.*a\/two/);
  const lines = []; assert.equal(releaseCheck([run], { log: (l) => lines.push(l), error: (l) => lines.push(l) }), 1);
});
test('check: a short list cannot hide a new screen, but a changed screen with nothing readable may go unasked', () => {
  const run = makeRun(); dropFailedAndGiveWords(run, 'a/two');
  const short = REQUIRED.filter((r) => r.key === 'one|a/two');
  applyUpdate(run, { required: short }); applyUpdate(run, { answer: { key: 'one|a/two', verdict: 'keep' } });
  const r = evaluate(run);
  assert.match(r.problems.find((p) => p.kind === 'unanswered').text, /a\/new/);
  assert.doesNotMatch(r.problems.find((p) => p.kind === 'unanswered').text, /a\/one/, 'a/one has no readable change: too small by the run data');
  assert.equal(r.counts.tooSmall, 1);
});

test('check: a picture that was not taken blocks even when everything else is Keep', () => {
  const run = makeRun();
  applyUpdate(run, { required: REQUIRED });
  for (const r of REQUIRED) applyUpdate(run, { answer: { key: r.key, verdict: 'keep' } });
  const r = evaluate(run);
  assert.deepEqual(kinds(r), ['failed']);
  assert.match(r.problems[0].text, /not taken \(a\/lost\)/);
});

test('check: a run made for other code is refused, a matching short or long commit is accepted', () => {
  const run = makeRun({ commit: 'abc1234' });
  assert.ok(kinds(evaluate(run, { candidate: 'ffff0000ffff0000' })).includes('candidate'));
  assert.ok(!kinds(evaluate(run, { candidate: 'abc1234deadbeef' })).includes('candidate'));
});

test('check: answers kept for a changed picture no longer count', () => {
  const run = makeRun();
  applyUpdate(run, { required: REQUIRED });
  for (const r of REQUIRED) applyUpdate(run, { answer: { key: r.key, verdict: 'keep' } });
  fs.writeFileSync(path.join(run, 'after/a/two/halftone-dimension.png'), 'changed after answering');
  const un = evaluate(run).problems.find((p) => p.kind === 'unanswered');
  assert.match(un.text, /Two \(picture changed since you answered\)/);
});

test('the command exits 0 only when passing, 1 when blocked, 2 when it cannot read the run', () => {
  const lines = []; const out = { log: (l) => lines.push(l), error: (l) => lines.push(l) };
  const run = makeRun();
  assert.equal(releaseCheck([run], out), 1);
  assert.ok(lines.some((l) => /BLOCKED/.test(l)) && lines.some((l) => /written override/.test(l)));
  assert.equal(releaseCheck([path.join(run, 'nope')], out), 2);
  assert.equal(releaseCheck([], out), 2);
});

test('the Screens tab carries no answer buttons, count or "Not answered" pill (his day-to-day screen stays a place to look)', async () => {
  const { execFileSync } = await import('node:child_process');
  const { buildPage } = await import('../../manage.mjs');
  const ws = path.resolve(import.meta.dirname, '..', '..', '..');
  const run = fs.mkdtempSync(path.join(os.tmpdir(), 'dec-sample-'));
  execFileSync('python3', [path.join(ws, 'pages/work-board/renderer/sample_run.py'), run], { stdio: 'pipe' });
  execFileSync('python3', [path.join(ws, 'pages/work-board/renderer/make_changes.py'), run], { stdio: 'pipe' });
  const page = buildPage(ws, { release: { ok: false, reason: 'test' }, checks: { failed: [], unknown: 0 }, changes: path.join(run, 'board') });
  // WHY (Destin, 2026-12-13: "i dont want an always-on keep button on each screens page"): answering lives in the release review deck
  assert.doesNotMatch(page, /id="dkeep"|id="dnot"|>Keep<\/button>|>Not this<\/button>/);
  assert.doesNotMatch(page, /answered\$\{|data-f="todo"|Not answered|\/api\/decisions/);
  assert.match(page, /id="release-entries"|release-entries/); // the list the deck is made from
});
