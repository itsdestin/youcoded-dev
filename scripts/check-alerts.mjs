// check-alerts.mjs — did the latest daily outside-services check or nightly real-app check on GitHub fail?
// The Work board shows a plain red line for each one that did ("Nightly check failed on Dec 12 — open").
// WHY (Destin, 2026-12-13 takeover plan item 6: failed checks must reach him): these two scheduled runs are the only
// thing that notices the app or an outside service breaking while nobody is looking; before this, a red run sat
// unread on GitHub. The phone (ntfy) alert is a separate piece on the GitHub side.
// Tests: node --test scripts/check-alerts.test.mjs

export const CHECKS = [
  { name: 'Nightly check', file: 'nightly-real-app.yml', what: 'the real app starts and the phone engine works' },
  { name: 'Daily check of outside services', file: 'daily-outside-services.yml', what: 'the outside services the app depends on still answer' },
];
const REPO = 'itsdestin/youcoded';

/** The GitHub question for one check, exactly as checkFacts asks it (so a prefetched answer matches). */
export const checkCall = (c) => ['gh', ['run', 'list', '-R', REPO, '--workflow', c.file, '--limit', '1', '--json', 'conclusion,status,url,createdAt']];
export const CHECK_GH_CALLS = CHECKS.map(checkCall);

// A finished run that did not go green. WHY cancelled and timed_out count: a nightly that never finished is not a pass.
const BAD = new Set(['failure', 'timed_out', 'cancelled', 'startup_failure']);

/** `ask(cmd, args)` returns GitHub's text answer ('' when it could not be asked). Returns the checks whose newest run failed.
 *  A check GitHub could not answer for is left out rather than guessed, and counted in `unknown`. */
export function checkFacts(ask) {
  const failed = []; let unknown = 0;
  for (const c of CHECKS) {
    let run = null;
    try { run = JSON.parse(ask(...checkCall(c)) || '[]')[0] ?? null; } catch { run = null; }
    if (!run) { unknown++; continue; }
    if (run.status === 'completed' && BAD.has(run.conclusion)) failed.push({ name: c.name, what: c.what, url: run.url, createdAt: run.createdAt, conclusion: run.conclusion });
  }
  return { failed, unknown };
}
