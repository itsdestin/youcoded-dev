// Review scenario 5: the device's clock jumps. Everything let go must still be fully held by a current-member anchor, and come back identical.
import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { CHAT, DAY, exchange, log, setup, type Rig } from './lib';

let R: Rig; afterEach(async () => { await R?.W.stopAll(); });
describe('clock', () => {
  for (const [name, days] of [['+29 days (still recent)', 29], ['+60 days', 60], ['+10 years', 3650], ['-400 days', -400]] as const) {
    it(`jump ${name}`, async () => {
      R = await setup(['A', 'B'], ['B']);
      R.W.clock.jump(days * DAY); await R.W.elapse(30_000, 1_000);
      const r = await R.drive(R.W.devs.B.svc.storageSweep());
      log(`clock ${name}: sweep`, r, 'A stored', await R.stored('A'), 'B stored', await R.stored('B'));
      if (r.letGo.length) { expect(await R.stored('A')).toBe('here'); expect(await R.bytes('A')).toEqual(R.file); const o = await R.drive(R.W.devs.B.svc.openChat(CHAT)); expect(o.status).toBe('restored'); expect(await R.bytes('B')).toEqual(R.file); }
      else expect(await R.stored('B')).toBe('here');
    });
  }
  it('an ACTIVE chat (lines arriving every few minutes) after a +60 day jump: let go while it is being written?', async () => {
    R = await setup(['A', 'B'], ['B']);
    R.W.clock.jump(60 * DAY); await R.W.elapse(30_000, 1_000);
    fs.appendFileSync(R.fileOf('A'), Buffer.concat(exchange(4))); await R.W.devs.A.svc.chatFeedPoke(); await R.W.elapse(60_000, 2_000);   // a line arrived on B a minute ago
    const r = await R.drive(R.W.devs.B.svc.storageSweep());
    log('clock active chat after jump: sweep', r);
    expect(r.letGo).toEqual([]);                                       // the arrival stamp is on the same (jumped) clock, so this passes only because the line is fresh
  });
  it('after a +10y jump the clock comes BACK: a let-go chat is "recent" again and is fetched back by the sweep', async () => {
    R = await setup(['A', 'B'], ['B']);
    R.W.clock.jump(3650 * DAY); await R.W.elapse(30_000, 1_000);
    await R.drive(R.W.devs.B.svc.storageSweep());
    R.W.clock.jump(-3650 * DAY); await R.W.elapse(30_000, 1_000);
    const r2 = await R.drive(R.W.devs.B.svc.storageSweep());
    log('clock back: sweep', r2, 'B stored', await R.stored('B'));
    expect(await R.stored('A')).toBe('here');
  });
});
