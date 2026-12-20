// check-alerts.mjs — did the latest daily outside-services check or nightly real-app check on GitHub fail?
// The Work board shows a plain red line for each one that did ("Nightly check failed on Dec 12 — open").
// WHY (Destin, 2026-12-13 takeover plan item 6: failed checks must reach him): these two scheduled runs are the only
// thing that notices the app or an outside service breaking while nobody is looking; before this, a red run sat
// unread on GitHub. The phone (ntfy) alert is a separate piece on the GitHub side.
// Tests: node --test scripts/check-alerts.test.mjs

export const CHECKS = [
  { name: 'Nightly check', file: 'nightly-real-app.yml', what: 'the real app starts and the phone engine works' },
  { name: 'Daily check of outside services', file: 'daily-outside-services.yml', event: 'schedule', what: 'the outside services the app depends on still answer' },
];
const REPO = 'itsdestin/youcoded';

/** The GitHub question for one check, exactly as checkFacts asks it (so a prefetched answer matches). */
// WHY master only, ten runs, and the daily check's schedule event (review S2): the nightly is started by every PR's CI run too, and those
// leave "skipped" runs that used to hide a real failure; a branch dispatch (the release skill) or a cancelled run could also raise or
// clear the red line for master. So ask for master's recent runs and pick the right one in checkFacts.
export const checkCall = (c) => ['gh', ['run', 'list', '-R', REPO, '--workflow', c.file, '--branch', 'master', ...(c.event ? ['--event', c.event] : []), '--limit', '10', '--json', 'conclusion,status,url,createdAt,headBranch']];
export const CHECK_GH_CALLS = CHECKS.map(checkCall);

// A finished run that did not go green. WHY cancelled and timed_out count: a nightly that never finished is not a pass.
// WHY cancelled is NOT bad any more (review S2): a cancelled run is skipped over like a skipped one, so the newest run that really finished decides.
const BAD = new Set(['failure', 'timed_out', 'startup_failure']);
const IGNORED = new Set(['skipped', 'cancelled']);

/** `ask(cmd, args)` returns GitHub's text answer ('' when it could not be asked). Returns the checks whose newest run failed.
 *  A check GitHub could not answer for is left out rather than guessed, and counted in `unknown`. */
export function checkFacts(ask) {
  const failed = []; let unknown = 0;
  for (const c of CHECKS) {
    let run = null;
    try {
      // The newest FINISHED master run that was not skipped or cancelled; one still going does not hide the last result.
      const runs = JSON.parse(ask(...checkCall(c)) || '[]');
      run = runs.find((r) => r.status === 'completed' && !IGNORED.has(r.conclusion) && (!r.headBranch || r.headBranch === 'master')) ?? null;
    } catch { run = null; }
    if (!run) { unknown++; continue; }
    if (BAD.has(run.conclusion)) failed.push({ name: c.name, what: c.what, url: run.url, createdAt: run.createdAt, conclusion: run.conclusion });
  }
  return { failed, unknown };
}
