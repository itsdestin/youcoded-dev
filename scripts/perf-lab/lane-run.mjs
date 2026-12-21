#!/usr/bin/env node
// scripts/perf-lab/lane-run.mjs — the DESKTOP-SIDE half of the realistic performance lane (remote.mjs drives it over SSH).
//
// Runs four scenarios (type, menus, switch, idle) against TWO builds of the app, alternating baseline/candidate, each leg a
// fresh launch of one build on a generated chat history, 16 Claude Code chats (the fake `claude`), and the heavy glass +
// particle theme. Spec: docs/archive/specs/2026-11-28-remote-realistic-perf-lane.md (realistic perf lane).
//
//   node lane-run.mjs --out <dir> --display :0 --baseline <checkout> --candidate <checkout>
//        [--scenarios type,menus,switch,idle] [--repeats 3] [--idle-minutes 10] [--sessions 16] [--streaming 4]
//        [--history-projects 136 --history-sessions 2220 --history-mb 1470] [--theme-source <dir>] [--cdp-port 9593]
//        [--baseline-look heavy|noparticles|noblur|reduced] [--candidate-look ...]   (one build vs itself, one theme part off)
//        [--profile]   (save a page CPU profile per leg under <out>/profiles; sampling costs time, so compare only profiled runs)
//        [--allow-software-gl]   (smoke only: accepts a software renderer; the leg is marked "smoke", never "ok")
//        [--hardware gpu|light] [--cpus 4] [--cpu-budget 160]   (light = no graphics chip, a few slowed-down cores; see HARDWARE)
//        [--theme devils-garden]   (any registry theme slug in --theme-source; every look keeps its effects settings)
//
// SAFETY (same model as real-scale-startup.mjs / launch.mjs, which this reuses):
// - Every leg runs with its own HOME, its own userData (<home>/.config/youcoded) and its own ports; the history is generated
//   (history-gen.mjs), never copied from anyone. Nothing here reads or writes ~/.youcoded, ~/.claude or ~/.config/youcoded.
// - launchApp refuses a fixture home that is the real home and only ever signals processes matching this run's own paths.
// - It REFUSES to start if any YouCoded process that is not one of this run's own is running (the installed app uses the same
//   screen and the same process name). It never signals such a process.
// - No network of its own: analytics off, no sync configured, remote-access server off, automatic update install off, the
//   only "model" is fake-claude.cjs. (The app may still make its own read-only update/registry checks; see the README.)
import { execFileSync } from 'node:child_process';
import { appendFile } from 'node:fs/promises';
import { existsSync, mkdirSync, readdirSync, readFileSync, readlinkSync, rmSync, writeFileSync, renameSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFixture } from './fixture.mjs';
import { launchApp } from './launch.mjs';
import { connect } from './cdp.mjs';
import { waitForSessionReady } from './scenario-workload.mjs';
import { readRendererInfo } from './gpu.mjs';
import { installTheme, parseCell } from './gpu-cost.mjs';
import { cpuSnapshot, cpuPercent, procType, threadSnapshot, threadPercent } from './procs.mjs';
import { eventRecorder } from './realism-page.mjs';
import { analyseRun } from './realism.mjs';
import { humanAimMs, humanGapMs, humanHoldMs, humanPlan, rng } from './realism-stats.mjs';
import { installIpcStallProbe, readIpcStallProbe } from './probe-ipc.mjs';
import { filesFor, readLines } from './hitch-report.mjs';
import { realisticTurn } from './content.mjs';
import { generateHistory, pickLaneSessions, writeFixtureSettings, DEFAULTS as HISTORY_DEFAULTS } from './history-gen.mjs';
import { lanePage } from './lane-page.mjs';
import { legMetrics, summariseFrames } from './lane-measure.mjs';
import { compareLegs, render } from './lane-report.mjs';
import { collectStartup } from './metrics-startup.mjs';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.error('[lane]', ...a);
// `launch` is last so a default run keeps its old order; every leg records its launch anyway (runLeg), the scenario only reports it.
export const ALL_SCENARIOS = Object.freeze(['type', 'menus', 'switch', 'idle', 'launch']);

// The owner's glass + particle look, exactly as realism.mjs writes it for `--theme heavy` (settings only, no conversation data).
// Copied rather than imported because realism.mjs holds it inline inside runBoot; keep the two in step.
export const HEAVY_APPEARANCE = Object.freeze({
  theme: 'devils-garden', hideCodeAndConfigs: false, showDeletedArtifacts: false, contextDisplay: 'percent', reducedEffects: false, showTimestamps: true,
  lookOverrides: { chromeStyle: 'floating', glass: 'custom', bubbleStyle: 'default', roundness: 0.5, glassCustom: { 'panels-blur': 16, 'panels-opacity': 0.68, 'bubble-blur': 10, 'bubble-opacity': 0.68, 'terminal-opacity': 0.6, 'terminal-blur': 8, 'terminal-brightness': 0.86 } },
  pagesSeeThrough: true,
});

/**
 * Named looks a side can run with, so ONE build can be compared against itself with a single theme part switched off.
 * WHY (2026-11-29): typing cost ~85% of a core on both builds, and the theme is the suspect; switching off one part per run
 * (particles, blur) and measuring the drop names the part to fix, instead of guessing. `heavy` is the owner's look.
 */
export const LOOKS = Object.freeze({
  heavy: HEAVY_APPEARANCE,
  noparticles: { ...HEAVY_APPEARANCE, lookOverrides: { ...HEAVY_APPEARANCE.lookOverrides, particles: 'none' } },
  noblur: { ...HEAVY_APPEARANCE, lookOverrides: { ...HEAVY_APPEARANCE.lookOverrides, glassCustom: { ...HEAVY_APPEARANCE.lookOverrides.glassCustom, 'panels-blur': 0, 'bubble-blur': 0, 'terminal-blur': 0 } } },
  reduced: { ...HEAVY_APPEARANCE, reducedEffects: true },
});

/** One look's settings with the run's theme in it. The looks only switch effects; which theme they apply to is --theme. Pure. */
export const lookFor = (name, theme = 'devils-garden') => ({ ...LOOKS[name], theme });

/**
 * What machine the app is made to run on.
 * WHY `light` (2026-12-12, card #351, owner: "i should be able to run youcoded on my raspberry pi without issues"): the
 * owner's laptop fell back to drawing on the processor after graphics-chip resets, and the app became unusable while every
 * other app stayed fast. `--disable-gpu` makes Chromium draw everything on the processor (software compositing), as on a
 * machine with no usable graphics; the core limit approximates a Raspberry Pi 5 on the desktop PC (Ryzen 7 5700X3D):
 * 4 cores, total 160% of one fast core (a Pi 5 core is roughly 40% of a desktop core in single-thread benchmarks).
 */
export const HARDWARE = Object.freeze({
  gpu: { args: [], cpus: null, budgetPct: null },
  light: { args: ['--disable-gpu'], cpus: 4, budgetPct: 160 },
});

/**
 * Light lane: is the app REALLY drawing on the processor? The mirror of gpuVerdict: a light leg that still composited on a
 * graphics chip would understate the cost it exists to measure. Pure.
 */
