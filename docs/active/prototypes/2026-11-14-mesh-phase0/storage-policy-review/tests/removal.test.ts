// Review scenario 1b (user action, no attacker): the user removes the only keep-everything device after the phone let chats go.
import { afterEach, expect, it } from 'vitest';
import { CHAT, log, setup, type Rig } from './lib';
let R: Rig; afterEach(async () => { await R?.W.stopAll(); });
it('removing the only anchor from the phone: what does the phone say, and is anything warned at removal time?', async () => {
  R = await setup(['A', 'B'], ['B']); await R.age(31);
  expect((await R.drive(R.W.devs.B.svc.storageSweep())).letGo).toEqual([CHAT]);
  const a = R.W.devs.A.svc.status().deviceId;
  const out = await R.W.devs.B.svc.removeDevice(a);                       // note: nothing here lists "N chats exist only on that device"
  await R.W.elapse(60_000, 2_000);
  const open = await R.drive(R.W.devs.B.svc.openChat(CHAT));
  log('removal: removeDevice =', out, 'B storageMode =', R.W.devs.B.svc.storageMode(), 'B.openChat =', open, 'stored =', await R.stored('B'));
  expect(open.status).toBe('unreachable');
});
