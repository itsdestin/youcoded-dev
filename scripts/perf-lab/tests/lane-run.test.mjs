import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_SCENARIOS, foreignYouCodedProcesses, gpuVerdict, HEAVY_APPEARANCE, legSchedule, openSlices, parseOptions, typingGaps } from '../lane-run.mjs';
import { lanePage } from '../lane-page.mjs';
import { METRICS, SCENARIO_METRICS } from '../lane-measure.mjs';

const REQUIRED = ['--out', '/run/x/out', '--baseline', '/b', '--candidate', '/c'];

test('options: defaults match the design (16 chats, 4 streaming, 10 idle minutes, 3 repeats, all five scenarios)', () => {
  const o = parseOptions(REQUIRED);
  assert.equal(o.sessions, 16); assert.equal(o.streaming, 4); assert.equal(o.idleMinutes, 10); assert.equal(o.repeats, 3);
  assert.deepEqual(o.scenarios, [...ALL_SCENARIOS]);
  assert.equal(o.historyProjects, 136); assert.equal(o.historySessions, 2220); assert.equal(o.historyMB, 1470);
  assert.equal(parseOptions([...REQUIRED, '--idle-minutes', '0.5']).idleMinutes, 0.5);
  assert.throws(() => parseOptions(['--out', '/o']), /required/);
  assert.throws(() => parseOptions([...REQUIRED, '--scenarios', 'type,nope']), /unknown scenario/);
  assert.throws(() => parseOptions([...REQUIRED, '--streaming', '20']), /cannot exceed/);
  assert.throws(() => parseOptions([...REQUIRED, '--bogus', '1']), /unknown or incomplete/);
});

test('schedule alternates baseline then candidate for every scenario and repeat', () => {
  const legs = legSchedule({ scenarios: ['type', 'idle'], repeats: 2 });
  assert.equal(legs.length, 8);
  assert.deepEqual(legs.slice(0, 4).map((l) => `${l.scenario}/${l.side}/${l.repeat}`), ['type/baseline/1', 'type/candidate/1', 'idle/baseline/1', 'idle/candidate/1']);
  // never two legs of the same side in a row
  for (let i = 1; i < legs.length; i++) assert.notEqual(legs[i].side, legs[i - 1].side);
});

test('another YouCoded is found by what it runs, and this run\'s own processes are not', () => {
  const procs = {
    '101': { comm: 'youcoded', exe: '/opt/YouCoded/youcoded' },
    '102': { comm: 'youcoded', exe: '/home/u/perf-lab-runs/run-1/builds/baseline/desktop/release/linux-unpacked/youcoded' },
    '103': { comm: 'node', exe: '/usr/bin/node' },
    '104': { comm: 'youcoded', exe: '/home/u/perf-lab-runs/run-10/evil/youcoded' }, // a sibling run folder is NOT ours
  };
  const deps = {
    procDir: '/p', readdir: () => [...Object.keys(procs), 'self'],
    readFile: (p) => procs[p.split('/')[2]].comm,
    readlink: (p) => procs[p.split('/')[2]].exe,
  };
  const found = foreignYouCodedProcesses('/home/u/perf-lab-runs/run-1', deps);
  assert.deepEqual(found.map((f) => f.pid).sort(), [101, 104]);
  assert.deepEqual(foreignYouCodedProcesses('/home/u/perf-lab-runs/run-1', { ...deps, readdir: () => ['102', '103'] }), []);
});

test('a leg only counts when the app is on the graphics card', () => {
  assert.equal(gpuVerdict({ softwareRendering: false, glRenderer: 'NVIDIA GeForce RTX 4070 SUPER', featureStatus: { gpu_compositing: 'enabled', rasterization: 'enabled_on' } }).ok, true);
  assert.match(gpuVerdict({ softwareRendering: true, glRenderer: 'llvmpipe' }).reason, /software renderer/);
  assert.match(gpuVerdict({ softwareRendering: null, error: 'x' }).reason, /unknown/);
  assert.match(gpuVerdict({ softwareRendering: false, featureStatus: { gpu_compositing: 'disabled_software' } }).reason, /compositing/);
  assert.equal(gpuVerdict(null).ok, false);
});

test('typing gaps are seeded, human-sized and the same every time', () => {
  const a = typingGaps(300, 's'), b = typingGaps(300, 's'), c = typingGaps(300, 'other');
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.ok(a.every((g) => g >= 70 && g <= 1100));
  const median = [...a].sort((x, y) => x - y)[150];
  assert.ok(median > 90 && median < 200, `median ${median}`);
});