export function softwareVerdict(r) {
  if (!r) return { ok: false, reason: 'renderer record missing' };
  const comp = r.featureStatus?.gpu_compositing;
  if (!comp) return { ok: false, reason: 'compositing status unknown' };
  if (String(comp).startsWith('enabled')) return { ok: false, reason: `still compositing on the graphics chip (${comp})` };
  return { ok: true, reason: null };
}

export function parseOptions(argv) {
  const o = { out: null, display: ':0', baseline: null, candidate: null, scenarios: [...ALL_SCENARIOS], repeats: 3, idleMinutes: 10, sessions: 16, streaming: 4, historyProjects: HISTORY_DEFAULTS.projects, historySessions: HISTORY_DEFAULTS.sessions, historyMB: HISTORY_DEFAULTS.targetMB, themeSource: null, cdpPort: 9593, allowSoftwareGL: false, keep: false, baselineLabel: 'baseline', candidateLabel: 'candidate', machine: null, baselineLook: 'heavy', candidateLook: 'heavy', profile: false, hardware: 'gpu', cpus: null, cpuBudget: null, theme: 'devils-garden' };
  const names = { '--hardware': 'hardware', '--cpus': 'cpus', '--cpu-budget': 'cpuBudget', '--theme': 'theme', '--out': 'out', '--display': 'display', '--baseline': 'baseline', '--candidate': 'candidate', '--scenarios': 'scenarios', '--repeats': 'repeats', '--idle-minutes': 'idleMinutes', '--sessions': 'sessions', '--streaming': 'streaming', '--history-projects': 'historyProjects', '--history-sessions': 'historySessions', '--history-mb': 'historyMB', '--theme-source': 'themeSource', '--cdp-port': 'cdpPort', '--baseline-label': 'baselineLabel', '--candidate-label': 'candidateLabel', '--machine': 'machine', '--baseline-look': 'baselineLook', '--candidate-look': 'candidateLook' };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--allow-software-gl') { o.allowSoftwareGL = true; continue; }
    if (k === '--keep') { o.keep = true; continue; }
    if (k === '--profile') { o.profile = true; continue; }
    const key = names[k];
    if (!key || argv[i + 1] === undefined) throw new Error(`lane-run: unknown or incomplete option ${k}`);
    o[key] = argv[++i];
  }
  for (const k of ['repeats', 'idleMinutes', 'sessions', 'streaming', 'historyProjects', 'historySessions', 'historyMB', 'cdpPort']) {
    o[k] = Number(o[k]);
    if (!(o[k] > 0)) throw new Error(`lane-run: --${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)} must be a positive number`);
  }
  if (!HARDWARE[o.hardware]) throw new Error(`lane-run: unknown --hardware "${o.hardware}" (want ${Object.keys(HARDWARE).join(', ')})`);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(o.theme)) throw new Error(`lane-run: --theme must be a theme slug (lowercase letters, digits, dashes), got "${o.theme}"`);
  // The core limit belongs to the light lane only: a fast-machine run that silently starved its app would read as a regression.
  if ((o.cpus !== null || o.cpuBudget !== null) && o.hardware !== 'light') throw new Error('lane-run: --cpus/--cpu-budget need --hardware light');
  if (o.hardware === 'light') {
    o.cpus = o.cpus === null ? HARDWARE.light.cpus : Number(o.cpus);
    o.cpuBudget = o.cpuBudget === null ? HARDWARE.light.budgetPct : Number(o.cpuBudget);
    if (!(Number.isInteger(o.cpus) && o.cpus >= 1)) throw new Error('lane-run: --cpus must be a whole number of 1 or more');
    if (!(o.cpuBudget >= 10 && o.cpuBudget <= o.cpus * 100)) throw new Error(`lane-run: --cpu-budget must be 10-${o.cpus * 100} (cores x 100)`);
  }
  if (typeof o.scenarios === 'string') o.scenarios = o.scenarios === 'all' ? [...ALL_SCENARIOS] : o.scenarios.split(',').filter(Boolean);
  for (const s of o.scenarios) if (!ALL_SCENARIOS.includes(s)) throw new Error(`lane-run: unknown scenario "${s}" (want ${ALL_SCENARIOS.join(', ')})`);
  for (const k of ['baselineLook', 'candidateLook']) if (!LOOKS[o[k]]) throw new Error(`lane-run: unknown look "${o[k]}" (want ${Object.keys(LOOKS).join(', ')})`);
  if (!o.out || !o.baseline || !o.candidate) throw new Error('lane-run: --out, --baseline and --candidate are required');
  if (o.streaming > o.sessions) throw new Error('lane-run: --streaming cannot exceed --sessions');
  if (o.sessions < 2) throw new Error('lane-run: need at least 2 sessions');
  return o;
}

/** The legs, in the order they run: for each repeat and scenario, baseline THEN candidate, so drift never favours one side. */
export function legSchedule({ scenarios, repeats }) {
  const legs = [];
  for (let repeat = 1; repeat <= repeats; repeat++) for (const scenario of scenarios) for (const side of ['baseline', 'candidate']) legs.push({ scenario, side, repeat });
  return legs;
}

/**
 * YouCoded processes that are NOT this run's own. `ownRoot` is this run's folder; a process whose executable lives under it is ours.
 * Reads /proc (injectable for tests). Returns [{pid, exe}]. Never signals anything.
 */
export function foreignYouCodedProcesses(ownRoot, { procDir = '/proc', readdir = readdirSync, readFile = (p) => readFileSync(p, 'utf8'), readlink = readlinkSync } = {}) {
  const found = [];
  for (const name of readdir(procDir)) {
    if (!/^\d+$/.test(name)) continue;
    let comm = '', exe = '';
    try { comm = readFile(join(procDir, name, 'comm')).trim(); } catch { continue; }
    if (comm !== 'youcoded') continue;
    try { exe = readlink(join(procDir, name, 'exe')); } catch { exe = '(unreadable)'; }
    if (exe.startsWith(resolve(ownRoot) + sep)) continue;
    found.push({ pid: Number(name), exe });
  }
  return found;
}

// ── a person at the keyboard: seeded gaps, real key events ───────────────────

const KEY_CODES = { ' ': ['Space', 32], '.': ['Period', 190], ',': ['Comma', 188], '?': ['Slash', 191], "'": ['Quote', 222] };
const keyEvent = (cdp, type, ch) => {
  const [code, vk] = KEY_CODES[ch] ?? [`Key${ch.toUpperCase()}`, ch.toUpperCase().charCodeAt(0)];
  return cdp.send('Input.dispatchKeyEvent', { type, key: ch, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, ...(type === 'keyDown' ? { text: ch } : {}) });
};
const mouse = (cdp, type, x, y) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1 });
const press = async (cdp, box, r) => { await mouse(cdp, 'mouseMoved', box.x, box.y); await sleep(humanAimMs(r)); await mouse(cdp, 'mousePressed', box.x, box.y); await sleep(humanHoldMs(r)); await mouse(cdp, 'mouseReleased', box.x, box.y); };
const escape = (cdp) => cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 }).then(() => cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 }));

