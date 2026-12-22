import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('./workspace-start.mjs', import.meta.url));
const syncShell = fileURLToPath(new URL('./workspace-sync.sh', import.meta.url));
const env = { ...process.env, GIT_AUTHOR_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'test@example.invalid',
  GIT_COMMITTER_NAME: 'Fixture', GIT_COMMITTER_EMAIL: 'test@example.invalid', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: os.devNull };
function git(cwd, ...args) { return execFileSync('git', ['-C', cwd, ...args], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace start '));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const root = path.join(dir, 'shared');
  function repo(name, branch, destination) {
    const remote = path.join(dir, `${name}.git`), seed = path.join(dir, `${name}-seed`);
    fs.mkdirSync(seed); git(seed, 'init', '-b', branch);
    fs.writeFileSync(path.join(seed, 'source.txt'), 'published\n');
    fs.writeFileSync(path.join(seed, '.gitignore'), 'worktrees/\nyoucoded/\nwecoded-themes/\n');
    if (name === 'workspace') {
      fs.mkdirSync(path.join(seed, 'scripts'));
      fs.writeFileSync(path.join(seed, 'scripts', 'workspace-repos.json'), `${JSON.stringify({ workspace: { branch: 'master' } }, null, 2)}\n`);
    }
    git(seed, 'add', '.'); git(seed, 'commit', '-m', 'initial');
    git(dir, 'clone', '--bare', seed, remote); git(dir, 'clone', remote, destination);
    git(seed, 'remote', 'add', 'origin', remote);
    return { remote, seed };
  }
  const workspace = repo('workspace', 'master', root);
  function start(session = 'alpha', repos = [], extra = []) {
    return spawnSync(process.execPath, [cli, '--root', root, '--session', session, '--json', ...repos, ...extra], { env, encoding: 'utf8' });
  }
  function ok(session, repos, extra) {
    const result = start(session, repos, extra);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }
  return { dir, root, workspace, repo, start, ok };
}

test('new clean workspace advances shared master and starts at the same fetched OID', t => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.workspace.seed, 'incoming.txt'), 'new upstream\n');
  git(f.workspace.seed, 'add', 'incoming.txt'); git(f.workspace.seed, 'commit', '-m', 'remote update'); git(f.workspace.seed, 'push', 'origin', 'master');
  const out = f.ok('alpha');
  assert.equal(out.reorientation.report.freshness.status, 'fetched');
  assert.equal(out.reorientation.report.action.status, 'fast-forwarded');
  assert.equal(git(f.root, 'rev-parse', 'HEAD'), out.reorientation.report.freshness.fetchedOid);
  assert.equal(git(out.workspace, 'rev-parse', 'HEAD'), out.reorientation.report.freshness.fetchedOid);
});

test('overlapping shared edits are preserved while a new workspace uses the fetched OID', t => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.workspace.seed, 'source.txt'), 'new upstream\n');
  git(f.workspace.seed, 'commit', '-am', 'remote update'); git(f.workspace.seed, 'push', 'origin', 'master');
  fs.writeFileSync(path.join(f.root, 'source.txt'), 'local staged\n'); git(f.root, 'add', 'source.txt');
  fs.writeFileSync(path.join(f.root, 'source.txt'), 'local unstaged\n');
  fs.writeFileSync(path.join(f.root, 'untracked.txt'), 'keep');
  const before = [git(f.root, 'rev-parse', 'HEAD'), git(f.root, 'diff', '--cached'), git(f.root, 'diff'), git(f.root, 'status', '--porcelain')];
  const out = f.ok('alpha');
  assert.equal(fs.readFileSync(path.join(out.workspace, 'source.txt'), 'utf8'), 'new upstream\n');
  assert.deepEqual([git(f.root, 'rev-parse', 'HEAD'), git(f.root, 'diff', '--cached'), git(f.root, 'diff'), git(f.root, 'status', '--porcelain')], before);
  assert.equal(fs.readFileSync(path.join(f.root, 'untracked.txt'), 'utf8'), 'keep');
  assert.equal(out.repositories.workspace.status, 'created');
  assert.equal(out.reorientation.report.action.status, 'review-required');
  assert.equal(git(out.workspace, 'rev-parse', 'HEAD'), out.reorientation.report.freshness.fetchedOid);
});

