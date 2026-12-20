// An overloaded run stops early and says "no result"; broken screens are still reported in full.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overloadGuard } from '../check-gate.mjs';

const go = async (reasons) => { let tried = 0; const g = overloadGuard(async (_t, job) => { tried++; return { ok: !job, reason: job }; }, { log() {} }); for (const r of reasons) await g.work(null, r); return { tried, overloaded: g.overloaded }; };

test('20 timeouts in the last 30 stop the run', async () => {
  const r = await go(Array(700).fill('the app did not start within 20 s'));
  assert.deepEqual(r, { tried: 20, overloaded: true });
});
test('many screens that are really broken do not', async () => { assert.deepEqual(await go(Array(200).fill('its mark is not on the page')), { tried: 200, overloaded: false }); });
test('scattered timeouts do not', async () => { assert.equal((await go(Array.from({ length: 300 }, (_, i) => (i % 3 ? '' : 'Page.navigate timed out after 15s')))).overloaded, false); });
