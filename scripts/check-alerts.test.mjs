// The Work board's failed-check line. Run: node --test scripts/check-alerts.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkFacts, CHECKS } from './check-alerts.mjs';
import { buildPage } from './manage.mjs';
import { execFileSync } from 'node:child_process';

const run = (conclusion, status = 'completed') => JSON.stringify([{ conclusion, status, url: 'https://github.com/x/runs/9', createdAt: '2026-12-12T09:00:00Z' }]);

test('only a finished run that did not go green is reported', () => {
  const ask = (cmd, args) => (args.includes(CHECKS[0].file) ? run('failure') : run('success'));
  const r = checkFacts(ask);
  assert.deepEqual(r.failed.map((f) => f.name), ['Nightly check']);
  assert.equal(r.failed[0].url, 'https://github.com/x/runs/9');
});

test('a run still going, or no answer from GitHub, is not called a failure; a cancelled or timed-out one is', () => {
  assert.deepEqual(checkFacts(() => run(null, 'in_progress')).failed, []);
  const off = checkFacts(() => '');
  assert.deepEqual(off, { failed: [], unknown: 2 });
  assert.equal(checkFacts(() => run('timed_out')).failed.length, 2);
  assert.equal(checkFacts(() => run('cancelled')).failed.length, 2);
});

test('the board draws "<check> failed on <date>" with an Open button, and nothing when all is well', () => {
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const failed = [{ name: 'Nightly check', what: 'the real app starts', url: 'https://github.com/x/runs/9', createdAt: '2026-12-12T12:00:00Z', conclusion: 'failure' }];
  const bad = buildPage(root, { release: { ok: false, reason: 'test' }, checks: { failed, unknown: 0 } });
  assert.match(bad, /class="lcheck" role="alert"><span class="t-sm">Nightly check failed on Dec 1[123]<\/span><a class="btn sm" href="https:\/\/github.com\/x\/runs\/9"/);
  const good = buildPage(root, { release: { ok: false, reason: 'test' }, checks: { failed: [], unknown: 0 } });
  assert.doesNotMatch(good, /class="lcheck"/);
});