test('resume works offline and preserves dirty files and local commits', t => {
  const f = fixture(t), first = f.ok('alpha');
  fs.writeFileSync(path.join(first.workspace, 'source.txt'), 'session commit');
  git(first.workspace, 'commit', '-am', 'session work');
  const head = git(first.workspace, 'rev-parse', 'HEAD');
  fs.writeFileSync(path.join(first.workspace, 'source.txt'), 'unfinished');
  git(f.root, 'remote', 'set-url', 'origin', path.join(f.dir, 'offline.git'));
  const again = f.ok('alpha');
  assert.equal(again.workspace, first.workspace);
  assert.equal(again.repositories.workspace.status, 'resumed');
  assert.equal(again.reorientation.report.freshness.status, 'unknown');
  assert.equal(again.reorientation.report.action.status, 'offline');
  assert.equal(git(first.workspace, 'rev-parse', 'HEAD'), head);
  assert.equal(fs.readFileSync(path.join(first.workspace, 'source.txt'), 'utf8'), 'unfinished');
});

test('different session keys produce independent worktrees', t => {
  const f = fixture(t), a = f.ok('alpha'), b = f.ok('beta');
  assert.notEqual(a.workspace, b.workspace);
  fs.writeFileSync(path.join(a.workspace, 'source.txt'), 'alpha');
  assert.equal(fs.readFileSync(path.join(b.workspace, 'source.txt'), 'utf8'), 'published\n');
});

test('adds a component with its main default and resumes every previously added component', t => {
  const f = fixture(t); f.repo('themes', 'main', path.join(f.root, 'wecoded-themes'));
  const first = f.ok('alpha'), added = f.ok('alpha', ['wecoded-themes']);
  assert.equal(added.workspace, first.workspace);
  const component = added.repositories['wecoded-themes'];
  assert.equal(component.path, path.join(first.workspace, 'wecoded-themes'));
  assert.equal(component.status, 'created');
  const resumed = f.ok('alpha');
  assert.equal(resumed.repositories['wecoded-themes'].status, 'resumed');
});

test('component fetch disables repository reference-transaction hooks', t => {
  const f = fixture(t);
  f.repo('themes', 'main', path.join(f.root, 'wecoded-themes'));
  const hookDir = path.join(f.dir, 'component-hooks');
  const marker = path.join(f.dir, 'component-fetch-hook-ran');
  fs.mkdirSync(hookDir);
  fs.writeFileSync(path.join(hookDir, 'reference-transaction'), `#!/bin/sh\ncat | grep -q 'refs/remotes/origin/main' && printf ran > ${JSON.stringify(marker)}\n`, { mode: 0o755 });
  git(path.join(f.root, 'wecoded-themes'), 'config', 'core.hooksPath', hookDir);
  const out = f.ok('alpha', ['wecoded-themes']);
  assert.equal(out.repositories['wecoded-themes'].status, 'created');
  assert.equal(fs.existsSync(marker), false);
  assert.equal(git(path.join(f.root, 'wecoded-themes'), 'config', 'core.hooksPath'), hookDir);
});

test('invalid keys and unknown repositories fail before provisioning', t => {
  const f = fixture(t);
  for (const key of ['../escape', 'Alpha', '-flag', 'a/b', 'a'.repeat(65)]) assert.notEqual(f.start(key).status, 0);
  assert.match(f.start('alpha', ['unknown']).stderr, /Unknown repository/);
  assert.equal(git(f.root, 'worktree', 'list', '--porcelain').match(/^worktree /gm).length, 1);
});

