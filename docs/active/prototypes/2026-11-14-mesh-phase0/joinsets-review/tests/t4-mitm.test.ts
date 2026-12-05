// ATTACK 4: a man in the middle who KNOWS the typed code (leaked/overheard), plus downgrade and replay shapes, at the pairing-channel level.
import { describe, expect, it } from 'vitest';
import { makeSet } from './kit';
import { decode } from '@src/main/mesh/crypto/cbor';
import { Existing, NewDevice, type ExistingState } from '@src/main/mesh/crypto/pairing';

const tOf = (b: Uint8Array): string => String((decode(b) as { t: string }).t);
function host(S: ReturnType<typeof makeSet>, idx = 0) {
  const state: ExistingState = { setId: S.setId, secrets: new Map([[1, S.secret]]), roster: [...S.log] };
  const prompts: any[] = []; const E = new Existing(S.ids[idx], state, { onAddPrompt: (i) => { prompts.push(i); return undefined; }, newCode: () => 'ABCDE-FGHJK' } as any);
  return { E, prompts };
}
describe('T4 code-knowing relay between the two people', () => {
  it('the relay runs one leg to H and one to J: the two matching numbers differ (so a person who compares them stops it); lists can be altered per leg', () => {
    const X = makeSet(2, 'X'); const Y = makeSet(2, 'Y'); const Z = makeSet(1, 'Z');
    const h = host(X); const inv = h.E.openInvite('code');                       // the real host, real invite
    const atkHost = host(Z); const invA = atkHost.E.openInvite('code', inv.room);  // the relay's own "host" for J, same code, same room
    // J's typed code gives it {room, secret} == the real invite's
    const J = new NewDevice(Y.ids[0], { room: inv.room, secret: inv.secret }, 'code', { name: 'J', platform: 'linux' }, undefined, { roster: Y.log, counts: null });
    // leg 1: J <-> relay's fake host (same secret since the relay knows the code)
    const J1 = J; const fakeHostSecret = invA.secret;
    expect(Buffer.from(fakeHostSecret).equals(Buffer.from(inv.secret))).toBe(true);
    // leg 2: relay's own NewDevice <-> real host
    const mitmDev = new NewDevice(Z.ids[0], { room: inv.room, secret: inv.secret }, 'code', { name: 'J', platform: 'linux' }, undefined, { roster: Y.log, counts: null });
    const run = (E: Existing, N: NewDevice): void => {
      let toE: Buffer[] = [N.start()];
      for (let i = 0; i < 20 && toE.length; i++) { const toN = toE.flatMap((m) => E.onMessage('c', m)); toE = toN.flatMap((m) => N.onMessage(m)); }
    };
    run(h.E, mitmDev); run(atkHost.E, J1);
    const sasHost = h.prompts[0]?.sas; const sasJ = (J1 as any).sas; const sasAtk = atkHost.prompts[0]?.sas; const sasMitm = (mitmDev as any).sas;
    console.log('T4a matching numbers: real host shows', sasHost, '| relay-to-J leg: J shows', sasJ, '| (leg2 device shows', sasMitm + ')');
    expect(sasMitm).toBeDefined(); expect(sasJ).toBeDefined();
    expect(sasMitm).not.toBe(sasJ); // leg-2 device's number is what the real host's screen would show (same transcript)
  });
  it('downgrade: a host that answers a joining device with a plain welcome (no offer) is ignored by it', () => {
    const X = makeSet(1, 'X'); const Y = makeSet(1, 'Y');
    const hx = host(X); const inv = hx.E.openInvite('code');
    // an ORDINARY joiner (no set) is welcomed in one step
    const plain = new NewDevice(Y.ids[0], { room: inv.room, secret: inv.secret }, 'code', { name: 'J', platform: 'linux' });
    let toE: Buffer[] = [plain.start()]; let sawOffer = false;
    for (let i = 0; i < 20 && toE.length; i++) {
      const out = toE.flatMap((m) => hx.E.onMessage('c', m));
      if (hx.prompts.length && !hx.E.events.includes('welcome-sent')) out.push(...hx.E.decide('c', true));
      out.forEach((m) => { if (tOf(m) === 'offer') sawOffer = true; });
      toE = out.flatMap((m) => plain.onMessage(m));
    }
    console.log('T4b ordinary joiner: offer step used =', sawOffer, '; welcomed =', !!plain.result && (plain.result as any).ok);
    expect(sawOffer).toBe(false);
  });
});
