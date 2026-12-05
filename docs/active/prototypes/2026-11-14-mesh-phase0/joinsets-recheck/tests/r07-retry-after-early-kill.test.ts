// After a kill BEFORE the switch is prepared (feed-base): B and C stay in the old set (safe). A listed B when it admitted it. Can the owner simply try the join again? What does anyone see?
import { afterEach, it } from 'vitest';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';
import { guardHome } from './kit';
let W: JoinWorld; afterEach(async () => { await W?.close(); });
it('retry after early kill', async () => {
  guardHome(); W = await new JoinWorld().init(); let hit = false;
  const crash = (s: string): void => { if (!hit && s === 'feed-base') { hit = true; throw new Error('injected kill'); } };
  await W.boot('A', { moveConsent: 'auto' }); await W.makeSet('A');
  await W.boot('B', { moveConsent: 'auto', joinCrash: crash as never }); await W.boot('C', { moveConsent: 'auto' }); await W.makeSet('B', 'C');
  const aSet = await W.setIdOf('A');
  await W.pair('A', 'B', { waitDone: false }).catch(() => undefined);
  await until(() => hit, 'kill', 40_000); await sleep(1500);
  await W.stop('B'); await W.boot('B', { moveConsent: 'auto', joinCrash: undefined as never }); await W.ready('B');
  console.log('R7 after kill+restart: A lists B active =', W.get('A').status().activeDevices.includes(W.deviceId('B')), '| B set', (await W.setIdOf('B')) === aSet ? 'A-set' : 'old', '| B joinStatus', JSON.stringify(W.get('B').joinStatus()));
  const r = await W.pair('A', 'B', { waitDone: true }).then(() => 'JOINED', (e) => 'FAILED: ' + String(e.message).slice(0, 200));
  await sleep(3000);
  console.log('R7 retry result:', r, '| B set', (await W.setIdOf('B')) === aSet ? 'A-set' : 'old', '| B joinStatus', JSON.stringify({ f: W.get('B').joinStatus().failed, r: W.get('B').joinStatus().refusal }));
}, 150_000);
