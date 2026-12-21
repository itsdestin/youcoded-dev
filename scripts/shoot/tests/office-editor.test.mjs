// The Office editor shoot starts: a run only ever uses the server ITS OWN child runs, and the
// child dies with the run (final review F23, F24).
// Run: node --test scripts/shoot/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';
import { isOurServer, startEditorServer, ensureOfficeAddon } from '../office-editor.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));

// A stand-in for desktop/scripts/office-workbench-server.mjs: listens on YC_OFFICE_PORT and
// answers /yc-workbench-info like the real one; dies on "address in use" like the real one.
const FAKE = `
import { createServer } from 'node:http';
const port = Number(process.env.YC_OFFICE_PORT);
createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ desktop: process.cwd(), pid: process.pid }));
}).listen(port, '127.0.0.1');
`;

function fakeDesktop() {
  const dir = mkdtempSync(join(tmpdir(), 'yc-office-editor-test-'));
  writeFileSync(join(dir, 'fake-server.mjs'), FAKE);
  return dir;
}

async function freePort() {
  return new Promise((res) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

test('a server is ours only when it reports our child pid while the child lives', () => {
  const me = { desktop: '/d', pid: 42, alive: true };
  assert.equal(isOurServer({ desktop: '/d', pid: 42 }, me), true);
  assert.equal(isOurServer({ desktop: '/d', pid: 43 }, me), false, 'same checkout, another run’s server');
  assert.equal(isOurServer({ desktop: '/d', pid: 42 }, { ...me, alive: false }), false);
  assert.equal(isOurServer({ desktop: '/other', pid: 42 }, me), false);
  assert.equal(isOurServer(null, me), false);
  assert.equal(isOurServer({ desktop: '/d' }, me), 'unproven', 'an older server without a pid must be confirmed by our child staying alive');
});

// WHY: the race F23 describes — both runs see the port free at the same moment and start a
// server there. Before the fix the loser adopted the winner's server; now it starts its own.
test('two runs starting on the same port at the same moment never share a server', async () => {
  const desktop = fakeDesktop();
  const port = await freePort();
  const [a, b] = await Promise.all([
    startEditorServer({ desktop, port, server: 'fake-server.mjs', startMs: 10_000 }),
    startEditorServer({ desktop, port, server: 'fake-server.mjs', startMs: 10_000 }),
  ]);
  try {
    assert.notEqual(a.pid, b.pid);
    assert.notEqual(a.port, b.port, 'the loser retried on a port of its own');
    for (const e of [a, b]) {
      const info = await (await fetch(`http://127.0.0.1:${e.port}/yc-workbench-info`)).json();
      assert.equal(info.pid, e.pid, 'each run talks to its own child');
    }
  } finally { a.stop(); b.stop(); rmSync(desktop, { recursive: true, force: true }); }
});

// WHY (F24): a run killed by SIGTERM (a stopped verify.sh) or Ctrl-C ran no `finally`, so its
// editor child lived on — one more per interrupted run.
for (const sig of ['SIGTERM', 'SIGINT']) {
  test(`the editor child is stopped when the run gets ${sig}`, async () => {
    const desktop = fakeDesktop();
    const port = await freePort();
    const runner = join(desktop, 'runner.mjs');
    writeFileSync(runner, `
import { startEditorServer } from ${JSON.stringify(join(HERE, '..', 'office-editor.mjs'))};
const e = await startEditorServer({ desktop: ${JSON.stringify(desktop)}, port: ${port}, server: 'fake-server.mjs', startMs: 10_000 });
console.log('PID ' + e.pid);
setInterval(() => {}, 1000);
`);
    const run = spawn(process.execPath, [runner], { stdio: ['ignore', 'pipe', 'inherit'] });
    try {
      const childPid = await new Promise((res, rej) => {
        let out = '';
        run.stdout.on('data', (d) => { out += d; const m = /PID (\d+)/.exec(out); if (m) res(Number(m[1])); });
        run.on('exit', () => rej(new Error('runner exited early')));
      });
      assert.ok(alive(childPid));
      const ended = new Promise((res) => run.on('exit', (code) => res(code)));
      run.kill(sig);
      const code = await ended;
      assert.equal(code, sig === 'SIGTERM' ? 143 : 130);
      for (let i = 0; i < 50 && alive(childPid); i++) await new Promise((r) => setTimeout(r, 100));
      assert.equal(alive(childPid), false, 'the editor child was killed with the run');
    } finally { if (run.exitCode === null) run.kill('SIGKILL'); rmSync(desktop, { recursive: true, force: true }); }
  });
}

// The add-on: a worktree takes the shared checkout's copy of the same pinned version, and a
// download that stalls fails with a clear message instead of hanging the run (2026-10-22: one
// froze for 25 minutes inside verify.sh).
function addonDirs(sharedVersion, platform = `${process.platform}-${process.arch}`) {
  const root = mkdtempSync(join(tmpdir(), 'yc-office-addon-test-'));
  const mine = join(root, 'mine'), shared = join(root, 'shared');
  mkdirSync(mine); mkdirSync(join(shared, 'office-addon'), { recursive: true });
  writeFileSync(join(mine, 'office-pin.json'), JSON.stringify({ version: '0.1.41' }));
  writeFileSync(join(shared, 'office-addon', 'manifest.json'), JSON.stringify({ version: sharedVersion, platform }));
  writeFileSync(join(mine, 'sleep.mjs'), 'setTimeout(() => {}, 60_000);');
  return { root, mine, shared };
}

test('a worktree copies the shared add-on when it is the pinned version for this platform', () => {
  const { root, mine, shared } = addonDirs('0.1.41');
  try {
    assert.equal(ensureOfficeAddon(mine, { sharedDesktop: shared }), 'copied');
    assert.ok(existsSync(join(mine, 'office-addon', 'manifest.json')));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a different shared version is not copied, and a stalled download fails with a clear message', () => {
  const { root, mine, shared } = addonDirs('0.1.40');
  try {
    const started = Date.now();
    assert.throws(
      () => ensureOfficeAddon(mine, { sharedDesktop: shared, fetchCmd: [process.execPath, ['sleep.mjs']], fetchTimeoutMs: 500 }),
      /did not finish within 1 s/,
    );
    assert.ok(Date.now() - started < 10_000, 'the time limit, not the stalled download, ended it');
    assert.ok(!existsSync(join(mine, 'office-addon')));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

// WHY (2026-12-19): shoot's main-process build runs during verify.sh WHILE vitest's harness-eval
// tests load desktop/dist. Writing a dist file in place leaves a moment where it is empty, and a
// test that loaded it then crashed ("Cannot read properties of undefined (reading 'name')").
// publishBuild must therefore never write a dist file in place: a changed file arrives by rename
// (a new inode), an unchanged one is not touched at all.
test('publishBuild replaces changed files whole and leaves identical ones untouched', async () => {
  const { publishBuild } = await import('../office-editor.mjs');
  const { statSync, readFileSync, readdirSync } = await import('node:fs');
  const root = mkdtempSync(join(tmpdir(), 'yc-publish-build-test-'));
  try {
    const from = join(root, 'from');
    const to = join(root, 'to');
    for (const d of [join(from, 'main/a'), join(to, 'main/a')]) mkdirSync(d, { recursive: true });
    writeFileSync(join(from, 'main/a/same.js'), 'same');
    writeFileSync(join(to, 'main/a/same.js'), 'same');
    writeFileSync(join(from, 'main/a/changed.js'), 'new');
    writeFileSync(join(to, 'main/a/changed.js'), 'old');
    writeFileSync(join(from, 'main/a/added.js'), 'added');
    mkdirSync(join(from, 'main/b'), { recursive: true });
    writeFileSync(join(from, 'main/b/fresh.js'), 'fresh');
    const before = (f) => statSync(join(to, f));
    const same0 = before('main/a/same.js');
    const changed0 = before('main/a/changed.js');

    publishBuild(from, to);

    const same1 = before('main/a/same.js');
    assert.equal(same1.ino, same0.ino, 'an identical file must not be rewritten');
    assert.equal(same1.mtimeMs, same0.mtimeMs, 'an identical file must not be rewritten');
    assert.notEqual(before('main/a/changed.js').ino, changed0.ino, 'a changed file must arrive by rename, not an in-place write');
    assert.equal(readFileSync(join(to, 'main/a/changed.js'), 'utf8'), 'new');
    assert.equal(readFileSync(join(to, 'main/a/added.js'), 'utf8'), 'added');
    assert.equal(readFileSync(join(to, 'main/b/fresh.js'), 'utf8'), 'fresh');
    assert.deepEqual(readdirSync(join(to, 'main/a')).filter((n) => n.endsWith('.tmp')), [], 'no temp file left behind');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