export const TYPING_TEXT = 'the quick brown fox keeps typing while other chats are busy answering, and a person does not slow down for them. ';

/** Seeded key gaps: log-normal around 140 ms (a steady typist), with an occasional longer think. Pure. */
export function typingGaps(count, seed = 'lane-typing') {
  const r = rng(seed);
  return Array.from({ length: count }, () => (r() < 0.06 ? Math.round(400 + r() * 700) : Math.round(Math.min(320, Math.max(70, 140 * Math.exp(0.35 * (r() + r() + r() - 1.5)))))));
}

// ── streaming chats: append realistic turns into some chats' transcript files ──

function startStreamers(fixture, picks, seed) {
  let stopped = false;
  const done = picks.map(async (p, k) => {
    const r = rng(`${seed}:stream:${k}`);
    let parent = null;
    for (let turn = 0; !stopped; turn++) {
      const t = realisticTurn({ index: 1_000_000 + turn, seed: `${seed}:stream:${p.id}`, cwd: p.cwd, sessionId: p.id, parentUuid: parent, startedAt: Date.now() });
      parent = t.lastUuid;
      for (const line of t.lines) {
        if (stopped) return;
        await appendFile(p.path, `${line}\n`);
        await sleep(Math.round(250 + r() * 450));
      }
      await sleep(Math.round(300 + r() * 900));
    }
  });
  return { async stop() { stopped = true; await Promise.allSettled(done); } };
}

// ── measuring window: recorder + IPC probe + trace + CPU ─────────────────────

async function startTrace(app) {
  const v = await (await fetch(`http://127.0.0.1:${app.cdpPort}/json/version`, { signal: AbortSignal.timeout(3000) })).json();
  const browser = await connect(v.webSocketDebuggerUrl);
  const trace = { events: [], truncated: false, complete: false };
  let finish;
  const done = new Promise((ok) => { finish = ok; });
  browser.on('Tracing.dataCollected', (p) => { for (const e of p.value ?? []) { if (trace.events.length < 150_000) trace.events.push(e); else trace.truncated = true; } });
  browser.on('Tracing.tracingComplete', (p) => { trace.complete = !p?.stream && p?.dataLossOccurred !== true; finish(); });
  // WHY the 90 s wait and the recorded error (2026-11-28, first desktop run: 0 events, never complete, and no note saying why):
  // the old 10 s wait may be too short to drain 90 s of a busy app, and a failed Tracing.end was swallowed. Now any failure is
  // written to the leg's notes, so a missing frame count always comes with its reason.
  await browser.send('Tracing.start', { categories: 'devtools.timeline,blink,blink.user_timing,cc,viz,gpu,disabled-by-default-devtools.timeline.frame', options: 'record-as-much-as-possible', transferMode: 'ReportEvents' });
  return {
    async stop() {
      try {
        await browser.send('Tracing.end');
        if (await Promise.race([done.then(() => 'done'), sleep(90_000).then(() => 'timeout')]) === 'timeout') trace.error = `trace did not finish within 90 s (${trace.events.length} events so far)`;
      } catch (e) { trace.error = `trace end failed: ${e?.message ?? e}`; } finally { browser.close(); }
      return trace;
    },
  };
}

/**
 * Splits the app family's CPU by what each process does. WHY (2026-11-29, first full desktop run: "App CPU" 85% while typing,
 * engine only 34%): the family also holds the test's own fake `claude` programs, which are not the app, and the remaining
 * cost had to be named as page (React, style, layout, paint recording) or graphics process (compositing, blur, raster)
 * before any theme fix could be aimed. Pure; `roleOf` maps pid -> procs.mjs procType.
 */
export function cpuByRole(perPid, roleOf) {
  const out = { app: 0, page: 0, gpu: 0, engine: 0, harness: 0 };
  for (const [pid, pct] of perPid) {
    const t = roleOf.get(pid) ?? 'other';
    // Only the stand-in for Claude Code is the test's own; hook relays and other node helpers run for real users too.
    if (t === 'fake-claude') { out.harness += pct; continue; }
    out.app += pct;
    if (t === 'renderer') out.page += pct; else if (t === 'gpu-process') out.gpu += pct; else if (t === 'main') out.engine += pct;
  }
  return out;
}

export const enginePort = (opts) => opts.cdpPort + 1;

/**
 * CPU % of the graphics process's VizCompositor thread (card #351: on processor drawing this one thread is the ceiling).
 * Reads the raw per-thread snapshots, not threadPercent (which drops idle threads), so an idle thread reads 0, and
 * undefined means the thread was never seen ("not measured" in the report, never a clean 0). Pure.
 */
export function compositorThreadPct(before, after, seconds, roleOf, hz = 100) {
  let seen = false, ticks = 0;
  for (const [k, a] of after) {
    if (roleOf.get(a.pid) !== 'gpu-process' || !/^VizComposit/.test(a.name)) continue;
    const b = before.get(k); if (!b) continue;
    seen = true; ticks += a.ticks - b.ticks;
  }
  return seen && seconds > 0 ? Math.round((ticks / hz / seconds) * 1000) / 10 : undefined;
}

/** Attach to the paused engine (--inspect-brk), start sampling, let it run. Returns the inspector connection. */
async function startBootProfile(opts) {
  const deadline = Date.now() + 20_000;
  let list = null;
  while (!list) {
    try { list = await (await fetch(`http://127.0.0.1:${enginePort(opts)}/json/list`, { signal: AbortSignal.timeout(1000) })).json(); } catch { if (Date.now() > deadline) throw new Error('engine inspector never answered'); await sleep(100); }
  }
  const eng = await connect(list[0].webSocketDebuggerUrl);
  await eng.send('Profiler.enable');
  await eng.send('Profiler.setSamplingInterval', { interval: 250 });
  await eng.send('Profiler.start');
  await eng.send('Runtime.runIfWaitingForDebugger');
  return eng;
}

/** Start sampling the page (and, when its inspector answers, the engine). Returns what stopProfile needs. */
async function startProfile(ctx) {
  const on = { page: false, engine: null };
  const begin = (c) => c.send('Profiler.enable').then(() => c.send('Profiler.setSamplingInterval', { interval: 500 })).then(() => c.send('Profiler.start'));
  try { await begin(ctx.cdp); on.page = true; } catch (e) { ctx.notes.push(`page profile not started: ${e.message}`); }
  // WHY the engine too (2026-11-29): typing with 4 chats replying cost the engine ~34% of a core whatever the theme, and the
  // page profile was mostly the browser's own drawing work; the engine's share needs its own recording to be named.
  try {
    const list = await (await fetch(`http://127.0.0.1:${enginePort(ctx.opts)}/json/list`, { signal: AbortSignal.timeout(3000) })).json();
    const eng = await connect(list[0].webSocketDebuggerUrl);
    await begin(eng); on.engine = eng;
  } catch (e) { ctx.notes.push(`engine profile not started: ${e.message}`); }
  return on;
}

