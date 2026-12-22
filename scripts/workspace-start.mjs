#!/usr/bin/env node
// Session startup provisions new worktrees; maintenance of shared checkouts stays in setup.sh.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { formatBriefing, syncWorkspace, verifyWorkspaceIdentity } from './workspace-sync.mjs';
import { sweep, formatSweep, isMergedInto } from './prune-worktrees.mjs';
import { checkoutWithoutArchivePictures } from './lib/archive-pictures.mjs';
import { tryAcquireLock } from './lib/lock.mjs';
import { markTeamDevice, teamDeviceFile } from './team-device.mjs';

const inventory = JSON.parse(fs.readFileSync(new URL('./workspace-repos.json', import.meta.url), 'utf8'));
function git(root, ...args) {
  try {
    return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (error) {
    throw new Error(`git ${args.join(' ')} (${root}): ${String(error.stderr || error.message).trim()}`);
  }
}
function exists(p) { try { fs.lstatSync(p); return true; } catch (e) { if (e.code === 'ENOENT') return false; throw e; } }
function gitOk(root, ...args) {
  try { execFileSync('git', ['-C', root, ...args], { stdio: 'ignore' }); return true; } catch { return false; }
}
function realDirectory(p) {
  if (!exists(p) || !fs.lstatSync(p).isDirectory() || fs.realpathSync(p) !== p) {
    throw new Error(`Expected a real directory, not a symlink or missing path: ${p}`);
  }
}
function ensureDirectory(p) {
  if (!exists(p)) fs.mkdirSync(p);
  realDirectory(p);
}
function commonDir(root) { return fs.realpathSync(git(root, 'rev-parse', '--path-format=absolute', '--git-common-dir')); }
function primaryRoot(root) {
  const common = commonDir(root);
  // Git's worktree registry is the authority; do not infer a checkout from a .git suffix.
  const primary = git(root, 'worktree', 'list', '--porcelain').split('\n')[0].replace(/^worktree /, '');
  const resolved = fs.realpathSync(primary);
  if (commonDir(resolved) !== common) throw new Error(`Cannot resolve primary checkout for ${root}`);
  return resolved;
}
function verifyRepo(root) {
  if (!exists(root)) throw new Error(`Missing repository: ${root}. Run setup.sh explicitly to install it first.`);
  realDirectory(root);
  if (!exists(path.join(root, '.git')) || fs.realpathSync(git(root, 'rev-parse', '--show-toplevel')) !== root) {
    throw new Error(`Not a repository root: ${root}`);
  }
}
function save(file, state) {
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(state, null, 2)}\n`, { flag: 'wx' });
  fs.renameSync(temp, file);
}

/**
 * node_modules directories a freshly created component worktree inherits from
 * its source checkout, as hardlink farms (`cp -al`).
 *
 * WHY this exists (2026-09-07): a new session worktree has no dependencies, so
 * the first `npx vitest` / `tsc` dies with `Cannot find module` until the model
 * discovers — out of band, from PITFALLS.md — that it must hand-copy them. That
 * is a guaranteed dead-end on every fresh JS session. Copying here turns "read
 * the docs, then run a command" into "it just works."
 *
 * WHY hardlinks (`cp -al`) and never a symlink: a symlinked node_modules lets
 * `npm ci` / Gradle's bundleWebUi follow the link and empty the SHARED copy for
 * every worktree at once (verify.sh prints the same warning). Hardlinks share
 * inodes with the source, which the patcher rule already handles by replacing
 * files rather than writing in place. Cross-filesystem sources fall back to a
 * plain recursive copy — slower but correct.
 *
 * Best-effort by design: a source without that directory (most repos have no
 * installed deps at all) contributes nothing, and a copy failure warns rather
 * than aborting the whole startup over a cache that can be rebuilt with npm ci.
 */
const NODE_MODULES_PROVISIONS = {
  youcoded: ['desktop'],
  // WHY (card #212, 5th hit 2026-11-09): a server worktree started with no dependencies, so
  // tsc and vitest failed until the session rebuilt an install by hand in a scratch folder
  // (~5 calls each on 11-01, 11-05, 11-07 twice, 11-09). Listed here, the shared copy is
  // linked in and, when it is outdated, fillMissingPackages swaps in a fresh install.
  'wecoded-marketplace': ['worker'],
};

function copyTree(src, dest) {
  try {
    execFileSync('cp', ['-al', src, dest], { stdio: ['ignore', 'pipe', 'pipe'] });
    return 'hardlinked';
  } catch {
    // EXDEV (source on another filesystem) or an older cp: hard links are an
    // optimization, not a requirement — fall back to a real copy.
    execFileSync('cp', ['-a', src, dest], { stdio: ['ignore', 'pipe', 'pipe'] });
    return 'copied';
  }
}

/**
 * Fetches the packages a component's package-lock.json requires but its
 * hardlink farm lacks, each into a directory that did not exist before.
 *
 * WHY (2026-09-11): the farm is a copy of whatever was last installed in the
 * shared checkout — 213 commits behind master that day — so a dependency added
 * to master since then is simply absent, and the first test run dies at import
 * (`Failed to resolve import "dompurify"`; 85 suites in one session). Three
 * sessions hit it that day, and each found the manual recipe only after the
 * failure. `npm install` cannot be the fix: it rewrites
 * node_modules/.package-lock.json IN PLACE through the shared inode
 * (PITFALLS.md → Worktrees). `npm pack` + `tar` into a fresh directory creates
 * inodes only this worktree sees.
 *
 * What counts as a gap, and why each (2026-09-16, a fresh worktree whose
 * types and lint checks could not run at all):
 *  - MISSING required, this-platform packages.
 *  - MISSING optional packages that name this os/cpu/libc — the native
 *    binaries tools load at startup (`@typescript/native-preview-linux-x64`,
 *    `@oxlint/binding-linux-x64-gnu`). Untagged optionals stay skipped: they
 *    are wasm fallbacks and helpers for binaries this machine does not use.
 *  - A MAJOR-version mismatch (a minor one below 1.0) — `typescript` sat at
 *    5.9.3 when master wanted 6.0.3 and failed on the new config. Patch and
 *    minor drift is still left alone: 22 packages drifted that way and loaded
 *    fine. A replaced package's old directory is renamed away, never written
 *    into, because its files are hardlinks shared with every other worktree;
 *    its own nested node_modules is carried over.
 *  - A top-level package's command (`node_modules/.bin/<name>`) that is
 *    absent — fetched packages got none, so `npx oxlint` said "command not
 *    found". The link is a new directory entry; a target's mode is only set
 *    when the file is this worktree's own inode.
 * Best-effort like the copy: a failed fetch is a note.
 */
const MAX_FILLED_PACKAGES = 15;
function platformAllows(list, value) {
  if (!Array.isArray(list)) return true;
  if (list.includes(`!${value}`)) return false;
  const allowed = list.filter(item => !item.startsWith('!'));
  return allowed.length === 0 || allowed.includes(value);
}
function hostLibc() {
  if (process.platform !== 'linux') return null;
  return process.report?.getReport?.().header?.glibcVersionRuntime ? 'glibc' : 'musl';
}
function incompatible(installed, wanted) {
  const [a, b] = [installed, wanted].map(v => String(v).split('.'));
  return a[0] !== b[0] || (a[0] === '0' && a[1] !== b[1]);
}
function installedVersion(dir) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version ?? null; } catch { return null; }
}
function linkMissingCommands(componentDir, lock) {
  if (process.platform === 'win32') return []; // npm writes .cmd shims there; not reproduced here
  const linked = [];
  const binDir = path.join(componentDir, 'node_modules', '.bin');
  for (const [key, entry] of Object.entries(lock.packages ?? {})) {
    // Only top-level packages own a command in node_modules/.bin.
    if (!entry?.bin || !key.startsWith('node_modules/') || key.indexOf('node_modules/', 1) !== -1) continue;
    const pkgDir = path.join(componentDir, key);
    if (!exists(pkgDir)) continue;
    const bins = typeof entry.bin === 'string' ? { [key.split('/').pop()]: entry.bin } : entry.bin;
    for (const [command, rel] of Object.entries(bins)) {
      const link = path.join(binDir, command);
      const target = path.join(pkgDir, rel);
      if (exists(link) || !exists(target)) continue;
      try {
        fs.mkdirSync(binDir, { recursive: true });
        fs.symlinkSync(path.relative(binDir, target), link);
        // A fetched file is our own inode (nlink 1); a hardlinked one already
        // carries the shared install's mode and must not be chmodded for all.
        if (fs.statSync(target).nlink === 1) fs.chmodSync(target, fs.statSync(target).mode | 0o111);
        linked.push(command);
      } catch { /* best-effort: the package itself is still usable */ }
    }
  }
  return linked;
}
/**
 * Replace a component's node_modules with a real install that shares no files with any other
 * checkout: `npm ci` runs in a staging folder BESIDE the component (same disk, so the final step
 * is a rename, not a copy — /tmp is often another disk), then the old folder is swapped out and
 * deleted. Deleting a hardlink farm only drops link counts, so no other checkout is touched, and
 * `npm ci` never runs inside a linked node_modules (the in-place write glob-guard exists to stop).
 * The component's `scripts/` and `.npmrc` go along because install hooks run from them. A failed
 * install changes nothing.
 */
export function freshInstall(componentDir, { npm = 'npm' } = {}) {
  const stage = fs.mkdtempSync(path.join(path.dirname(componentDir), `.fresh-deps-${path.basename(componentDir)}-`));
  try {
    for (const name of ['package.json', 'package-lock.json', '.npmrc']) {
      if (exists(path.join(componentDir, name))) fs.copyFileSync(path.join(componentDir, name), path.join(stage, name));
    }
    if (exists(path.join(componentDir, 'scripts'))) fs.cpSync(path.join(componentDir, 'scripts'), path.join(stage, 'scripts'), { recursive: true });
    execFileSync(npm, ['ci', '--no-audit', '--no-fund'], { cwd: stage, stdio: ['ignore', 'pipe', 'pipe'] });
    const target = path.join(componentDir, 'node_modules');
    if (exists(target)) fs.renameSync(target, path.join(stage, 'old-node_modules'));
    fs.renameSync(path.join(stage, 'node_modules'), target);
  } finally {
    fs.rmSync(stage, { recursive: true, force: true, maxRetries: 5 });
  }
}
export function fillMissingPackages(componentDir, label = path.basename(componentDir)) {
  let lock;
  try { lock = JSON.parse(fs.readFileSync(path.join(componentDir, 'package-lock.json'), 'utf8')); } catch { return []; }
  const libc = hostLibc();
  const gaps = [];
  for (const [key, entry] of Object.entries(lock.packages ?? {})) {
    // inBundle packages arrive inside their parent's tarball; link entries are workspaces.
    if (!key.startsWith('node_modules/') || !entry?.version || entry.link || entry.inBundle) continue;
    if (!platformAllows(entry.os, process.platform) || !platformAllows(entry.cpu, process.arch)) continue;
    if (libc && !platformAllows(entry.libc, libc)) continue;
    const dir = path.join(componentDir, key);
    const name = key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
    const spec = `${name}@${entry.version}`;
    if (!exists(dir)) {
      const nativeForThisHost = entry.os || entry.cpu || entry.libc;
      if (entry.optional && !nativeForThisHost) continue;
      gaps.push({ key, spec, replace: null });
      continue;
    }
    const have = installedVersion(dir);
    if (have && incompatible(have, entry.version)) gaps.push({ key, spec, replace: have });
  }
  const notes = [];
  if (gaps.length > MAX_FILLED_PACKAGES) {
    // WHY install here instead of advising it (card #19(h), 4th hit 2026-10-21): this note used to say
    // "delete it and run npm ci", which glob-guard rightly refuses inside a worktree, so each session
    // rebuilt a scratch-folder install by hand (~6 calls). freshInstall does that safely itself.
    try {
      freshInstall(componentDir);
      return [`${label}/node_modules was missing or outdated in ${gaps.length} packages — replaced with a fresh install of its own (no shared files)`];
    } catch (error) {
      return [`${label}/node_modules is missing or outdated in ${gaps.length} packages and a fresh install failed (${String(error.message).split('\n')[0]}) — retry with: node scripts/fill-missing-deps.mjs --fresh ${componentDir}`];
    }
  }
  // Parents before their nested packages: a replaced parent carries its nested
  // node_modules over, and a fetched child needs its parent's directory.
  gaps.sort((x, y) => x.key.length - y.key.length);
  const filled = [], replaced = [], failed = [];
  let scratch;
  if (gaps.length) try {
    scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-deps-'));
    for (const { key, spec, replace } of gaps) {
      const dest = path.join(componentDir, key);
      const aside = replace ? `${dest}.replaced-${process.pid}` : null;
      try {
        // shell on Windows only: npm is npm.cmd there, which Node will not spawn without one.
        const file = execFileSync('npm', ['pack', spec, '--pack-destination', scratch, '--silent'],
          { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120_000, shell: process.platform === 'win32' })
          .trim().split('\n').pop().trim();
        // Fetched BEFORE the old copy moves: a failed download leaves it untouched.
        if (aside) fs.renameSync(dest, aside);
        fs.mkdirSync(dest, { recursive: true });
        execFileSync('tar', ['-xzf', path.join(scratch, file), '-C', dest, '--strip-components=1'], { stdio: ['ignore', 'pipe', 'pipe'] });
        if (aside) {
          const nested = path.join(aside, 'node_modules');
          if (exists(nested) && !exists(path.join(dest, 'node_modules'))) fs.renameSync(nested, path.join(dest, 'node_modules'));
          fs.rmSync(aside, { recursive: true, force: true }); // unlinks this worktree's names only
          replaced.push(`${spec.slice(0, spec.lastIndexOf('@'))} ${replace}→${spec.slice(spec.lastIndexOf('@') + 1)}`);
        } else {
          filled.push(spec);
        }
      } catch {
        // Never leave an empty directory behind: the next check would read it as installed.
        if (aside && exists(aside)) {
          fs.rmSync(dest, { recursive: true, force: true });
          fs.renameSync(aside, dest); // put the working old version back
        } else if (!aside) {
          fs.rmSync(dest, { recursive: true, force: true });
        }
        failed.push(spec);
      }
    }
  } catch (error) {
    return [`${label}/node_modules: could not check for missing packages (${String(error.message).trim()})`];
  } finally {
    if (scratch) fs.rmSync(scratch, { recursive: true, force: true, maxRetries: 3 });
  }
  const linked = linkMissingCommands(componentDir, lock);
  if (filled.length) notes.push(`${label}/node_modules: fetched ${filled.length} package(s) the shared install lacks (${filled.join(', ')})`);
  if (replaced.length) notes.push(`${label}/node_modules: replaced ${replaced.length} package(s) the shared install has at an incompatible version (${replaced.join(', ')})`);
  if (linked.length) notes.push(`${label}/node_modules: linked ${linked.length} missing command(s) (${linked.join(', ')})`);
  if (failed.length) notes.push(`${label}/node_modules: could not fetch ${failed.join(', ')} — node scripts/fill-missing-deps.mjs ${componentDir}`);
  return notes;
}

function provisionNodeModules(name, source, destination) {
  const notes = [];
  for (const sub of NODE_MODULES_PROVISIONS[name] ?? []) {
    const srcModules = path.join(source, sub, 'node_modules');
    if (!exists(srcModules) || !fs.lstatSync(srcModules).isDirectory() || fs.lstatSync(srcModules).isSymbolicLink()) continue;
    const destModules = path.join(destination, sub, 'node_modules');
    if (exists(destModules)) continue; // resume, or a prior partial run — leave it alone
    try {
      // The sub-dir (e.g. desktop/) may not exist as a real directory yet — a
      // worktree's .gitignore can exclude the whole component, so git creates
      // only the tracked files' parents. cp cannot create node_modules into a
      // missing parent, so make it first.
      fs.mkdirSync(path.dirname(destModules), { recursive: true });
      notes.push(`${sub}/node_modules (${copyTree(srcModules, destModules)})`);
    } catch (error) {
      notes.push(`${sub}/node_modules (FAILED: ${String(error.message).trim()} — run 'cd ${path.join(destination, sub)} && npm ci')`);
      continue;
    }
    notes.push(...fillMissingPackages(path.join(destination, sub), sub));
  }
  return notes;
}
function topUpNodeModules(name, destination) {
  const notes = [];
  for (const sub of NODE_MODULES_PROVISIONS[name] ?? []) {
    const modules = path.join(destination, sub, 'node_modules');
    if (!exists(modules) || !fs.lstatSync(modules).isDirectory()) continue; // absent, or a link to someone else's
    notes.push(...fillMissingPackages(path.join(destination, sub), sub));
  }
  return notes;
}
// WHY (2026-09-20): a shared component checkout is not only a git object source.
// Analytics reads built-in themes and the analytics salt straight off its WORKING TREE,
// and it is the hardlink source for every new node_modules. Nothing ever moved its
// branch, so on 2026-09-20 the shared app checkout was found 511 commits behind with
// those readers quietly consuming stale files.
//
// A strict fast-forward of a clean, on-branch, strictly-behind checkout is the one
// update that cannot lose work: it writes no merge commit, replays nothing, and refuses
// the instant a local commit exists. Every other shape -- diverged, dirty, mid-rebase,
// detached, or parked on another branch -- is a human decision and is only reported.
// Linked worktrees are untouched either way: they sit on their own session branches.
export function refreshComponentCheckout(source, branchName, hooks) {
  const fetchRef = `+refs/heads/${branchName}:refs/remotes/origin/${branchName}`;
  // WHY core.hooksPath: ref updates here must not run repository-configured hooks,
  // matching the isolation the rest of startup already uses.
  const iso = ['-c', `core.hooksPath=${hooks}`];
  try { git(source, ...iso, 'fetch', '--no-tags', 'origin', fetchRef); }
  catch (error) { return { status: 'skipped', detail: `fetch failed: ${error.message}` }; }

  const target = git(source, 'rev-parse', `refs/remotes/origin/${branchName}`);

  let head;
  try { head = git(source, 'rev-parse', '--abbrev-ref', 'HEAD'); }
  catch { return { status: 'skipped', detail: 'HEAD is unreadable' }; }
  if (head === 'HEAD') return { status: 'skipped', detail: 'detached HEAD' };
  if (head !== branchName) return { status: 'skipped', detail: `on ${head}, not ${branchName}` };

  // An interrupted git operation owns the index and the branch; never move it underneath.
  const gitDir = git(source, 'rev-parse', '--absolute-git-dir');
  for (const marker of ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'BISECT_LOG', 'rebase-merge', 'rebase-apply']) {
    if (exists(path.join(gitDir, marker))) return { status: 'skipped', detail: `git operation in progress (${marker})` };
  }

  const current = git(source, 'rev-parse', 'HEAD');
  if (current === target) return { status: 'current' };

  // Strictly behind, or nothing doing. This is what refuses the 2026-09-14 stranded
  // commit rather than discarding it: patch-equivalence is not authority to rewrite.
  if (!gitOk(source, 'merge-base', '--is-ancestor', current, target)) {
    const [local, remote] = git(source, 'rev-list', '--left-right', '--count', `${current}...${target}`).split(/\s+/);
    return { status: 'diverged', detail: `${local} local-only, ${remote} incoming — reconcile by hand`, local: Number(local), incoming: Number(remote) };
  }

  // Dirty is checked LAST so a behind-and-dirty checkout still reports the real reason.
  if (git(source, 'status', '--porcelain')) return { status: 'skipped', detail: 'working tree has uncommitted changes' };

  try { git(source, ...iso, 'merge', '--ff-only', target); }
  catch (error) { return { status: 'skipped', detail: `fast-forward refused: ${error.message}` }; }
  return { status: 'fast-forwarded', from: current.slice(0, 8), to: target.slice(0, 8) };
}

function validateDestinationAncestors(root, destination) {
  const relative = path.relative(root, destination);
  if (!relative || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error(`Session destination escapes the workspace: ${destination}`);
  }
  let current = root;
  for (const part of relative.split(path.sep).slice(0, -1)) {
    current = path.join(current, part);
    let stat;
    try { stat = fs.lstatSync(current); } catch (error) {
      if (error.code === 'ENOENT') return; // Missing descendants will be created only after sync succeeds.
      throw error;
    }
    if (!stat.isDirectory() || stat.isSymbolicLink() || fs.realpathSync(current) !== current) {
      throw new Error(`Expected a real directory, not a symlink or unsafe session ancestor: ${current}`);
    }
  }
}

function validateWorktree(entry, source, destination, branch) {
  if (entry.path !== destination || entry.branch !== branch || entry.commonDir !== commonDir(source)) {
    throw new Error(`Session ownership mismatch for ${destination}; nothing was replaced.`);
  }
  if (!exists(destination)) throw new Error(`Missing recorded worktree: ${destination}. Restore it or use a new session key; it will not be recreated automatically.`);
  realDirectory(destination);
  if (fs.realpathSync(git(destination, 'rev-parse', '--show-toplevel')) !== destination ||
      commonDir(destination) !== entry.commonDir || git(destination, 'symbolic-ref', '--short', 'HEAD') !== branch) {
    throw new Error(`Worktree branch or ownership changed: ${destination}; nothing was replaced.`);
  }
}

// WHY (card #22 c): post-merge cleanup (or a hand `git worktree remove`) deletes a session's worktree
// and branch but left its manifest entry, so resuming the same session key died on "Missing recorded
// worktree" even though nothing was left to protect. A missing folder is safe to forget ONLY when no
// commit would be lost by starting that repo's session branch fresh: every copy of the branch (local
// and on origin) is already in the repo's default branch. Anything else (unmerged or unpushed commits,
// or no default-branch ref to compare against) keeps the old refusal, because a vanished folder with
// unmerged work is exactly the card's item (b) and must stay loud.
function missingWorktreeIsSafeToForget(source, name, branch) {
  let target;
  try { target = git(source, 'rev-parse', '--verify', '-q', `refs/remotes/origin/${inventory[name].branch}`); } catch { return false; }
  for (const ref of [`refs/heads/${branch}`, `refs/remotes/origin/${branch}`]) {
    let sha;
    try { sha = git(source, 'rev-parse', '--verify', '-q', ref); } catch { continue; } // no such ref = nothing to lose
    if (!isMergedInto(source, sha, target)) return false;
  }
  return true;
}

export function startWorkspace({ root, session, repos = [] }) {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(session || '')) throw new Error('Session key must be 1–64 lowercase letters, digits or hyphens, starting with a letter or digit.');
  for (const name of repos) if (!Object.hasOwn(inventory, name)) throw new Error(`Unknown repository: ${name}`);
  // WHY: establish the configured workspace identity before creating lock/state
  // directories or allowing any Git command that can fetch or update refs.
  const identity = verifyWorkspaceIdentity(path.resolve(root), 'master', { requirePrimary: false });
  root = identity.primary;
  verifyWorkspaceIdentity(root, 'master');
  const common = commonDir(root), stateRoot = path.join(common, 'youcoded-sessions');
  ensureDirectory(stateRoot);
  const lock = path.join(stateRoot, `${session}.lock`), manifest = path.join(stateRoot, `${session}.json`);
  // WHY shared helper: a startup that crashed used to leave this lock and block the session key
  // until removed by hand; now a lock whose owner process is gone is taken over automatically.
  const held = tryAcquireLock(lock);
  if (!held.acquired) throw new Error(`Session ${session} is locked: ${lock}. Another startup may be running; do not remove the lock without checking.`);
  try {
    const workspace = path.join(root, 'worktrees', 'sessions', session), branch = `session/${session}`;
    let state = { version: 1, session, workspace, repositories: {} };
    if (exists(manifest)) {
      if (!fs.lstatSync(manifest).isFile() || fs.lstatSync(manifest).isSymbolicLink()) throw new Error(`Invalid session manifest: ${manifest}`);
      state = JSON.parse(fs.readFileSync(manifest, 'utf8'));
      if (state.version !== 1 || state.session !== session || state.workspace !== workspace || !state.repositories || Array.isArray(state.repositories)) {
        throw new Error(`Invalid session ownership in ${manifest}`);
      }
    }
    // Entries whose folder vanished after a clean merge: forget them (see missingWorktreeIsSafeToForget),
    // remember which, so a requested one is recreated on its old branch name instead of tripping the
    // "branch already exists" guard that protects UNmerged work.
    const recreate = new Set();
    for (const [name, entry] of Object.entries(state.repositories)) {
      if (!Object.hasOwn(inventory, name)) continue; // the check below reports it
      const source = name === 'workspace' ? root : path.join(root, name);
      const destination = name === 'workspace' ? workspace : path.join(workspace, name);
      if (entry.path !== destination || exists(destination)) continue; // ownership problems and live folders go to validateWorktree
      verifyRepo(source);
      if (!missingWorktreeIsSafeToForget(source, name, branch)) continue;
      delete state.repositories[name];
      recreate.add(name);
    }
    // Deliberately NOT saved here: an entry nobody asked for stays recorded and is re-judged next start; a requested
    // one is rewritten by the create path below. Saving now would orphan the old branch from `recreate` on the next call.
    const names = [...new Set(['workspace', ...Object.keys(state.repositories), ...repos])];
    // WHY: ownership and collision checks for every requested repository must finish
    // before workspace sync is allowed to move the shared checkout.
    for (const name of names) {
      if (!Object.hasOwn(inventory, name)) throw new Error(`Unknown repository in manifest: ${name}`);
      const source = name === 'workspace' ? root : path.join(root, name);
      const destination = name === 'workspace' ? workspace : path.join(workspace, name);
      verifyRepo(source); // A missing component must not resolve upward to the workspace repository.
      validateDestinationAncestors(root, destination);
      const entry = state.repositories[name];
      if (entry) validateWorktree(entry, source, destination, branch);
      else {
        if (exists(destination)) throw new Error(`Worktree path already exists: ${destination}. Nothing was overwritten; choose another session key.`);
        if (!recreate.has(name) && git(source, 'branch', '--list', branch)) throw new Error(`Session branch already exists: ${branch} in ${source}. Nothing was overwritten; inspect it before choosing another key.`);
      }
    }

    const result = { session, workspace, repositories: {} };
    const synced = syncWorkspace({ root, sessionPath: state.repositories.workspace?.path ?? null });
    result.reorientation = { reportPath: synced.reportPath, report: synced.report };
    if (!state.repositories.workspace && synced.report.freshness.status !== 'fetched') {
      throw new Error(`Cannot start a fresh workspace without fetched guidance. Report: ${synced.reportPath}`);
    }

    try {
      ensureDirectory(path.join(root, 'worktrees'));
      ensureDirectory(path.join(root, 'worktrees', 'sessions'));
      for (const name of names) {
        const source = name === 'workspace' ? root : path.join(root, name);
        const destination = name === 'workspace' ? workspace : path.join(workspace, name);
        // Refresh the SHARED checkout before create-or-resume: a resumed session's
        // readers depend on it being current just as much as a new one's do.
        let refreshed = null;
        if (name !== 'workspace') {
          refreshed = refreshComponentCheckout(source, inventory[name].branch, path.join(synced.report.evidence.directory, 'disabled-hooks'));
        }
        const entry = state.repositories[name];
        if (entry) {
          // WHY top up on resume (2026-09-16): a resumed worktree that merged
          // master since creation can lack or mis-version what master added —
          // the same gaps creation fills. Only an existing node_modules is
          // touched; a component that never had one is left alone.
          const toppedUp = topUpNodeModules(name, destination);
          result.repositories[name] = { path: destination, branch, status: 'resumed', ...(toppedUp.length ? { provisioned: toppedUp } : {}), ...(refreshed ? { shared: refreshed } : {}) };
          continue;
        }
        let base;
        if (name === 'workspace') {
          // WHY: this immutable fetched OID is the authority already reported by sync;
          // fetching again would let session creation silently use a different commit.
          base = synced.report.freshness.fetchedOid;
        } else {
          const remoteRef = `refs/remotes/origin/${inventory[name].branch}`;
          // WHY: component fetch updates refs too, so reuse the private hook isolation
          // created by workspace sync instead of invoking repository-configured hooks.
          const hooks = path.join(synced.report.evidence.directory, 'disabled-hooks');
          git(source, '-c', `core.hooksPath=${hooks}`, 'fetch', '--no-tags', 'origin', `+refs/heads/${inventory[name].branch}:${remoteRef}`);
          base = git(source, 'rev-parse', remoteRef);
        }
        // WHY: branch/ref creation during worktree add is part of the same isolated
        // startup transaction and must not run repository-owned hooks either.
        const hooks = path.join(synced.report.evidence.directory, 'disabled-hooks');
        // WHY -f -B for a recreated entry: git still lists the vanished folder as a registered worktree
        // (-f overrides that) and the merged branch still exists (-B moves it to the fresh base). Both are
        // only reachable after missingWorktreeIsSafeToForget proved no commit is lost.
        const addArgs = recreate.has(name) ? ['-f', '-B'] : ['-b'];
        // The workspace is filled in a second step so archived pictures can be left out (lib/archive-pictures.mjs).
        const partial = name === 'workspace' ? ['--no-checkout'] : [];
        git(source, '-c', `core.hooksPath=${hooks}`, 'worktree', 'add', ...partial, ...addArgs, branch, destination, base);
        const archiveSkipped = name === 'workspace' && checkoutWithoutArchivePictures(destination, hooks);
        state.repositories[name] = { path: destination, branch, commonDir: commonDir(source), base };
        // Record each successful component immediately: later failures preserve work and
        // a retry resumes what succeeded. A crash before this save fails closed on collision.
        save(manifest, state);
        // After the manifest is saved: dependency provisioning is a convenience on
        // top of a committed worktree, so its failures must not roll the worktree back.
        const provisioned = provisionNodeModules(name, source, destination);
        result.repositories[name] = { path: destination, branch, status: recreate.has(name) ? 'recreated' : 'created', ...(archiveSkipped ? { archiveSkipped } : {}), ...(provisioned.length ? { provisioned } : {}), ...(refreshed ? { shared: refreshed } : {}) };
      }
      return result;
    } catch (error) {
      // Preserve successful workspace evidence when later component provisioning fails.
      throw new Error(`${error.message}\nWorkspace reorientation report: ${synced.reportPath}`);
    }
  } finally { held.release(); }
}

function main(args) {
  const opts = { root: fileURLToPath(new URL('..', import.meta.url)), repos: [] };
  let json = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help') {
      console.log('Usage: node scripts/workspace-start.mjs --session <stable-key> [workspace|youcoded|youcoded-core|youcoded-admin|wecoded-themes|wecoded-marketplace] [--item <id>] [--root <workspace>] [--json]\n--item records this chat on that work item (its branch, and a line under Chats); name the session after the item, e.g. --session 75-project-skills.\nRe-use the same key to resume; add repository names as work expands. Startup fetches workspace guidance, and a guarded fast-forward may update the shared workspace when preservation is proven. No manual pull, stash, clean, commit, push or publish is performed.');
      return;
    }
    if (arg === '--session' || arg === '--root' || arg === '--item') {
      if (!args[i + 1] || args[i + 1].startsWith('--')) throw new Error(`Missing value for ${arg}`);
      opts[arg.slice(2)] = args[++i];
    } else if (arg === '--json') json = true;
    else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
    else opts.repos.push(arg);
  }
  const result = startWorkspace(opts);
  if (json) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(formatBriefing(result.reorientation.report));
    console.log(`Report: ${result.reorientation.reportPath}\n`);
    console.log(`Session: ${result.session}`);
    for (const [name, repo] of Object.entries(result.repositories)) {
      console.log(`${name} (${repo.status}): ${repo.path}`);
      for (const note of repo.provisioned ?? []) console.log(`  deps: ${note}`);
      if (repo.archiveSkipped) console.log(`  archived pictures left out to save disk; view them under ${path.join(opts.root, 'docs', 'archive')}, or bring all back here: git -C ${repo.path} sparse-checkout disable`);
      const shared = repo.shared;
      if (shared && shared.status === 'fast-forwarded') console.log(`  shared checkout: fast-forwarded ${shared.from} -> ${shared.to}`);
      else if (shared && shared.status === 'diverged') console.log(`  shared checkout: DIVERGED — ${shared.detail}`);
      else if (shared && shared.status === 'skipped') console.log(`  shared checkout: left alone — ${shared.detail}`);
    }
    console.log(`\nRead instructions and run scripts from ${result.workspace}.\nUse these absolute paths for file tools; this command cannot change their root or your shell's directory.\nUnfinished work is preserved. Only merged, clean, unused worktrees idle 3+ days are removed automatically. This is not a sandbox.`);
  }
  runWorktreeSweep(opts.root, result.session, json);
  // The OWNER's computers count as team devices, not users; a contributor's never do (scripts/team-device.mjs).
  const team = markTeamDevice(undefined, undefined, { checkedFile: path.join(opts.root, '.git', 'youcoded-team-device-checked') });
  if (!json && team === 'created') console.log(`analytics: marked this computer as the owner's team device (${teamDeviceFile()})`);
  else if (!json && team.startsWith('failed')) console.log(`analytics: could not mark this computer as a team device — ${team}`);
  if (opts.item) linkItem(result.workspace, opts.item, result.session, json);
}

