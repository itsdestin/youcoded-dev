import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn, spawnSync } from 'node:child_process';

// WHY: with pipefail, grep -q can close a large changed-file pipe early and
// make printf fail with SIGPIPE. That silently dropped the screen gate while
// verify.sh still announced success. Exercise the real dry-run, not a copy.
test('large changed-file lists still schedule screen and journey verification', { skip: process.platform === 'win32' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'youcoded-verify-plan-'));
  const script = fileURLToPath(new URL('./verify.sh', import.meta.url));
  try {
    execFileSync('git', ['init', '-q', root]);
    execFileSync('git', ['-C', root, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-qm', 'Fixture\n\nSubmitted via YouCoded Assistant']);
    mkdirSync(join(root, 'desktop/node_modules'), { recursive: true });
    mkdirSync(join(root, 'desktop/src/renderer'), { recursive: true });
    mkdirSync(join(root, 'desktop/z'), { recursive: true });
    writeFileSync(join(root, 'desktop/package.json'), '{}');
    writeFileSync(join(root, 'desktop/src/renderer/view.ts'), '');
    for (let i = 0; i < 4096; i++) writeFileSync(join(root, 'desktop/z', `${String(i).padStart(4, '0')}-${'x'.repeat(90)}.ts`), '');
    const run = (...a) => execFileSync('bash', [script, root, '--base', 'HEAD', '--dry-run', ...a], { encoding: 'utf8', maxBuffer: 2 * 1024 * 1024 });
    const out = run('--final');
    assert.match(out, /shoot\.mjs --check \(every screen\)/);
    assert.match(out, /journeys\.mjs/);
    assert.match(out, /GitHub's full test result/);
    // Working mode leaves them out, and must SAY so (2026-12-19).
    const working = run();
    assert.doesNotMatch(working, /shoot\.mjs|journeys\.mjs/);
    assert.match(working, /left for --final: opening every screen/);
    assert.match(run('--screens', 'settings,chat/menu'), /shoot\.mjs --check settings chat\/menu/);
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  }
});

// Card #15 (b): a change OUTSIDE desktop/ that a desktop test reads (Android manifest, a Kotlin file,
// a workflow) used to print "tests: none" while CI failed. The planner must select the test that names it.
test('a changed file outside desktop/ selects the desktop tests that read it', { skip: process.platform === 'win32' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'youcoded-verify-outside-'));
  const script = fileURLToPath(new URL('./verify.sh', import.meta.url));
  try {
    execFileSync('git', ['init', '-q', root]);
    mkdirSync(join(root, 'desktop/node_modules'), { recursive: true });
    mkdirSync(join(root, 'desktop/tests'), { recursive: true });
    mkdirSync(join(root, 'app/src/main/kotlin'), { recursive: true });
    writeFileSync(join(root, 'desktop/package.json'), '{}');
    writeFileSync(join(root, 'desktop/tests/manifest.test.ts'), "readFileSync(join(__dirname, '..', '..', 'app', 'src', 'main', 'AndroidManifest.xml'));\n");
    writeFileSync(join(root, 'desktop/tests/scan.test.ts'), "const ANDROID = join(__dirname, '..', '..', 'app', 'src', 'main', 'kotlin');\n");
    writeFileSync(join(root, 'desktop/tests/unrelated.test.ts'), "expect(1).toBe(1);\n");
    // Commit desktop/ first so only the app/ files below count as changed (package.json would force a full run).
    execFileSync('git', ['-C', root, 'add', 'desktop/package.json', 'desktop/tests']);
    execFileSync('git', ['-C', root, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'Fixture']);
    writeFileSync(join(root, 'app/src/main/AndroidManifest.xml'), '<manifest/>');
    writeFileSync(join(root, 'app/src/main/kotlin/Some.kt'), '');
    const out = execFileSync('bash', [script, root, '--base', 'HEAD', '--dry-run'], { encoding: 'utf8' });
    assert.doesNotMatch(out, /tests: none/);
    assert.match(out, /vitest related --run.*tests\/manifest\.test\.ts/);
    assert.match(out, /vitest related --run.*tests\/scan\.test\.ts/, 'a test scanning the Kotlin tree by directory is selected by an app/ change');
    assert.doesNotMatch(out, /unrelated\.test\.ts/);
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  }
});

