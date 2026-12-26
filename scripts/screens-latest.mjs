// screens-latest.mjs — keep the work board's Screens tab on the newest nightly comparison (last release vs latest master).
//
// WHY (Destin, 2026-12-13: "the screens tab should kinda always be kept up to date so i can see the difference between last release
// and latest master at any time i look"): GitHub photographs everything each night (.github/workflows/screens-nightly.yml);
// shoot/what-changed/latest.mjs downloads the result into scratch/what-changed/latest/. This file is the board's side: it
// finds that run, asks latest.mjs for a newer one in the BACKGROUND when the board is opened, and records how that went so the
// tab can say, in plain words, how old the picture is. It never blocks the page: offline, no `gh`, or not signed in all just
// leave the last downloaded run on screen with a line saying so.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const BASE = path.join(HERE, '..', 'scratch', 'what-changed');
export const LATEST_SCRIPT = path.join(HERE, 'shoot', 'what-changed', 'latest.mjs');
const OK_TTL = 30 * 60 * 1000;      // a check that worked is not repeated for half an hour (it costs a GitHub call per page open)
const FAIL_TTL = 10 * 60 * 1000;    // one that failed is tried again sooner: being offline is usually short
const STUCK = 30 * 60 * 1000;       // a download that never finished (the board was closed mid-way) no longer counts as running

/** The downloaded run's folder when it is complete enough to show (the board was built inside it), else null. */
export function latestRun(base = BASE) {
  const dir = path.join(base, 'latest');
  return fs.existsSync(path.join(dir, 'board', 'changes.json')) && fs.existsSync(path.join(dir, 'changes.json')) ? dir : null;
}

export const statusFile = (base = BASE) => path.join(base, 'latest-refresh.json');

function readStatus(base) { try { return JSON.parse(fs.readFileSync(statusFile(base), 'utf8')); } catch { return null; } }
function writeStatus(base, s) {
  fs.mkdirSync(base, { recursive: true });
  const f = statusFile(base);
  fs.writeFileSync(f + '.tmp', JSON.stringify(s));
  fs.renameSync(f + '.tmp', f);
}

/** A plain reason for a failed check, from what the downloader printed. Never a guess beyond what it said. */
export function whyFailed(text, spawnError) {
  const t = String(text || '');
  if (spawnError?.code === 'ENOENT') return 'GitHub\'s tool (gh) is not installed';
  if (/not logged in|gh auth login|authentication|HTTP 401|bad credentials/i.test(t)) return 'GitHub is not signed in on this computer';
  if (/no unexpired screens-run artifact/i.test(t)) return 'no nightly comparison is available on GitHub yet';
  if (/could not resolve|dial tcp|connection|timed out|network|no such host|unreachable/i.test(t)) return 'no connection to GitHub';
  return 'the check did not finish';
}

function defaultRun() {
  return new Promise((resolve) => {
    let err = '';
    const c = spawn(process.execPath, [LATEST_SCRIPT], { stdio: ['ignore', 'pipe', 'pipe'] });
    c.stdout.on('data', (d) => { err += d; });
    c.stderr.on('data', (d) => { err += d; });
    c.on('error', (e) => resolve({ code: 1, text: err, error: e }));
    c.on('close', (code) => resolve({ code, text: err }));
  });
}

/** Ask for a newer run in the background. Returns at once (a promise only so tests can wait for the end); never throws.
 *  `run` is injectable: () => Promise<{ code, text, error? }>. */
export function refreshLatest({ base = BASE, run = defaultRun, now = Date.now } = {}) {
  try {
    const st = readStatus(base);
    const t = now();
    if (st?.state === 'updating' && t - st.startedAt < STUCK) return Promise.resolve('running');
    if (st?.checkedAt && t - st.checkedAt < (st.ok ? OK_TTL : FAIL_TTL)) return Promise.resolve('recent');
    writeStatus(base, { state: 'updating', startedAt: t });
    return run().then((r) => {
      writeStatus(base, r.code === 0 ? { state: 'done', ok: true, checkedAt: now() } : { state: 'done', ok: false, why: whyFailed(r.text, r.error), checkedAt: now() });
      return r.code === 0 ? 'ok' : 'failed';
    }, () => { writeStatus(base, { state: 'done', ok: false, why: 'the check did not finish', checkedAt: now() }); return 'failed'; });
  } catch { return Promise.resolve('error'); }
}
