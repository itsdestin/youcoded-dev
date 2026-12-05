// SECRET DELIVERY: who can obtain X's secret. Cases: (a) a listed companion that NEVER answers, (b) one that was removed in the old set BEFORE it answered, (c) the gateway's lifetime across restarts.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';
import { toHex } from '@src/main/mesh/crypto/bytes';
import { guardHome } from './kit';

let W: JoinWorld; afterEach(async () => { await W?.close(); });
async function start() {
  W = await new JoinWorld().init();
  for (const n of ['A', 'B', 'C', 'R']) await W.boot(n, { moveConsent: 'ask' });
  await W.makeSet('B', 'C', 'R'); await W.get('A').createSet(); await W.ready('A');
  const X = await W.setIdOf('A'); const Y = await W.setIdOf('B');
  await W.pair('A', 'B', { waitDone: false });
  await until(() => !!W.get('C').pendingMove() && !!W.get('R').pendingMove(), 'C and R asked', 40_000);
  return { X, Y };
}
const gw = (Y: string) => { const f = path.join(W.devs.get('B')!.dir, 'mesh', 'sets', Y, 'gateway.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const xHas = (n: string) => W.get('A').status().activeDevices.includes(W.deviceId(n));

describe('R3 secret delivery', () => {
  it('(a) R never answers: not in X, holds no X secret, gateway stays; survives a restart of B; (c) lifetime', async () => {
    guardHome(); const { X, Y } = await start();
    await W.get('C').decideMove(true);
    await until(async () => (await W.setIdOf('C')) === X, 'C moved', 60_000);
    await sleep(15_000);
    const g = gw(Y);
    console.log('R3a R in X:', xHas('R'), '| R set still old:', (await W.setIdOf('R')) === Y, '| R secrets gens:', (await W.get('R').keys.load())!.secrets.size, '| gateway state:', JSON.stringify({ done: g?.done, welcomed: g?.welcomed.length, declined: g?.declined.length }), '| gateway running:', W.get('B').status && (W.get('B') as any).stopGatewaysProbe);
    // restart B: is the gateway started again?
    await W.stop('B'); await W.boot('B', { moveConsent: 'ask' }); await W.ready('B');
    await sleep(5000);
    const logs = W.logs.filter((l) => l.startsWith('B ') && l.includes('gateway-started')).length;
    console.log('R3c B restarted: gateway-started log lines on B so far =', logs, '| gateway.json done =', gw(Y)?.done);
    console.log('R3c any expiry field in gateway.json:', Object.keys(gw(Y)!).join(','));
    // R finally says yes, days later
    await W.get('R').decideMove(true);
    await until(async () => (await W.setIdOf('R')) === X, 'R moved late', 60_000).then(() => console.log('R3c late yes still honoured: R is in X'), () => console.log('R3c late yes NOT honoured'));
    expect(xHas('C')).toBe(true);
  }, 300_000);

  it('(b) R is removed in the old set before it answers: its yes does not bring it', async () => {
    guardHome(); const { X, Y } = await start();
    const t = (m: string) => console.log('R3b', m, new Date().toISOString().slice(14, 23));
    await Promise.race([W.get('C').removeDevice(W.deviceId('R')).then(() => t('removeDevice returned')), sleep(20000).then(() => t('removeDevice STILL PENDING after 20s'))]);
    await sleep(3000);
    t(`R state: ${JSON.stringify({ removed: W.get('R').status().removed })}`);
    const dec = W.get('C').decideMove(true).then((r) => t('C decideMove returned ' + r));
    await Promise.race([dec, sleep(20000).then(() => t('C decideMove STILL PENDING after 20s'))]);
    await sleep(25000);
    const g = gw(Y);
    t(`C in X: ${(await W.setIdOf('C')) === X} | R in X: ${xHas('R')} | gateway ${JSON.stringify({ done: g?.done, welcomed: g?.welcomed.length, declined: g?.declined.length })} | C pending ${JSON.stringify(W.get('C').pendingMove()?.fromName ?? null)} | B roster-in-old-set removed count ${(W.get('B').status().removedDevices ?? []).length}`);
    console.log('R3b log tail:', W.logs.filter((l) => /gateway|move|removed|generation/.test(l)).slice(-12).join(' || ').slice(0, 1500));
    expect(xHas('R')).toBe(false);
  }, 150_000);
});
