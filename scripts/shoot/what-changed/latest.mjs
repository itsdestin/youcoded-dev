#!/usr/bin/env node
// latest.mjs — fetch the newest nightly screens run (last release vs youcoded master) so the Screens tab always shows it.
//
//   node scripts/shoot/what-changed/latest.mjs [--repo itsdestin/youcoded-dev] [--force] [--branch <name>]
//
// Downloads the newest unexpired `screens-run` artifact made by .github/workflows/screens-nightly.yml with `gh`, unpacks it into
// scratch/what-changed/latest/ (replacing the previous download), and prints the run it holds and how to open it:
//   node scripts/shoot/what-changed/answer.mjs scratch/what-changed/latest
//
// WHY (Destin, 2026-12-13: he wants to see "the difference between last release and latest master at any time I look"): the nightly
// run photographs everything on GitHub; this brings the finished result to this computer. Nothing is photographed here.
// Skips the download when the folder already holds that run (use --force to fetch again). Never touches the running app.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const WS = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const BASE = join(WS, 'scratch', 'what-changed');
const LATEST = join(BASE, 'latest');
const die = (m) => { console.error(`latest: ${m}`); process.exit(2); };
const args = process.argv.slice(2);
const force = args.includes('--force');
const ri = args.indexOf('--repo');
const repo = ri >= 0 ? args[ri + 1] : 'itsdestin/youcoded-dev';
// WHY master only, with a --branch override (review S3): the nightly workflow also runs on branches (manual starts, the temporary push
// trigger) and each uploads an artifact with the same name, so "the newest one" could be an experiment shown as the nightly. The
// board and the timer therefore take master's run only; `--branch <name>` is for testing before the first master night exists.
const bi = args.indexOf('--branch');
const branch = bi >= 0 ? args[bi + 1] : 'master';

const gh = (a) => { const r = spawnSync('gh', a, { encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status !== 0) die(`gh ${a.slice(0, 3).join(' ')} failed: ${(r.stderr || r.stdout).trim().split('\n').slice(-3).join(' ')}`); return r.stdout; };

// WHY the artifact list, not "the newest successful run": a night with nothing new is a skipped run that is also "successful"
// and has no artifact. The list only holds real, unexpired results, newest first.
const list = JSON.parse(gh(['api', `repos/${repo}/actions/artifacts?name=screens-run&per_page=50`]));
const art = (list.artifacts ?? []).find((a) => !a.expired && a.workflow_run?.head_branch === branch);
// WHY the wording: "no unexpired screens-run artifact" is what the Screens tab (screens-latest.mjs whyFailed) turns into a plain line,
// "no nightly comparison is available on GitHub yet". Before the first night after the work is merged this is the normal state.
if (!art) die(`no unexpired screens-run artifact from ${branch} in ${repo} yet. The first comes the night after the screens work is merged. To try a branch's run: node scripts/shoot/what-changed/latest.mjs --branch <name>`);
const runId = art.workflow_run?.id;
const sizeMb = (art.size_in_bytes / 1048576).toFixed(0);

const stamp = join(LATEST, '.artifact-id');
if (!force && existsSync(stamp) && readFileSync(stamp, 'utf8').trim() === String(art.id)) {
  console.log(`latest: already have artifact ${art.id} (${art.created_at}) in ${LATEST}`);
} else {
  const tmp = join(BASE, `.latest-download-${process.pid}`);
  rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
  console.log(`latest: downloading ${sizeMb} MB (run ${runId}, ${art.created_at})…`);
  gh(['run', 'download', String(runId), '-R', repo, '-n', 'screens-run', '-D', tmp]);
  const tar = join(tmp, 'screens-run.tar.zst');
  if (!existsSync(tar)) die('the download did not contain screens-run.tar.zst');
  const fresh = join(tmp, 'run');
  mkdirSync(fresh);
  const x = spawnSync('tar', ['--zstd', '-xf', tar, '-C', fresh], { encoding: 'utf8' });
  if (x.status !== 0) die(`could not unpack: ${(x.stderr || '').trim()}`);
  // WHY answers are carried over only for the same comparison: decisions.json belongs to one run. A new night with the same
  // release and the same master code is the same question, so his Keep / Not this answers stay; anything else is a new
  // question, so the old answers are set aside (never deleted) and the new run starts with none.
  const read = (d, f) => { try { return JSON.parse(readFileSync(join(d, f), 'utf8')); } catch { return null; } };
  const oldRun = read(LATEST, 'run.json'), newRun = read(fresh, 'run.json');
  const oldDec = join(LATEST, 'decisions.json');
  if (existsSync(oldDec)) {
    const same = oldRun && newRun && oldRun.before.commit === newRun.before.commit && oldRun.after.commit === newRun.after.commit;
    if (same) renameSync(oldDec, join(fresh, 'decisions.json'));
    else { mkdirSync(join(BASE, 'previous-answers'), { recursive: true }); renameSync(oldDec, join(BASE, 'previous-answers', `${oldRun?.before?.label ?? 'run'}-${oldRun?.after?.commit ?? 'x'}-${Date.now()}.decisions.json`)); }
  }
  // WHY the touch: answer.mjs rebuilds the board unless board/changes.json is newer than the run's changes.json, and unpacking
  // gives files the times they had in the archive. The board in the download is already built, so say so.
  const now = new Date(); utimesSync(join(fresh, 'board', 'changes.json'), now, now);
  writeFileSync(join(fresh, '.artifact-id'), String(art.id));
  rmSync(LATEST, { recursive: true, force: true });
  renameSync(fresh, LATEST);
  rmSync(tmp, { recursive: true, force: true });
}
const run = read2(join(LATEST, 'run.json'));
function read2(f) { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } }
const ch = read2(join(LATEST, 'changes.json'));
const n = {}; for (const s of ch?.screens ?? []) n[s.status] = (n[s.status] ?? 0) + 1;
console.log(`latest: from ${branch}\nlatest: ${run?.before?.label} (${run?.before?.commit}) vs ${run?.after?.label} (${run?.after?.commit}), made ${ch?.generatedAt}\nlatest: pictures ${Object.entries(n).map(([k, v]) => `${v} ${k}`).join(', ')}\nlatest: ${LATEST}\nopen it: node scripts/shoot/what-changed/answer.mjs scratch/what-changed/latest`);