// Review 2026-11-10: a changed generic-named file (README.md) must not select every test that merely
// mentions the name; a test that names its real path still is selected.
test('a changed README.md selects only tests that name its path, not any mention of README.md', { skip: process.platform === 'win32' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'youcoded-verify-generic-'));
  const script = fileURLToPath(new URL('./verify.sh', import.meta.url));
  try {
    execFileSync('git', ['init', '-q', root]);
    mkdirSync(join(root, 'desktop/node_modules'), { recursive: true });
    mkdirSync(join(root, 'desktop/tests'), { recursive: true });
    mkdirSync(join(root, 'docs'), { recursive: true });
    writeFileSync(join(root, 'desktop/package.json'), '{}');
    writeFileSync(join(root, 'desktop/tests/mention.test.ts'), "// see the README.md for why\nexpect(1).toBe(1);\n");
    writeFileSync(join(root, 'desktop/tests/reads-docs.test.ts'), "readFileSync(join(__dirname, '..', '..', 'docs/README.md'));\n");
    // Committed in the fixture (not added later): a new untracked test is itself a changed file and would be listed whatever the patterns say.
    writeFileSync(join(root, 'desktop/tests/segmented.test.ts'), "readFileSync(join(root, 'docs', 'README.md'));\n");
    execFileSync('git', ['-C', root, 'add', 'desktop/package.json', 'desktop/tests']);
    execFileSync('git', ['-C', root, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'Fixture']);
    writeFileSync(join(root, 'README.md'), 'x');
    let out = execFileSync('bash', [script, root, '--base', 'HEAD', '--dry-run'], { encoding: 'utf8' });
    assert.doesNotMatch(out, /mention\.test\.ts/, 'a mere mention of README.md is not a read');
    writeFileSync(join(root, 'docs/README.md'), 'x');
    out = execFileSync('bash', [script, root, '--base', 'HEAD', '--dry-run'], { encoding: 'utf8' });
    assert.match(out, /vitest related --run.*tests\/reads-docs\.test\.ts/);
    assert.doesNotMatch(out, /mention\.test\.ts/);
    // The segmented spelling must be selected too (review 2026-11-10, second pass).
    out = execFileSync('bash', [script, root, '--base', 'HEAD', '--dry-run'], { encoding: 'utf8' });
    assert.match(out, /tests\/segmented\.test\.ts/, "join(root, 'docs', 'README.md') is a read of docs/README.md");
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  }
});

// 2026-12-19: one package.json edit used to turn every later run on a branch into a full one.
test('a package.json change runs related tests here and says GitHub covers the rest; --full still runs all', { skip: process.platform === 'win32' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'youcoded-verify-broad-'));
  const script = fileURLToPath(new URL('./verify.sh', import.meta.url));
  try {
    execFileSync('git', ['init', '-q', root]);
    mkdirSync(join(root, 'desktop/node_modules'), { recursive: true });
    execFileSync('git', ['-C', root, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-qm', 'Fixture']);
    writeFileSync(join(root, 'desktop/package.json'), '{}');
    const run = (...a) => execFileSync('bash', [script, root, '--base', 'HEAD', '--dry-run', ...a], { encoding: 'utf8' });
    assert.doesNotMatch(run(), /npx vitest run\n/);
    assert.match(run(), /NOTE: desktop\/package\.json can affect every test/);
    assert.match(run('--full'), /npx vitest run\n/);
    assert.match(run('--final'), /shoot\.mjs --check/, 'package.json can change what a screen shows');
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 3 }); }
});

