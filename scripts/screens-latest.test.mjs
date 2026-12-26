// The Screens tab follows the nightly run: finding it, refreshing it in the background, and never blocking the board.
// Run: node --test scripts/screens-latest.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { latestRun, refreshLatest, statusFile, whyFailed } from './screens-latest.mjs';
import { makeServer } from './manage.mjs';

const WS = path.resolve(import.meta.dirname, '..');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'latest-'));
const status = (base) => JSON.parse(fs.readFileSync(statusFile(base), 'utf8'));
const MIN = 60 * 1000;

test('the downloaded run counts only when its board was built inside it', () => {
  const base = tmp();
  assert.equal(latestRun(base), null);
  fs.mkdirSync(path.join(base, 'latest'), { recursive: true });
  fs.writeFileSync(path.join(base, 'latest', 'changes.json'), '{}');
  assert.equal(latestRun(base), null, 'half a download is not shown');
  fs.mkdirSync(path.join(base, 'latest', 'board'));
  fs.writeFileSync(path.join(base, 'latest', 'board', 'changes.json'), '{}');
  assert.equal(latestRun(base), path.join(base, 'latest'));
});

test('a refresh that works is remembered and not repeated for half an hour', async () => {
  const base = tmp(); let calls = 0, t = 1_000_000;
  const run = async () => { calls++; return { code: 0, text: '' }; };
  assert.equal(await refreshLatest({ base, run, now: () => t }), 'ok');
  assert.deepEqual([status(base).ok, status(base).state], [true, 'done']);
  assert.equal(await refreshLatest({ base, run, now: () => t + 10 * MIN }), 'recent');
  assert.equal(calls, 1);
  assert.equal(await refreshLatest({ base, run, now: () => t + 31 * MIN }), 'ok');
  assert.equal(calls, 2);
});

test('offline, not signed in or no nightly yet: the failure is kept in plain words and retried after ten minutes', async () => {
  const base = tmp(); let t = 5_000_000, text = 'latest: gh api repos/x failed: dial tcp: lookup api.github.com: no such host';
  const run = async () => ({ code: 2, text });
  assert.equal(await refreshLatest({ base, run, now: () => t }), 'failed');
  assert.equal(status(base).ok, false);
  assert.equal(status(base).why, 'no connection to GitHub');
  assert.equal(await refreshLatest({ base, run, now: () => t + 5 * MIN }), 'recent');
  text = 'latest: gh api failed: To get started with GitHub CLI, please run: gh auth login';
  assert.equal(await refreshLatest({ base, run, now: () => t + 11 * MIN }), 'failed');
  assert.equal(status(base).why, 'GitHub is not signed in on this computer');
  assert.equal(whyFailed('latest: no unexpired screens-run artifact in x yet'), 'no nightly comparison is available on GitHub yet');
  assert.equal(whyFailed('', { code: 'ENOENT' }), "GitHub's tool (gh) is not installed");
  assert.equal(whyFailed('something odd'), 'the check did not finish');
});

test('a download already running is not started twice, but one stuck for half an hour is', async () => {
  const base = tmp(); let t = 9_000_000, release;
  const run = () => new Promise((r) => { release = () => r({ code: 0, text: '' }); });
  const first = refreshLatest({ base, run, now: () => t });
  assert.equal(status(base).state, 'updating');
  assert.equal(await refreshLatest({ base, run, now: () => t + 5 * MIN }), 'running');
  const again = refreshLatest({ base, run: async () => ({ code: 0, text: '' }), now: () => t + 31 * MIN });
  assert.equal(await again, 'ok');
  release(); await first;
});

test('a run that throws is a failed check, never a crash', async () => {
  const base = tmp();
  assert.equal(await refreshLatest({ base, run: async () => { throw new Error('boom'); }, now: () => 1 }), 'failed');
  assert.equal(status(base).ok, false);
});

