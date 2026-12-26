#!/usr/bin/env node
// merge-shards — joins the pieces of a split what-changed run (the nightly screens run, .github/workflows/screens-nightly.yml)
// into one run folder, compares it, and lists what the work board needs from it.
//
//   node scripts/shoot/what-changed/merge-shards.mjs merge <out> <shard run folder> [...]   join + compare -> <out>/changes.json
//   node scripts/shoot/what-changed/merge-shards.mjs pack-list <run>                         print the files worth keeping (one per line, relative to <run>)
//
// WHY it exists (Destin, 2026-12-13: the Screens tab should always show last release vs latest master, "not a 3-hour blocking
// thing at release time"): one GitHub machine cannot photograph all ~950 situations inside its 6-hour limit, so the run is cut
// into slices (`what-changed.mjs --shard i/N`, by a hash of the screen's name) that run on separate machines. Each slice makes a
// complete small run folder. The slices hold different screens, so joining them is moving folders together and adding up
// their lists, then ONE comparison over everything (the comparison is cheap: minutes, and needs no browser).
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { compareRun, summaryLine } from './compare.mjs';

const SIDES = ['before', 'after', 'before-2', 'after-2'];
const die = (m) => { console.error(`merge-shards: ${m}`); process.exit(2); };

/** Every file under a folder, as paths relative to it. */
function walk(dir, base = dir) {
  const out = [];
  for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) out.push(...walk(p, base)); else out.push(relative(base, p)); }
  return out;
}

export function merge(out, shards) {
  mkdirSync(out, { recursive: true });
  const metas = shards.map((s) => JSON.parse(readFileSync(join(s, 'run.json'), 'utf8')));
  // WHY a refusal: slices of different code or a different release would make a comparison of nothing in particular.
  for (const m of metas) if (m.before.commit !== metas[0].before.commit || m.after.commit !== metas[0].after.commit) die('the slices were taken from different code (before/after commits differ)');
  for (const side of SIDES) {
    const manifest = [];
    for (const shard of shards) {
      const dir = join(shard, side);
      if (!existsSync(dir)) continue;
      // move, not copy: a full run is several GB and the machine's disk is small
      for (const rel of walk(dir)) {
        if (rel === 'manifest.json') continue;
        const dest = join(out, side, rel);
        mkdirSync(dirname(dest), { recursive: true });
        renameSync(join(dir, rel), dest);
      }
      const mf = join(dir, 'manifest.json');
      if (existsSync(mf)) for (const r of JSON.parse(readFileSync(mf, 'utf8'))) {
        // WHY the path is rewritten: manifest entries name their picture by absolute path (inside the slice's own folder),
        // and the board's builder opens pictures by that path.
        manifest.push(r.file ? { ...r, file: join(out, side, ...r.name.split('/'), `${r.theme}.png`) } : r);
      }
    }
    if (manifest.length) { mkdirSync(join(out, side), { recursive: true }); writeFileSync(join(out, side, 'manifest.json'), JSON.stringify(manifest, null, 1)); }
  }
  writeFileSync(join(out, 'run.json'), JSON.stringify({ ...metas[0], shards: shards.length }, null, 1));
  const result = compareRun(out);
  console.log(summaryLine(result));
  return result;
}

/** What the board and the release check read from a run: its comparison, the built board, highlight masks, and today's picture of every screen that is not unchanged. */
export function packList(run) {
  const files = ['changes.json', 'run.json'].filter((f) => existsSync(join(run, f)));
  for (const d of ['board', 'diff']) if (existsSync(join(run, d))) files.push(...walk(join(run, d)).map((f) => join(d, f)));
  // WHY after pictures of changed/new screens: Keep / Not this answers are tied to a hash of those pictures (decisions.mjs fingerprint),
  // so the release check needs them. Unchanged pictures are the bulk of the run (about 70%) and nothing reads them.
  const changes = JSON.parse(readFileSync(join(run, 'changes.json'), 'utf8'));
  for (const s of changes.screens) if (s.status !== 'unchanged' && s.after && existsSync(join(run, s.after))) files.push(s.after);
  return files;
}

if (process.argv[1] && resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  const [cmd, a, ...rest] = process.argv.slice(2);
  if (cmd === 'merge' && a && rest.length) merge(resolve(a), rest.map((r) => resolve(r)));
  else if (cmd === 'pack-list' && a) console.log(packList(resolve(a)).join('\n'));
  else die('usage: merge <out> <shard run>… | pack-list <run>');
}
