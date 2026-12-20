#!/usr/bin/env node
// verify-final — the two questions `verify.sh --final` asks that are not a local check.
//
//   verify-final.mjs ready <checkout> <base> [--local]   is this code in a state worth a final check?
//   verify-final.mjs github <checkout> [--docs-only]     what did GitHub's tests say about this exact commit?
//
// Exit: 0 yes/passed · 1 failed · 3 not finished (nothing is wrong, but nothing is proven either).
// WHY three answers (2026-12-19 review): GitHub's gate is green for a documents-only change whose tests
// were SKIPPED, and a newer push cancels a run. Both must read as "not proven", never as a pass.
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const NOT_FINISHED = 3;
const GATE = 'build (ubuntu-latest)';
const BAD = new Set(['failure', 'timed_out', 'startup_failure', 'action_required']);

/** One GitHub run's jobs → { code, say }. `run` is null when GitHub has none for the commit. */
export function judge(run, jobs, { docsOnly = false } = {}) {
  if (!run) return { code: NOT_FINISHED, say: 'GitHub has no test run for this commit. It only tests a branch that has a pull request: open a DRAFT one (gh pr create --draft), then run this again.' };
  const failed = jobs.filter((j) => BAD.has(j.conclusion) && j.name !== GATE).map((j) => j.name);
  if (failed.length) return { code: 1, say: `GitHub: failed — ${failed.join(', ')}\n  ${run.html_url}` };
  if (run.status !== 'completed') return { code: NOT_FINISHED, waiting: true, say: `GitHub is still running: ${run.html_url}` };
  const gate = jobs.find((j) => j.name === GATE);
  if (run.conclusion === 'cancelled' || gate?.conclusion === 'cancelled') return { code: NOT_FINISHED, say: `GitHub's run was cancelled, so it proves nothing: ${run.html_url}` };
  if (gate?.conclusion !== 'success') return { code: BAD.has(gate?.conclusion) || BAD.has(run.conclusion) ? 1 : NOT_FINISHED, say: `GitHub's final gate says "${gate?.conclusion ?? 'nothing'}": ${run.html_url}` };
  const shards = jobs.map((j) => ({ m: /^tests \((.+), (\d+)\/(\d+)\)$/.exec(j.name), ok: j.conclusion === 'success' })).filter((s) => s.m);
  const total = Number(shards.find((s) => s.m[1] === 'ubuntu-latest')?.m[3] ?? 0);
  const passed = new Set(shards.filter((s) => s.ok && s.m[1] === 'ubuntu-latest').map((s) => s.m[2])).size;
  if (total && passed === total) return { code: 0, say: `GitHub: full test suite passed (${passed}/${total} parts) — ${run.html_url}` };
  if (!shards.some((s) => s.ok) && docsOnly) return { code: 0, say: `GitHub: passed, documents only — it ran NO tests, and none were needed — ${run.html_url}` };
  return { code: NOT_FINISHED, say: `GitHub is green but its tests did not all run (${passed}/${total || '?'} parts), so nothing is proven: ${run.html_url}` };
}

const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const gh = (dir, ...a) => JSON.parse(execFileSync('gh', a, { cwd: dir, encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }));

/** Problems that make a final check pointless right now. Empty = go. */
export function notReady(checkout, base, { local = false } = {}) {
  const out = [];
  const dirty = git(checkout, 'status', '--porcelain').split('\n').filter(Boolean);
  if (dirty.length) out.push(`${dirty.length} file(s) are not committed. The final check must cover exactly what will merge: commit them first.`);
  const head = git(checkout, 'rev-parse', 'HEAD');
  if (!local && !git(checkout, 'branch', '-r', '--contains', head)) out.push('this commit is not pushed, so GitHub cannot test it: push the branch first.');
  const mergeBase = git(checkout, 'merge-base', 'HEAD', base);
  const names = (from, to) => new Set(git(checkout, 'diff', '--name-only', '--no-renames', from, to).split('\n').filter(Boolean));
  const theirs = names(mergeBase, base);
  const both = [...names(mergeBase, 'HEAD')].filter((f) => theirs.has(f));
  if (both.length) out.push(`${base} has changed ${both.length} file(s) this branch also changed (${both.slice(0, 3).join(', ')}${both.length > 3 ? ', …' : ''}): merge it in first.`);
  return out;
}

async function github(checkout, docsOnly) {
  const head = git(checkout, 'rev-parse', 'HEAD');
  const slug = /github\.com[:/](.+?)(?:\.git)?$/.exec(git(checkout, 'remote', 'get-url', 'origin'))?.[1];
  if (!slug) return { code: NOT_FINISHED, say: 'this checkout has no GitHub address, so GitHub cannot be asked.' };
  // WHY wait here: it runs beside the screen check, so most of GitHub's 5-16 minutes is already
  // spent by the time the screens finish. A run that has not even appeared gets 2 minutes.
  const t0 = Date.now(); let verdict;
  for (;;) {
    try {
      const { workflow_runs: runs } = gh(checkout, 'api', `repos/${slug}/actions/workflows/desktop-ci.yml/runs?head_sha=${head}&per_page=20`);
      // Newest first. A pull request's run tests the branch merged with master, so it is preferred.
      const run = runs.find((r) => r.event === 'pull_request') ?? runs.find((r) => r.event !== 'schedule') ?? null;
      const jobs = run ? gh(checkout, 'api', `repos/${slug}/actions/runs/${run.id}/jobs?per_page=100`).jobs : [];
      verdict = judge(run, jobs, { docsOnly });
      if (verdict.code !== NOT_FINISHED) return verdict;
      if (run && !verdict.waiting) return verdict;
      if (!run && Date.now() - t0 > 120_000) return verdict;
    } catch (e) { verdict = { code: NOT_FINISHED, say: `GitHub could not be asked: ${String(e.stderr || e.message).trim().split('\n')[0]}` }; if (Date.now() - t0 > 120_000) return verdict; }
    if (Date.now() - t0 > 50 * 60_000) return verdict;
    await new Promise((r) => setTimeout(r, 30_000));
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, checkout, ...rest] = process.argv.slice(2);
  if (cmd === 'ready') {
    const why = notReady(checkout, rest[0], { local: rest.includes('--local') });
    for (const w of why) console.log(`  - ${w}`);
    process.exit(why.length ? NOT_FINISHED : 0);
  } else if (cmd === 'github') {
    const v = await github(checkout, rest.includes('--docs-only'));
    console.log(v.say); process.exit(v.code);
  } else { console.error('usage: verify-final.mjs ready <checkout> <base> [--local] | github <checkout> [--docs-only]'); process.exit(2); }
}
