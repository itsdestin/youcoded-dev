// F1: a relay that rewrites the group name inside an OFFER (the relay forwards those bytes and is assumed hostile) makes the receiving keeper say "stored" for a frame it threw away.
import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { serviceWorld } from '@t/mesh/service-world';
import { bytesOn, chatFile, exchange, linesOn, nl, OFFER, SESSION, CHAT, two, type World } from './kit';

let W: World;
afterEach(async () => { await W?.stopAll(); });

describe('F1 group rewrite', () => {
  it('two devices: the relay rewrites the group of A\'s offers to a group S follows: A forgets the frames, S never holds them, A shows nothing waiting, the relay holds nothing; once the rewriting stops the replicator heals it (A alive)', async () => {
    const r = await two((n, o) => (W = serviceWorld(n, o)));
    const { A, S } = r; W = r.W;
    await W.until(() => W.hub.holdingOn === false, 'automation turned holding off', 60_000, 500);
    const stored0 = W.hub.stored.length;
    const orig = A.carrier.pass.bind(A.carrier); let rewritten = 0; let on = true;
    A.carrier.pass = (g: string, to: string, f: Uint8Array) => {
      if (on && g === OFFER && f[0] === 1) {
        const glen = f[9]; const wire = Buffer.from(f.subarray(10 + glen)); const ng = Buffer.from('roster'); rewritten++;
        return orig(g, to, Buffer.concat([Buffer.from([1]), Buffer.from(f.subarray(1, 9)), Buffer.from([ng.length]), ng, wire]));
      }
      return orig(g, to, f);
    };
    const file = chatFile(A, SESSION);
    fs.writeFileSync(file, Buffer.concat([...exchange(SESSION, 1), ...exchange(SESSION, 2)]));
    await A.svc.chatFeedPoke();
    await W.elapse(120_000, 2_000);
    console.log('RESULT-ATTACK rewritten offers:', rewritten, 'S lines:', await linesOn(S, CHAT), 'A lines:', await linesOn(A, CHAT),
      'relay stored delta:', W.hub.stored.length - stored0, 'A waitingForSuperHost:', A.svc.status().waitingForSuperHost,
      'S rejects:', W.logs.filter((l) => l.startsWith('S frame-rejected')).length, 'A relay-off logs:', W.logs.filter((l) => l.startsWith('A relay-off')).length,
      'A send-retry logs:', W.logs.filter((l) => l.startsWith('A send-retry')).length);
    expect(rewritten).toBeGreaterThan(0);
    expect(await linesOn(S, CHAT)).toBe(0);                          // S threw the frames away ...
    expect(A.svc.status().waitingForSuperHost).toBe(false);          // ... and A shows nothing waiting
    // the attack stops: does it heal?
    on = false;
    await W.until(async () => (await bytesOn(S, CHAT)).equals(fs.readFileSync(file)), 'healed after the rewriting stopped', 300_000, 1000).then((t) => console.log('RESULT-HEAL virtual ms:', t), (e) => console.log('RESULT-NOHEAL', String(e).slice(0, 80)));
    console.log('RESULT-AFTER S lines', await linesOn(S, CHAT), 'of', nl(fs.readFileSync(file)));
  });
});
