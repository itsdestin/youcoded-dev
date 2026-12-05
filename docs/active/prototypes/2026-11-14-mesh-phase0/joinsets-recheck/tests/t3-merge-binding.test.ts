// ATTACK 5: legacySetIds. (a) who may sign `merge`; (b) the effect of removing the device that signed it.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { makeSet, guardHome } from './kit';
import { makeAddEntry, makeRemoveEntry, seenForNextEntry, verifyRosterLog } from '@src/main/mesh/crypto/roster';
import { legacySetIds, makeMergeEntry } from '@src/main/mesh/join-sets';
import { generateIdentity } from '@src/main/mesh/crypto/identity';
import { cc } from '@src/main/mesh/store/fixtures';
import { JoinWorld, until, sleep } from '@t/mesh/join-world';

describe('T3a who may sign merge (function level)', () => {
  it('any ordinary member can sign a merge naming ANY set ids, with no join having happened', () => {
    const X = makeSet(3, 'X'); const M = X.ids[2];
    const fake = [Buffer.alloc(32, 7), Buffer.alloc(32, 9)];
    const e = makeMergeEntry(M, fake, seenForNextEntry(X.log, M.deviceId), 50);
    const log = [...X.log, e];
    const got = legacySetIds(log, verifyRosterLog(log));
    console.log('T3a: member-forged merge accepted, ids:', got.length);
    expect(got.length).toBe(2);
  });
  it('a merge signed by a device that is later REMOVED stops counting (even though it was signed long before the removal)', () => {
    const X = makeSet(3, 'X'); const J = X.ids[2]; const real = [Buffer.alloc(32, 5)];
    const e = makeMergeEntry(J, real, seenForNextEntry(X.log, J.deviceId), 50);
    const rm = makeRemoveEntry(X.ids[0], J.deviceId, seenForNextEntry([...X.log, e], X.ids[0].deviceId), 60);
    const l1 = [...X.log, e]; const l2 = [...X.log, e, rm];
    const before = legacySetIds(l1, verifyRosterLog(l1)).length; const after = legacySetIds(l2, verifyRosterLog(l2)).length;
    console.log(`T3b: legacy ids before removing the joiner: ${before}, after: ${after}`);
    expect([before, after]).toEqual([1, 1]); // PORTED: fixed behaviour
  });
});

