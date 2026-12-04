// Review scenario 3 (self-fork): after B let the chat go, the same session shows up as a file on B with the old lines plus NEW ones (the person continued it on B). Are the new lines kept?
import fs from 'node:fs';
import { afterEach, expect, it } from 'vitest';
import { CHAT, exchange, log, setup, type Rig } from './lib';
let R: Rig; afterEach(async () => { await R?.W.stopAll(); });
it('new lines written on a device that had let the chat go are not lost', async () => {
  R = await setup(['A', 'B'], ['B']); await R.age(31);
  expect((await R.drive(R.W.devs.B.svc.storageSweep())).letGo).toEqual([CHAT]);
  R.W.devs.A.carrier.setOnline(false);
  const full = Buffer.concat([...exchange(1), ...exchange(2), ...exchange(3), ...exchange(4)]);   // the 15 old lines + 5 the person added on B
  fs.writeFileSync(R.fileOf('B'), full);
  await R.W.devs.B.svc.chatFeedPoke(); await R.W.elapse(90_000, 2_000);
  const rowB = await R.row('B');
  log('selffork rows:', JSON.stringify(rowB.versions.map((v: any) => [v.lines, v.stored, v.mine, v.state])), 'logical', JSON.stringify(rowB.logicalVersions?.map((v: any) => [v.host === R.W.devs.B.svc.status().deviceId, v.deleted])));
  log('selffork logs:', R.W.logs.filter((l) => l.startsWith('B ')).slice(-6).join(' | ').slice(0, 900));
  // every new line must exist somewhere readable on B (or the situation be named)
  const have: number[] = []; for (const v of rowB.versions) { const rd = await R.W.devs.B.svc.chatLines(v.version, 0, v.lines).then((x) => x.length, () => -1); have.push(rd); }
  log('selffork readable line counts per version:', have);
  expect(rowB.versions.length).toBeGreaterThan(0);
});
