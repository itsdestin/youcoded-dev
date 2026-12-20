#!/usr/bin/env node
// heavy-line — one heavy check at a time on this computer, first come, first served.
//
// WHY (2026-12-19): every session sized its checks as if it had the machine to itself. Up to 7
// ran at once, a 2-minute screen check took 10-28, and runs failed with hundreds of timeouts.
// Plan: docs/active/plans/2026-12-19-lighter-checks.md.
//
//   heavy-line.mjs run --label "full tests" -- <command…>   wait for a turn, then run the command
//   heavy-line.mjs status                                   who is running and who is waiting
//
// In code: const turn = await takeTurn({ label }); … turn.progress(); … turn.release();
//
// How it stays correct:
//  * A ticket file gives the ORDER; the slot (scripts/lib/lock.mjs) gives the EXCLUSION. A turn
//    needs both, so a mistake in the order can never put two heavy jobs on at once.
//  * A ticket whose process is gone is skipped. A slow but LIVING holder is never pushed aside:
//    that would start a second heavy job on an already overloaded computer.
//  * A holder stops itself when it makes no progress for 5 minutes or its session is gone.
//  * A child of a turn-holder shares that turn (YOUCODED_CHECKS_TURN), so a run never waits for itself.
// Exit code 75 everywhere means "no result" (overloaded, abandoned): neither a pass nor a failure.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { acquireLock, pidState, processStartTime, removeIfStillAbandoned, tryAcquireLock } from './lock.mjs';

