// Tests for scripts/work-items-program.mjs and install-work-board.mjs. Run: node --test scripts/work-items-program.test.mjs
// Changes are made in throwaway repos in the temp folder; nothing real is touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { handle } from './work-items-program.mjs';
import { installWorkBoard } from './install-work-board.mjs';
import { createCard, loadCards } from './cards.mjs';

const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/** A workspace whose master already carries two items, pushed to a throwaway remote. */
function rig() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'work-items-'));
  const remote = path.join(base, 'remote.git'), ws = path.join(base, 'ws');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'master', remote]);
  execFileSync('git', ['init', '-q', '-b', 'master', ws]);
  git(ws, 'config', 'user.email', 't@t'); git(ws, 'config', 'user.name', 't'); git(ws, 'config', 'core.hooksPath', '/dev/null');
  createCard(ws, { title: 'First', stage: 'planning' }, '2026-10-16'); createCard(ws, { title: 'Second' }, '2026-10-16');
  git(ws, 'add', '-A'); git(ws, 'commit', '-q', '-m', 'start');
  git(ws, 'remote', 'add', 'origin', remote); git(ws, 'push', '-q', 'origin', 'master'); git(ws, 'fetch', '-q', 'origin');
  return { ws, remote };
}
const onRemote = (remote) => { const d = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'wi-check-')), 'c'); execFileSync('git', ['clone', '-q', remote, d]); return loadCards(d); };

test('a move from the page lands on master', () => {
  const { ws, remote } = rig();
  const r = handle(ws, { op: 'stage', ids: [2], stage: 'planning' });
  assert.equal(r.ok, true); assert.match(r.message, /Moved 1 to Planning\. Saved to master\./);
  assert.equal(onRemote(remote)[1].stage, 'planning');
});

test('pause and unpause from the page', () => {
  const { ws, remote } = rig();
  handle(ws, { op: 'pause', id: 1, reason: 'waiting on a release' });
  assert.equal(onRemote(remote)[0].paused, 'waiting on a release');
  handle(ws, { op: 'pause', id: 1, reason: '' });
  assert.equal(onRemote(remote)[0].paused, undefined);
});

test('pictures come only from the page\'s own picture folders', () => {
  const { ws } = rig();
  const r = handle(ws, { op: 'pictures', names: ['../../../../../etc/passwd', 'thumbs/../build.py', 'thumbs/no-such.jpg'] });
  assert.deepEqual(r.pictures, {});
});

test('an unknown request is an error, not a guess', () => {
  assert.throws(() => handle(process.cwd(), { op: 'format-disk' }), /does not know/);
});

test('install writes the program with this workspace\'s path, and never guesses the folder', () => {
  assert.throws(() => installWorkBoard(undefined), /--pages/);
  const pages = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-'));
  const dir = installWorkBoard(pages, '/some/workspace');
  assert.deepEqual(fs.readdirSync(dir).sort(), ['page.html', 'page.json', 'work-items.mjs']);
  assert.match(fs.readFileSync(path.join(dir, 'work-items.mjs'), 'utf8'), /file:\/\/\/some\/workspace\/scripts\/work-items-program\.mjs/);
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'page.json'), 'utf8'));
  assert.deepEqual(manifest.connections.map((c) => c.kind), ['chats', 'program', 'session']);
});

// WHY (2026-10-23): the board opens on the last page drawn here, packed small enough for the app's 2 MB cap
test('the last page drawn is answered at once, gzipped when asked; nothing before the first drawing', async () => {
  process.env.WORK_BOARD_CACHE = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-cache-'));
  try {
    assert.deepEqual(await handle(process.cwd(), { op: 'page', cached: true }), {});
    const html = '<!doctype html><p>board</p>'.repeat(1000);
    fs.writeFileSync(path.join(process.env.WORK_BOARD_CACHE, 'page.html'), html);
    const plain = await handle(process.cwd(), { op: 'page', cached: true });
    assert.equal(plain.html, html); assert.equal(typeof plain.at, 'number');
    const packed = await handle(process.cwd(), { op: 'page', cached: true, gzip: true });
    assert.equal(zlib.gunzipSync(Buffer.from(packed.gz, 'base64')).toString('utf8'), html);
    assert.ok(packed.gz.length < html.length / 10);
  } finally { delete process.env.WORK_BOARD_CACHE; }
});

test('the nightly comparison\'s pictures reach the page by default, and only from the run\'s board folder', () => {
  // WHY (Destin, 2026-12-13): the installed board has no route to the nightly pictures; they go through this program. On by default (2026-12-19); the off switch is a marker file or WORK_BOARD_NIGHTLY=0.
  const { ws } = rig();
  const board = path.join(ws, 'scratch', 'what-changed', 'latest', 'board');
  fs.mkdirSync(path.join(board, 'shots'), { recursive: true });
  fs.writeFileSync(path.join(board, 'changes.json'), '{}'); fs.writeFileSync(path.join(ws, 'scratch', 'what-changed', 'latest', 'changes.json'), '{}');
  fs.writeFileSync(path.join(board, 'shots', 'chat#a.jpg'), 'x');
  fs.writeFileSync(path.join(ws, 'scratch', 'what-changed', 'secret.jpg'), 'no');
  const ask = (names) => handle(ws, { op: 'pictures', names }).pictures;
  const ok = 'changes/shots/chat#a.jpg';
  assert.match(ask([ok])[ok], /^data:image\/jpeg;base64,/, 'on by default');
  fs.writeFileSync(path.join(ws, 'scratch', 'what-changed', 'hide-in-page'), '');
  assert.deepEqual(ask([ok]), {}, 'the off marker hides them');
  fs.rmSync(path.join(ws, 'scratch', 'what-changed', 'hide-in-page'));
  process.env.WORK_BOARD_NIGHTLY = '0';
  try { assert.deepEqual(ask([ok]), {}, 'the env off switch hides them'); } finally { delete process.env.WORK_BOARD_NIGHTLY; }
  assert.deepEqual(ask(['changes/shots/../../secret.jpg', 'changes/other/x.jpg', 'changes/shots/missing.jpg']), {}, 'nothing outside the board folder');
});