async function stopProfile(ctx, on) {
  const dir = join(ctx.opts.out, 'profiles');
  const saved = {};
  const save = async (c, kind) => {
    try {
      const { profile } = await c.send('Profiler.stop');
      mkdirSync(dir, { recursive: true });
      const file = join(dir, profileName(kind, ctx.leg));
      writeFileSync(file, JSON.stringify(profile));
      saved[kind] = file.slice(ctx.opts.out.length + 1);
    } catch (e) { ctx.notes.push(`${kind} profile not saved: ${e.message}`); }
  };
  if (on.page) await save(ctx.cdp, 'page');
  if (on.engine) { await save(on.engine, 'engine'); on.engine.close(); }
  return saved;
}

/** One file per leg and kind; remote.mjs fetches by the same names. */
export const profileName = (kind, leg) => `${kind === 'page' ? '' : `${kind}-`}${leg.scenario}-${leg.side}-${leg.repeat}.cpuprofile`;

/**
 * Busiest browser work by name, from the trace, per process role. WHY (2026-11-29): the page profile showed ~25% of a core
 * as "(program)" — the browser's own style, layout and paint, which a JS profile cannot split. The trace already records
 * those steps; summing them by name says which one to cut. Pure; returns [{ name, ms, count }] per thread, top 12.
 */
export function traceTop(events, top = 12) {
  const threads = new Map();
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') threads.set(`${e.pid}:${e.tid}`, e.args?.name ?? '?');
  const sums = new Map();
  for (const e of events) {
    if (e.ph !== 'X' || !(e.dur > 0)) continue;
    const t = threads.get(`${e.pid}:${e.tid}`);
    if (!t || !/^(CrRendererMain|VizCompositorThread|CrGpuMain|Compositor)$/.test(t)) continue;
    const k = `${t}\u0000${e.name}`;
    const r = sums.get(k) ?? { ms: 0, count: 0 };
    r.ms += e.dur / 1000; r.count++; sums.set(k, r);
  }
  const out = {};
  for (const [k, r] of sums) { const [t, name] = k.split('\u0000'); (out[t] ??= []).push({ name, ms: Math.round(r.ms), count: r.count }); }
  for (const t of Object.keys(out)) out[t] = out[t].sort((a, b) => b.ms - a.ms).slice(0, top);
  return out;
}

/**
 * What each thread did during each timed open, from the trace: the page marks `lane-open:<menu>:<n>` just before the press
 * and `lane-opened` once the menu is open and painted (lane-page.mjs). WHY (2026-11-30): the session menu's FIRST open took
 * ~170 ms from letting go while the page's own code was idle for most of it; the whole-run totals (traceTop) cannot say
 * which thread the time went to, so the cost of one open was invisible. Only the first `perMenu` opens of each menu are
 * kept, so the result stays small. Pure.
 */
export function openSlices(events, perMenu = 2, top = 6) {
  const threads = new Map();
  for (const e of events) if (e.ph === 'M' && e.name === 'thread_name') threads.set(`${e.pid}:${e.tid}`, e.args?.name ?? '?');
  const marks = events.filter((e) => (e.ph === 'R' || e.ph === 'I' || e.ph === 'i' || e.ph === 'b' || e.ph === 'n') && typeof e.name === 'string' && e.name.startsWith('lane-open')).sort((a, b) => a.ts - b.ts);
  const out = {};
  for (let i = 0; i < marks.length; i++) {
    const m = /^lane-open:([^:]+):(\d+)$/.exec(marks[i].name);
    if (!m || Number(m[2]) > perMenu) continue;
    const end = marks.slice(i + 1).find((x) => x.name === 'lane-opened');
    if (!end) continue;
    const from = marks[i].ts, to = end.ts;
    const sums = new Map();
    for (const e of events) {
      if (e.ph !== 'X' || !(e.dur > 0) || e.ts < from || e.ts > to) continue;
      const t = threads.get(`${e.pid}:${e.tid}`);
      if (!t || !/^(CrRendererMain|VizCompositorThread|CrGpuMain|Compositor)$/.test(t)) continue;
      const k = `${t}\u0000${e.name}`;
      sums.set(k, (sums.get(k) ?? 0) + e.dur / 1000);
    }
    const byThread = {};
    for (const [k, ms] of sums) { const [t, name] = k.split('\u0000'); (byThread[t] ??= []).push({ name, ms: Math.round(ms * 10) / 10 }); }
    for (const t of Object.keys(byThread)) byThread[t] = byThread[t].sort((a, b) => b.ms - a.ms).slice(0, top);
    out[`${m[1]}:${m[2]}`] = { ms: Math.round((to - from) / 100) / 10, threads: byThread };
  }
  return out;
}

async function startWindow(ctx, { traceFromStart = true } = {}) {
  const { cdp, ids, app } = ctx;
  await cdp.evaluate(`window.__rl.install(${JSON.stringify({ ids })})`);
  await installIpcStallProbe(cdp, { everyMs: 100 });
  const pids = app.family();
  // Roles are read now, while every process is alive (a /proc cmdline is gone once a process exits).
  const roleOf = new Map(pids.map((pid) => [pid, procType(pid)]));
  // A renderer CPU profile only when asked: sampling costs the page time, so a profiled leg's numbers are not comparable.
  const profiling = ctx.opts.profile ? await startProfile(ctx) : null;
  const cpu0 = cpuSnapshot(pids), threads0 = threadSnapshot(pids), t0 = process.hrtime.bigint();
  const startEpoch = Date.now();
  let tracer = traceFromStart ? await startTrace(app).catch((e) => { ctx.notes.push(`trace not started: ${e.message}`); return null; }) : null;
  return {
    startTrace: async () => { tracer = await startTrace(app).catch((e) => { ctx.notes.push(`trace not started: ${e.message}`); return null; }); },
    async stop() {
      const endEpoch = Date.now();
      // CPU is read FIRST, before the trace is drained: draining can take up to 90 s of heavy work in the page and
      // graphics processes, which is the test's cost, not the app's (review 2026-11-30). CPU is still measured with
      // tracing on, so absolute figures carry its overhead; both builds carry it equally.
      const seconds = Number(process.hrtime.bigint() - t0) / 1e9;
      const cpuP = cpuPercent(cpu0, cpuSnapshot(app.family()), seconds);
      const threadsAfter = threadSnapshot(pids);
      const R = await cdp.evaluate('window.__rl.read()');
      const ipc = await readIpcStallProbe(cdp).catch(() => null);
      const trace = tracer ? await tracer.stop() : null;
      if (trace?.error) ctx.notes.push(trace.error);
      // A trace cut short (event cap) or that lost data would count frames over a shorter window for the busier build,
      // flattering it: its frame numbers are left out, and the note says why (review 2026-11-30).
      const traceUsable = !!trace && trace.events.length > 0 && !trace.truncated && trace.complete;
      if (trace && trace.events.length && !traceUsable) ctx.notes.push(`frame counts left out: the trace was ${trace.truncated ? 'cut at its event cap' : 'incomplete'}`);
      // The engine is the process procType calls 'main' (the fake claude and pty workers also lack a --type= switch).
      const enginePid = pids.find((pid) => roleOf.get(pid) === 'main');
      await cdp.evaluate('window.__rl.stop && window.__rl.stop(); true').catch(() => {});
      // The app's own freeze rows for this leg's window (engine stalls, same detector as the in-app recorder).
      let stallRows = null;
      try { stallRows = readLines(filesFor(ctx.fixture.userData), 0).rows.filter((r) => r.t >= startEpoch && r.t <= endEpoch + 2000); } catch { ctx.notes.push('hitch recorder file not found: engine stalls not measured on this build'); }
      const roles = cpuByRole(cpuP.perPid, roleOf);
      // Busiest threads of the app's own processes, each labelled with its process role.
      const threads = threadPercent(threads0, threadsAfter, seconds, 30)
        .filter((t) => roleOf.get(t.pid) !== 'fake-claude').slice(0, 12).map((t) => ({ role: roleOf.get(t.pid) ?? 'other', thread: t.name, pct: t.pct }));
      // The graphics process's screen-drawing thread alone (comm names are cut to 15 characters: "VizCompositorTh").
      const compositorCpuPct = compositorThreadPct(threads0, threadsAfter, seconds, roleOf);
      const profile = profiling ? await stopProfile(ctx, profiling) : null;
      // Redraws per second stay valid on a trace cut at its event cap: the rate is taken over the span the kept events cover
      // (summariseFrames), unlike dropped-frame COUNTS, which a shorter window would flatter. WHY (2026-12-12, first light
      // run): every processor-drawn leg filled the 150k cap, so the rate was lost exactly where it matters most.
      const drawFps = trace && trace.events.length ? (summariseFrames(trace.events)?.drawFps ?? undefined) : undefined;
      return { startEpoch, endEpoch, R, ipc, drawFps, frames: traceUsable ? summariseFrames(trace.events) : null, traceInfo: trace ? { events: trace.events.length, complete: trace.complete, truncated: trace.truncated, error: trace.error ?? null } : null, traceTop: trace && trace.events.length ? traceTop(trace.events) : null, openSlices: trace && trace.events.length ? openSlices(trace.events) : null, cpuPct: roles.app, engineCpuPct: enginePid === undefined ? undefined : cpuP.perPid.get(enginePid), pageCpuPct: roles.page, gpuCpuPct: roles.gpu, compositorCpuPct, threads, harnessCpuPct: roles.harness, profile, stallRows, loaf: R?.loaf ?? null, ev: R?.ev ?? null };
    },
  };
}

