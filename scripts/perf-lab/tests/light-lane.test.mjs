// Light hardware lane (card #351): the app drawn on the processor, confined to a few slowed-down cores, with any theme.
// Offline: nothing here launches the app, reads /proc or touches the network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpuLimitedCommand } from '../launch.mjs';
import { parseOptions, softwareVerdict, compositorThreadPct, lookFor, HARDWARE } from '../lane-run.mjs';
import { summariseFrames, SCENARIO_METRICS, METRICS, legMetrics } from '../lane-measure.mjs';
import { parseArgs, localTarCommand, startScript } from '../remote.mjs';

const BASE = ['--out', '/tmp/x', '--baseline', '/a', '--candidate', '/b'];

test('no limit: the app binary is spawned directly, exactly as before', () => {
  assert.deepEqual(cpuLimitedCommand('/app/youcoded', ['--x'], {}, null), { cmd: '/app/youcoded', args: ['--x'] });
});

test('a core limit wraps the app in a systemd scope that pins cores and caps total use, then restores the app\'s own env', () => {
  const env = { XDG_RUNTIME_DIR: '/tmp/rt', DBUS_SESSION_BUS_ADDRESS: 'unix:path=/tmp/rt/no-session-bus' };
  const { cmd, args } = cpuLimitedCommand('/app/youcoded', ['--disable-gpu'], env, { cpus: 4, budgetPct: 160 }, 1000);
  assert.equal(cmd, 'env');
  // systemd-run is reached with the user's REAL bus (the app's own points nowhere on purpose).
  assert.deepEqual(args.slice(0, 2), ['XDG_RUNTIME_DIR=/run/user/1000', 'DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus']);
  assert.ok(args.includes('--scope'), 'scope: the command is exec\'d in place, so the spawned pid is the app');
  assert.ok(args.includes('AllowedCPUs=0-3'));
  assert.ok(args.includes('CPUQuota=160%'));
  const tail = args.slice(args.indexOf('--') + 1);
  assert.deepEqual(tail, ['env', 'XDG_RUNTIME_DIR=/tmp/rt', 'DBUS_SESSION_BUS_ADDRESS=unix:path=/tmp/rt/no-session-bus', '/app/youcoded', '--disable-gpu']);
});

test('nonsense core limits are refused rather than silently starving or not limiting the app', () => {
  assert.throws(() => cpuLimitedCommand('/b', [], {}, { cpus: 0, budgetPct: 50 }), /cpus/);
  assert.throws(() => cpuLimitedCommand('/b', [], {}, { cpus: 2, budgetPct: 250 }), /budgetPct/);
  assert.throws(() => cpuLimitedCommand('/b', [], {}, { cpus: 2.5, budgetPct: 100 }), /cpus/);
});

test('light hardware: Pi-like defaults, overridable; the core limit is refused on the normal lane', () => {
  const o = parseOptions([...BASE, '--hardware', 'light']);
  assert.equal(o.cpus, HARDWARE.light.cpus);
  assert.equal(o.cpuBudget, HARDWARE.light.budgetPct);
  assert.deepEqual(HARDWARE.light.args, ['--disable-gpu']);
  const p = parseOptions([...BASE, '--hardware', 'light', '--cpus', '2', '--cpu-budget', '80']);
  assert.equal(p.cpus, 2); assert.equal(p.cpuBudget, 80);
  assert.throws(() => parseOptions([...BASE, '--cpus', '2']), /need --hardware light/);
  assert.throws(() => parseOptions([...BASE, '--hardware', 'light', '--cpus', '2', '--cpu-budget', '300']), /cpu-budget/);
  assert.throws(() => parseOptions([...BASE, '--hardware', 'potato']), /unknown --hardware/);
  assert.equal(parseOptions(BASE).hardware, 'gpu');
});

test('theme: any slug, default unchanged; the looks keep their effects and only take the theme name', () => {
  assert.equal(parseOptions(BASE).theme, 'devils-garden');
  assert.equal(parseOptions([...BASE, '--theme', 'golden-sunbreak']).theme, 'golden-sunbreak');
  assert.throws(() => parseOptions([...BASE, '--theme', '../etc']), /theme slug/);
  const look = lookFor('noparticles', 'golden-sunbreak');
  assert.equal(look.theme, 'golden-sunbreak');
  assert.equal(look.lookOverrides.particles, 'none');
  assert.equal(lookFor('heavy').theme, 'devils-garden');
});