// A pretend downloaded run, drawn into the board page
function pretendLatest(base) {
  const run = path.join(base, 'latest');
  execFileSync('python3', [path.join(WS, 'pages/work-board/renderer/sample_run.py'), run], { stdio: 'pipe' });
  execFileSync('python3', [path.join(WS, 'pages/work-board/renderer/make_changes.py'), run], { stdio: 'pipe' });
  return run;
}
const page = async (srv) => (await fetch(`http://127.0.0.1:${srv.address().port}/`)).text();
const open = async (opts) => { const srv = makeServer(WS, { useGit: false, ...opts }); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); return srv; };

test('the board opens at once on the last downloaded run even when the refresh never finishes, and says it is checking', async () => {
  const base = tmp(); pretendLatest(base);
  const srv = await open({ latest: { base, run: () => new Promise(() => {}), now: () => Date.now() } });
  try {
    const html = await page(srv);
    assert.match(html, /id="sage"/);
    assert.match(html, /"state": ?"updating"/);
    assert.match(html, /Changed since/);
  } finally { srv.close(); }
});

test('offline: the same page carries the plain reason so the tab can say it is the last one downloaded', async () => {
  const base = tmp(); pretendLatest(base);
  let done; const finished = new Promise((r) => { done = r; });
  const srv = await open({ latest: { base, run: async () => { done(); return { code: 2, text: 'dial tcp: no such host' }; }, now: () => Date.now() } });
  try {
    await page(srv); await finished; await new Promise((r) => setTimeout(r, 50));
    const html = await page(srv);
    assert.match(html, /no connection to GitHub/);
    assert.match(html, /so this is the last one downloaded/);
  } finally { srv.close(); }
});

test('with nothing downloaded yet the Screens tab is as it was: no run, no age line; --changes still wins', async () => {
  const base = tmp();
  const srv = await open({ latest: { base, run: async () => ({ code: 2, text: 'no unexpired screens-run artifact' }), now: () => Date.now() } });
  try { assert.doesNotMatch(await page(srv), /id="sage"/); } finally { srv.close(); }
  const named = tmp(); const run = pretendLatest(named);
  const srv2 = await open({ changes: run });
  try { const html = await page(srv2); assert.doesNotMatch(html, /"state": ?"updating"/); assert.match(html, /id="sage"/); } finally { srv2.close(); }
});

test('a bare board (tests, no run asked for) never reaches for GitHub or the latest folder', async () => {
  const srv = await open({});
  try { assert.doesNotMatch(await page(srv), /id="sage"/); } finally { srv.close(); }
});

// The downloader takes master's run only; --branch names another for testing. A fake `gh` answers the artifact list.
test('latest.mjs ignores branch runs unless --branch names them, and "no master run yet" is the plain line the tab shows', () => {
  const bin = tmp();
  const art = { id: 7, expired: false, created_at: '2026-12-19T00:00:00Z', size_in_bytes: 1048576, workflow_run: { id: 4242, head_branch: 'session/x' } };
  fs.writeFileSync(path.join(bin, 'gh'), `#!/bin/sh\nif [ "$1" = api ]; then echo '${JSON.stringify({ artifacts: [art] })}'; exit 0; fi\necho "fake gh stops here: $*" >&2; exit 1\n`, { mode: 0o755 });
  const run = (...a) => spawnSync(process.execPath, [path.join(WS, 'scripts', 'shoot', 'what-changed', 'latest.mjs'), ...a], { encoding: 'utf8', env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH } });
  const none = run();
  assert.equal(none.status, 2);
  assert.match(none.stderr, /no unexpired screens-run artifact from master/);
  assert.equal(whyFailed(none.stderr), 'no nightly comparison is available on GitHub yet', 'the Screens tab shows this as a plain line');
  const forced = run('--branch', 'session/x');
  assert.match(forced.stdout, /downloading 1 MB \(run 4242/, 'with --branch the branch run is chosen');
  for (const d of fs.readdirSync(path.join(WS, 'scratch', 'what-changed')).filter((f) => f.startsWith('.latest-download-'))) fs.rmSync(path.join(WS, 'scratch', 'what-changed', d), { recursive: true, force: true });
});
