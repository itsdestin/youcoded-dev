// An overloaded run stops early and says "no result"; broken screens are still reported in full.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overloadGuard, thumbsAlike } from '../check-gate.mjs';

const go = async (reasons, busy = true) => { let tried = 0; const g = overloadGuard(async (_t, job) => { tried++; return { ok: !job, reason: job }; }, { log() {}, busy: () => busy }); for (const r of reasons) await g.work(null, r); return { tried, overloaded: g.overloaded }; };

test('20 timeouts in the last 30 stop the run', async () => {
  const r = await go(Array(700).fill('the app did not start within 20 s'));
  assert.deepEqual(r, { tried: 20, overloaded: true });
});
test('the same timeouts on a quiet computer are a broken app: every one is tried and reported', async () => {
  assert.deepEqual(await go(Array(200).fill('the app did not start within 20 s'), false), { tried: 200, overloaded: false });
});
test('many screens that are really broken do not', async () => { assert.deepEqual(await go(Array(200).fill('its mark is not on the page')), { tried: 200, overloaded: false }); });
test('scattered timeouts do not', async () => { assert.equal((await go(Array.from({ length: 300 }, (_, i) => (i % 3 ? '' : 'Page.navigate timed out after 15s')))).overloaded, false); });

test('stopping a picture comparison early never changes its answer', () => {
  const slow = (a, b, share) => { let d = 0; for (let k = 0; k < a.length; k++) d += Math.abs(a[k] - b[k]); return d / a.length / 255 < share; };
  let seed = 7; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n; const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const a = Array.from({ length: 400 }, () => rnd(256)); const b = [...a];
    for (let k = rnd(8); k > 0; k--) { const at = rnd(400); b[at] = Math.min(255, b[at] + rnd(6)); }
    const want = slow(a, b, 0.0001); seen.add(want); assert.equal(thumbsAlike(a, b, 0.0001), want);
  }
  assert.equal(seen.size, 2, 'both answers were exercised');
  assert.equal(thumbsAlike([1, 2], [1, 2], 0.0001), true);
});
