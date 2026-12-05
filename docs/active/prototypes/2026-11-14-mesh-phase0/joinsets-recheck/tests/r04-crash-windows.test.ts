// CRASH WINDOWS around moved-accept -> secret sealing -> moved-welcome. X={A}; Y={B,C}; B joins A; C is the companion.
//  w1: B's gateway has admitted C (add signed) but the welcome is never published (a transient failure after the admission) - does C ever converge without a restart?
//  w2: same, but B is killed and restarted at that moment.
//  w3: C is killed after it SAVED its yes but before the yes entry is in its log (the file write comes first in accept()).
//  w4: C is killed right after its yes is published; restarted before B's welcome arrives.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';
import { MeshService } from '@src/main/mesh/service';
import { RosterStore } from '@src/main/mesh/roster-store';
import { guardHome } from './kit';

let W: JoinWorld; afterEach(async () => { vi.restoreAllMocks(); await W?.close(); });
async function start() {
  W = await new JoinWorld().init();
  for (const n of ['A', 'B', 'C']) await W.boot(n, { moveConsent: 'ask' });
  await W.makeSet('B', 'C'); await W.get('A').createSet(); await W.ready('A');
  const X = await W.setIdOf('A'); const Y = await W.setIdOf('B');
  await W.pair('A', 'B', { waitDone: false });
  await until(() => !!W.get('C').pendingMove(), 'C asked', 40_000);
  return { X, Y };
}
const xHas = (n: string) => W.get('A').status().activeDevices.includes(W.deviceId(n));

describe('R4 crash windows', () => {
  it('w1: welcome publication fails once after the admission; no restart', async () => {
    guardHome(); const { X } = await start();
    const orig = MeshService.prototype.signAndPublish; let thrown = 0;
    vi.spyOn(MeshService.prototype, 'signAndPublish').mockImplementation(function (this: MeshService, kind: string, body: any) { if (kind === 'moved-welcome' && thrown === 0) { thrown++; return Promise.reject(new Error('injected: gone after admission')); } return orig.call(this, kind, body); });
    await W.get('C').decideMove(true);
    await sleep(25_000);
    console.log('R4w1 injected failures:', thrown, '| C in X:', (await W.setIdOf('C')) === X, '| A lists C:', xHas('C'));
  }, 120_000);
  it('w2: B killed after the admission, before the welcome, then restarted', async () => {
    guardHome(); const { X } = await start();
    const orig = MeshService.prototype.signAndPublish; let killed = false;
    vi.spyOn(MeshService.prototype, 'signAndPublish').mockImplementation(function (this: MeshService, kind: string, body: any) { if (kind === 'moved-welcome' && !killed) { killed = true; return Promise.reject(new Error('injected kill')); } return orig.call(this, kind, body); });
    await W.get('C').decideMove(true);
    await until(() => killed, 'kill window', 30_000);
    vi.restoreAllMocks();
    await W.stop('B'); await W.boot('B', { moveConsent: 'ask' });
    await until(async () => (await W.setIdOf('C')) === X, 'C converges after B restart', 60_000).then(() => console.log('R4w2 kill window hit =', killed, '; C moved after B restart; A active count', W.get('A').status().activeDevices.length), () => console.log('R4w2 C DID NOT move after B restart; A lists C:', xHas('C')));
  }, 200_000);
  it('w3: C killed after saving its yes but before the yes entry reached its log', async () => {
    guardHome(); const { X } = await start();
    const orig = RosterStore.prototype.append; let killed = false;
    const cdir = W.devs.get('C')!.dir;
    vi.spyOn(RosterStore.prototype, 'append').mockImplementation(function (this: any, e: any) { if (!killed && e.kind === 'moved-accept' && String(this.file).includes(cdir)) { killed = true; return Promise.reject(new Error('injected kill')); } return orig.call(this, e); });
    await W.get('C').decideMove(true).catch(() => undefined);
    console.log('R4w3 kill injected:', killed);
    vi.restoreAllMocks();
    await W.stop('C'); await W.boot('C', { moveConsent: 'ask' }); await W.ready('C');
    await sleep(20_000);
    console.log('R4w3 after restart: C pending prompt =', JSON.stringify(W.get('C').pendingMove()?.fromName ?? null), '| C in X =', (await W.setIdOf('C')) === X, '| C notice =', JSON.stringify(W.get('C').status().leftInOldSet), '| A lists C =', xHas('C'));
  }, 200_000);
  it('w4: C killed right after its yes is published; restarted before the welcome', async () => {
    guardHome(); const { X } = await start();
    await W.get('C').decideMove(true);
    await W.stop('C');
    await sleep(6000);
    console.log('R4w4 while C is down: A lists C =', xHas('C'));
    await W.boot('C', { moveConsent: 'ask' });
    await until(async () => (await W.setIdOf('C')) === X, 'C follows after restart', 60_000).then(() => console.log('R4w4 C followed after restart'), () => console.log('R4w4 C did NOT follow'));
  }, 200_000);
});
