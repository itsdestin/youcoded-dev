import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { answerWords, collect, search } from './find-answers.mjs';

function deck(t, name, spec, answers) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'answers-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(spec));
  const file = path.join(dir, `${name}.answers.json`);
  fs.writeFileSync(file, JSON.stringify(answers));
  return file;
}
const step = { id: 'Q-1', headline: 'Where should the sound play?', options: [{ id: 'a', label: 'On every device' }, { id: 'b', label: 'Only here' }] };
const said = (pick, submitted) => ({ deck: 'd', submitted, answers: { 'Q-1': { v: 'pick', pick, note: 'quietly' } } });

test('an answer reads as the option label and his note, never the internal id', () => {
  assert.equal(answerWords(step, { v: 'pick', pick: 'b', note: 'quietly' }), 'picked "Only here"; "quietly"');
  assert.equal(answerWords({ calls: [{ id: 'r', call: 'The row' }] }, { v: 'other', changes: { r: 'smaller' } }), 'on "The row": "smaller"');
  assert.equal(answerWords(step, { v: 'skip' }), '', 'a skipped question is not an answer');
});

test('a later answer comes before the one it replaced', t => {
  const old = deck(t, 'x', { title: 'Sounds', steps: [step] }, said('a', '2026-10-01T00:00:00Z'));
  const now = deck(t, 'x', { title: 'Sounds', steps: [step] }, said('b', '2026-12-01T00:00:00Z'));
  assert.deepEqual(search(collect([old, now]), ['sound']).map(r => r.when.slice(0, 7)), ['2026-12', '2026-10']);
});

test('the same file in two worktrees is one answer, and a broken file is passed over', t => {
  const spec = { title: 'Sounds', steps: [step] }, a = said('a', '2026-10-01T00:00:00Z');
  const broken = deck(t, 'y', spec, a); fs.writeFileSync(broken, '{');
  assert.equal(collect([deck(t, 'x', spec, a), deck(t, 'x', spec, a), broken]).length, 1);
});

test('an answer is found by the reasons under the option he picked, not those he passed over', t => {
  const spec = { title: 'Sounds', steps: [{ ...step, options: [{ id: 'a', label: 'On top', pros: ['Next to the wifi switch.'] }, { id: 'b', label: 'Below', pros: ['Near the clock.'] }] }] };
  const rows = collect([deck(t, 'x', spec, said('a', '2026-10-01T00:00:00Z'))]);
  assert.equal(search(rows, ['wifi']).length, 1);
  assert.equal(search(rows, ['clock']).length, 0);
});
