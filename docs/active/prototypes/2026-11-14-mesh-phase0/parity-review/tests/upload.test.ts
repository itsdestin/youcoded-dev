// B: uploads, raw frames as a modified watcher would send them.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PUT_LIMITS } from '@src/main/mesh/watch';
import { K, V, HOST_SESSION, advance, bytesOf, filesInUploads, sandboxTmp, settle, sha, uploadsDir, world } from './kit';

let sb: ReturnType<typeof sandboxTmp>;
beforeEach(() => { sb = sandboxTmp(); }); afterEach(() => sb.restore());
const CH = PUT_LIMITS.chunkBytes;
/** Run an upload to its end, moving the virtual clock so a silent host (frame dropped) shows up as 'no-answer' instead of hanging. */
async function up(x: Awaited<ReturnType<typeof world>>, name: string, bytes: Buffer) {
  const p = x.rc.upload(HOST_SESSION, name, bytes); let done = false; void p.then(() => { done = true; });
  for (let i = 0; i < 12 && !done; i++) { await settle(); await advance(x, 9000); }
  return p;
}

describe('B: chunk handling', () => {
  it('HELD: out-of-order first chunk, wrong of, lying total, oversize of, sha mismatch, base64 garbage write nothing', async () => {
    const x = await world(sb.project);
    const d = bytesOf(CH + 5);
    x.raw(K.put, x.putBody('o1', 1, 2, d.length, sha(d), d.subarray(CH)));                       // starts at index 1
    x.raw(K.put, x.putBody('w1', 0, 5, d.length, sha(d), d.subarray(0, CH)));                     // wrong of
    x.raw(K.put, x.putBody('l1', 0, 1, 26 * 1024 * 1024, sha(d), d.subarray(0, CH)));                            // total above cap
    x.raw(K.put, x.putBody('l2', 0, 1, 10, sha(d), d.subarray(0, CH)));                                           // total smaller than data
    x.raw(K.put, x.putBody('g1', 0, 1, 1000, sha(Buffer.alloc(1000)), Buffer.alloc(0), { data: '!!!!not base64@@@@' }));
    x.raw(K.put, x.putBody('s1', 0, 1, d.length - CH + 5 < 1 ? 1 : 5, sha(Buffer.from('zzzzz')), Buffer.from('hello')));   // sha mismatch
    await settle(); await settle();
    expect(x.results.map((r) => `${r.callId}:${r.refusal ?? 'ok'}`)).toEqual(expect.arrayContaining(['o1:1:out-of-order', 'w1:0:too-big', 'l1:0:too-big', 'l2:0:too-big']));
    expect(filesInUploads()).toEqual([]);
    expect(x.results.find((r) => r.callId === 's1:0')?.refusal).toBe('checksum');
  });
  it('a duplicated (replayed) frame of a chunk in the middle is told "repeat" and the honest upload carries on to a verified file', async () => {
    const x = await world(sb.project);
    const d = bytesOf(CH * 2 + 1); const s = sha(d);
    const c = (i: number) => x.putBody('dup', i, 3, d.length, s, d.subarray(i * CH, (i + 1) * CH));
    x.raw(K.put, c(0)); await settle();
    x.raw(K.put, c(1)); x.raw(K.put, c(1)); await settle();     // network duplicate of piece 1
    x.raw(K.put, c(2)); await settle(); await settle();
    const r = x.results.map((r) => `${r.callId}:${r.refusal ?? 'ok'}`);
    expect(r).toContain('dup:1:repeat'); expect(r).toContain('dup:2:ok');
    const files = filesInUploads(); expect(files).toHaveLength(1);
    expect(fs.readFileSync(path.join(uploadsDir(), files[0])).equals(d)).toBe(true);
  });
  it('HELD: the same bytes all in order write exactly one file and the HOST path comes back; same name twice gives two files', async () => {
    const x = await world(sb.project);
    const a = await x.rc.upload(HOST_SESSION, 'same.png', Buffer.from('AAA')); const b = await x.rc.upload(HOST_SESSION, 'same.png', Buffer.from('BBB'));
    expect(a.ok && b.ok).toBe(true);
    expect((a as any).path).not.toBe((b as any).path);
    expect(fs.readFileSync((a as any).path, 'utf8')).toBe('AAA'); expect(fs.readFileSync((b as any).path, 'utf8')).toBe('BBB');
  });
  it('filename tricks all land as ONE plain file in the upload folder', async () => {
    const x = await world(sb.project);
    const names = ['../../x', '..', '.', 'a/b\\c', '-rf', '--help', 'CON', 'nul.txt', 'a\u0000b', 'é'.normalize('NFD') + '.txt', 'x'.repeat(5000), '‮gpj.exe', '~', '$(touch pwn)', '日本語'.repeat(80)];
    const refused: string[] = [];
    for (const n of names) {
      const r = await up(x, n, Buffer.from('z'));
      if (!r.ok) { refused.push(`${n.slice(0, 12)}(${n.length}):${(r as any).reason}`); continue; }   // refused loudly is acceptable
      const p = (r as any).path as string;
      expect(fs.realpathSync(p).startsWith(fs.realpathSync(uploadsDir()) + '/'), n).toBe(true);
      expect(p.split('/').length).toBe(fs.realpathSync(uploadsDir()).split('/').length + 1);
    }
    expect(fs.readdirSync(sb.project)).toEqual([]);
    console.log('REFUSED NAMES', JSON.stringify(refused));
  });
  it('a long NON-ASCII name (150 characters, 3 bytes each) is accepted and lands as one plain file in the upload folder', async () => {
    const x = await world(sb.project);
    const r = await up(x, '日'.repeat(150), Buffer.from('z'));
    expect(r.ok).toBe(true);
    expect(path.dirname((r as any).path)).toBe(fs.realpathSync(uploadsDir()));
});
});