test('--final refuses uncommitted code as NOT FINISHED (exit 3), and runs nothing', { skip: process.platform === 'win32' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'youcoded-verify-final-'));
  const script = fileURLToPath(new URL('./verify.sh', import.meta.url));
  try {
    execFileSync('git', ['init', '-q', root]);
    mkdirSync(join(root, 'desktop/node_modules'), { recursive: true });
    execFileSync('git', ['-C', root, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-qm', 'Fixture']);
    writeFileSync(join(root, 'desktop/package.json'), '{}');
    const r = spawnSync('bash', [script, root, '--base', 'HEAD', '--final'], { encoding: 'utf8' });
    assert.equal(r.status, 3, r.stdout + r.stderr);
    assert.match(r.stdout, /not committed/);
    assert.doesNotMatch(r.stdout, /PASS/);
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 3 }); }
});

// Close-session friction, proposal 18: a failed test run's files are rerun alone, and the
// summary says which fail on their own and which only failed under load — never as a pass.
import { failedFiles, failedJourneys, failedScreens, verdict } from './lib/verify-rerun.mjs';

test('the failed test files are read from a vitest log, each once', () => {
  const log = [' FAIL  |unit| tests/a.test.ts > group > one', ' FAIL  tests/b.test.tsx > two', ' FAIL  |unit| tests/a.test.ts > group > three', '\x1b[31m × \x1b[39m|unit| src/c.test.ts > four', ' ✓ tests/d.test.ts'].join('\n');
  assert.deepEqual(failedFiles(log), ['tests/a.test.ts', 'tests/b.test.tsx', 'src/c.test.ts']);
});

test('the rerun verdict names real failures and load-sensitive ones, and never calls either a pass', () => {
  const first = ' FAIL  tests/a.test.ts > x\n FAIL  tests/b.test.ts > y';
  const alone = ' FAIL  tests/a.test.ts > x';
  assert.deepEqual(verdict(first, alone), [
    'fails on its own too (a real failure): tests/a.test.ts',
    'passed when rerun alone — load-sensitive, STILL TO FIX (a busy machine breaks it): tests/b.test.ts',
  ]);
  assert.deepEqual(verdict('nothing parsable', ''), ['could not tell which test files failed — read the full log']);
});

// Review, 2026-12-19: these build into the app's pages but were missing from the first list, so --final would
// have recorded a pass with no screen opened.
test('--final opens every screen for anything that can reach the built app, and not for tests or notes', { skip: process.platform === 'win32' }, () => {
  const script = fileURLToPath(new URL('./verify.sh', import.meta.url));
  for (const [file, want] of [['src/main/sync-error-classifier.ts', true], ['postcss.config.js', true], ['tests/journeys/a.json', true], ['tests/a.test.ts', false], ['docs/a.md', false]]) {
    const root = mkdtempSync(join(tmpdir(), 'youcoded-verify-screens-'));
    try {
      execFileSync('git', ['init', '-q', root]);
      mkdirSync(join(root, 'desktop/node_modules'), { recursive: true });
      execFileSync('git', ['-C', root, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-qm', 'Fixture']);
      mkdirSync(join(root, 'desktop', file, '..'), { recursive: true }); writeFileSync(join(root, 'desktop', file), '');
      const out = execFileSync('bash', [script, root, '--base', 'HEAD', '--dry-run', '--final'], { encoding: 'utf8' });
      assert.equal(/shoot\.mjs --check/.test(out), want, file);
    } finally { rmSync(root, { recursive: true, force: true, maxRetries: 3 }); }
  }
});

test('deleting a file opens every screen at --final; --retry-failed repeats what a crashed check was asked, no more', { skip: process.platform === 'win32' }, () => {
  const root = mkdtempSync(join(tmpdir(), 'youcoded-verify-gone-'));
  const script = fileURLToPath(new URL('./verify.sh', import.meta.url));
  const kept = fileURLToPath(new URL(`../scratch/verify-29990101-000000-${process.pid}`, import.meta.url));
  try {
    execFileSync('git', ['init', '-q', root]);
    mkdirSync(join(root, 'desktop/node_modules'), { recursive: true }); mkdirSync(join(root, 'desktop/src'));
    writeFileSync(join(root, 'desktop/src/a.ts'), '');
    execFileSync('git', ['-C', root, 'add', 'desktop/src/a.ts']);
    execFileSync('git', ['-C', root, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'Fixture']);
    rmSync(join(root, 'desktop/src/a.ts'));
    const run = (...a) => execFileSync('bash', [script, root, '--base', 'HEAD', '--dry-run', ...a], { encoding: 'utf8' });
    assert.match(run('--final'), /shoot\.mjs --check/);
    mkdirSync(kept, { recursive: true }); writeFileSync(join(kept, 'checkout'), root);
    writeFileSync(join(kept, 'failed.tsv'), 'tests\t*full\n'); assert.match(run('--retry-failed'), /npx vitest run\n/);
    writeFileSync(join(kept, 'failed.tsv'), 'screens\tchat/menu\n'); assert.match(run('--retry-failed'), /shoot\.mjs --check chat\/menu/);
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 3 }); rmSync(kept, { recursive: true, force: true }); }
});

