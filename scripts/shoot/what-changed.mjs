#!/usr/bin/env node
// what-changed — "what changed since the last release", in one command.
//
//   node scripts/shoot/what-changed.mjs [--since v1.3.3] [--after .] [--themes a,b|all (default youcoded,halftone-dimension)] [--out <dir>] [--only 'settings/*' …]
//
// Makes (or reuses) a checkout of the release tag, photographs every screen of it and of the
// current code with `shoot` (each picture also gets its element list), then compares the two
// (what-changed/compare.mjs) into <out>/changes.json. Format: scripts/shoot/what-changed/FORMAT.md.
//   --since   release tag to compare against (default: the newest v* tag of youcoded/)
//   --after   the current code: a worktree or folder, as for shoot (default: this workspace's youcoded/)
//   --only    screen names/globs to limit the run (default: every screen); repeatable
//   --shard i/N  only the screens whose name hashes into slice i of N (the nightly run splits screens across machines; merge-shards.mjs joins the pieces)
//   --out     run folder (default: scratch/what-changed/<since>-<timestamp>)
//   --no-photo-copy  photograph the release with only its own, older screen list (default: the release's code with today's photo-only machinery, what-changed/photo-copy.mjs)
//   --retake <run>   take again only the pictures that failed in an existing run, then redo its comparison
//   --compare-only <run>   skip the shooting and redo only the comparison of an existing run (uses its before-2/ after-2/ repeat pictures if present)
// Remove the release checkout when done:  git -C youcoded worktree remove --force scratch/release-<tag>
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { latestReleaseTag, prepareReleaseCheckout } from './what-changed/release-checkout.mjs';
import { preparePhotoCopy } from './what-changed/photo-copy.mjs';
import { compareRun, summaryLine } from './what-changed/compare.mjs';
import { resolveCheckout } from './engine.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const WORKSPACE = resolve(HERE, '..', '..');
const die = (m) => { console.error(`what-changed: ${m}`); process.exit(2); };

// WHY: Destin chose the comparison themes himself (deck 2026-11-12: "youcoded and halftone"). Without this the run fell
// back to shoot.mjs's general default (meadow-mist), so the release review showed a theme he never picked.
const REVIEW_THEMES = 'youcoded,halftone-dimension';
const opt = { since: null, after: null, themes: REVIEW_THEMES, out: null, only: [], shard: null, compareOnly: null, retake: null, photoCopy: true };
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  const a = args[i]; const next = () => args[++i] ?? die(`${a} needs a value`);
  if (a === '--since') opt.since = next(); else if (a === '--after') opt.after = next(); else if (a === '--themes') opt.themes = next();
  else if (a === '--no-photo-copy') opt.photoCopy = false;
  else if (a === '--out') opt.out = resolve(next()); else if (a === '--only') opt.only.push(next()); else if (a === '--shard') opt.shard = next(); else if (a === '--compare-only') opt.compareOnly = resolve(next()); else if (a === '--retake') opt.retake = resolve(next());
  else if (a === '-h' || a === '--help') { console.log(spawnSync('sed', ['-n', '2,17p', fileURLToPath(import.meta.url)], { encoding: 'utf8' }).stdout.replace(/^\/\/ ?/gm, '')); process.exit(0); }
  else die(`unknown option ${a}`);
}

