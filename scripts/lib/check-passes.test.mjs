// A saved pass must be trusted only when EVERYTHING the check depends on is identical.
// Run: node --test scripts/lib/check-passes.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { readPass, screensKey, summarizeRuns, writePass } from './check-passes.mjs';

const put = (root, f, text = f) => { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), text); };
function world() {
  const r = mkdtempSync(join(tmpdir(), 'check-passes-'));
  for (const f of ['dist/index.html', 'dist/assets/app.js', 'scripts/shoot/shoot.mjs', 'scripts/shoot/tests/x.test.mjs', 'scripts/ui-review/cdp-helpers.mjs', 'co/desktop/src/main/office/x2t.ts', 'co/desktop/src/shared/a.ts', 'co/desktop/scripts/office-workbench-server.mjs', 'journeys/send.json']) put(r, f);
  put(r, 'co/desktop/office-pin.json', '{"version":"1"}');
  return r;
}
const key = (r, extra = {}) => screensKey({ dist: join(r, 'dist'), checkout: join(r, 'co'), scripts: join(r, 'scripts'), chrome: 'Chrome 1', journeys: join(r, 'journeys'), ...extra });

test('an identical copy in another folder has the same key', () => {
  const a = world(); const b = mkdtempSync(join(tmpdir(), 'check-passes-b-'));
  try { cpSync(a, join(b, 'deeper'), { recursive: true }); assert.equal(key(a), key(join(b, 'deeper'))); } finally { rmSync(a, { recursive: true }); rmSync(b, { recursive: true }); }
});

test('changing any ONE input gives a new key', () => {
  const r = world();
  try {
    const seen = new Set([key(r)]); let n = 1;
    const differs = (what, k = key(r)) => { seen.add(k); n++; assert.equal(seen.size, n, what); };
    for (const f of ['dist/index.html', 'dist/assets/app.js', 'scripts/shoot/shoot.mjs', 'scripts/ui-review/cdp-helpers.mjs', 'co/desktop/src/main/office/x2t.ts', 'co/desktop/src/shared/a.ts', 'co/desktop/scripts/office-workbench-server.mjs', 'co/desktop/office-pin.json', 'journeys/send.json']) { appendFileSync(join(r, f), ' '); differs(f); }
    put(r, 'dist/assets/new.js'); differs('a new file in the built app');
    rmSync(join(r, 'dist/assets/new.js')); rmSync(join(r, 'dist/assets/app.js')); differs('a file gone from the built app');
    put(r, 'co/desktop/office-addon/manifest.json', '{"version":"other"}'); differs('an add-on that is not the pinned one');
    differs('a phone-sized window', key(r, { options: '390x844 light' }));
    differs('Chrome', key(r, { chrome: 'Chrome 2' }));
    process.env.SHOOT_CPU_THROTTLE = '4'; try { differs('a slowed-down page'); } finally { delete process.env.SHOOT_CPU_THROTTLE; }
  } finally { rmSync(r, { recursive: true }); }
});

test('the pinned Office add-on arriving during the first run does not look like a change', () => {
  const r = world();
  try { const k = key(r); put(r, 'co/desktop/office-addon/manifest.json', '{"version":"1"}'); assert.equal(key(r), k); } finally { rmSync(r, { recursive: true }); }
});

test('a pass is found again, and an old, damaged, renamed or other-kind one is not', () => {
  const dir = mkdtempSync(join(tmpdir(), 'check-passes-store-')); const old = process.env.YOUCODED_CHECKS_DIR; process.env.YOUCODED_CHECKS_DIR = dir;
  try {
    assert.equal(readPass('screens', 'abc'), null);
    writePass('screens', 'abc', { count: '5 screens' });
    assert.equal(readPass('screens', 'abc').count, '5 screens');
    assert.equal(readPass('journeys', 'abc'), null);
    assert.equal(readPass('screens', 'abc', { now: Date.now() + 8 * 86_400_000 }), null, 'expired');
    cpSync(join(dir, 'passes/screens-abc.json'), join(dir, 'passes/screens-zzz.json')); assert.equal(readPass('screens', 'zzz'), null, 'a file under the wrong name');
    writeFileSync(join(dir, 'passes/screens-abc.json'), '{"kind":"scr'); assert.equal(readPass('screens', 'abc'), null, 'damaged');
    assert.deepEqual(readdirSync(join(dir, 'passes')).filter((f) => f.endsWith('.tmp')), []);
  } finally { if (old === undefined) delete process.env.YOUCODED_CHECKS_DIR; else process.env.YOUCODED_CHECKS_DIR = old; rmSync(dir, { recursive: true }); }
});

test('the report counts reuse apart from runs', () => {
  const at = new Date().toISOString();
  const lines = [{ result: 'passed', ms: 100_000, waitedMs: 0 }, { result: 'no-result', ms: 5000, waitedMs: 60_000 }, { result: 'reused' }].map((r) => JSON.stringify({ at, kind: 'screens', ...r }));
  assert.deepEqual(summarizeRuns([...lines, 'garbage', ''], Date.now() - 1000), ['screens: ran 2, reused 1, failed 0, no result 1, typical run 100 s, typical wait 60 s']);
});