// WHY (Destin, plan deck Q-4, 2026-10-16: "several chats on one item" must be tracked): a chat that starts
// work on an item records itself there — its branch under `work:` and a dated line under Chats — so the
// management page can show every chat on the item and its live markers. It goes through cards.mjs, which
// saves straight to master once master carries the items. A failure only prints: starting work matters more.
function linkItem(workspace, item, session, json) {
  try {
    const out = execFileSync(process.execPath, [path.join(workspace, 'scripts', 'cards.mjs'), 'link', String(item).replace(/^#/, ''), '--branch', `session/${session}`, '--line', 'chat started'],
      { cwd: workspace, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    (json ? console.error : console.log)(`\nwork item: ${out}`);
  } catch (error) {
    console.error(`\nwork item: not recorded — ${String(error.stderr || error.message).trim().split('\n')[0]}`);
  }
}

// WHY at session start (2026-10-08): cleanup used to happen only when a branch merged, so
// sessions that never merge themselves piled up to ~100 GB and filled the disk. Every
// development session starts here, so this is the one place that reliably runs. The sweep
// deletes only merged, clean, unused worktrees idle 3+ days (prune-worktrees.mjs → sweep)
// and never this session's own. A failure here must never block starting work, so it only
// prints. YOUCODED_NO_WORKTREE_SWEEP=1 turns it off.
function runWorktreeSweep(root, session, json) {
  if (process.env.YOUCODED_NO_WORKTREE_SWEEP === '1') return;
  try {
    const out = formatSweep(sweep({ root, inventory, excludeKeys: [session] }));
    if (out) (json ? console.error : console.log)(`\n${out}`); // WHY stderr under --json: stdout must stay parseable JSON
  } catch (error) {
    console.error(`worktree sweep skipped: ${error.message}`);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { main(process.argv.slice(2)); } catch (error) {
    console.error(`workspace-start: ${error.message}\nAny worktrees already created were preserved; retry the same session key after resolving the error.`);
    process.exitCode = 1;
  }
}
