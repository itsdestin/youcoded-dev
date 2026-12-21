// What GitHub said must never read as a pass unless its tests really ran on this commit.
// Run: node --test scripts/lib/verify-final.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { judge, notReady } from './verify-final.mjs';

const run = (o = {}) => ({ status: 'completed', conclusion: 'success', html_url: 'u', ...o });
const gate = (conclusion = 'success') => ({ name: 'build (ubuntu-latest)', conclusion });
const shards = (n, total = 4, conclusion = 'success') => Array.from({ length: n }, (_, i) => ({ name: `tests (ubuntu-latest, ${i + 1}/${total})`, conclusion }));
const code = (...a) => judge(...a).code;

test('passed only when the gate is green and every part of the tests succeeded', () => {
  assert.equal(code(run(), [gate(), ...shards(4)]), 0);
  assert.equal(code(run(), [gate(), ...shards(3)]), 3, 'a part is missing');
  assert.equal(code(run(), [gate(), ...shards(3), { name: 'tests (ubuntu-latest, 4/4)', conclusion: 'skipped' }]), 3);
});
test('a green gate with skipped tests counts only for a documents-only change', () => {
  const jobs = [gate(), { name: 'tests', conclusion: 'skipped' }];
  assert.equal(code(run(), jobs), 3);
  assert.equal(code(run(), jobs, { docsOnly: true }), 0);
  assert.match(judge(run(), jobs, { docsOnly: true }).say, /NO tests/);
});
test('no run, a running one and a cancelled one are NOT FINISHED; only a running one is waited for', () => {
  assert.equal(code(null, []), 3); assert.match(judge(null, []).say, /DRAFT/);
  assert.deepEqual([judge(run({ status: 'in_progress', conclusion: null }), []).code, judge(run({ status: 'queued' }), []).waiting], [3, true]);
  const c = judge(run({ conclusion: 'cancelled' }), [gate('cancelled'), ...shards(4)]); assert.deepEqual([c.code, c.waiting], [3, undefined]);
});
test('a failed part is a failure at once, named, even while the rest still runs', () => {
  const v = judge(run({ status: 'in_progress', conclusion: null }), [{ name: 'tests (ubuntu-latest, 2/4)', conclusion: 'failure' }]);
  assert.equal(v.code, 1); assert.match(v.say, /2\/4/);
  assert.equal(code(run({ conclusion: 'failure' }), [gate('failure')]), 1);
});

test('not ready: uncommitted files, an unpushed commit, or files master also changed', { skip: process.platform === 'win32' }, () => {
  const r = mkdtempSync(join(tmpdir(), 'verify-final-'));
  const git = (...a) => execFileSync('git', ['-C', r, '-c', 'user.name=T', '-c', 'user.email=t@example.invalid', ...a], { encoding: 'utf8' });
  const commit = (f, t) => { writeFileSync(join(r, f), t); git('add', f); git('commit', '-qm', f); };
  try {
    git('init', '-q', '-b', 'master'); commit('a', '1'); commit('b', '1');
    git('update-ref', 'refs/remotes/origin/master', 'HEAD'); git('checkout', '-qb', 'work'); commit('a', '2');
    assert.match(notReady(r, 'origin/master').join(), /not pushed/);
    assert.deepEqual(notReady(r, 'origin/master', { local: true }), []);
    git('update-ref', 'refs/remotes/origin/work', 'HEAD'); assert.deepEqual(notReady(r, 'origin/master'), []);
    git('checkout', '-q', 'master'); commit('b', '2'); git('update-ref', 'refs/remotes/origin/master', 'HEAD'); git('checkout', '-q', 'work');
    assert.deepEqual(notReady(r, 'origin/master'), [], 'master changed a file this branch did not');
    git('checkout', '-q', 'master'); commit('a', '3'); git('update-ref', 'refs/remotes/origin/master', 'HEAD'); git('checkout', '-q', 'work');
    assert.match(notReady(r, 'origin/master').join(), /also changed \(a\)/);
    writeFileSync(join(r, 'c'), ''); assert.match(notReady(r, 'origin/master').join(), /not committed/);
  } finally { rmSync(r, { recursive: true, force: true }); }
});
