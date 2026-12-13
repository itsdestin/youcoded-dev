#!/usr/bin/env node
// release-check.mjs — may this release go out, as far as Destin's look at the screens goes?
//
//   node scripts/shoot/what-changed/release-check.mjs <run folder> [--candidate <commit>]
//
// Exits 0 only when: the run was made for this candidate (when --candidate is given), every picture was taken, every
// changed or new screen has a Keep for its current picture, and nothing is marked Not this. Otherwise exits 1 and says
// in plain words what is left. Exit 2: the run folder cannot be read.
// WHY (Destin, 2026-11-02, 2026-11-12, 2026-12-13): "the release waits until every one is answered". The release skill
// (youcoded-admin, step 6 "Real-app gate") runs this. Only Destin's written override (release-overrides.md) lets a
// failure through; this script never does.
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { evaluate } from './decisions.mjs';

export function main(argv, out = console) {
  const run = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--candidate');
  const ci = argv.indexOf('--candidate');
  if (!run || (ci >= 0 && !argv[ci + 1])) { out.error('Usage: node scripts/shoot/what-changed/release-check.mjs <run folder> [--candidate <commit>]'); return 2; }
  let r;
  try { r = evaluate(resolve(run), { candidate: ci >= 0 ? argv[ci + 1] : undefined }); } catch (e) { out.error(String(e.message || e)); return 2; }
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