// ── session opening ──────────────────────────────────────────────────────────

async function openSessions(ctx, picks, { fresh }) {
  const { cdp } = ctx;
  const made = [];
  const list = [...picks.map((p) => ({ name: `chat-${p.id.slice(0, 4)}`, cwd: p.cwd, resume: p.id }))];
  if (fresh) list.push({ name: 'fresh', cwd: picks[0].cwd, resume: undefined });
  for (const s of list) {
    const r = await cdp.evaluate(`(async () => { try { const s = await window.claude.session.create(${JSON.stringify({ name: s.name, cwd: s.cwd, skipPermissions: true, resumeSessionId: s.resume })}); return { id: s.id }; } catch (e) { return { error: String(e && e.message || e) }; } })()`);
    if (r.error) throw new Error(`session.create(${s.name}): ${r.error}`);
    await waitForSessionReady(cdp, { clearMs: 120_000 });
    made.push(r.id);
  }
  ctx.ids = made;
  await sleep(2000);
}

const visibleId = async (ctx) => ctx.cdp.evaluate(`(() => { const ids = ${JSON.stringify(ctx.ids)}; for (const id of ids) { const el = document.querySelector('[data-chat-session-id="' + id + '"]'); if (el && !el.hasAttribute('aria-hidden')) return id; } return null; })()`);
async function pressPill(ctx, id, r) {
  const box = await ctx.cdp.evaluate(`window.__rl.aim(${JSON.stringify(id)})`);
  if (!box) return false;
  await press(ctx.cdp, box, r);
  return true;
}

// ── scenarios ────────────────────────────────────────────────────────────────