test('unrelated primary repository is rejected before directory lock fetch or ref mutation', t => {
  const f = fixture(t);
  const unrelated = path.join(f.dir, 'unrelated');
  fs.mkdirSync(unrelated);
  git(unrelated, 'init', '-b', 'master');
  fs.writeFileSync(path.join(unrelated, 'README.md'), 'not the workspace\n');
  git(unrelated, 'add', 'README.md');
  git(unrelated, 'commit', '-m', 'unrelated');
  const before = {
    head: git(unrelated, 'rev-parse', 'HEAD'),
    refs: git(unrelated, 'for-each-ref', '--format=%(refname) %(objectname)'),
    entries: fs.readdirSync(unrelated).sort(),
  };
  const result = spawnSync(process.execPath, [cli, '--root', unrelated, '--session', 'alpha', '--json'], { env, encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /inventory marker/);
  assert.deepEqual({
    head: git(unrelated, 'rev-parse', 'HEAD'),
    refs: git(unrelated, 'for-each-ref', '--format=%(refname) %(objectname)'),
    entries: fs.readdirSync(unrelated).sort(),
  }, before);
});

test('missing component source fails without silently using the workspace repo', t => {
  const f = fixture(t);
  assert.match(f.start('alpha', ['youcoded']).stderr, /Missing.*youcoded/);
  assert.equal(git(f.root, 'worktree', 'list', '--porcelain').match(/^worktree /gm).length, 1);
});

test('refuses foreign path and pre-existing branch collisions', t => {
  const f = fixture(t);
  const target = path.join(f.root, 'worktrees', 'sessions', 'alpha');
  fs.mkdirSync(target, { recursive: true }); fs.writeFileSync(path.join(target, 'keep'), 'foreign');
  assert.match(f.start('alpha').stderr, /already exists/);
  assert.equal(fs.readFileSync(path.join(target, 'keep'), 'utf8'), 'foreign');
  git(f.root, 'branch', 'session/beta');
  assert.match(f.start('beta').stderr, /branch.*already exists/i);
});

test('missing recorded worktree holding UNMERGED commits is not silently recreated', t => {
  // WHY the commit (card #22 c): a vanished folder whose branch carries work the default branch lacks is the
  // card's item (b) — it must stay a loud refusal. Only a fully merged/empty branch may be forgotten (next test).
  const f = fixture(t), first = f.ok('alpha');
  fs.writeFileSync(path.join(first.workspace, 'work.txt'), 'only copy');
  git(first.workspace, 'add', 'work.txt'); git(first.workspace, 'commit', '-m', 'unmerged session work');
  git(f.root, 'worktree', 'remove', first.workspace);
  assert.match(f.start('alpha').stderr, /Missing.*worktree/i);
  assert.equal(fs.existsSync(first.workspace), false);
  assert.match(git(f.root, 'log', '-1', '--format=%s', 'session/alpha'), /unmerged session work/); // the commit survives
});

test('resuming after cleanup removed a merged session worktree starts it fresh instead of refusing (card #22 a/c)', t => {
  const f = fixture(t), first = f.ok('alpha');
  // The session's work lands on master through a merge, then post-merge cleanup removes the folder
  // (worktree + branch stay behind in the shared repo's records, manifest keeps pointing at the folder).
  fs.writeFileSync(path.join(first.workspace, 'work.txt'), 'merged work');
  git(first.workspace, 'add', 'work.txt'); git(first.workspace, 'commit', '-m', 'session work');
  git(first.workspace, 'push', 'origin', 'session/alpha:master');
  git(f.root, 'worktree', 'remove', first.workspace);
  const again = f.ok('alpha');
  assert.equal(again.repositories.workspace.status, 'recreated');
  assert.equal(fs.existsSync(path.join(again.workspace, 'work.txt')), true, 'fresh worktree starts from the merged master');
  assert.equal(git(again.workspace, 'symbolic-ref', '--short', 'HEAD'), 'session/alpha');
  // and a third start simply resumes
  assert.equal(f.ok('alpha').repositories.workspace.status, 'resumed');
});

test('a removed component worktree no longer blocks resuming the session (card #22 c)', t => {
  const f = fixture(t);
  const youcodedRepo = f.repo('youcoded', 'master', path.join(f.root, 'youcoded'));
  const first = f.ok('alpha', ['youcoded']);
  git(path.join(f.root, 'youcoded'), 'worktree', 'remove', first.repositories.youcoded.path); // merged cleanup of the component only
  // resuming WITHOUT naming the component: the stale entry is dropped, the workspace resumes
  const out = f.ok('alpha');
  assert.equal(out.repositories.workspace.status, 'resumed');
  assert.equal(out.repositories.youcoded, undefined);
  // asking for it again recreates it
  assert.equal(f.ok('alpha', ['youcoded']).repositories.youcoded.status, 'recreated');
  void youcodedRepo;
});

test('rejects switched branch on resume', t => {
  const f = fixture(t), first = f.ok('alpha');
  git(first.workspace, 'checkout', '-b', 'other');
  assert.match(f.start('alpha').stderr, /branch|ownership/i);
});

test('failed fetch does not create a worktree or session branch', t => {
  const f = fixture(t); git(f.root, 'remote', 'set-url', 'origin', path.join(f.dir, 'offline.git'));
  const failed = f.start('alpha');
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /Cannot start a fresh workspace without fetched guidance/);
  assert.match(failed.stderr, /report\.json/);
  assert.equal(git(f.root, 'branch', '--list', 'session/alpha'), '');
  assert.equal(fs.existsSync(path.join(f.root, 'worktrees', 'sessions', 'alpha')), false);
});