test('the in-page helper is valid code that installs and refuses cleanly on an empty page', () => {
  assert.doesNotThrow(() => new Function(`return (${lanePage})`)());
  // run it against a minimal fake page: no menus exist, so every finder answers null/false instead of throwing
  const win = { listeners: [], addEventListener(t, f) { this.listeners.push(t); }, innerWidth: 100, innerHeight: 100 };
  const doc = { querySelector: () => null, querySelectorAll: () => [] };
  const fn = new Function('window', 'document', 'performance', 'requestAnimationFrame', `return (${lanePage})()`);
  assert.equal(fn(win, doc, { now: () => 0, timeOrigin: 0 }, (f) => f()), true);
  assert.ok(win.listeners.includes('pointerdown'));
  assert.deepEqual(win.__lane.menuNames, ['session', 'model', 'main', 'folder']);
  for (const n of win.__lane.menuNames) { assert.equal(win.__lane.box(n), null); assert.equal(win.__lane.isOpen(n), false); }
});

test('every metric a scenario reports has a plain label, a unit and a floor', () => {
  for (const [scenario, list] of Object.entries(SCENARIO_METRICS)) for (const m of list) {
    assert.ok(METRICS[m]?.label && typeof METRICS[m].absFloor === 'number', `${scenario}/${m}`);
  }
});

test('the heavy theme settings are the glass + particle look with effects ON', () => {
  assert.equal(HEAVY_APPEARANCE.theme, 'devils-garden');
  assert.equal(HEAVY_APPEARANCE.reducedEffects, false);
  assert.equal(HEAVY_APPEARANCE.lookOverrides.glass, 'custom');
});

test('looks: one build can run against itself with one theme part off; a typo is refused', async () => {
  const { LOOKS, withLook } = await import('../lane-run.mjs');
  assert.deepEqual(LOOKS.heavy, HEAVY_APPEARANCE);
  assert.equal(LOOKS.noparticles.lookOverrides.particles, 'none');
  assert.equal(LOOKS.noblur.lookOverrides.glassCustom['panels-blur'], 0);
  assert.equal(LOOKS.noblur.lookOverrides.glassCustom['bubble-blur'], 0);
  assert.equal(LOOKS.noblur.lookOverrides.glassCustom['panels-opacity'], HEAVY_APPEARANCE.lookOverrides.glassCustom['panels-opacity']);
  assert.equal(LOOKS.reduced.reducedEffects, true);
  assert.equal(HEAVY_APPEARANCE.lookOverrides.particles, undefined, 'the owner look is not changed by the variants');
  const o = parseOptions([...REQUIRED, '--candidate-look', 'noblur', '--profile']);
  assert.equal(o.baselineLook, 'heavy'); assert.equal(o.candidateLook, 'noblur'); assert.equal(o.profile, true);
  assert.throws(() => parseOptions([...REQUIRED, '--candidate-look', 'nope']), /unknown look/);
  assert.equal(withLook('b0cbf2954', 'heavy'), 'b0cbf2954');
  assert.equal(withLook('b0cbf2954', 'noblur'), 'b0cbf2954 (look: noblur)');
});

test('CPU by role: the stand-in claude is not the app; page and graphics process are named', async () => {
  const { cpuByRole } = await import('../lane-run.mjs');
  const perPid = new Map([[1, 30], [2, 40], [3, 10], [4, 25], [5, 5], [6, 2]]);
  const roles = new Map([[1, 'main'], [2, 'renderer'], [3, 'gpu-process'], [4, 'fake-claude'], [5, 'utility'], [6, 'node']]);
  const r = cpuByRole(perPid, roles);
  assert.equal(r.app, 87); assert.equal(r.engine, 30); assert.equal(r.page, 40); assert.equal(r.gpu, 10); assert.equal(r.harness, 25);
  assert.ok(SCENARIO_METRICS.type.includes('pageCpuPct') && SCENARIO_METRICS.type.includes('gpuCpuPct'));
  assert.ok(METRICS.pageCpuPct && METRICS.gpuCpuPct);
});