const SCENARIOS = {
  // Fresh chat focused, human-paced key presses while `streaming` other chats print replies.
  async type(ctx) {
    const r = rng(`${ctx.seed}:type`);
    const fresh = ctx.ids.at(-1);
    for (let i = 0; i < 3 && (await visibleId(ctx)) !== fresh; i++) { await pressPill(ctx, fresh, r); await sleep(900); }
    if ((await visibleId(ctx)) !== fresh) throw new Error('the fresh chat never became the visible one');
    const stream = startStreamers(ctx.fixture, ctx.picks.slice(0, ctx.opts.streaming), ctx.seed);
    await sleep(4000); // let the streams get going before the first key
    const w = await startWindow(ctx);
    const composer = await ctx.cdp.evaluate('window.__rl.composer()');
    if (!composer) throw new Error('could not find the message box');
    await press(ctx.cdp, composer, r);
    const text = TYPING_TEXT.repeat(3);
    const gaps = typingGaps(text.length, `${ctx.seed}:gaps`);
    for (let i = 0; i < text.length; i++) { await keyEvent(ctx.cdp, 'keyDown', text[i]); await keyEvent(ctx.cdp, 'keyUp', text[i]); await sleep(gaps[i]); }
    await sleep(1200);
    // Erase what was typed so no leg leaves a draft behind.
    await ctx.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2 });
    await ctx.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
    const m = await w.stop();
    await stream.stop();
    return { ...m, typed: text.length };
  },

  // Each menu opened and closed `opensPerMenu` times; the first open is kept apart from the repeats.
  async menus(ctx) {
    const r = rng(`${ctx.seed}:menus`);
    const OPENS = ctx.opts.opensPerMenu ?? 10;
    await ctx.cdp.evaluate(`(${lanePage})()`);
    const w = await startWindow(ctx);
    const menus = {};
    const windows = [];
    const openClose = async (name) => {
      const opens = [], releases = [];
      for (let i = 0; i < OPENS; i++) {
        const box = await ctx.cdp.evaluate(`window.__lane.box(${JSON.stringify(name)})`);
        if (!box) return { error: `the "${name}" menu button was not found on this build`, opens };
        const from = await ctx.cdp.evaluate(`(performance.mark(${JSON.stringify(`lane-open:${name}:${i + 1}`)}), window.__lane.now())`);
        await press(ctx.cdp, box, r);
        const ms = await ctx.cdp.evaluate(`window.__lane.opened(${JSON.stringify(name)})`);
        const to = await ctx.cdp.evaluate('window.__lane.now()');
        windows.push({ menu: name, open: i + 1, from, to });
        if (ms === null) return { error: `the "${name}" menu never opened`, opens, releases };
        opens.push(ms);
        releases.push(await ctx.cdp.evaluate('window.__lane.releaseMs'));
        await sleep(350);
        await escape(ctx.cdp);
        if (!(await ctx.cdp.evaluate(`window.__lane.closed(${JSON.stringify(name)})`))) { await escape(ctx.cdp); await sleep(300); }
        await sleep(450);
      }
      return { opens, releases };
    };
    menus.session = await openClose('session');
    menus.model = await openClose('model');
    menus.main = await openClose('main');
    // The folder picker sits inside the session menu: open that (untimed), find the picker's button, time the picker.
    const sBox = await ctx.cdp.evaluate('window.__lane.box("session")');
    if (!sBox) menus.folder = { error: 'the session menu button was not found, so the folder picker was unreachable', opens: [] };
    else {
      await press(ctx.cdp, sBox, r);
      if (!(await ctx.cdp.evaluate('window.__lane.opened("session")'))) menus.folder = { error: 'the session menu never opened', opens: [] };
      else if (!(await ctx.cdp.evaluate('window.__lane.probeFolder()'))) menus.folder = { error: 'the folder picker button was not found inside the session menu', opens: [] };
      else {
        // The pause lets the probe's own open/close settle before timing starts.
        await sleep(500);
        // folder trigger lookup is "visible folderTrigger while the session menu is open".
        menus.folder = await openClose('folder');
      }
      await escape(ctx.cdp); await sleep(400);
    }
    const m = await w.stop();
    // Longest frame inside each timed open (page clock), so a slow open can be matched to the code behind it.
    for (const win of windows) win.loafMaxMs = Math.max(0, ...(m.R?.loaf ?? []).filter((l) => l[0] >= win.from && l[0] <= win.to).map((l) => l[1]));
    return { ...m, menus, openWindows: windows };
  },

  // Clicks through the session strip at human pace; four destinations are mid-answer.
  async switch(ctx) {
    const r = rng(`${ctx.seed}:switch`);
    await ctx.cdp.evaluate(`(${lanePage})()`);
    const stream = startStreamers(ctx.fixture, ctx.picks.slice(0, ctx.opts.streaming), ctx.seed);
    await sleep(4000);
    const w = await startWindow(ctx);
    const cur = Math.max(0, ctx.ids.indexOf(await visibleId(ctx)));
    const { plan } = humanPlan({ seed: `${ctx.seed}:switchplan`, seconds: ctx.opts.switchSeconds ?? 60, count: ctx.ids.length, start: cur, wheelShare: 0, typeShare: 0, kbdShare: 0 });
    const t = performance.now();
    const steps = [], settleMs = [];
    for (const a of plan) {
      const wait = t + a.at - performance.now();
      if (wait > 0) await sleep(wait);
      const at0 = performance.now() - t;
      const id = ctx.ids[a.idx];
      const box = await ctx.cdp.evaluate(`window.__rl.aim(${JSON.stringify(id)})`);
      if (!box) { steps.push({ kind: 'click', idx: a.idx, error: 'no pill box', at: at0 }); continue; }
      await mouse(ctx.cdp, 'mouseMoved', box.x, box.y); await sleep(humanAimMs(r));
      await mouse(ctx.cdp, 'mousePressed', box.x, box.y);
      steps.push({ kind: 'click', idx: a.idx, at: at0, nodeEpoch: Date.now() });
      const ms = await ctx.cdp.evaluate(`window.__lane.visibleAfter(${JSON.stringify(id)})`);
      if (ms !== null) settleMs.push(ms);
      await sleep(humanHoldMs(r));
      await mouse(ctx.cdp, 'mouseReleased', box.x, box.y);
    }
    await sleep(1200);
    const m = await w.stop();
    await stream.stop();
    const secs = Math.max(1, (plan.at(-1)?.at ?? 0) / 1000 + 1.2);
    const a = analyseRun(m.R, steps, ctx.ids, secs);
    return { ...m, switch: { settleMs, wrong: a.identity.wrong, blank: a.identity.blank, clicks: steps.filter((s) => !s.error).length, missed: steps.filter((s) => s.error).length } };
  },

  // Nothing touched: engine stalls and their rhythm over `idleMinutes`; the frame trace covers only the last minute.
  async idle(ctx) {
    const total = ctx.opts.idleMinutes * 60_000;
    const traceMs = Math.min(60_000, total);
    const w = await startWindow(ctx, { traceFromStart: false });
    const t0 = Date.now();
    let traced = false;
    while (Date.now() - t0 < total) {
      if (!traced && total - (Date.now() - t0) <= traceMs) { await w.startTrace(); traced = true; }
      await sleep(Math.min(5000, Math.max(100, total - (Date.now() - t0))));
      if ((Date.now() - t0) % 60_000 < 5000) log(`idle ${Math.round((Date.now() - t0) / 60_000)} / ${ctx.opts.idleMinutes} min`);
    }
    return { ...(await w.stop()), idleMs: total };
  },

  // Time to usable: nothing is done after launch; runLeg already timed it (ctx.launch).
  async launch(ctx) {
    // Engine freezes from spawn until now (the keychain freeze was one: 4.5-7.8 s at login).
    let stallRows = null;
    try { stallRows = readLines(filesFor(ctx.fixture.userData), 0).rows.filter((r) => r.t >= ctx.app.spawnedAt); } catch { ctx.notes.push('hitch recorder file not found: launch freezes not measured'); }
    return { launch: ctx.launch, stallRows };
  },
};

// ── one leg ──────────────────────────────────────────────────────────────────

/**
 * Is the app really drawing on a graphics card? gpu-cost-parse's rendererVerdict also demands a Radeon (the laptop); this lane
 * runs on an NVIDIA desktop, so the same checks apply minus the vendor test. Pure.
 */
export function gpuVerdict(r) {
  if (!r) return { ok: false, reason: 'renderer record missing' };
  if (r.softwareRendering === null || r.softwareRendering === undefined) return { ok: false, reason: `renderer unknown (${r.error ?? 'no glRenderer'})` };
  if (r.softwareRendering) return { ok: false, reason: `software renderer: ${r.glRenderer}` };
  for (const f of ['gpu_compositing', 'rasterization']) if (r.featureStatus?.[f] && !String(r.featureStatus[f]).startsWith('enabled')) return { ok: false, reason: `GPU ${f.replace('_', ' ')} not enabled (${r.featureStatus[f]})` };
  return { ok: true, reason: null };
}

export function approvedStub() {
  // fixture.mjs only checks that its `checkout` argument is the workspace's own youcoded folder (it is not read: seedEngine is
  // false); on the desktop that is an empty placeholder next to scripts/, created here when missing.
  const stub = join(ROOT, 'youcoded');
  if (!existsSync(stub)) mkdirSync(stub, { recursive: true });
  return stub;
}

