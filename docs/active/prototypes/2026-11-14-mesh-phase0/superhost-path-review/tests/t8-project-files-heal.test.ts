// Project-file bundles are a durable frame kind: chunks (durable, to one device) then a live tip. Is a dropped-but-"acknowledged" bundle ever re-sent without a restart or a new edit?
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { serviceWorld } from '@t/mesh/service-world';
import { tmp } from '@t/mesh/helpers';
import { OFFER, two, type World } from './kit';

let W: World;
afterEach(async () => { await W?.stopAll(); });

describe('project files + keeper path', () => {
  for (const drop of [false, true]) it(`${drop ? 'offers dropped (acked) while A edits, then restored' : 'control: no dropping'}`, async () => {
    const r = await two((n, o) => (W = serviceWorld(n, o)), { keeperPath: true, keepers: ['S'], files: true }); const { A, S } = r; W = r.W;
    const spaceOf = (n: string) => { const root = path.join(tmp(`files-${n}-`), 'work'); fs.mkdirSync(root, { recursive: true }); return { id: 'project:p1', kind: 'project' as const, root }; };
    const sa = spaceOf('A'); const ss = spaceOf('S');
    const pa = await A.svc.registerProject(sa, 'p1'); const ps = await S.svc.registerProject(ss, 'p1');
    const round = async (): Promise<void> => { await pa.pump(); await ps.pump(); };
    await W.until(() => W.hub.holdingOn === false, 'holding off', 60_000, 500);
    let dropping = drop; let n = 0;
    const orig = A.carrier.pass.bind(A.carrier);
    A.carrier.pass = (g: string, to: string, f: Uint8Array) => {
      if (dropping && g === OFFER && f[0] === 1) { const glen = f[9]; const wire = Buffer.from(f.subarray(10 + glen)); const ng = Buffer.from('roster'); n++; return orig(g, to, Buffer.concat([Buffer.from([1]), Buffer.from(f.subarray(1, 9)), Buffer.from([ng.length]), ng, wire])); }
      return orig(g, to, f);
    };
    fs.writeFileSync(path.join(sa.root, 'notes.txt'), 'written on A\n');
    for (let i = 0; i < 6; i++) { await round(); await W.elapse(2_000, 1_000); }
    console.log('RESULT8 drop=', drop, 'dropped offers', n, 'S has file after attack window:', fs.existsSync(path.join(ss.root, 'notes.txt')));
    dropping = false;
    const t = await W.until(async () => { await round(); return fs.existsSync(path.join(ss.root, 'notes.txt')); }, 'file reaches S', 300_000, 1000).then((x) => x, () => -1);
    console.log('RESULT8 drop=', drop, 'after restoring: file reached S in', t, 'virtual ms (-1 = never within 300 s)');
    if (!drop) expect(t).toBeGreaterThanOrEqual(0);
  });
});