test('resolves the primary workspace when called with a linked workspace root', t => {
  const f = fixture(t), first = f.ok('alpha');
  const result = spawnSync(process.execPath, [cli, '--root', first.workspace, '--session', 'beta', '--json'], { env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).workspace, path.join(f.root, 'worktrees', 'sessions', 'beta'));
});

test('a later fetch failure preserves recorded workspace and retry adds the component', t => {
  const f = fixture(t), component = f.repo('app', 'master', path.join(f.root, 'youcoded'));
  git(path.join(f.root, 'youcoded'), 'remote', 'set-url', 'origin', path.join(f.dir, 'offline.git'));
  assert.match(f.start('alpha', ['youcoded']).stderr, /git .*fetch/);
  const partial = f.ok('alpha');
  assert.equal(partial.repositories.workspace.status, 'resumed');
  git(path.join(f.root, 'youcoded'), 'remote', 'set-url', 'origin', component.remote);
  assert.equal(f.ok('alpha', ['youcoded']).repositories.youcoded.status, 'created');
});

test('a mismatched recorded component stops before any workspace sync or new provisioning', t => {
  const f = fixture(t);
  f.repo('themes', 'main', path.join(f.root, 'wecoded-themes'));
  f.repo('app', 'master', path.join(f.root, 'youcoded'));
  const first = f.ok('alpha', ['wecoded-themes']);
  git(first.repositories['wecoded-themes'].path, 'checkout', '-b', 'unexpected');
  fs.writeFileSync(path.join(f.workspace.seed, 'later.txt'), 'remote\n');
  git(f.workspace.seed, 'add', 'later.txt'); git(f.workspace.seed, 'commit', '-m', 'later'); git(f.workspace.seed, 'push', 'origin', 'master');
  const sharedHead = git(f.root, 'rev-parse', 'HEAD');
  const cachedRemote = git(f.root, 'rev-parse', 'refs/remotes/origin/master');
  assert.notEqual(f.start('alpha', ['youcoded']).status, 0);
  assert.equal(fs.existsSync(path.join(first.workspace, 'youcoded')), false);
  assert.equal(git(f.root, 'rev-parse', 'HEAD'), sharedHead);
  assert.equal(git(f.root, 'rev-parse', 'refs/remotes/origin/master'), cachedRemote);
});

test('setup and startup use one repository inventory', () => {
  const script = fs.readFileSync(new URL('../setup.sh', import.meta.url), 'utf8');
  assert.match(script, /workspace-repos\.json/);
  assert.doesNotMatch(script, /itsdestin\/youcoded:master/);
});

test('provisions node_modules as a hardlink farm for a configured component', t => {
  const f = fixture(t), app = f.repo('app', 'master', path.join(f.root, 'youcoded'));
  const srcModules = path.join(f.root, 'youcoded', 'desktop', 'node_modules', 'dep');
  fs.mkdirSync(srcModules, { recursive: true });
  fs.writeFileSync(path.join(srcModules, 'index.js'), 'module code\n');
  const out = f.ok('alpha', ['youcoded']);
  const destModules = path.join(out.repositories.youcoded.path, 'desktop', 'node_modules', 'dep', 'index.js');
  assert.equal(fs.readFileSync(destModules, 'utf8'), 'module code\n');
  // Hard linked, not a copy: same inode as the source.
  assert.equal(fs.statSync(destModules).ino, fs.statSync(path.join(srcModules, 'index.js')).ino);
  assert.match(JSON.stringify(out.repositories.youcoded.provisioned), /desktop\/node_modules \(hardlinked\)/);
});

test('a component with no installed deps and a resume both provision nothing', t => {
  const f = fixture(t);
  f.repo('app', 'master', path.join(f.root, 'youcoded'));
  const created = f.ok('alpha', ['youcoded']);
  assert.equal(created.repositories.youcoded.provisioned, undefined);
  // Now add deps to the source AFTER creation: resume must not clobber or copy.
  const srcModules = path.join(f.root, 'youcoded', 'desktop', 'node_modules');
  fs.mkdirSync(srcModules, { recursive: true });
  const resumed = f.ok('alpha', ['youcoded']);
  assert.equal(resumed.repositories.youcoded.status, 'resumed');
  assert.equal(resumed.repositories.youcoded.provisioned, undefined);
  assert.equal(fs.existsSync(path.join(resumed.repositories.youcoded.path, 'desktop', 'node_modules')), false);
});