const appRepo = join(WORKSPACE, 'youcoded');
const t0 = Date.now();
// WHY a second pass (flicker filter): a few spots change between two pictures of the SAME code (a
// glow, a late image, an Office cursor). Every changed screen x theme is shot once more on each side,
// and compare.mjs drops differences that also differ between a side's own two pictures. One shoot per
// side, so the browser starts twice, not once per screen. Pictures already in before-2/ and after-2/
// are reused, so a repeated --compare-only costs nothing.
function repeatPass(out, result, beforeDir, afterDir) {
  const have = (side, s) => existsSync(join(out, side, ...s.name.split('/'), `${s.theme}.png`));
  const flagged = result.screens.filter((s) => s.status === 'changed' && !(have('before-2', s) && have('after-2', s)));
  if (!flagged.length) return result;
  const names = [...new Set(flagged.map((s) => s.name))];
  const themes = [...new Set(flagged.map((s) => s.theme))];
  console.error(`[what-changed] flicker check: ${flagged.length} changed picture(s) shot once more per side`);
  for (const [dir, folder] of [[beforeDir, 'before-2'], [afterDir, 'after-2']]) {
    const r = spawnSync(process.execPath, [join(HERE, 'shoot.mjs'), ...names, '--worktree', dir, '--themes', themes.join(','), '--out', join(out, folder), '--no-montage', '--freeze'], { stdio: 'inherit' });
    if (r.status !== 0) console.error(`[what-changed] the repeat pictures (${folder}) did not finish; their flicker check is skipped`);
  }
  return compareRun(out);
}
// WHY --retake (2026-11-12): a full run is ~100 minutes and a busy machine times out a few dozen pictures
// (55 of 1,394 in run10). Those were "unreviewed, not fine" with no way to take them again short of a
// whole new run. This shoots just the failed ones per side into <run>/retake-<side>, moves the ones that
// now succeed into the run (picture + its record), and recompares. A picture that fails again stays failed.
if (opt.retake) {
  const run = opt.retake;
  const meta = JSON.parse(readFileSync(join(run, 'run.json'), 'utf8'));
  const failed = JSON.parse(readFileSync(join(run, 'changes.json'), 'utf8')).screens.filter((s) => s.status === 'failed');
  let fixed = 0;
  for (const [side, dir] of [['before', meta.before.dir], ['after', meta.after.dir]]) {
    // WHY this side's own record, not the reason's first word (2026-12-01): a picture lost on BOTH sides carries one
    // reason, naming one side. A retake then fixed that side only and the other side's loss surfaced afterwards
    // (850 of 1,352 after a busy run), needing a second retake nobody knew to run.
    let lost = new Set();
    try { lost = new Set(JSON.parse(readFileSync(join(run, side, 'manifest.json'), 'utf8')).filter((m) => !m.ok).map((m) => `${m.name}|${m.theme}`)); } catch { /* no record: fall back to the reason below */ }
    const mine = failed.filter((s) => lost.has(`${s.name}|${s.theme}`) || String(s.reason).startsWith(`${side}:`));
    if (!mine.length) continue;
    const tmp = join(run, `retake-${side}`);
    spawnSync(process.execPath, [join(HERE, 'shoot.mjs'), ...new Set(mine.map((s) => s.name)), '--worktree', dir, '--themes', [...new Set(mine.map((s) => s.theme))].join(','), '--out', tmp, '--no-montage', '--freeze'], { stdio: 'inherit' });
    let again = [];
    try { again = JSON.parse(readFileSync(join(tmp, 'manifest.json'), 'utf8')); } catch { console.error(`[what-changed] retake of the ${side} side wrote no record; nothing merged`); continue; }
    const want = new Set(mine.map((s) => `${s.name}|${s.theme}`));
    const manifestFile = join(run, side, 'manifest.json');
    const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
    for (const r of again) {
      const key = `${r.name}|${r.theme}`;
      // WHY a failed retake still updates its reason (2026-11-26): a picture first lost to a time-out, then found to be a
      // screen the release cannot open at all, kept the stale time-out and stayed listed as "failed, take again" forever.
      if (want.has(key) && !r.ok && r.reason) { const old = manifest.find((m) => `${m.name}|${m.theme}` === key); if (old && !old.ok) old.reason = r.reason; }
      if (!r.ok || !r.file || !want.has(key)) continue;
      const dest = join(run, side, ...r.name.split('/'), `${r.theme}.png`);
      mkdirSync(dirname(dest), { recursive: true });
      copyFileSync(r.file, dest);
      // WHY the companion file too: the comparison names buttons and words from <theme>.elements.json. Without
      // it a retaken picture was compared by pixels alone ("other visual changes"), unlike its other theme.
      const parts = r.file.replace(/\.png$/, '.elements.json');
      if (existsSync(parts)) copyFileSync(parts, dest.replace(/\.png$/, '.elements.json'));
      const at = manifest.findIndex((m) => `${m.name}|${m.theme}` === key);
      const rec = { ...r, file: dest };
      if (at >= 0) manifest[at] = rec; else manifest.push(rec);
      fixed++;
    }
    writeFileSync(manifestFile, JSON.stringify(manifest, null, 1));
  }
  console.error(`[what-changed] retake: ${fixed} of ${failed.length} failed picture(s) now taken`);
  opt.compareOnly = run;
}
if (opt.compareOnly) {
  let res = compareRun(opt.compareOnly);
  const meta = JSON.parse(readFileSync(join(opt.compareOnly, 'run.json'), 'utf8'));
  res = repeatPass(opt.compareOnly, res, meta.before.dir, meta.after.dir);
  console.log(`${summaryLine(res)}\n${join(opt.compareOnly, 'changes.json')}`);
  process.exit(0);
}