const S2 = '7d2c91aa-3b4e-4c55-8a10-5f6e7d8c9b01'; const S1 = '0b8f3e52-6c1e-4f0a-9d57-3a1c2e4b7f10';
const exchange = (n: number, sessionId: string) => [cc.user(`question ${n}`, { sessionId }), cc.block(`m${n}a`, 'end_turn', 'text', { sessionId }), cc.turnDuration()];
const chatPath = (claudeDir: string, id: string): string => { const d = path.join(claudeDir, '-synthetic-project'); fs.mkdirSync(d, { recursive: true }); return path.join(d, `${id}.jsonl`); };
let W: JoinWorld; afterEach(async () => { await W?.close(); });
describe('T3b end to end: the joiner is removed later (an old laptop retired), what happens to its chats on the host after a restart?', () => {
  it('real services', async () => {
    guardHome();
    W = await new JoinWorld().init();
    await W.boot('A'); await W.boot('B'); await W.boot('D');
    await W.get('A').createSet(); await W.get('B').createSet(); await W.ready('A'); await W.ready('B');
    fs.writeFileSync(chatPath(W.devs.get('A')!.claudeDir, S1), Buffer.concat(exchange(1, S1)));
    fs.writeFileSync(chatPath(W.devs.get('B')!.claudeDir, S2), Buffer.concat(exchange(1, S2)));
    await W.get('A').chatFeedPoke(); await W.get('B').chatFeedPoke();
    await W.pair('A', 'B');
    await until(async () => (await W.get('A').chats()).some((c) => c.chatId === `claude-code:${S2}` && c.versions.length === 1 && c.versions[0].lines > 0), 'A holds B chat', 40_000);
    const versionsBefore = (await W.get('A').chats()).map((c) => `${c.chatId}:${c.versions.map((v) => v.version.slice(0, 6) + '/' + v.lines).join(',')}`).sort();
    console.log('T3c before removal, A holds:', versionsBefore.join(' | '));
    // an unrelated third device so the set keeps a quorum, then A removes B
    await W.get('A').removeDevice(W.deviceId('B'));
    await sleep(3000);
    await W.stop('A'); await W.boot('A');
    await W.ready('A'); await sleep(3000);
    const after = (await W.get('A').chats()).map((c) => `${c.chatId}:${c.versions.map((v) => v.version.slice(0, 6) + '/' + v.lines).join(',')}`).sort();
    console.log('T3c after removal+restart, A holds:', after.join(' | '));
    console.log('T3c B chat still listed on A:', after.some((x) => x.includes(S2)));
    const walk = (d: string): number => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.tmp') ? 0 : 1), 0) : 0;
    console.log('T3c files under A/mesh/store (bytes kept on disk):', walk(path.join(W.devs.get('A')!.dir, 'mesh', 'store')));
    expect(after.find((x) => x.includes(S2))!.endsWith(':')).toBe(true); // chat listed with NO versions: unreachable
  }, 120_000);
  it('JOIN-SPECIFIC: companion C (still a member) wrote a chat in the old set; the joiner B is removed later; C chat on the host after restart', async () => {
    guardHome();
    W = await new JoinWorld().init();
    await W.boot('A'); await W.boot('B'); await W.boot('C');
    await W.makeSet('B', 'C'); await W.get('A').createSet(); await W.ready('A');
    const S3 = '5e5e5e5e-1111-4222-8333-444455556666';
    fs.writeFileSync(chatPath(W.devs.get('C')!.claudeDir, S3), Buffer.concat(exchange(1, S3)));
    await W.get('C').chatFeedPoke();
    await W.pair('A', 'B');
    await W.settle(['A', 'B', 'C'], 60_000);
    await until(async () => (await W.get('A').chats()).some((c) => c.chatId === `claude-code:${S3}` && c.versions.length === 1 && c.versions[0].lines > 0), 'A holds C chat', 60_000);
    const fmt = async () => (await W.get('A').chats()).map((c) => `${c.chatId.slice(-6)}:${c.versions.length}`).join(' | ');
    console.log('T3e before removing B, A holds:', await fmt());
    await W.get('A').removeDevice(W.deviceId('B')); await sleep(3000);
    console.log('T3e right after removal (no restart), A holds:', await fmt());
    await W.stop('A'); await W.boot('A'); await W.ready('A'); await sleep(3000);
    const after = await fmt();
    console.log('T3e after restart, A holds:', after, '| C is still an active member:', W.get('A').status().activeDevices.includes(W.deviceId('C')));
    expect(after).toContain('556666:1'); // PORTED: fixed behaviour
    // and a chat C starts now (its ids still derive from the old set's id)
    const S4 = '4a4a4a4a-1111-4222-8333-444455557777';
    fs.writeFileSync(chatPath(W.devs.get('C')!.claudeDir, S4), Buffer.concat(exchange(1, S4)));
    await W.get('C').chatFeedPoke(); await sleep(8000);
    const got = (await W.get('A').chats()).find((c) => c.chatId === `claude-code:${S4}`);
    expect(!!got && got.versions.length > 0).toBe(true); console.log('T3e NEW chat from C after B removed reaches A:', !!got && got.versions.length > 0, '| C own view lines:', (await W.get('C').chats()).filter((c) => c.chatId.endsWith('557777')).map((c) => c.versions.length));
  }, 180_000);
  it('CONTROL (pre-existing behaviour, not a join bug): same flow but B had NO set of its own: the REMOVED device\'s own chat also has no reachable version after restart', async () => {
    guardHome();
    W = await new JoinWorld().init();
    await W.boot('A'); await W.boot('B');
    await W.get('A').createSet(); await W.ready('A');
    fs.writeFileSync(chatPath(W.devs.get('A')!.claudeDir, S1), Buffer.concat(exchange(1, S1)));
    await W.get('A').chatFeedPoke();
    await W.pair('A', 'B'); await W.settle(['A', 'B']);
    fs.writeFileSync(chatPath(W.devs.get('B')!.claudeDir, S2), Buffer.concat(exchange(1, S2)));
    await W.get('B').chatFeedPoke();
    await until(async () => (await W.get('A').chats()).some((c) => c.chatId === `claude-code:${S2}` && c.versions.length === 1 && c.versions[0].lines > 0), 'A holds B chat', 40_000);
    await W.get('A').removeDevice(W.deviceId('B')); await sleep(3000);
    await W.stop('A'); await W.boot('A'); await W.ready('A'); await sleep(3000);
    const after = (await W.get('A').chats()).map((c) => `${c.chatId}:${c.versions.length}`);
    console.log('T3d CONTROL after removal+restart:', after.join(' | '));
    expect(after.find((x) => x.includes(S2))!.endsWith(':0')).toBe(true); // removed writer's versions are dropped on any reload; the join-specific loss is T3e (a member that was NOT removed)
  }, 120_000);
});