// Stands in for `npm pack <spec> --pack-destination <dir> --silent`: records what
// it was asked for, builds a one-file tarball, prints its name like npm does.
const FAKE_NPM = `#!/bin/sh
echo "$@" >> "$NPM_LOG"
spec="$2"; dest="$4"
case "$spec" in broken@*|brokenold@*) exit 1;; esac
name="\${spec%@*}"; version="\${spec##*@}"
work="$dest/work-$$"; mkdir -p "$work/package"
printf '{"name":"%s","version":"%s"}\\n' "$name" "$version" > "$work/package/package.json"
printf 'fetched cli\\n' > "$work/package/cli.js"
file="$(echo "$name" | sed 's/^@//; s#/#-#')-$version.tgz"
tar -czf "$dest/$file" -C "$work" package
rm -rf "$work"
echo "$file"
`;

test('fetches required packages the shared install lacks, into fresh directories', t => {
  // WHY: the shared checkout's install lags master, so a dependency master added
  // since is absent from the hardlink farm (dompurify, three sessions, 2026-09-11).
  const f = fixture(t), app = f.repo('app', 'master', path.join(f.root, 'youcoded'));
  const lock = { lockfileVersion: 3, packages: {
    '': { name: 'app' },
    'node_modules/dep': { version: '1.0.0' },
    'node_modules/newdep': { version: '2.0.0' },
    'node_modules/@scope/scoped': { version: '3.0.0' },
    'node_modules/optdep': { version: '1.0.0', optional: true },
    'node_modules/otheros': { version: '1.0.0', os: [`!${process.platform}`] },
    'node_modules/broken': { version: '1.0.0' },
    // A native binary for THIS machine: optional, but tagged with its os/cpu.
    'node_modules/nativebin': { version: '1.0.0', optional: true, os: [process.platform], cpu: [process.arch] },
    'node_modules/othercpu': { version: '1.0.0', optional: true, os: [process.platform], cpu: [`!${process.arch}`] },
    // Installed at an older MAJOR: replaced; its nested dependency is kept.
    'node_modules/majordep': { version: '6.0.3', bin: { majortool: 'cli.js' } },
    'node_modules/majordep/node_modules/inner': { version: '1.0.0' },
    // Installed a minor behind: left alone.
    'node_modules/minordep': { version: '1.5.0' },
    // Older major, but the download fails: the working old copy stays.
    'node_modules/brokenold': { version: '2.0.0' },
    // A fetched package with a command gets its node_modules/.bin link.
    'node_modules/tooldep': { version: '1.0.0', bin: { tool: 'cli.js' } },
  } };
  fs.mkdirSync(path.join(app.seed, 'desktop'));
  fs.writeFileSync(path.join(app.seed, 'desktop', 'package-lock.json'), JSON.stringify(lock));
  git(app.seed, 'add', '.'); git(app.seed, 'commit', '-m', 'lock'); git(app.seed, 'push', 'origin', 'master');
  git(path.join(f.root, 'youcoded'), 'pull', '-q');
  const srcDep = path.join(f.root, 'youcoded', 'desktop', 'node_modules', 'dep');
  fs.mkdirSync(srcDep, { recursive: true });
  fs.writeFileSync(path.join(srcDep, 'package.json'), '{"version":"1.0.0"}\n');
  const srcModules = path.join(f.root, 'youcoded', 'desktop', 'node_modules');
  const plant = (rel, version) => {
    fs.mkdirSync(path.join(srcModules, rel), { recursive: true });
    fs.writeFileSync(path.join(srcModules, rel, 'package.json'), `{"version":"${version}"}\n`);
  };
  plant('majordep', '5.9.3');
  fs.writeFileSync(path.join(srcModules, 'majordep', 'cli.js'), 'shared old cli\n');
  plant('majordep/node_modules/inner', '1.0.0');
  plant('minordep', '1.4.0');
  plant('brokenold', '1.0.0');
  fs.mkdirSync(path.join(srcModules, '.bin'));
  fs.symlinkSync('../majordep/cli.js', path.join(srcModules, '.bin', 'majortool'));
  const bin = path.join(f.dir, 'bin'), log = path.join(f.dir, 'npm.log');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'npm'), FAKE_NPM, { mode: 0o755 });

  const result = spawnSync(process.execPath, [cli, '--root', f.root, '--session', 'alpha', '--json', 'youcoded'],
    { env: { ...env, PATH: `${bin}${path.delimiter}${process.env.PATH}`, NPM_LOG: log }, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const out = JSON.parse(result.stdout);
  const modules = path.join(out.repositories.youcoded.path, 'desktop', 'node_modules');
  for (const [name, version] of [['newdep', '2.0.0'], ['@scope/scoped', '3.0.0']]) {
    const manifest = path.join(modules, name, 'package.json');
    assert.equal(JSON.parse(fs.readFileSync(manifest, 'utf8')).version, version);
    assert.equal(fs.statSync(manifest).nlink, 1); // its own inode — no other checkout sees it
  }
  // Untagged optional and other-platform entries are never asked for; a failed fetch leaves no empty folder.
  for (const skipped of ['optdep', 'otheros', 'othercpu', 'broken']) assert.equal(fs.existsSync(path.join(modules, skipped)), false);
  const asked = fs.readFileSync(log, 'utf8');
  assert.doesNotMatch(asked, /optdep|otheros|othercpu|\bdep@|minordep|inner@/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(modules, 'nativebin', 'package.json'), 'utf8')).version, '1.0.0');

  // The major-version replacement: new version here, nested dependency carried over,
  // and the SHARED copy's file untouched (same content, still hardlinked to it).
  assert.equal(JSON.parse(fs.readFileSync(path.join(modules, 'majordep', 'package.json'), 'utf8')).version, '6.0.3');
  assert.equal(fs.readFileSync(path.join(modules, 'majordep', 'cli.js'), 'utf8'), 'fetched cli\n');
  assert.equal(fs.readFileSync(path.join(srcModules, 'majordep', 'cli.js'), 'utf8'), 'shared old cli\n');
  assert.equal(JSON.parse(fs.readFileSync(path.join(srcModules, 'majordep', 'package.json'), 'utf8')).version, '5.9.3');
  assert.equal(fs.existsSync(path.join(modules, 'majordep', 'node_modules', 'inner', 'package.json')), true);
  assert.deepEqual(fs.readdirSync(modules).filter(n => n.includes('.replaced-')), []);
  // Minor drift is left as the shared install has it; a failed replacement keeps the old copy.
  assert.equal(JSON.parse(fs.readFileSync(path.join(modules, 'minordep', 'package.json'), 'utf8')).version, '1.4.0');
  assert.equal(JSON.parse(fs.readFileSync(path.join(modules, 'brokenold', 'package.json'), 'utf8')).version, '1.0.0');

  // Commands: the fetched tool gets a link and an executable target; the existing link stays.
  if (process.platform !== 'win32') {
    assert.equal(fs.readlinkSync(path.join(modules, '.bin', 'tool')), path.join('..', 'tooldep', 'cli.js'));
    assert.ok(fs.statSync(path.join(modules, 'tooldep', 'cli.js')).mode & 0o111);
    assert.equal(fs.readlinkSync(path.join(modules, '.bin', 'majortool')), '../majordep/cli.js');
    assert.equal(fs.existsSync(path.join(srcModules, '.bin', 'tool')), false);
  }

  const notes = JSON.stringify(out.repositories.youcoded.provisioned);
  assert.match(notes, /fetched 4 package\(s\) the shared install lacks \(newdep@2\.0\.0, tooldep@1\.0\.0, nativebin@1\.0\.0, @scope\/scoped@3\.0\.0\)/);
  assert.match(notes, /replaced 1 package\(s\) the shared install has at an incompatible version \(majordep 5\.9\.3→6\.0\.3\)/);
  if (process.platform !== 'win32') assert.match(notes, /linked 1 missing command\(s\) \(tool\)/);
  assert.match(notes, /could not fetch broken@1\.0\.0, brokenold@2\.0\.0/);

  // Resume tops up too: a package master added after creation is fetched on the next start.
  const lock2 = { ...lock, packages: { ...lock.packages, 'node_modules/latedep': { version: '1.0.0' } } };
  fs.writeFileSync(path.join(out.repositories.youcoded.path, 'desktop', 'package-lock.json'), JSON.stringify(lock2));
  const again = spawnSync(process.execPath, [cli, '--root', f.root, '--session', 'alpha', '--json', 'youcoded'],
    { env: { ...env, PATH: `${bin}${path.delimiter}${process.env.PATH}`, NPM_LOG: log }, encoding: 'utf8' });
  assert.equal(again.status, 0, again.stderr);
  const resumed = JSON.parse(again.stdout).repositories.youcoded;
  assert.equal(resumed.status, 'resumed');
  assert.match(JSON.stringify(resumed.provisioned), /fetched 1 package\(s\) the shared install lacks \(latedep@1\.0\.0\)/);
  assert.equal(fs.existsSync(path.join(modules, 'latedep', 'package.json')), true);
});