test('a light leg counts only when the app really composites on the processor', () => {
  assert.equal(softwareVerdict({ featureStatus: { gpu_compositing: 'disabled_software' } }).ok, true);
  assert.equal(softwareVerdict({ featureStatus: { gpu_compositing: 'unavailable_off' } }).ok, true);
  assert.equal(softwareVerdict({ featureStatus: { gpu_compositing: 'enabled' } }).ok, false);
  assert.equal(softwareVerdict({ featureStatus: {} }).ok, false);
  assert.equal(softwareVerdict(null).ok, false);
});

test('drawing-thread CPU: only the graphics process\'s VizCompositor thread; idle reads 0, never-seen reads not measured', () => {
  const roleOf = new Map([[10, 'gpu-process'], [20, 'renderer']]);
  const before = new Map([['10:1', { pid: 10, name: 'VizCompositorTh', ticks: 100 }], ['10:2', { pid: 10, name: 'CrGpuMain', ticks: 0 }], ['20:3', { pid: 20, name: 'VizCompositorTh', ticks: 0 }]]);
  const after = new Map([['10:1', { pid: 10, name: 'VizCompositorTh', ticks: 1050 }], ['10:2', { pid: 10, name: 'CrGpuMain', ticks: 500 }], ['20:3', { pid: 20, name: 'VizCompositorTh', ticks: 900 }]]);
  assert.equal(compositorThreadPct(before, after, 10, roleOf), 95); // 950 ticks / 100 Hz / 10 s
  assert.equal(compositorThreadPct(before, before, 10, roleOf), 0);
  assert.equal(compositorThreadPct(new Map(), new Map(), 10, roleOf), undefined);
});

test('redraws per second use the whole traced window, so a nearly idle app reads near zero', () => {
  const draw = (ts) => ({ name: 'Display::DrawAndSwap', ph: 'X', ts, dur: 100 });
  const marker = (ts) => ({ name: 'other', ph: 'X', ts, dur: 1 });
  // 2 draws 0.1 s apart inside a 60 s trace: ~0.03/s, not the 10/s their own spacing suggests.
  const idle = summariseFrames([marker(1_000_000), draw(2_000_000), draw(2_100_000), marker(61_000_000)]);
  assert.equal(idle.draws, 2);
  assert.ok(idle.drawFps < 0.1, `got ${idle.drawFps}`);
  // 180 draws over 1 s of trace: 180/s.
  const busy = summariseFrames(Array.from({ length: 181 }, (_, i) => draw(1_000_000 + i * 5_556)));
  assert.ok(busy.drawFps > 170 && busy.drawFps < 190, `got ${busy.drawFps}`);
});

test('the new readings are in the catalogue and in the scenarios that report them', () => {
  for (const k of ['compositorCpuPct', 'drawFps']) assert.ok(METRICS[k]?.label, k);
  assert.ok(SCENARIO_METRICS.idle.includes('drawFps') && SCENARIO_METRICS.idle.includes('compositorCpuPct'));
  assert.ok(SCENARIO_METRICS.type.includes('drawFps') && SCENARIO_METRICS.type.includes('compositorCpuPct'));
});

test('desktop runner: light hardware and theme are checked on the laptop, passed to the desktop, and the theme is sent', () => {
  const args = ['run', '--build', 'abcdef1', '--against', 'abcdef1'];
  const o = parseArgs([...args, '--hardware', 'light', '--cpus', '4', '--cpu-budget', '160', '--theme', 'golden-sunbreak']);
  const script = startScript('run-x', o, { display: ':0' });
  for (const s of ["--hardware 'light'", '--cpus 4', '--cpu-budget 160', "--theme 'golden-sunbreak'"]) assert.ok(script.includes(s), s);
  const plain = startScript('run-x', parseArgs(args), { display: ':0' });
  assert.ok(!plain.includes('--hardware') && !plain.includes('--theme'), 'a default run passes neither');
  assert.throws(() => parseArgs([...args, '--cpus', '4']), /need --hardware light/);
  assert.throws(() => parseArgs([...args, '--hardware', 'fast']), /gpu or light/);
  const tar = localTarCommand('/w/wecoded-themes/themes', 'golden-sunbreak').args;
  assert.ok(tar.includes('wecoded-themes/themes/golden-sunbreak') && tar.includes('wecoded-themes/themes/devils-garden'));
  assert.equal(localTarCommand('/w/wecoded-themes/themes').args.filter((a) => a.includes('devils-garden')).length, 1);
});

test('a redraw rate read from a capped trace still reaches the report when frame counts are left out', () => {
  assert.equal(legMetrics('idle', { frames: null, drawFps: 12.5 }).drawFps, 12.5);
  assert.equal(legMetrics('idle', { frames: { dropped: 0, droppedPct: 0, drawFps: 3 }, drawFps: 12.5 }).drawFps, 3);
  assert.equal(legMetrics('idle', { frames: null }).drawFps, undefined);
});