test('trace summary: browser work summed by name on the page and graphics threads only', async () => {
  const { traceTop } = await import('../lane-run.mjs');
  const ev = [
    { ph: 'M', name: 'thread_name', pid: 1, tid: 1, args: { name: 'CrRendererMain' } },
    { ph: 'M', name: 'thread_name', pid: 2, tid: 5, args: { name: 'VizCompositorThread' } },
    { ph: 'M', name: 'thread_name', pid: 1, tid: 9, args: { name: 'ThreadPoolForegroundWorker' } },
    { ph: 'X', name: 'Layout', pid: 1, tid: 1, dur: 3000 }, { ph: 'X', name: 'Layout', pid: 1, tid: 1, dur: 2000 },
    { ph: 'X', name: 'Paint', pid: 1, tid: 1, dur: 1000 },
    { ph: 'X', name: 'Draw', pid: 2, tid: 5, dur: 4000 },
    { ph: 'X', name: 'Ignored', pid: 1, tid: 9, dur: 9000 }, { ph: 'B', name: 'Open', pid: 1, tid: 1 },
  ];
  const t = traceTop(ev);
  assert.deepEqual(t.CrRendererMain, [{ name: 'Layout', ms: 5, count: 2 }, { name: 'Paint', ms: 1, count: 1 }]);
  assert.deepEqual(t.VizCompositorThread, [{ name: 'Draw', ms: 4, count: 1 }]);
  assert.equal(t.ThreadPoolForegroundWorker, undefined);
});

test('threads: CPU per process and thread name, pools summed, busiest first', async () => {
  const { threadPercent } = await import('../procs.mjs');
  const before = new Map([['1:1', { pid: 1, name: 'youcoded', ticks: 0 }], ['1:2', { pid: 1, name: 'ThreadPoolForeg1', ticks: 0 }], ['1:3', { pid: 1, name: 'ThreadPoolForeg2', ticks: 0 }], ['2:9', { pid: 2, name: 'Chrome_ChildIOT', ticks: 0 }]]);
  const after = new Map([['1:1', { pid: 1, name: 'youcoded', ticks: 100 }], ['1:2', { pid: 1, name: 'ThreadPoolForeg1', ticks: 150 }], ['1:3', { pid: 1, name: 'ThreadPoolForeg2', ticks: 100 }], ['2:9', { pid: 2, name: 'Chrome_ChildIOT', ticks: 0 }], ['1:4', { pid: 1, name: 'new', ticks: 5 }]]);
  assert.deepEqual(threadPercent(before, after, 10), [{ pid: 1, name: 'ThreadPoolForeg', pct: 25 }, { pid: 1, name: 'youcoded', pct: 10 }]);
});

test('launch: the app\'s own startup marks become the four launch numbers, and launch freezes count', async () => {
  const { legMetrics } = await import('../lane-measure.mjs');
  const m = legMetrics('launch', { launch: { importsDone: 1500, createWindowAt: 1900, firstContentfulPaint: 3100, sessionsListed: 3300 }, stallRows: [{ t: 1, kind: 'main-stall', ms: 4500 }] });
  assert.equal(m.launchCodeMs, 1500); assert.equal(m.launchWindowMs, 1900); assert.equal(m.launchPaintMs, 3100); assert.equal(m.launchListedMs, 3300);
  assert.ok(ALL_SCENARIOS.includes('launch'));
  assert.equal(parseOptions([...REQUIRED, '--scenarios', 'launch']).scenarios[0], 'launch');
});

test('openSlices: each timed open gets what each thread did between its press mark and its opened mark, nothing outside', () => {
  const ev = [
    { ph: 'M', name: 'thread_name', pid: 1, tid: 1, args: { name: 'CrRendererMain' } },
    { ph: 'M', name: 'thread_name', pid: 2, tid: 9, args: { name: 'VizCompositorThread' } },
    { ph: 'R', name: 'lane-open:session:1', ts: 1000, pid: 1, tid: 1 },
    { ph: 'X', name: 'UpdateLayoutTree', ts: 2000, dur: 15000, pid: 1, tid: 1 },
    { ph: 'X', name: 'DrawFrame', ts: 30000, dur: 120000, pid: 2, tid: 9 },
    { ph: 'R', name: 'lane-opened', ts: 171000, pid: 1, tid: 1 },
    { ph: 'X', name: 'UpdateLayoutTree', ts: 180000, dur: 99000, pid: 1, tid: 1 }, // after the open: not counted
    { ph: 'R', name: 'lane-open:session:3', ts: 300000, pid: 1, tid: 1 }, // past perMenu: skipped
    { ph: 'R', name: 'lane-opened', ts: 310000, pid: 1, tid: 1 },
  ];
  const s = openSlices(ev, 2);
  assert.deepEqual(Object.keys(s), ['session:1']);
  assert.equal(s['session:1'].ms, 170);
  assert.deepEqual(s['session:1'].threads.CrRendererMain, [{ name: 'UpdateLayoutTree', ms: 15 }]);
  assert.deepEqual(s['session:1'].threads.VizCompositorThread, [{ name: 'DrawFrame', ms: 120 }]);
});