const tag = opt.since ?? latestReleaseTag(appRepo) ?? die('no v* release tag in youcoded/ — pass --since <tag>');
let afterCheckout;
try { afterCheckout = opt.after ? resolveCheckout(opt.after) : resolveCheckout(WORKSPACE); } catch (e) { die(e.message); }
let before;
try { before = prepareReleaseCheckout({ appRepo, tag, afterCheckout, scratchRoot: join(WORKSPACE, 'scratch') }); } catch (e) { die(e.message); }
// WHY the photo copy (Destin, 2026-11-08: "get the screenshots from 1.3.3 for everything"): the release's own app
// code with today's photo-only machinery over it, so the release side can open every screen today's list knows
// (what-changed/photo-copy.mjs says what is laid over and why nothing of the release's app changes).
// --no-photo-copy photographs the release with only its own, older screen list.
let photo = null;
if (opt.photoCopy) {
  try { photo = { dir: preparePhotoCopy({ releaseDir: before.dir, afterCheckout, root: join(WORKSPACE, 'scratch', 'release-photo') }) }; } catch (e) { die(e.message); }
  photo.info = JSON.parse(readFileSync(join(photo.dir, 'photo-copy.json'), 'utf8'));
  before = { ...before, releaseDir: before.dir, dir: photo.dir };
}

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const out = opt.out ?? join(WORKSPACE, 'scratch', 'what-changed', `${tag}-${stamp}`);
mkdirSync(out, { recursive: true });
const rev = (dir, ...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8' }).stdout.trim();
// WHY run.json: the comparer names both sides in changes.json from it (labels and commits).
writeFileSync(join(out, 'run.json'), JSON.stringify({
  before: { label: tag, commit: rev(before.releaseDir ?? before.dir, 'rev-parse', '--short', 'HEAD'), dir: before.dir },
  ...(before.packagesDiffer?.length ? { packagesDiffer: before.packagesDiffer } : {}),
  ...(photo ? { photoCopy: { dir: photo.dir, borrowed: photo.info.borrowed, standIns: photo.info.standIns } } : {}),
  after: { label: rev(afterCheckout, 'branch', '--show-current') || 'current code', commit: rev(afterCheckout, 'rev-parse', '--short', 'HEAD'), dir: afterCheckout },
}, null, 1));

console.error(`[what-changed] ${tag} (${before.dir}) vs ${afterCheckout} → ${out}`);
if (before.packagesDiffer?.length) console.error(`[what-changed] note: ${before.packagesDiffer.length} package(s) changed version since ${tag} (${before.packagesDiffer.slice(0, 6).join(', ')}${before.packagesDiffer.length > 6 ? '…' : ''}); both sides are photographed with today's installed packages, so a look change caused only by a package update is not shown`);
// WHY only screens that ship (Destin, 2026-11-07: "we should ONLY include real, built-in pages that are intended
// to ship with the app in these reviews"): the screen list also photographs practice material — Destin's own
// personal Pages loaded as sample pages (Home, Paint, Money…, whose fake cameras and paint canvas read as
// changes) and the icon / pill catalogues. Those are not part of the app a user installs, so a release
// comparison leaves them out. The Pages *frame* (library, focus view chrome) stays: it ships.
// Each side photographs every screen its own list has (the release's list is shorter), minus these.
const NOT_SHIPPED = ['pages/page/page-*', 'pages/focus/page-*', 'dev/icons*', 'dev/pills*', 'dev/open-tasks*'];
const shootArgs = [join(HERE, 'shoot.mjs'), ...(opt.only.length ? opt.only : ['--all', ...NOT_SHIPPED.flatMap((p) => ['--except', p])]), '--before', before.dir, '--after', afterCheckout, '--out', out, '--no-montage', '--freeze', '--try-new', ...(opt.themes ? ['--themes', opt.themes] : []), ...(opt.shard ? ['--shard', opt.shard] : [])];
const shot = spawnSync(process.execPath, shootArgs, { stdio: 'inherit' });
if (shot.status !== 0) die(`shoot stopped with exit code ${shot.status} — see above`);

let result = compareRun(out);

result = repeatPass(out, result, before.dir, afterCheckout);
const unstable = result.screens.reduce((n, s) => n + (s.unstable ?? 0), 0);
console.log(`\n${summaryLine(result)}${unstable ? ` · ${unstable} flickering spot(s) ignored` : ''}\nrun folder: ${out}\ndone in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