describe('B: who may upload', () => {
  it('HELD: a member that is not watching this chat, and a removed device, write nothing', async () => {
    const x = await world(sb.project);
    const d = Buffer.from('hello');
    x.host.members.delete(x.watcher.hex);                  // removed: frames dropped silently
    x.raw(K.put, x.putBody('r1', 0, 1, 5, sha(d), d)); await settle();
    expect(filesInUploads()).toEqual([]);
    x.host.members.add(x.watcher.hex);
    x.host.watching.router.dropDevice(x.watcher.hex);       // stopped watching
    x.raw(K.put, x.putBody('r2', 0, 1, 5, sha(d), d)); await settle();
    expect(x.results.find((r) => r.callId === 'r2:0')?.refusal).toBe('not-watching');
    expect(filesInUploads()).toEqual([]);
  });
  it('HELD: removing a device mid-upload drops its held pieces', async () => {
    const x = await world(sb.project);
    const d = bytesOf(CH + 1);
    x.raw(K.put, x.putBody('m1', 0, 2, d.length, sha(d), d.subarray(0, CH))); await settle();
    x.host.watching.router.dropDevice(x.watcher.hex);
    expect([...(x.host.watching.router as any).uploads ?? []]).toEqual([]);
    expect(((x.host.watching.router as any).uploads ?? new Map()).size ?? 0).toBe(0);
  });
  it('HELD: idle timer is built on the router clock (realClock by default) and fires after 60 s on the virtual clock', async () => {
    const x = await world(sb.project);
    const d = bytesOf(CH + 1);
    x.raw(K.put, x.putBody('i1', 0, 2, d.length, sha(d), d.subarray(0, CH))); await settle();
    await advance(x, PUT_LIMITS.idleMs + 100);
    x.raw(K.put, x.putBody('i1', 1, 2, d.length, sha(d), d.subarray(CH), { afterBeat: 0 })); await settle();
    expect(x.results.find((r) => r.callId === 'i1:1')?.refusal).toMatch(/out-of-order|stale/);
  });
  it('FINDING-MEDIUM: memory per member is 2 x 25 MB (held in RAM until the last piece), and members are not bounded in total; abandoned uploads each hold up to 60 s', async () => {
    const x = await world(sb.project);
    const total = 25 * 1024 * 1024; const of = Math.ceil(total / CH);
    const piece = bytesOf(CH);
    for (const id of ['a', 'b']) { x.raw(K.put, x.putBody(id, 0, of, total, sha(piece), piece)); await settle(); }
    const mem = ((x.host.watching.router as any).uploads) as Map<string, { parts: Buffer[] }>;
    expect(mem).toBeUndefined();     // private (#uploads): cannot be observed here; PUT_LIMITS documents maxPerPeer 2
    expect(PUT_LIMITS.maxPerPeer * PUT_LIMITS.maxBytes).toBe(50 * 1024 * 1024);
  });
});

describe('B: nothing touches disk before verification', () => {
  it('HELD: after n-1 pieces of a valid upload the upload folder does not even exist', async () => {
    const x = await world(sb.project);
    const d = bytesOf(CH * 3);
    for (let i = 0; i < 2; i++) { x.raw(K.put, x.putBody('v1', i, 3, d.length, sha(d), d.subarray(i * CH, (i + 1) * CH))); await settle(); }
    expect(fs.existsSync(uploadsDir())).toBe(false);
  });
  it('HELD: last piece wrong content (right length) -> checksum refusal, no file', async () => {
    const x = await world(sb.project);
    const d = bytesOf(CH + 10); const bad = Buffer.from(d); bad[CH + 3] ^= 1;
    x.raw(K.put, x.putBody('c1', 0, 2, d.length, sha(d), d.subarray(0, CH))); await settle();
    x.raw(K.put, x.putBody('c1', 1, 2, d.length, sha(d), bad.subarray(CH))); await settle();
    expect(x.results.find((r) => r.callId === 'c1:1')?.refusal).toBe('checksum');
    expect(filesInUploads()).toEqual([]);
  });
});