async function runLeg(leg, opts, shared) {
  const t0 = Date.now();
  const res = { ...leg, status: 'failed', reason: null, metrics: {}, notes: [] };
  const build = leg.side === 'baseline' ? opts.baseline : opts.candidate;
  const binary = join(build, 'desktop', 'release', 'linux-unpacked', 'youcoded');
  const appDir = join(build, 'desktop', 'release', 'linux-unpacked');
  let app, fixture, stub;
  try {
    stub = approvedStub();
    if (!existsSync(binary)) throw new Error(`no built app at ${binary}`);
    fixture = buildFixture(shared.legRoot, { checkout: stub, seedEngine: false, historySizes: {}, decoyCount: 0 });
    // Overlay the generated history at the SAME path it was generated at (the files name their folders inside).
    execFileSync('cp', ['-a', '--reflink=auto', `${shared.pristine}/.`, `${fixture.home}/`]);
    const settings = writeFixtureSettings(fixture.home);
    installTheme(fixture, parseCell(opts.theme), opts.themeSource);
    const lookName = leg.side === 'baseline' ? opts.baselineLook : opts.candidateLook;
    res.look = lookName;
    writeFileSync(join(fixture.home, '.claude/youcoded-appearance.json'), JSON.stringify(lookFor(lookName, opts.theme)));
    const hw = HARDWARE[opts.hardware];
    const cpuLimit = opts.hardware === 'light' ? { cpus: opts.cpus, budgetPct: opts.cpuBudget } : null;
    res.hardware = cpuLimit ? `light: no graphics chip, ${opts.cpus} cores, ${opts.cpuBudget}% total` : 'gpu';
    Object.assign(process.env, settings.env); // launchConfiguration inherits process.env
    // --profile also opens the engine's inspector (this run's own instance) so its CPU can be recorded like the page's.
    // On a profiled LAUNCH leg the engine starts paused (--inspect-brk) so its recording covers its very first line: that
    // is where launch time goes (1.4-1.7 s of code loading on the owner's laptop, 2026-11-27 field log).
    const bootProfiled = opts.profile && leg.scenario === 'launch';
    // A launch leg first starts and closes the same build on the same home once, untimed, so the timed launch is a
    // typical one: files already read once and the app's compiled-code cache filled. WHY (2026-11-29): every leg gets
    // a fresh home, so without this each timed launch would be a first-ever launch, which users see once per update.
    if (leg.scenario === 'launch') {
      const warm = await launchApp({ binary, appDir, fixture, cdpPort: opts.cdpPort, display: opts.display, refuseExisting: true, protocolDebug: false, extraArgs: hw.args, cpuLimit });
      try { await warm.cdp.evaluate(`new Promise((ok) => { const t0 = performance.now(); (function tick() { if (performance.getEntriesByName('yc:sessions-listed').length || performance.now() - t0 > 30000) return ok(true); setTimeout(tick, 50); })(); })`); await sleep(2000); }
      finally { await warm.kill(); }
      writeFileSync(fixture.perfLog, '');
      // Did the warm-up leave a compiled-code cache behind (youcoded compile-cache-dir.ts)? Said in the notes, so a launch
      // number that did not improve comes with its reason.
      try { const out = execFileSync('bash', ['-c', `find "${fixture.home}/.cache" -path '*compile-cache*' -type f | wc -l; du -sk "${fixture.home}/.cache" 2>/dev/null | cut -f1`], { encoding: 'utf8' }).trim().split('\n'); res.notes.push(`compile cache after warm-up: ${out[0]} files, .cache ${out[1]} KB`); } catch { /* note only */ }
    }
    const launching = launchApp({ binary, appDir, fixture, cdpPort: opts.cdpPort, display: opts.display, refuseExisting: true, protocolDebug: false, cpuLimit, extraArgs: [...hw.args, ...(opts.profile ? [`--inspect${bootProfiled ? '-brk' : ''}=127.0.0.1:${enginePort(opts)}`] : [])] });
    let bootProfile = null;
    if (bootProfiled) {
      launching.catch(() => {});
      try { bootProfile = await startBootProfile(opts); } catch (e) { res.notes.push(`launch profile not started: ${e.message}`); }
    }
    app = await launching;
    const cdp = app.cdp;
    // The window fills the screen, as a person uses it: blur and particle cost grow with the area drawn. WHY the app's own
    // maximize (2026-11-29): Electron has no Browser.getWindowForTarget, so the old CDP resize failed on every leg. This is
    // this run's own instance, not the owner's app. maximize() toggles, so it is pressed only while the window is small.
    try {
      const small = await cdp.evaluate('innerWidth < screen.availWidth - 80');
      if (small) { await cdp.evaluate('window.claude.window.maximize().then(() => true)'); await sleep(800); }
      if (await cdp.evaluate('innerWidth < screen.availWidth - 80')) res.notes.push(`window not maximized: ${await cdp.evaluate('`${innerWidth}x${innerHeight} of ${screen.availWidth}x${screen.availHeight}`')}`);
    } catch (e) { res.notes.push(`window size failed: ${e.message}`); }
    // The page is told it is the window in use. WHY (2026-11-30): theme particles now pause while another app has focus
    // (youcoded particle-gate.ts), and the lane's window on the desktop PC's unattended screen may never hold real focus —
    // without this every leg would measure particles as off, whatever the look says.
    try {
      await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
      if (!(await cdp.evaluate('document.hasFocus()'))) res.notes.push('page reports no focus: particles may be paused in this leg');
    } catch (e) { res.notes.push(`focus emulation failed: ${e.message}`); }
    // Launch timings for every leg (the `launch` scenario reports them): the app's own startup marks plus first paint, read
    // once the chat list is up. WHY every leg (2026-11-29, owner: launch speed is a priority): a fix elsewhere must not
    // slow the launch unnoticed, and the marks cost nothing to read.
    try {
      await cdp.evaluate(`new Promise((ok) => { const t0 = performance.now(); (function tick() { if (performance.getEntriesByName('yc:sessions-listed').length || performance.now() - t0 > 30000) return ok(true); setTimeout(tick, 50); })(); })`);
      res.launch = await collectStartup(app, fixture);
    } catch (e) { res.notes.push(`launch timings not read: ${e.message}`); }
    if (bootProfile) {
      try {
        const { profile } = await bootProfile.send('Profiler.stop');
        const dir = join(opts.out, 'profiles'); mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, profileName('engine', leg)), JSON.stringify(profile));
      } catch (e) { res.notes.push(`launch profile not saved: ${e.message}`); } finally { bootProfile.close(); }
    }
    await sleep(1500);
    const renderer = await readRendererInfo(app.cdpPort, cdp);
    const verdict = opts.hardware === 'light' ? softwareVerdict(renderer) : gpuVerdict(renderer);
    res.renderer = { glRenderer: renderer?.glRenderer ?? null, compositing: renderer?.featureStatus?.gpu_compositing ?? null, ok: verdict.ok, reason: verdict.reason ?? null };
    if (opts.hardware === 'light' && !verdict.ok) { res.status = 'invalid'; res.reason = `not drawing on the processor: ${verdict.reason}`; return res; }
    if (!verdict.ok && !opts.allowSoftwareGL) { res.status = 'invalid'; res.reason = `not on the graphics card: ${verdict.reason}`; return res; }
    await cdp.send('Performance.enable').catch(() => {});
    await cdp.evaluate(`(${eventRecorder})()`);
    const picks = shared.picks.slice(0, scenarioSessionCount(leg.scenario, opts));
    const ctx = { cdp, app, fixture, opts, leg, launch: res.launch ?? null, ids: [], picks: shared.picks, seed: `${shared.seed}:${leg.scenario}:${leg.side}:${leg.repeat}`, notes: res.notes };
    if (leg.scenario !== 'launch') await openSessions(ctx, picks, { fresh: leg.scenario === 'type' });
    res.theme = await cdp.evaluate(`({ theme: document.documentElement.dataset.theme, reduced: document.documentElement.hasAttribute('data-reduced-effects'), wallpaper: document.documentElement.hasAttribute('data-wallpaper'), canvases: [...document.querySelectorAll('canvas')].filter(c => c.width > 200).length, width: innerWidth, height: innerHeight, scale: devicePixelRatio })`);
    if (res.theme.theme !== opts.theme || res.theme.reduced !== (lookName === 'reduced')) { res.status = 'invalid'; res.reason = `the ${lookName} look was not active (${JSON.stringify(res.theme)})`; return res; }
    res.sessionsOpen = ctx.ids.length;
    // A leg that hangs (a page that stops answering the test's calls) fails on its own instead of stalling the whole run
    // until the laptop gives up (review 2026-11-30). The limit is far above any healthy leg: idle minutes plus 15.
    const limitMs = (opts.idleMinutes + 15) * 60_000;
    let watchdog;
    const raw = await Promise.race([SCENARIOS[leg.scenario](ctx), new Promise((_, no) => { watchdog = setTimeout(() => no(new Error(`leg did not finish within ${Math.round(limitMs / 60_000)} min`)), limitMs); })])
      .finally(() => clearTimeout(watchdog));
    // What is still animating at the end of the leg. WHY (2026-11-29): at idle the page spent ~10% of a core in the browser's
    // own per-frame work with almost no app code running, which is what running CSS animations cost; this names them.
    res.animations = await cdp.evaluate(`(() => { const out = {}; for (const a of document.getAnimations()) { if (a.playState !== 'running') continue; const t = a.effect && a.effect.target; const k = (a.animationName || a.constructor.name) + ' @ ' + (t ? (t.tagName.toLowerCase() + (t.className && typeof t.className === 'string' ? '.' + t.className.trim().split(/\\s+/).slice(0, 3).join('.') : '')) : '?'); out[k] = (out[k] || 0) + 1; } return Object.entries(out).sort((a, b) => b[1] - a[1]).slice(0, 15); })()`).catch((e) => [['error', e.message]]);
    res.metrics = legMetrics(leg.scenario, raw);
    res.detail = { launch: res.launch ?? null, profile: raw.profile, traceTop: raw.traceTop, openSlices: raw.openSlices, threads: raw.threads, harnessCpuPct: raw.harnessCpuPct, traceInfo: raw.traceInfo, typed: raw.typed, menus: raw.menus, openWindows: raw.openWindows, switch: raw.switch, idleMs: raw.idleMs, stallRows: raw.stallRows?.length ?? null, loafWorst: (raw.loaf ?? []).slice().sort((a, b) => b[1] - a[1]).slice(0, 5) };
    res.status = verdict.ok ? 'ok' : 'smoke';
  } catch (e) {
    res.reason = String(e?.message ?? e);
  } finally {
    try { await app?.kill(); } catch (e) { res.notes.push(`app teardown: ${e.message}`); res.status = 'failed'; res.reason ??= `teardown: ${e.message}`; }
    // The leg's home holds a full generated history: remove it now, never leave ~1.5 GB per leg behind.
    if (!opts.keep && fixture) { try { rmSync(fixture.home, { recursive: true, force: true }); } catch { /* removed by the final sweep */ } }
  }
  res.wallMs = Date.now() - t0;
  return res;
}

