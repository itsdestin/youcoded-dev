#!/usr/bin/env node
// check-passes — remembers checks that PASSED, for every session on this computer, and logs each run.
//
// WHY (2026-12-19): the builder, the reviewer and the finish each re-ran the same ~800-screen
// check on the same code. A pass is now reused when everything the check depends on is identical.
//
// The key for screens is the CONTENTS of the built practice app, not the source: the browser opens
// the build, so nothing that matters can be left out by guessing which files matter. Two checkouts of
// one commit build byte-identical files (measured 2026-12-19), so sessions share passes.
// Only passes are ever stored. Anything unreadable, old or different means "run it again".
//
//   check-passes.mjs report [days]     how many heavy checks ran, were reused, waited (default 7)
//   check-passes.mjs has final <sha>   exit 0 when that commit passed `verify.sh --final`
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checksDir } from './heavy-line.mjs';

const KEEP_MS = 7 * 24 * 3_600_000;
const SCRIPTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Adds every file under `target` (a file or folder) to the hash, by relative name and contents. */
function addTree(hash, name, target, keep = () => true) {
  let st; try { st = fs.statSync(target); } catch { hash.update(`${name}\0absent\0`); return; }
  if (st.isDirectory()) { for (const f of fs.readdirSync(target).sort()) if (keep(f)) addTree(hash, `${name}/${f}`, path.join(target, f), keep); return; }
  hash.update(`${name}\0${createHash('sha256').update(fs.readFileSync(target)).digest('hex')}\0`);
}

function chromeVersion() {
  // A version that cannot be read must not match another unreadable one: make it unique, so nothing is reused.
  try { return execFileSync('google-chrome-stable', ['--version'], { encoding: 'utf8', timeout: 10_000, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return `unknown-${process.pid}-${Date.now()}`; }
}

/** Identifies one screen check (or, with `journeys`, one click-path check): same key = same inputs. */
export function screensKey({ dist, checkout, journeys = null, options = '', chrome = chromeVersion(), scripts = SCRIPTS }) {
  const h = createHash('sha256');
  h.update(`v1\0${chrome}\0node ${process.version}\0scale ${process.env.SHOOT_SCALE ?? ''}\0throttle ${process.env.SHOOT_CPU_THROTTLE ?? ''}\0options ${options}\0`);
  addTree(h, 'built-app', dist);
  // The checking tools themselves: a changed tool clears its old passes.
  addTree(h, 'shoot', path.join(scripts, 'shoot'), (f) => f !== 'tests' && f !== 'README.md' && f !== 'what-changed');
  addTree(h, 'cdp-helpers', path.join(scripts, 'ui-review', 'cdp-helpers.mjs'));
  // The Office screens draw through a small server made from these, which the built app does not contain.
  const desktop = path.join(checkout, 'desktop');
  for (const f of ['src/main/office', 'src/shared', 'scripts/office-workbench-server.mjs', 'office-pin.json']) addTree(h, f, path.join(desktop, f));
  // The downloaded add-on is the pinned one unless it says otherwise. WHY not simply hash it: a fresh workspace
  // fetches it DURING its first check, which would then look like the code changed and never be saved.
  const version = (f) => { try { return JSON.parse(fs.readFileSync(path.join(desktop, f), 'utf8')).version; } catch { return null; } };
  const addon = version('office-addon/manifest.json');
  if (addon && addon !== version('office-pin.json')) h.update(`office add-on ${addon}\0`);
  if (journeys) addTree(h, 'journeys', journeys);
  return h.digest('hex');
}

const passFile = (kind, key) => path.join(checksDir(), 'passes', `${kind}-${key}.json`);

/** The stored pass, or null. */
export function readPass(kind, key, { now = Date.now(), keepMs = KEEP_MS } = {}) {
  try {
    const p = JSON.parse(fs.readFileSync(passFile(kind, key), 'utf8'));
    return p.kind === kind && p.key === key && p.at <= now && now - p.at < keepMs ? p : null;
  } catch { return null; }
}

/** Stores a pass: complete or absent, never half-written. Clears out expired ones. */
export function writePass(kind, key, info = {}) {
  const file = passFile(kind, key); const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ ...info, kind, key, at: Date.now() }));
  fs.renameSync(tmp, file);
  for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); try { if (Date.now() - fs.statSync(p).mtimeMs > KEEP_MS) fs.rmSync(p, { force: true }); } catch { /* another session removed it */ } }
}

export const ago = (at, now = Date.now()) => { const m = Math.round((now - at) / 60_000); return m < 1 ? 'just now' : m < 90 ? `${m} min ago` : m < 2880 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };

/** One line per heavy check, for the before-and-after numbers. Never fails the check it describes. */
export function logRun(entry) {
  try { fs.mkdirSync(checksDir(), { recursive: true }); fs.appendFileSync(path.join(checksDir(), 'runs.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), load: Number(fs.readFileSync('/proc/loadavg', 'utf8').split(' ')[0]), ...entry })}\n`); } catch { /* benign: only the statistics lose a line */ }
}

export function summarizeRuns(lines, sinceMs) {
  const by = new Map();
  for (const l of lines) {
    let r; try { r = JSON.parse(l); } catch { continue; }
    if (Date.parse(r.at) < sinceMs) continue;
    const k = by.get(r.kind) ?? by.set(r.kind, { ran: 0, reused: 0, failed: 0, noResult: 0, ms: [], waited: [] }).get(r.kind);
    if (r.result === 'reused') { k.reused++; continue; }
    k.ran++; if (r.result === 'failed') k.failed++; if (r.result === 'no-result') k.noResult++;
    if (r.ms) k.ms.push(r.ms); k.waited.push(r.waitedMs ?? 0);
  }
  const mid = (v) => (v.length ? [...v].sort((a, b) => a - b)[v.length >> 1] : 0);
  return [...by].map(([kind, k]) => `${kind}: ran ${k.ran}, reused ${k.reused}, failed ${k.failed}, no result ${k.noResult}, typical run ${(mid(k.ms) / 1000).toFixed(0)} s, typical wait ${(mid(k.waited) / 1000).toFixed(0)} s`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === 'report') {
    const days = Number(a) || 7; let text = ''; try { text = fs.readFileSync(path.join(checksDir(), 'runs.jsonl'), 'utf8'); } catch { /* benign: nothing logged yet */ }
    console.log(summarizeRuns(text.split('\n'), Date.now() - days * 86_400_000).join('\n') || `no heavy checks logged in the last ${days} days`);
  } else if (cmd === 'has' && a && b) process.exit(readPass(a, b) ? 0 : 1);
  else if (cmd === 'record' && a === 'final' && b) writePass('final', b, { session: path.basename(process.cwd()) });
  else { console.error('usage: check-passes.mjs report [days] | has final <sha> | record final <sha>'); process.exit(2); }
}