test('a held startup lock refuses the call and is not deleted', t => {
  const f = fixture(t);
  const lock = path.join(f.root, '.git', 'youcoded-sessions', 'alpha.lock');
  fs.mkdirSync(lock, { recursive: true });
  assert.match(f.start('alpha').stderr, /locked/);
  assert.equal(fs.existsSync(lock), true);
});

test('--help discloses guarded shared updates and prohibited manual or publishing actions', () => {
  const result = spawnSync(process.execPath, [cli, '--help'], { env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /fetch/i);
  assert.match(result.stdout, /guarded fast-forward may update the shared workspace/i);
  assert.match(result.stdout, /No manual pull, stash, clean, commit, push or publish/i);
});

test('human output includes briefing/report and warns that file tools are not retargeted', t => {
  const f = fixture(t);
  const result = spawnSync(process.execPath, [cli, '--root', f.root, '--session', 'alpha'], { env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Workspace freshness: fetched/);
  assert.match(result.stdout, /Report: .*report\.json/);
  assert.match(result.stdout, new RegExp(path.join(f.root, 'worktrees', 'sessions', 'alpha').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(result.stdout, /absolute paths for file tools/);
  assert.match(result.stdout, /not a sandbox/);
});

test('later component fetch failure reports successful workspace reorientation', t => {
  const f = fixture(t);
  f.repo('app', 'master', path.join(f.root, 'youcoded'));
  git(path.join(f.root, 'youcoded'), 'remote', 'set-url', 'origin', path.join(f.dir, 'offline-component.git'));
  const failed = f.start('alpha', ['youcoded']);
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /Workspace reorientation report: .*report\.json/);
  assert.equal(fs.existsSync(path.join(f.root, 'worktrees', 'sessions', 'alpha')), true);
});

test('startup and shell maintenance coordinate on the shared sync lock', t => {
  const f = fixture(t);
  const lock = path.join(f.root, '.git', 'youcoded-sync.lock');
  fs.mkdirSync(lock);
  fs.writeFileSync(path.join(lock, 'owner.json'), JSON.stringify({ pid: process.pid }));
  const maintenance = spawnSync('bash', [syncShell, f.root, 'master'], { env, encoding: 'utf8' });
  assert.equal(maintenance.status, 1);
  assert.match(maintenance.stdout, /Action: busy/);
  const failed = f.start('alpha');
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /without fetched guidance/);
  assert.equal(fs.existsSync(path.join(f.root, 'worktrees', 'sessions', 'alpha')), false);
  assert.equal(fs.existsSync(lock), true);
});

test('refuses symlinked worktree ancestors before workspace fetch or shared mutation', t => {
  for (const ancestor of ['worktrees', path.join('worktrees', 'sessions')]) {
    const f = fixture(t), external = path.join(f.dir, 'external');
    fs.mkdirSync(external);
    if (ancestor.includes(path.sep)) fs.mkdirSync(path.join(f.root, 'worktrees'));
    fs.symlinkSync(external, path.join(f.root, ancestor), 'junction');
    fs.writeFileSync(path.join(f.workspace.seed, 'incoming.txt'), 'remote\n');
    git(f.workspace.seed, 'add', 'incoming.txt'); git(f.workspace.seed, 'commit', '-m', 'incoming'); git(f.workspace.seed, 'push', 'origin', 'master');
    const head = git(f.root, 'rev-parse', 'HEAD');
    const fetched = git(f.root, 'rev-parse', 'refs/remotes/origin/master');
    assert.match(f.start('alpha').stderr, /symlink|real directory/i);
    assert.equal(git(f.root, 'rev-parse', 'HEAD'), head);
    assert.equal(git(f.root, 'rev-parse', 'refs/remotes/origin/master'), fetched);
    assert.deepEqual(fs.readdirSync(external), []);
  }
});

test('errors creating session directories after reorientation include the report path', t => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.workspace.seed, 'worktrees'), 'incoming collision');
  git(f.workspace.seed, 'add', '-f', 'worktrees'); git(f.workspace.seed, 'commit', '-m', 'incoming worktrees file'); git(f.workspace.seed, 'push', 'origin', 'master');
  const failed = f.start('alpha');
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /Workspace reorientation report: .*report\.json/);
});

