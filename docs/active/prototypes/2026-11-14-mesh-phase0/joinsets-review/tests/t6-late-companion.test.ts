// ATTACK 1: a device added to the joiner's set AFTER both people looked at the lists (but before the merge is built) is still carried into the host's set.
import { afterEach, describe, expect, it } from 'vitest';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';
import { guardHome } from './kit';

let W: JoinWorld; afterEach(async () => { await W?.close(); });
describe('T6 late companion', () => {
  it('real services: D is admitted to Y by C while A\'s person is still looking at the prompt that listed only B and C', async () => {
    guardHome();
    W = await new JoinWorld().init();
    await W.boot('A'); await W.boot('B'); await W.boot('C'); await W.boot('D');
    await W.makeSet('B', 'C'); await W.get('A').createSet(); await W.ready('A');
    const A = W.get('A'); const B = W.get('B');
    const { code } = await A.openPairingViaRelay();
    await B.joinWithCode(code);
    await until(() => !!A.pairingPrompt(), 'host prompt');
    const prompt = A.pairingPrompt()!;
    const shown = prompt.joining!.devices.map((d) => d.name).sort();
    console.log('T6 host person sees joining devices:', shown.join(','));
    // meanwhile: C (in Y) admits a brand-new device D; the joining device B learns of it
    await W.pair('C', 'D');
    await until(() => B.status().activeDevices.length === 3, 'B hears about D', 30_000);
    // now both people approve what they were shown
    await A.hostPairingDecide(prompt.conn, true);
    await until(() => !!B.joinPrompt(), 'joiner prompt');
    console.log('T6 joiner person sees host devices:', B.joinPrompt()!.host.devices.map((d) => d.name).join(','), '| mine:', B.joinPrompt()!.mine.devices.map((d) => d.name).sort().join(','));
    B.joinDecide(true);
    await until(() => B.joinStatus().done || !!B.joinStatus().failed, 'B done', 60_000);
    await sleep(8000);
    const names = A.status().activeDevices.length;
    const dSet = await W.setIdOf('D'); const aSet = await W.setIdOf('A');
    console.log(`T6 after join: A sees ${names} active devices; D now in A's set: ${dSet === aSet}`);
    expect(shown).toEqual(['B', 'C']);
    expect(dSet === aSet).toBe(true);
  }, 240_000);
});
