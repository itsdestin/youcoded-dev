#!/usr/bin/env node
// release-check.mjs — may this release go out, as far as Destin's look at the screens goes?
//
//   node scripts/shoot/what-changed/release-check.mjs <run folder> [--candidate <commit>] [--skip "<his reason>"]
//
// --skip records that Destin chose to skip the screen check for this release, with his reason, and passes (exit 0). Later
// runs of this check on the same run pass the same way and say so. The reason is his, never the assistant's.
//
// Exits 0 only when: the run was made for this candidate (when --candidate is given), every picture was taken, every
// changed or new screen has a Keep for its current picture, and nothing is marked Not this. Otherwise exits 1 and says
// in plain words what is left. Exit 2: the run folder cannot be read.
// WHY (Destin, 2026-11-02, 2026-11-12, 2026-12-13): "the release waits until every one is answered". The release skill
// (youcoded-admin, step 6 "Real-app gate") runs this. Only Destin's written override (release-overrides.md) lets a
// failure through; this script never does.
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { evaluate, readSkip, recordSkip } from './decisions.mjs';

export function main(argv, out = console) {
  const valued = ['--candidate', '--skip'];
  const run = argv.find((a, i) => !a.startsWith('--') && !valued.includes(argv[i - 1]));
  const ci = argv.indexOf('--candidate'), si = argv.indexOf('--skip');
  const usage = 'Usage: node scripts/shoot/what-changed/release-check.mjs <run folder> [--candidate <commit>] [--skip "<his reason>"]';
  if (!run || (ci >= 0 && !argv[ci + 1])) { out.error(usage); return 2; }
  const candidate = ci >= 0 ? argv[ci + 1] : undefined;
  if (si >= 0) {
    try {
      const s = recordSkip(resolve(run), { reason: argv[si + 1], candidate });
      out.log(`Screen check SKIPPED by Destin's choice for this release. His reason: ${s.reason}`);
      return 0;
    } catch (e) { out.error(String(e.message || e)); return 2; }
  }
  // WHY before the picture check: a skip he chose is the answer for this release; nothing else is asked of the run
  const skip = readSkip(resolve(run), { candidate });
  if (skip) { out.log(`Screen check SKIPPED by Destin's choice (${skip.skippedAt.slice(0, 10)}). His reason: ${skip.reason}`); return 0; }
  let r;
  try { r = evaluate(resolve(run), { candidate }); } catch (e) { out.error(String(e.message || e)); return 2; }
  const c = r.counts;
  out.log(`Screens check: ${c.answered} of ${c.asked} answered, ${c.notThis} marked Not this, ${c.failed} not photographed.`
    + (c.tooSmall ? ` ${c.tooSmall} screen${c.tooSmall === 1 ? '' : 's'} differ only in ways too small to see (not asked).` : '')
    + (c.noPicture ? ` ${c.noPicture} have no picture from the last release (not checked).` : ''));
  if (r.ok) { out.log('OK: every changed screen was answered Keep.'); return 0; }
  for (const p of r.problems) out.log(`BLOCKED: ${p.text}`);
  out.log('The release waits. Only Destin\'s written override (skills/release/data/release-overrides.md) lets this through.');
  return 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) process.exit(main(process.argv.slice(2)));
