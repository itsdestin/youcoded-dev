// The Work board's failed-check line. Run: node --test scripts/check-alerts.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkFacts, checkCall, CHECKS } from './check-alerts.mjs';
import { buildPage, boardChecks, _resetBoardChecks } from './manage.mjs';
import { execFileSync } from 'node:child_process';

const run = (conclusion, status = 'completed') => JSON.stringify([{ conclusion, status, url: 'https://github.com/x/runs/9', createdAt: '2026-12-12T09:00:00Z' }]);

test('only a finished run that did not go green is reported', () => {
  const ask = (cmd, args) => (args.includes(CHECKS[0].file) ? run('failure') : run('success'));
  const r = checkFacts(ask);
  assert.deepEqual(r.failed.map((f) => f.name), ['Nightly check']);
  assert.equal(r.failed[0].url, 'https://github.com/x/runs/9');
});

test('a run still going, or no answer from GitHub, is not called a failure; a timed-out one is', () => {
  assert.deepEqual(checkFacts(() => run(null, 'in_progress')).failed, []);
  const off = checkFacts(() => '');
  assert.deepEqual(off, { failed: [], unknown: 2 });
  assert.equal(checkFacts(() => run('timed_out')).failed.length, 2);
});

const mk = (conclusion, status = 'completed', headBranch = 'master', createdAt = '2026-12-12T09:00:00Z') => ({ conclusion, status, headBranch, url: 'u-' + conclusion + headBranch, createdAt });

test('skipped and cancelled runs, in-progress runs and other branches never hide or raise the red line', () => {
  // newest first: a PR-triggered skipped run, a branch dispatch that passed, a cancelled run, a running one, then master's real failure
  const hidden = JSON.stringify([mk('skipped'), mk('success', 'completed', 'some-branch'), mk('cancelled'), mk(null, 'in_progress'), mk('failure')]);
  assert.equal(checkFacts(() => hidden).failed[0].conclusion, 'failure', 'the real failure still shows');
  // a failing branch run and a skipped master run must not raise it
  const falseAlarm = JSON.stringify([mk('failure', 'completed', 'some-branch'), mk('skipped'), mk('success')]);
  assert.deepEqual(checkFacts(() => falseAlarm).failed, []);
  // only skipped runs: nothing finished to judge, so it is unknown, not failed
  assert.deepEqual(checkFacts(() => JSON.stringify([mk('skipped')])), { failed: [], unknown: 2 });
});

test('the question asks for master, ten runs, and the daily check only for scheduled runs', () => {
  const [nightly, daily] = CHECKS.map((c) => checkCall(c)[1]);
  for (const a of [nightly, daily]) { assert.equal(a[a.indexOf('--branch') + 1], 'master'); assert.equal(a[a.indexOf('--limit') + 1], '10'); }
  assert.equal(daily[daily.indexOf('--event') + 1], 'schedule');
  assert.ok(!nightly.includes('--event'));
});

test('the board draws "<check> failed on <date>" with an Open button, and nothing when all is well', () => {
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const failed = [{ name: 'Nightly check', what: 'the real app starts', url: 'https://github.com/x/runs/9', createdAt: '2026-12-12T12:00:00Z', conclusion: 'failure' }];
  const bad = buildPage(root, { release: { ok: false, reason: 'test' }, checks: { failed, unknown: 0 } });
  assert.match(bad, /class="lcheck" role="alert"><span class="t-sm">Nightly check failed on Dec 1[123]<\/span><a class="btn sm" href="https:\/\/github.com\/x\/runs\/9"/);
  const good = buildPage(root, { release: { ok: false, reason: 'test' }, checks: { failed: [], unknown: 0 } });
  assert.doesNotMatch(good, /class="lcheck"/);
});

test('the stand-alone board never waits on GitHub for the failed-check line, and asks again only after half an hour', async () => {
  _resetBoardChecks();
  let calls = 0, t = 10_000_000_000, release;
  const gate = new Promise((r) => { release = r; });
  const ask = async () => { calls++; await gate; return JSON.stringify([mk('failure')]); };
  const t0 = Date.now();
  assert.deepEqual(boardChecks({ now: () => t, ask }), { failed: [], unknown: 0 }, 'answers at once with nothing while GitHub is still being asked');
  assert.ok(Date.now() - t0 < 100);
  assert.equal(calls, 2);
  boardChecks({ now: () => t, ask }); assert.equal(calls, 2, 'not asked twice while the first answer is on its way');
  release(); await new Promise((r) => setTimeout(r, 20));
  assert.equal(boardChecks({ now: () => t + 60_000, ask }).failed.length, 2, 'the next open shows the answer');
  assert.equal(calls, 2, 'and does not ask again inside half an hour');
  boardChecks({ now: () => t + 31 * 60_000, ask }); assert.equal(calls, 4, 'asks again after half an hour');
  await new Promise((r) => setTimeout(r, 20)); _resetBoardChecks();
});