export const NO_RESULT = 75;
export const checksDir = () => process.env.YOUCODED_CHECKS_DIR || path.join(os.homedir(), '.cache', 'youcoded-checks');
const lineDir = () => path.join(checksDir(), 'line');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mins = (ms) => (ms < 90_000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60_000)} min`);

/** Is the process that wrote this record still the same living process? */
export function recordAlive({ pid, startTime } = {}) {
  if (!Number.isInteger(pid) || pidState(pid) === false) return false;
  const now = processStartTime(pid);
  return !(startTime && now && now !== startTime);
}

/** Live tickets, oldest first. Dead ones are removed on the way. */
export function tickets(dir = lineDir()) {
  let names; try { names = fs.readdirSync(dir).filter((f) => /^\d{9}\.json$/.test(f)).sort(); } catch { return []; }
  const out = [];
  for (const name of names) {
    const file = path.join(dir, name);
    let t; try { t = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; } // released while we looked
    if (recordAlive(t)) out.push({ ...t, file, number: Number(name.slice(0, 9)) });
    else fs.rmSync(file, { force: true });
  }
  return out;
}

// The assistant that started this, found by walking up the process tree. WHY not the direct parent:
// a background command's shell may end normally while its check is still wanted.
const SESSION_NAMES = new Set(['claude', 'youcoded', 'electron', 'codex']);
export function findSession(pid = process.ppid) {
  for (let i = 0; i < 30 && pid > 1; i++) {
    let stat; try { stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8'); } catch { return null; }
    const name = stat.slice(stat.indexOf('(') + 1, stat.lastIndexOf(')'));
    if (SESSION_NAMES.has(name)) return { pid, startTime: processStartTime(pid) };
    pid = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1]);
  }
  return null;
}

/**
 * Waits for this job's turn. `onAbandon(reason)` runs when the job must stop itself.
 * Returns { waitedMs, progress(), release(), env } — pass `env` to child processes.
 */
export async function takeTurn({ label, session = path.basename(process.cwd()), log = (m) => console.error(`[line] ${m}`), onAbandon = () => process.exit(NO_RESULT),
  owner = findSession(), pollMs = 1000, sayEveryMs = 60_000, stallMs = 5 * 60_000, watchMs = 5000 } = {}) {
  const none = (extra) => ({ waitedMs: 0, progress() {}, release() {}, env: {}, ...extra });
  if (process.env.YOUCODED_CHECKS_LINE === 'off') { log('the line is switched off (YOUCODED_CHECKS_LINE=off): not waiting'); return none({ off: true }); }
  const dir = lineDir(); fs.mkdirSync(dir, { recursive: true });
  const held = process.env.YOUCODED_CHECKS_TURN;
  if (held && tickets(dir).some((t) => String(t.number) === held && t.running)) return none({ shared: true });

  // The number is handed out under a lock: two jobs arriving together must not both read "next is 7".
  const desk = await acquireLock(path.join(dir, 'number'), { timeoutMs: 30_000, pollMs: 50 });
  if (!desk.acquired) throw new Error(`could not join the line: ${dir}/number is held by pid ${desk.owner?.pid ?? '?'}`);
  let file, number;
  const mine = { pid: process.pid, startTime: processStartTime(process.pid), label, session, at: Date.now(), running: false };
  const save = () => { const tmp = `${file}.tmp`; fs.writeFileSync(tmp, JSON.stringify(mine)); fs.renameSync(tmp, file); };
  try {
    number = Math.max(0, ...fs.readdirSync(dir).map((f) => Number(/^(\d{9})\.json$/.exec(f)?.[1] ?? 0))) + 1;
    file = path.join(dir, `${String(number).padStart(9, '0')}.json`);
    save();
  } finally { desk.release(); }

  let slot = null, released = false, abandoned = false, lastProgress = Date.now();
  const release = () => { if (released) return; released = true; clearInterval(watch); fs.rmSync(file, { force: true }); slot?.release(); };
  // The turn is given up only once onAbandon is done, so the next job never starts beside a dying one.
  const abandon = async (why) => { if (released || abandoned) return; abandoned = true; log(`stopping "${label}": ${why}`); try { await onAbandon(why); } finally { release(); } };
  const watch = setInterval(() => {
    if (owner && !recordAlive(owner)) abandon('the session that started it is gone');
    else if (slot && Date.now() - lastProgress > stallMs) abandon(`no progress for ${mins(stallMs)}`);
  }, watchMs);

  const t0 = Date.now(); let saidAt = 0, noOwnerSince = 0;
  while (!released && !abandoned) {
    const ahead = tickets(dir).filter((t) => t.number < number);
    if (!ahead.length) {
      // maxAge Infinity: only a DEAD holder is replaced, however long a living one takes.
      const slotPath = path.join(dir, 'slot');
      const got = tryAcquireLock(slotPath, { maxAgeMs: Infinity });
      if (got.acquired) { slot = got; break; }
      // A holder that died between making the slot and signing it left no name to check.
      if (got.owner) noOwnerSince = 0;
      else if (!noOwnerSince) noOwnerSince = Date.now();
      else if (Date.now() - noOwnerSince > 30_000) { try { removeIfStillAbandoned(slotPath, fs.statSync(slotPath).ino, null); } catch { /* gone */ } noOwnerSince = 0; }
    }
    if (Date.now() - saidAt >= sayEveryMs) {
      saidAt = Date.now();
      const who = ahead.length ? ahead.map((t) => `${t.session}: ${t.label}${t.running ? `, running ${mins(Date.now() - t.startedAt)}` : ''}`).join('; ') : 'the last one is finishing';
      log(`"${label}" is waiting its turn (${mins(Date.now() - t0)} so far). Ahead: ${who}`);
    }
    await sleep(pollMs);
  }
  if (released || abandoned) { slot?.release(); return none({ abandoned: true }); }
  mine.running = true; mine.startedAt = Date.now(); lastProgress = Date.now(); save();
  const waitedMs = Date.now() - t0;
  if (saidAt && waitedMs > 2000) log(`"${label}" starts now, after waiting ${mins(waitedMs)}`);
  return { waitedMs, progress() { lastProgress = Date.now(); }, release, env: { YOUCODED_CHECKS_TURN: String(number) } };
}

export async function runCommand(label, argv, limits = {}) {
  let child = null, closed = Promise.resolve();
  // The command gets its own process group, so stopping it stops everything it started.
  const stop = (signal) => { if (child?.pid) try { process.kill(-child.pid, signal); } catch { /* gone */ } };
  // Ask it to stop, insist after 3 s, and return only when it is really gone.
  const end = async () => { stop('SIGTERM'); const t = setTimeout(() => stop('SIGKILL'), 3000); await closed; clearTimeout(t); };
  const turn = await takeTurn({ ...limits, label, onAbandon: async () => { process.exitCode = NO_RESULT; await end(); } }); // code first: a stopped command may still end with 0
  if (turn.abandoned) return;
  child = spawn(argv[0], argv.slice(1), { detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...turn.env } });
  // WHY not simply 'close': that waits for everyone holding the output open, so one stray background helper in a
  // group of its own would keep the whole line waiting (second review, 2026-12-20). Once the command itself has
  // ended, anything left in its group is stopped and late output gets 2 s.
  closed = new Promise((r) => {
    child.on('close', (code, signal) => r({ code, signal })); child.on('error', () => r({ code: 127 }));
    child.on('exit', (code, signal) => { stop('SIGKILL'); setTimeout(() => r({ code, signal }), 2000); });
  });
  let stopping = false;
  for (const name of ['stdout', 'stderr']) child[name].on('data', (d) => { turn.progress(); process[name].write(d); });
  for (const [sig, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(sig, async () => { if (stopping) return; stopping = true; await end(); turn.release(); process.exit(code); });
  child.on('error', (e) => { turn.release(); console.error(`heavy-line: ${e.message}`); process.exit(127); });
  const { code, signal } = await closed;
  if (stopping) return;
  turn.release(); process.exit(process.exitCode ?? (signal ? NO_RESULT : code));
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const cut = args.indexOf('--');
  if (args[0] === 'run' && cut > 0 && args[cut + 1]) {
    const l = args.indexOf('--label');
    await runCommand(l > 0 && l < cut ? args[l + 1] : args[cut + 1], args.slice(cut + 1));
  } else if (args[0] === 'status') {
    const all = tickets();
    if (!all.length) console.log('nobody is in line');
    for (const t of all) console.log(`${t.running ? `running ${mins(Date.now() - t.startedAt)}` : `waiting ${mins(Date.now() - t.at)}`}  ${t.session}: ${t.label} (pid ${t.pid})`);
  } else { console.error('usage: heavy-line.mjs run --label <text> -- <command…> | status'); process.exit(2); }
}