test('a fresh install replaces a hardlinked node_modules without touching the shared copy; a failed one changes nothing', async t => {
  // WHY (card #19(h), 4th hit 2026-10-21): a far-behind farm used to get the advice "delete it and run
  // npm ci", which glob-guard refuses in a worktree. freshInstall installs beside it and swaps it in.
  const { freshInstall } = await import('./workspace-start.mjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fresh install '));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const shared = path.join(dir, 'shared', 'node_modules', 'old');
  fs.mkdirSync(shared, { recursive: true });
  fs.writeFileSync(path.join(shared, 'index.js'), 'shared\n');
  const component = path.join(dir, 'wt', 'desktop');
  fs.mkdirSync(path.join(component, 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(component, 'package.json'), '{"name":"app"}\n');
  fs.writeFileSync(path.join(component, 'package-lock.json'), '{}\n');
  fs.writeFileSync(path.join(component, 'scripts', 'postinstall.js'), '\n');
  execFileSync('cp', ['-al', path.join(dir, 'shared', 'node_modules'), path.join(component, 'node_modules')]);
  // A fake npm: `ci` builds node_modules where it runs, and proves the install hooks' scripts came along.
  const npm = path.join(dir, 'npm');
  fs.writeFileSync(npm, '#!/bin/sh\n[ -f scripts/postinstall.js ] || exit 3\nmkdir -p node_modules/fresh && echo fresh > node_modules/fresh/index.js\n', { mode: 0o755 });
  freshInstall(component, { npm });
  assert.equal(fs.readFileSync(path.join(component, 'node_modules', 'fresh', 'index.js'), 'utf8'), 'fresh\n');
  assert.equal(fs.existsSync(path.join(component, 'node_modules', 'old')), false);
  assert.equal(fs.readFileSync(path.join(shared, 'index.js'), 'utf8'), 'shared\n'); // the shared copy is untouched
  assert.deepEqual(fs.readdirSync(path.join(dir, 'wt')), ['desktop']); // no staging folder left behind
  const failing = path.join(dir, 'npm-fail');
  fs.writeFileSync(failing, '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  assert.throws(() => freshInstall(component, { npm: failing }));
  assert.equal(fs.existsSync(path.join(component, 'node_modules', 'fresh', 'index.js')), true);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'wt')), ['desktop']);
});

