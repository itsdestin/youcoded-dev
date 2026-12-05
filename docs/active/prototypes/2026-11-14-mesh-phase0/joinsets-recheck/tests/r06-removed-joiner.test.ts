// A hostile member M of the old set removes the JOINING device B from the old set after the people approved, before C answers. B's gateway is B's identity in the old set.
// Question: does C get stranded silently (admitted in X, no secret, no notice), does the prompt vanish, does A end up listing a phantom?
import { afterEach, describe, it } from 'vitest';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';
import { guardHome } from './kit';

let W: JoinWorld; afterEach(async () => { await W?.close(); });
describe('R6 joiner removed from the old set mid-wait', () => {
  it('M removes B; C says yes afterwards', async () => {
    guardHome();
    W = await new JoinWorld().init();
    for (const n of ['A', 'B', 'C', 'M']) await W.boot(n, { moveConsent: 'ask' });
    await W.makeSet('B', 'C', 'M'); await W.get('A').createSet(); await W.ready('A');
    const X = await W.setIdOf('A');
    await W.pair('A', 'B', { waitDone: false });
    await until(() => !!W.get('C').pendingMove(), 'C asked', 40_000);
    await until(async () => (await W.setIdOf('B')) === X, 'B in X', 40_000);
    await W.get('M').removeDevice(W.deviceId('B'));
    await sleep(5000);
    console.log('R6 after M removed B: C pending prompt =', JSON.stringify(W.get('C').pendingMove()?.fromName ?? null), '| C ignoredMoves =', W.get('C').status().ignoredMoves);
    if (W.get('C').pendingMove()) await W.get('C').decideMove(true).catch((e) => console.log('R6 C decide threw', String(e).slice(0, 100)));
    await sleep(25_000);
    console.log('R6 C in X:', (await W.setIdOf('C')) === X, '| A lists C:', W.get('A').status().activeDevices.includes(W.deviceId('C')), '| C notice:', JSON.stringify(W.get('C').status().leftInOldSet), '| C pending:', JSON.stringify(W.get('C').pendingMove()?.fromName ?? null));
    console.log('R6 gateway logs:', W.logs.filter((l) => l.includes('gateway') && !l.includes('relay')).slice(-6).join(' || ').slice(0, 600));
  }, 150_000);
});
