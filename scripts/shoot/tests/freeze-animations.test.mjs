// WHY (what-changed v1.3.4 run, 2026-12-13): the picture freeze must not leave animations paused at their first frame,
// or any panel that fades in (`animation: ... both`) is photographed invisible and "not showing". Pins the rule's shape.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = readFileSync(fileURLToPath(new URL('../shoot.mjs', import.meta.url)), 'utf8');
const rule = src.split('\n').find((l) => l.includes("st.textContent = '*, *::before, *::after { animation-play-state"));

test('the freeze style finishes animations once instead of pausing them at the start', () => {
  assert.ok(rule, 'the page-wide freeze style is still in shoot.mjs');
  assert.doesNotMatch(rule, /animation-play-state:\s*paused/);
  assert.match(rule, /animation-iteration-count:\s*1 !important/);
  assert.match(rule, /animation-fill-mode:\s*forwards !important/);
});