test('cutting a run off stops its checks and everything they started', { skip: process.platform !== 'linux' }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'youcoded-verify-cut-'));
  const script = fileURLToPath(new URL('./verify.sh', import.meta.url));
  const alive = (pid) => { try { return !/^State:\s+Z/m.test(readFileSync(`/proc/${pid}/status`, 'utf8')); } catch { return false; } };
  let p = null;
  const until = async (f) => { for (let i = 0; i < 600; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error('timed out'); };
  try {
    execFileSync('git', ['init', '-q', root]);
    mkdirSync(join(root, 'desktop/node_modules'), { recursive: true }); mkdirSync(join(root, 'bin'));
    execFileSync('git', ['-C', root, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '--allow-empty', '-qm', 'Fixture']);
    // A stand-in npm whose helper is a grandchild, as the real one's is.
    writeFileSync(join(root, 'bin/npm'), `#!/bin/bash\n(sleep 300 & echo $! >> ${root}/pids; wait)\n`, { mode: 0o755 });
    writeFileSync(join(root, 'bin/npx'), '#!/bin/bash\nexit 0\n', { mode: 0o755 });
    p = spawn('bash', [script, root, '--base', 'HEAD'], { env: { ...process.env, PATH: `${join(root, 'bin')}:${process.env.PATH}` }, stdio: 'ignore' });
    const ended = new Promise((r) => p.on('close', r));
    await until(() => existsSync(join(root, 'pids')) && readFileSync(join(root, 'pids'), 'utf8').trim().split('\n').length >= 2); // knip and lint
    p.kill('SIGTERM');
    assert.equal(await ended, 143);
    await until(() => readFileSync(join(root, 'pids'), 'utf8').trim().split('\n').every((x) => !alive(Number(x))));
  } finally {
    if (p?.exitCode === null) p.kill('SIGTERM'); rmSync(root, { recursive: true, force: true, maxRetries: 3 }); }
});

test('the screens and click paths to retry are read from their logs', () => {
  assert.deepEqual(failedScreens('ok   a · light (1s)\n  NOT TAKEN  chat/menu · light — timed out\n  LOOK-ALIKE x = y#z (light) — different\n  PARTS      p/q · light — off\n  PAGE ERROR n · light — e'), ['chat/menu', 'x', 'y#z', 'p/q']);
  assert.deepEqual(failedJourneys('\n✗ change-theme — step 2 of 3: click\n  why\njourneys: 1/2 passed'), ['change-theme']);
});
