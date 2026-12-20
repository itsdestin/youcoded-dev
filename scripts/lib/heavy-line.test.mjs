// The line's promises: never two heavy jobs at once, in order, and nothing dead can block it.
// Run: node --test scripts/lib/heavy-line.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { takeTurn, tickets } from './heavy-line.mjs';

const CLI = fileURLToPath(new URL('./heavy-line.mjs', import.meta.url));
const skip = process.platform === 'win32';
const until = async (f, ms = 15_000) => { for (const t = Date.now(); Date.now() - t < ms;) { const v = f(); if (v) return v; await new Promise((r) => setTimeout(r, 30)); } throw new Error('timed out waiting'); };
async function inDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'heavy-line-')); const old = { ...process.env };
  process.env.YOUCODED_CHECKS_DIR = dir; delete process.env.YOUCODED_CHECKS_TURN; delete process.env.YOUCODED_CHECKS_LINE;
  try { await fn(dir); } finally { process.env.YOUCODED_CHECKS_DIR = old.YOUCODED_CHECKS_DIR ?? ''; rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); }
}
const job = (label, script) => { const p = spawn(process.execPath, [CLI, 'run', '--label', label, '--', 'bash', '-c', script], { env: { ...process.env } }); p.out = ''; p.stdout.on('data', (d) => { p.out += d; }); p.stderr.on('data', (d) => { p.out += d; }); p.done = new Promise((r) => p.on('close', (code, sig) => r(code ?? sig))); return p; };

test('five jobs arriving together never overlap, and each runs once', { skip }, () => inDir(async (dir) => {
  const log = join(dir, 'log');
  const all = Array.from({ length: 5 }, (_, i) => job(`j${i}`, `echo start >> ${log}; sleep 0.2; echo end >> ${log}`));
  assert.deepEqual(await Promise.all(all.map((p) => p.done)), [0, 0, 0, 0, 0]);
  assert.equal(readFileSync(log, 'utf8'), 'start\nend\n'.repeat(5));
  assert.deepEqual(tickets(join(dir, 'line')), []);
}));

test('a job waits behind the earlier one, says who is ahead, and starts when that one is KILLED', { skip }, () => inDir(async (dir) => {
  const first = job('slow one', `echo $$ > ${dir}/pid; exec sleep 60`);
  await until(() => existsSync(join(dir, 'pid')));
  const second = job('second', 'echo ran');
  await until(() => /waiting its turn.*slow one/.test(second.out));
  first.kill('SIGKILL');
  assert.equal(await second.done, 0);
  assert.match(second.out, /^ran$/m);
  try { process.kill(Number(readFileSync(join(dir, 'pid'), 'utf8'))); } catch { /* benign: already gone */ }
}));

test('stopping the holder politely also stops the command it started', { skip }, () => inDir(async (dir) => {
  const p = job('x', `echo $$ > ${dir}/pid; exec sleep 60`);
  const pid = Number(await until(() => existsSync(join(dir, 'pid')) && readFileSync(join(dir, 'pid'), 'utf8').trim()));
  p.kill('SIGTERM'); assert.equal(await p.done, 143);
  await until(() => { try { process.kill(pid, 0); return false; } catch { return true; } });
}));

test('the next job starts only when a slow-to-stop one is really gone', { skip }, () => inDir(async (dir) => {
  const p = job('stubborn', `trap 'sleep 1; echo gone >> ${dir}/log; exit' TERM; echo $$ > ${dir}/pid; while :; do sleep 0.05; done`);
  await until(() => existsSync(join(dir, 'pid')));
  const next = job('next', `echo next >> ${dir}/log`);
  await until(() => /waiting its turn/.test(next.out));
  p.kill('SIGTERM'); assert.equal(await p.done, 143); assert.equal(await next.done, 0);
  assert.equal(readFileSync(join(dir, 'log'), 'utf8'), 'gone\nnext\n');
}));

test('a stray helper left behind does not hold the line, whether the job is stopped or ends by itself', { skip }, () => inDir(async (dir) => {
  const t0 = Date.now();
  const p = job('leaves one', `setsid sleep 40 & echo $$ > ${dir}/pid; sleep 40`);
  await until(() => existsSync(join(dir, 'pid'))); p.kill('SIGTERM'); await new Promise((r) => p.on('exit', r));
  const q = job('ends by itself', 'setsid sleep 40 & echo fine'); assert.equal(await new Promise((r) => q.on('exit', r)), 0);
  assert.deepEqual(tickets(join(dir, 'line')), []);
  assert.ok(Date.now() - t0 < 20_000, 'did not wait for the helpers');
}));

test('the command\'s own exit code comes back', { skip }, () => inDir(async () => { assert.equal(await job('f', 'exit 7').done, 7); }));

test('a child of the holder shares its turn instead of waiting for itself', { skip }, () => inDir(async () => {
  const p = job('outer', `"${process.execPath}" "${CLI}" run --label inner -- echo nested`);
  assert.equal(await p.done, 0); assert.match(p.out, /nested/);
}));

test('a stale turn number from a finished job does not let anyone skip the line', { skip }, () => inDir(async () => {
  process.env.YOUCODED_CHECKS_TURN = '41';
  try { const t = await takeTurn({ label: 'x', owner: null, log() {} }); assert.equal(t.shared, undefined); t.release(); } finally { delete process.env.YOUCODED_CHECKS_TURN; }
}));

test('a stuck command that ends politely when stopped is NO RESULT, never a pass', { skip }, () => inDir(async () => {
  const p = spawn(process.execPath, ['--input-type=module', '-e', `const { runCommand } = await import(${JSON.stringify(new URL('./heavy-line.mjs', import.meta.url).href)}); await runCommand('x', ['bash', '-c', 'trap "exit 0" TERM; while :; do sleep 0.05; done'], { stallMs: 300, watchMs: 50 });`], { stdio: 'ignore' });
  assert.equal(await new Promise((r) => p.on('close', r)), 75);
}));

test('a holder with no progress stops itself; one that reports progress does not', { skip }, () => inDir(async () => {
  let why = null;
  const t = await takeTurn({ label: 'x', owner: null, log() {}, stallMs: 400, watchMs: 50, onAbandon: (w) => { why = w; } });
  for (let i = 0; i < 8; i++) { await new Promise((r) => setTimeout(r, 100)); t.progress(); }
  assert.equal(why, null);
  await until(() => why); assert.match(why, /no progress/);
}));

test('a job whose session is gone stops itself', { skip }, () => inDir(async () => {
  const gone = spawnSync('bash', ['-c', 'echo $$'], { encoding: 'utf8' }).stdout.trim();
  let why = null;
  await takeTurn({ label: 'x', owner: { pid: Number(gone), startTime: '1' }, log() {}, watchMs: 20, onAbandon: (w) => { why = w; } });
  await until(() => why); assert.match(why, /session/);
}));

test('a slot whose owner died before signing it is cleared, not waited on forever', { skip }, () => inDir(async (dir) => {
  mkdirSync(join(dir, 'line', 'slot'), { recursive: true });
  writeFileSync(join(dir, 'line', 'slot', 'owner.json'), JSON.stringify({ pid: 999999999, host: (await import('node:os')).hostname(), acquiredAt: new Date().toISOString() }));
  const t = await takeTurn({ label: 'x', owner: null, log() {} }); t.release();
}));
