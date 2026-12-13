#!/usr/bin/env node
// answer.mjs — open the Screens tab on a what-changed run so Destin can answer Keep / Not this. One command.
//
//   node scripts/shoot/what-changed/answer.mjs [<run folder>] [--port 0]
//
// With no folder it takes the newest run in scratch/what-changed/. It prepares the run for the board when that has not
// been done (or is out of date), starts the board's local server and prints one link. Nothing opens by itself.
// WHY (Destin, 2026-12-13: answering must be simple for a non-developer): the installed work board cannot show a run, and
// the old way was two commands in the right order. This is the one command; the release skill hands the link over.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeServer } from '../../manage.mjs';
import { loadForBoard } from './decisions.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const WS = resolve(HERE, '..', '..', '..');

/** The newest run folder (one with a changes.json) under <root>/scratch/what-changed, or null. */
export function newestRun(root = WS) {
  const base = join(root, 'scratch', 'what-changed');
  if (!existsSync(base)) return null;
  const runs = readdirSync(base).map((n) => join(base, n)).filter((d) => existsSync(join(d, 'changes.json')));
  runs.sort((a, b) => statSync(join(b, 'changes.json')).mtimeMs - statSync(join(a, 'changes.json')).mtimeMs);
  return runs[0] ?? null;
}

/** Make <run>/board when it is missing or older than the run's comparison. Throws with the tool's own words on failure. */
export function prepareBoard(run) {
  const board = join(run, 'board', 'changes.json');
  if (existsSync(board) && statSync(board).mtimeMs >= statSync(join(run, 'changes.json')).mtimeMs) return false;
  const r = spawnSync('python3', [join(WS, 'pages', 'work-board', 'renderer', 'make_changes.py'), run], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`Could not prepare the board for this run:\n${(r.stderr || r.stdout || '').trim().split('\n').slice(-6).join('\n')}`);
  return true;
}

function main() {
  const argv = process.argv.slice(2);
  const pi = argv.indexOf('--port');
  const port = pi >= 0 ? Number(argv[pi + 1]) : 0;
  const given = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--port');
  const run = given ? resolve(given) : newestRun();
  if (!run || !existsSync(join(run, 'changes.json'))) { console.error('No what-changed run found. Make one first: node scripts/shoot/what-changed.mjs --since <last release tag> --after <candidate checkout>'); process.exit(2); }
  try { if (prepareBoard(run)) console.log('[answer] prepared the board for this run'); } catch (e) { console.error(String(e.message || e)); process.exit(2); }
  // WHY no git: this server only reads the run and writes <run>/decisions.json; it must not touch cards or master
  const srv = makeServer(WS, { useGit: false, tidy: false, changes: run });
  srv.listen(port, '127.0.0.1', () => {
    let line = '';
    try { const d = loadForBoard(run); line = d.total ? ` (${Object.keys(d.answers).length} of ${d.total} already answered)` : ''; } catch { /* first look: nothing yet */ }
    console.log(`[answer] run ${run}${line}\n[answer] Open this link, then press Keep or Not this on each change. Stop with Ctrl+C.\nhttp://127.0.0.1:${srv.address().port}/?answer=1`);
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();