// A side's label names its look only when it is not the owner's own, so an ordinary build-vs-build report reads as before.
export const withLook = (label, look) => (look === 'heavy' ? label : `${label} (look: ${look})`);
const scenarioSessionCount = (scenario, opts) => (scenario === 'type' ? opts.sessions - 1 : opts.sessions);

export async function main(argv = process.argv.slice(2)) {
  const opts = parseOptions(argv);
  mkdirSync(opts.out, { recursive: true });
  opts.themeSource ??= join(ROOT, 'wecoded-themes', 'themes');
  // Refuse BEFORE anything is built or launched: another YouCoded owns this screen.
  const others = foreignYouCodedProcesses(dirname(opts.out));
  if (others.length) throw new Error(`refusing to run: another YouCoded is running (${others.map((p) => `${p.pid} ${p.exe}`).join('; ')}). It shares this screen; close it yourself, this tool never touches it.`);
  const legRoot = join(opts.out, 'leg');
  const pristine = join(opts.out, 'history-pristine');
  mkdirSync(legRoot, { recursive: true });
  // Generate the history ONCE, at the path every leg's home will have, then park it: each leg restores from the parked copy.
  const stub = approvedStub();
  const seedFixture = buildFixture(legRoot, { checkout: stub, seedEngine: false, historySizes: {}, decoyCount: 0 });
  const manifest = generateHistory(seedFixture.home, { projects: opts.historyProjects, sessions: opts.historySessions, targetMB: opts.historyMB }, { log });
  rmSync(pristine, { recursive: true, force: true });
  renameSync(seedFixture.home, pristine);
  const picks = pickLaneSessions(manifest, opts.sessions);
  const shared = { legRoot, pristine, picks, seed: 'lane-v1' };
  const results = { meta: { baseline: withLook(opts.baselineLabel, opts.baselineLook), candidate: withLook(opts.candidateLabel, opts.candidateLook), machine: opts.machine ?? 'this computer', repeats: opts.repeats, scenarios: opts.scenarios, history: `${manifest.totals.projects} project folders; ${manifest.totals.nativeFiles} app session files + ${manifest.totals.ccFiles} Claude Code transcripts, ${Math.round(manifest.totals.bytes / 1048576)} MB (generated)`, sessions: opts.sessions, streaming: opts.streaming, idleMinutes: opts.idleMinutes, hardware: opts.hardware === 'light' ? `light: no graphics chip, ${opts.cpus} cores, ${opts.cpuBudget}% total (a rough stand-in for light hardware on the desktop PC, not a measured Raspberry Pi; one busy thread still runs at full core speed)` : 'gpu', theme: opts.theme, startedAt: new Date().toISOString() }, legs: [] };
  const save = () => writeFileSync(join(opts.out, 'lane-results.json'), `${JSON.stringify(results, null, 2)}\n`);
  for (const leg of legSchedule(opts)) {
    log(`leg: ${leg.scenario} / ${leg.side} / repeat ${leg.repeat}`);
    const r = await runLeg(leg, opts, shared);
    log(`  -> ${r.status}${r.reason ? `: ${r.reason}` : ''}`);
    results.legs.push(r);
    save();
  }
  results.meta.finishedAt = new Date().toISOString();
  save();
  const cmp = compareLegs(results);
  writeFileSync(join(opts.out, 'lane-report.txt'), render(cmp));
  writeFileSync(join(opts.out, 'lane-report.json'), `${JSON.stringify(cmp, null, 2)}\n`);
  if (!opts.keep) { rmSync(pristine, { recursive: true, force: true }); rmSync(legRoot, { recursive: true, force: true }); }
  if (results.legs.some((l) => l.status !== 'ok')) process.exitCode = 3;
  return results;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(String(e?.message ?? e)); process.exitCode = 2; });
}
