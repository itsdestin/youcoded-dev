// A LEGIT join, then everything the findings 2, 4, 7 and the replay/reorder questions need, with real services in the product's default consent ('ask').
// X={A}; Y={B,C,M}; B joins A. During A's prompt a late device E is admitted to Y by C. C says yes, M says no, E was never listed.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';
import { makeMovedEntry } from '@src/main/mesh/join-sets';
import { seenForNextEntry, type SignedEntry } from '@src/main/mesh/crypto/roster';
import { openSecret } from '@src/main/mesh/crypto/keygen';
import { asMap } from '@src/main/mesh/crypto/cbor';
import { toHex } from '@src/main/mesh/crypto/bytes';
import { guardHome } from './kit';

let W: JoinWorld; afterEach(async () => { await W?.close(); });
const pub = async (from: string, e: SignedEntry) => { await W.get(from).roster.append(e); await (W.get(from) as any).publishRoster([e]); };

describe('R2 legit join with ask', () => {
  it('prompt content, no-answer, late device, secret delivery, replay of the moved body, gateway lifetime', async () => {
    guardHome();
    W = await new JoinWorld().init();
    for (const n of ['A', 'B', 'C', 'M', 'E']) await W.boot(n, { moveConsent: 'ask' });
    await W.makeSet('B', 'C', 'M'); await W.get('A').createSet(); await W.ready('A');
    const X = await W.setIdOf('A'); const Y = await W.setIdOf('B');
    const A = W.get('A'); const B = W.get('B');
    const { code } = await A.openPairingViaRelay();
    await B.joinWithCode(code);
    await until(() => !!A.pairingPrompt(), 'host prompt');
    const hp = A.pairingPrompt()!;
    console.log('R2 host sees joining devices:', hp.joining!.devices.map((d) => d.name).sort().join(','));
    await W.pair('C', 'E');                          // late device, after B declared its list
    await A.hostPairingDecide(hp.conn, true);
    await until(() => !!B.joinPrompt(), 'joiner prompt');
    B.joinDecide(true);
    await until(() => !!W.get('C').pendingMove() && !!W.get('M').pendingMove(), 'C and M asked', 30_000);
    const q = W.get('C').pendingMove()!;
    console.log('R2 C is shown: from', q.fromName, '| to-set', q.toSet.slice(0, 8), '| devices', q.devices.map((d) => `${d.name}/${d.fingerprint}${d.known ? '' : ' UNSEEN'}`).join(', '));
    await until(() => !!W.get('E').status().leftInOldSet, 'E told', 20_000).catch(() => console.log('R2 E NOT told within 20s; E pending=', W.get('E').pendingMove()));
    console.log('R2 E notice (left behind):', JSON.stringify(W.get('E').status().leftInOldSet));
    // M says no, C says yes
    await W.get('M').decideMove(false);
    await sleep(2000);
    console.log('R2 after M no, before C answers: A active =', A.status().activeDevices.length, '(A + B only expected = 2)');
    await W.get('C').decideMove(true);
    await until(async () => (await W.setIdOf('C')) === X, 'C moved', 60_000);
    await sleep(4000);
    const aAct = A.status().activeDevices;
    const names: Record<string, string> = Object.fromEntries(['A', 'B', 'C', 'M', 'E'].map((n) => [W.deviceId(n), n]));
    console.log('R2 X members:', aAct.map((i) => names[i]).sort().join(','), '| M set unchanged:', (await W.setIdOf('M')) === Y, '| E set unchanged:', (await W.setIdOf('E')) === Y);
    // can M open the secret sealed for C (it can read the moved-welcome in the old room)?
    const Mk = (await W.get('M').keys.load())!;
    const xSecret = (await A.keys.load())!.secrets.get(1)!;
    let mLeak = 'no moved-welcome in M log';
    for (const e of W.get('M').roster.entries.filter((e) => e.kind === 'moved-welcome')) {
      const b = asMap(e.body, 'w'); const sec = asMap(b.secrets, 's');
      try { openSecret(Mk.identity.agreeSecret, sec['1'] as Buffer, b.to as Buffer, 1, e.device, Mk.identity.deviceId); mLeak = 'M OPENED IT'; } catch { mLeak = 'M cannot open the secret sealed to C'; }
      console.log('R2 welcome in the old room: contains raw new-set secret bytes =', Buffer.from(JSON.stringify(Object.values(b))).includes(xSecret), '| roster names in clear:', (b.roster as unknown[]).length, 'entries');
    }
    console.log('R2 M secret check:', mLeak, '| M keys hold only old set:', toHex(Mk.setId!) === Y, 'gens', Mk.secrets.size);
    console.log('R2 M log has any sealed blob addressed to M?:', W.get('M').roster.entries.some((e) => e.kind.startsWith('moved') && JSON.stringify(asMap(e.body, 'b').secrets ?? {}).includes(toHex(Mk.identity.deviceId))));
    // replay: M copies B's real moved body into its own entry; E (not listed, never asked) and C (already moved) read it
    const realMoved = W.get('M').roster.entries.find((e) => e.kind === 'moved')!;
    const replay = makeMovedEntry(Mk.identity, realMoved.body as never, seenForNextEntry(W.get('M').roster.entries, Mk.identity.deviceId), Date.now());
    const eIgn = W.get('E').status().ignoredMoves;
    await pub('M', replay);
    await sleep(3000);
    console.log('R2 replay by M of B\'s body: E ignoredMoves', eIgn, '->', W.get('E').status().ignoredMoves, '| E pending:', W.get('E').pendingMove() ? 'PROMPT' : 'none', '| E leftInOldSet:', JSON.stringify(W.get('E').status().leftInOldSet));
    // gateway lifetime on B
    const gwDir = path.join(W.devs.get('B')!.dir, 'mesh', 'sets', Y);
    const gj = JSON.parse(fs.readFileSync(path.join(gwDir, 'gateway.json'), 'utf8'));
    console.log('R2 gateway state on B:', JSON.stringify({ done: gj.done, welcomed: gj.welcomed.map((i: string) => names[i]), declined: gj.declined.map((i: string) => names[i]) }));
    console.log('R2 B gateway files:', fs.readdirSync(gwDir, { recursive: true } as any).join(' '));
    expect(aAct.includes(W.deviceId('C'))).toBe(true);
  }, 240_000);
});
