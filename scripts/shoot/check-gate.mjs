// What stands between `shoot`/`journeys` and the browsers: reuse a pass, wait for a turn, and
// give up early when the computer is too busy to answer. Kept out of shoot.mjs so that file changes little.
// Plan: docs/active/plans/2026-12-19-lighter-checks.md.
import { cpus, loadavg } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NO_RESULT, takeTurn } from '../lib/heavy-line.mjs';
import { ago, logRun, readPass, screensKey, writePass } from '../lib/check-passes.mjs';

const SESSION = basename(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'));
/** More pictures than this is a heavy job and waits its turn. */
export const HEAVY_PICTURES = 50;

const TIMED_OUT = /timed out|did not start within|gave no answer|never opened within|never drew/;
/** Wraps a queue's work: once 20 of the last 30 results are timeouts, the rest are not tried.
 *  WHY (2026-12-19): overloaded runs ground on through 500-700 timeouts for up to 4 hours, adding
 *  to the very load that was failing them, and then read like hundreds of broken screens. */
/** More than 1.5 jobs queued per processor thread. */
const machineBusy = () => loadavg()[0] > cpus().length * 1.5;
/* WHY timeouts alone are not enough: a change that stops the app opening times out on every screen too,
 * and must FAIL. So a run is called overloaded only when the computer measurably is. */
export function overloadGuard(work, { last = 30, limit = 20, log = console.error, busy = machineBusy } = {}) {
  const recent = []; const state = { overloaded: false };
  state.work = async (tab, job) => {
    if (state.overloaded) return { name: job.screen?.name ?? String(job), theme: job.theme, ok: false, reason: 'not tried: the computer is overloaded', ms: 0, errors: [] };
    const r = await work(tab, job);
    recent.push(!r.ok && TIMED_OUT.test(r.reason ?? r.why ?? '')); if (recent.length > last) recent.shift();
    if (!state.overloaded && recent.filter(Boolean).length >= limit && busy()) { state.overloaded = true; log(`[shoot] ${limit} of the last ${recent.length} timed out while the computer is overloaded: stopping, NO RESULT. Last reason: ${r.reason ?? r.why}`); }
    return r;
  };
  return state;
}

/** Do two grey thumbnails differ by less than `share` on average? Stops at the first pixel that settles it.
 *  WHY (2026-12-19): comparing all ~300,000 pairs of a full check to the last pixel took 335 of its 979
 *  seconds, on one core, with the browsers already done. Nearly every pair is settled in the first rows,
 *  and the answer is the same: the sum only ever grows. */
export function thumbsAlike(a, b, share) {
  const most = share * 255 * a.length;
  let d = 0; for (let k = 0; k < a.length; k++) { d += Math.abs(a[k] - b[k]); if (d >= most) return false; }
  return d < most;
}

/**
 * One check run. `kind` null = ordinary pictures: never reused, but a big job still waits.
 *   const gate = await openGate({...}); if (gate.reused) …; …; gate.finish({ ok, overloaded, count });
 */
export async function openGate({ kind = null, label, heavy, dist, checkout, journeys = null, options = '', fresh = false, onAbandon = () => {} }) {
  const t0 = Date.now();
  const key = () => screensKey({ dist, checkout, journeys, options });
  const before = kind ? key() : null;
  const look = () => {
    const hit = kind && !fresh ? readPass(kind, before) : null;
    if (hit) { console.log(`REUSED: ${hit.count} passed ${ago(hit.at)} (session ${hit.session}) on an identical app. Not run again; --fresh runs it anyway.`); logRun({ kind, session: SESSION, result: 'reused' }); }
    return hit;
  };
  if (look()) return { reused: true };
  const turn = heavy ? await takeTurn({ label, session: SESSION, onAbandon: (why) => { logRun({ kind: kind ?? 'pictures', session: SESSION, result: 'no-result', why }); onAbandon(why); process.exit(NO_RESULT); } }) : { waitedMs: 0, progress() {}, release() {} };
  // The session ahead may just have passed the very same code.
  if (turn.waitedMs > 2000 && look()) { turn.release(); return { reused: true }; }
  const started = Date.now();
  return {
    progress: turn.progress,
    finish({ ok, overloaded = false, count }) {
      turn.release();
      logRun({ kind: kind ?? 'pictures', session: SESSION, result: overloaded ? 'no-result' : ok ? 'passed' : 'failed', count, ms: Date.now() - started, waitedMs: started - t0, fresh: fresh || undefined });
      // Saved only if nothing the key covers changed WHILE it ran (the Office parts are read live).
      if (kind && ok && !overloaded && key() === before) writePass(kind, before, { count, session: SESSION });
    },
  };
}
/** Said when a run stopped early. It must not promise the code is fine: a broken app on a busy computer looks the same. */
export const NO_RESULT_SAY = 'NO RESULT: too many screens timed out on an overloaded computer to tell whether the code is at fault. Run it again when it is quieter; if it repeats, check one screen alone by name.';
export { NO_RESULT };