test('a new workspace leaves out archived pictures, keeps the words, and can still archive its own', t => {
  const f = fixture(t);
  const put = (rel, text) => { const p = path.join(f.workspace.seed, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
  put('docs/archive/design/old round/pictures/a.png', 'old');
  put('docs/archive/design/old round/deck.answers.json', '{}');
  put('docs/active/design/now/b.png', 'current');
  git(f.workspace.seed, 'add', '.'); git(f.workspace.seed, 'commit', '-m', 'decks'); git(f.workspace.seed, 'push', 'origin', 'master');
  const out = f.ok('alpha'), at = rel => path.join(out.workspace, rel);
  assert.equal(out.repositories.workspace.archiveSkipped, true);
  assert.equal(fs.existsSync(at('docs/archive/design/old round/pictures/a.png')), false);
  assert.equal(fs.existsSync(at('docs/archive/design/old round/deck.answers.json')), true);
  assert.equal(fs.existsSync(at('docs/active/design/now/b.png')), true);
  assert.equal(git(out.workspace, 'status', '--porcelain'), '', 'a left-out picture must not look deleted');
  // The shared checkout keeps every picture: leaving out is per worktree.
  assert.equal(fs.existsSync(path.join(f.root, 'docs/archive/design/old round/pictures/a.png')), true);
  // Close-out moves a finished deck into a NEW archive folder; git must accept its pictures.
  fs.mkdirSync(at('docs/archive/design'), { recursive: true });
  git(out.workspace, 'mv', 'docs/active/design/now', 'docs/archive/design/now');
  git(out.workspace, 'commit', '-m', 'archive');
  assert.match(git(out.workspace, 'ls-tree', '-r', '--name-only', 'HEAD'), /old round\/pictures\/a\.png/);
  assert.equal(fs.existsSync(at('docs/archive/design/now/b.png')), true);
});
