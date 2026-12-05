// Independent attacks on transcript-place.ts (pure parts): chat-id shape, rewriteSessionId fuzz, placeTranscript under kills, temp sweeping. Synthetic data, temp dirs only.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { splitChatId, rewriteSessionId, rewritingWriter, placeTranscript, findChatFile, defaultProjectFolder, PlacementRefused } from '@src/main/mesh/transcript-place';
import { FaultFs, InjectedCrash } from '@src/main/mesh/store/fault-fs';
import { realFs } from '@src/main/mesh/store/fsio';

const T = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'tk-unit-'));
const OLD = '6a3f9d20-1b4c-4e8a-b5d7-2c9e0f1a7b44'; const NEW = 'ffffffff-1b4c-4e8a-b5d7-000000000001';
const B = (s: string): Buffer => Buffer.from(s, 'utf8');

describe('A. chat id / folder name that can come from another device', () => {
  it('splitChatId refuses every traversal-shaped id', () => {
    const bad = ['claude-code:../x', 'claude-code:a/b', 'claude-code:a\\b', 'claude-code:..', 'claude-code:.hidden', 'claude-code:', 'claude-code:a\0b', 'claude-code:a b', 'claude-code:a..b', 'native:/etc/passwd',
      'other:abc', ':abc', 'claude-code:%2e%2e', 'claude-code:a\nb', 'claude-code:' + 'a'.repeat(129), 'claude-code:ａｂｃ', 'claude-code:a/../b', 'claude-code:C:\\x', 'claude-code:abc.jsonl/..'];
    for (const c of bad) expect(splitChatId(c), JSON.stringify(c)).toBeNull();
    // ids it accepts: report them (dots allowed inside)
    expect(splitChatId('claude-code:a.b-c_d')).not.toBeNull();
  });
  it('defaultProjectFolder: a hostile cwd can only produce ONE path component (cc rule always; native rule may produce "..." / names with newline / NUL)', () => {
    const cwds = ['/a/../..', '..', '.', '../..', '/', '', 'a\0b', '...', '/x\ny', '..\\..\\etc', 'C:\\Users\\..\\..', ' ', '/a/b/' + 'z'.repeat(400)];
    const out: string[] = [];
    for (const rt of ['claude-code', 'native'] as const) for (const w of cwds) {
      const f = defaultProjectFolder(rt, w);
      out.push(`${rt} ${JSON.stringify(w).slice(0, 30)} -> ${f === null ? 'null' : JSON.stringify(f).slice(0, 40) + ' len' + f.length}`);
      if (f !== null) { expect(f.includes('/') || f.includes('\\')).toBe(false); }
    }
    fs.writeFileSync(path.join(os.tmpdir(), 'tk-folders.txt'), out.join('\n'));
  });
});

describe('C. rewriteSessionId fuzz', () => {
  const only = (line: string): string => rewriteSessionId(B(line), OLD, NEW).toString('utf8');
  it('nested ids, escaped quotes, unicode, key order, whitespace', () => {
    const cases: Array<[string, string]> = [
      [`{"a":{"sessionId":"${OLD}"},"sessionId":"${OLD}","t":1}`, `{"a":{"sessionId":"${OLD}"},"sessionId":"${NEW}","t":1}`],
      [`{"sessionId":"${OLD}","a":{"sessionId":"${OLD}"}}`, `{"sessionId":"${NEW}","a":{"sessionId":"${OLD}"}}`],
      [`{"text":"\\"sessionId\\":\\"${OLD}\\"","sessionId":"${OLD}"}`, `{"text":"\\"sessionId\\":\\"${OLD}\\"","sessionId":"${NEW}"}`],
      [`{"x":"\\u00e9 ${OLD}","sessionId":"${OLD}"}`, `{"x":"\\u00e9 ${OLD}","sessionId":"${NEW}"}`],
      [`{"x":"é😀 ${OLD}","sessionId":"${OLD}"}\r`, `{"x":"é😀 ${OLD}","sessionId":"${NEW}"}\r`],
      [`{"parentSessionId":"${OLD}","sessionId":"other"}`, `{"parentSessionId":"${OLD}","sessionId":"other"}`],
      [`{"text":"${OLD}"}`, `{"text":"${OLD}"}`],
    ];
    for (const [i, o] of cases) expect(only(i), i).toBe(o);
  });
  it('FINDING-PROBE: pretty-printed top-level id ("sessionId": "...") is refused loudly (not silently skipped)', () => {
    expect(() => only(`{ "sessionId" : "${OLD}", "a": 1 }`)).toThrow();
  });
  it('FINDING-PROBE: invalid UTF-8 elsewhere in a line that carries the id: other bytes change?', () => {
    const raw = Buffer.concat([B(`{"sessionId":"${OLD}","x":"`), Buffer.from([0xff, 0xfe]), B('"}')]);
    let out: Buffer | null = null; let err = '';
    try { out = rewriteSessionId(raw, OLD, NEW); } catch (e) { err = String(e).slice(0, 80); }
    const kept = out ? out.includes(Buffer.from([0xff, 0xfe])) : null;
    fs.writeFileSync(path.join(os.tmpdir(), 'tk-utf8.txt'), `out=${out ? 'yes' : 'no'} err=${err} otherBytesKept=${kept}`);
    // report-only: records outcome
  });
  it('duplicate keys, __proto__, huge number, huge line', () => {
    const d = `{"sessionId":"${OLD}","n":12345678901234567890123,"sessionId":"${OLD}"}`; const o = only(d);
    expect(JSON.parse(o).sessionId).toBe(NEW); expect(o).toContain('12345678901234567890123');
    const p = `{"__proto__":{"sessionId":"${OLD}"},"sessionId":"${OLD}"}`; expect(only(p)).toContain(`"sessionId":"${NEW}"`);
    const huge = `{"sessionId":"${OLD}","blob":"${'x'.repeat(30_000_000)}"}`; const ho = only(huge);
    expect(ho.length).toBe(huge.length - OLD.length + NEW.length);
  });
  it('random fuzz: output equals input with exactly the top-level id swapped, or throws', () => {
    let seed = 12345; const rnd = (n: number): number => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
    const atoms = [`"${OLD}"`, '"a"', '1', 'null', '{}', `"x ${OLD} y"`, `"\\"sessionId\\":\\"${OLD}\\""`, '[1,2]', '"\\u0000"'];
    let swapped = 0, thrown = 0, same = 0;
    for (let n = 0; n < 4000; n++) {
      const keys = Array.from({ length: 1 + rnd(5) }, () => ['sessionId', 'a', 'message', 'x', 'sessionId'][rnd(5)]);
      const mk = (depth: number): string => '{' + keys.map((k) => `"${k}":${depth > 0 && rnd(3) === 0 ? mk(depth - 1) : atoms[rnd(atoms.length)]}`).join(rnd(2) ? ',' : ', ') + '}';
      const line = mk(2); const obj = JSON.parse(line);
      let out: string | null = null;
      try { out = only(line); } catch { thrown++; continue; }
      const back = JSON.parse(out);
      if (out === line) { same++; expect(obj.sessionId === OLD && line.includes(`"sessionId":"${OLD}"`)).toBe(false); continue; }
      swapped++;
      expect(back.sessionId).toBe(NEW);
      expect(JSON.stringify({ ...back, sessionId: OLD })).toBe(JSON.stringify(obj));
      // textual: differing region is exactly one id
      let i = 0; while (out[i] === line[i]) i++; expect(out.length - line.length).toBe(NEW.length - OLD.length); expect(out.slice(i + NEW.length)).toBe(line.slice(i + OLD.length));
    }
    fs.writeFileSync(path.join(os.tmpdir(), 'tk-fuzz.txt'), `swapped=${swapped} thrown=${thrown} same=${same}`);
  });
  it('rewritingWriter: chunk boundaries inside a line, CRLF, no trailing newline', async () => {
    const lines = [`{"sessionId":"${OLD}","a":1}\r\n`, `{"sessionId":"${OLD}","a":2}\n`, `\n`, `{"sessionId":"${OLD}","a":3}`];
    const whole = B(lines.join(''));
    for (let cut = 1; cut < whole.length; cut += 7) {
      const got: Buffer[] = []; const rw = rewritingWriter(async (b) => { got.push(b); }, OLD, NEW);
      await rw.write(whole.subarray(0, cut)); await rw.write(whole.subarray(cut)); await rw.end();
      expect(Buffer.concat(got).toString()).toBe(lines.join('').split(OLD).join(NEW));
    }
  });
});

describe('A. placeTranscript under kills and races', () => {
  it('kill at every file operation (torn and whole, power loss): dest is the old whole file or the new whole file, and no stray .jsonl appears', async () => {
    const outcomes = new Set<string>();
    for (const opts of [{}, { tear: true }, { powerLoss: true, shadowDir: '' }, { tear: true, powerLoss: true, shadowDir: '' }]) for (const existing of [true, false]) {
      for (let k = 1; k < 40; k++) {
        const d = T(); const dest = path.join(d, 'p', 'c.jsonl'); fs.mkdirSync(path.dirname(dest), { recursive: true });
        const oldB = B('old1\nold2\n'); const newB = B('old1\nold2\nnew3\n'.repeat(1)); if (existing) fs.writeFileSync(dest, oldB);
        const sd = path.join(d, 'shadow'); fs.mkdirSync(sd);
        const ffs = new FaultFs(k, { ...opts, ...(('shadowDir' in opts) ? { shadowDir: sd } : {}) } as never);
        let crashed = false;
        try { await placeTranscript(ffs, dest, async (w) => { await w(newB.subarray(0, 5)); await w(newB.subarray(5)); }); } catch (e) { if (!(e instanceof InjectedCrash)) throw e; crashed = true; }
        if (ffs.powerLoss) { try { await (ffs as unknown as { powerLoss(): Promise<void> }).powerLoss(); } catch { /* shim */ } }
        const list = fs.readdirSync(path.dirname(dest));
        const jsonl = list.filter((n) => n.endsWith('.jsonl'));
        expect(jsonl.every((n) => n === 'c.jsonl'), `stray jsonl ${list.join(',')} k=${k}`).toBe(true);
        if (fs.existsSync(dest)) { const got = fs.readFileSync(dest); expect([oldB.toString(), newB.toString()].includes(got.toString()), `k=${k} existing=${existing} ${JSON.stringify(opts)} got=${got.length}`).toBe(true); outcomes.add(got.length === oldB.length ? 'old' : 'new'); }
        else expect(existing, 'an existing file vanished').toBe(false);
        void crashed; fs.rmSync(d, { recursive: true, force: true });
      }
    }
    expect(outcomes.size).toBeGreaterThan(0);
  });
  it('TOCTOU: a byte appended after the last guard and before the rename is lost (inherent window; record it)', async () => {
    const d = T(); const dest = path.join(d, 'c.jsonl'); fs.writeFileSync(dest, 'l1\n');
    const sneaky = Object.create(realFs) as typeof realFs; sneaky.rename = async (a: string, b: string) => { fs.appendFileSync(b, 'APP-WROTE-THIS\n'); return realFs.rename(a, b); };
    await placeTranscript(sneaky, dest, async (w) => { await w(B('l1\nl2\n')); }, async () => null);
    fs.writeFileSync(path.join(os.tmpdir(), 'tk-toctou.txt'), `after=${JSON.stringify(fs.readFileSync(dest, 'utf8'))}`);
    expect(fs.readFileSync(dest, 'utf8')).not.toContain('APP-WROTE-THIS');   // documents the loss window
  });
  it('guard refusing leaves old file and no temp', async () => {
    const d = T(); const dest = path.join(d, 'c.jsonl'); fs.writeFileSync(dest, 'l1\n');
    await expect(placeTranscript(realFs, dest, async (w) => { await w(B('l1\nl2\n')); }, async () => 'no')).rejects.toBeInstanceOf(PlacementRefused);
    expect(fs.readdirSync(d)).toEqual(['c.jsonl']); expect(fs.readFileSync(dest, 'utf8')).toBe('l1\n');
  });
  it('feed() throwing leaves a temp that is not .jsonl; and temps of ANOTHER pid are swept (could they be a live other writer?)', async () => {
    const d = T(); const dest = path.join(d, 'c.jsonl'); fs.writeFileSync(dest, 'l1\n');
    await expect(placeTranscript(realFs, dest, async () => { throw new Error('boom'); })).rejects.toThrow('boom');
    const left = fs.readdirSync(d); expect(left.filter((n) => n.endsWith('.jsonl'))).toEqual(['c.jsonl']);
    // a user file that merely looks like a temp is deleted by the next placement
    fs.writeFileSync(path.join(d, 'c.jsonl.tmp-1-2'), 'user data'); fs.writeFileSync(path.join(d, 'c.jsonl.tmp-x'), 'keep');
    await placeTranscript(realFs, dest, async (w) => { await w(B('l1\nl2\n')); });
    expect(fs.existsSync(path.join(d, 'c.jsonl.tmp-1-2'))).toBe(false);   // documents: another process's temp-lookalike removed
    expect(fs.existsSync(path.join(d, 'c.jsonl.tmp-x'))).toBe(true);
  });
  it('dest is a symlink / directory: what happens', async () => {
    const d = T(); const tgt = path.join(d, 'target.txt'); fs.writeFileSync(tgt, 'precious\n'); const dest = path.join(d, 'c.jsonl'); fs.symlinkSync(tgt, dest);
    await placeTranscript(realFs, dest, async (w) => { await w(B('new\n')); });
    expect(fs.readFileSync(tgt, 'utf8')).toBe('precious\n');
    expect(fs.lstatSync(dest).isSymbolicLink(), 'symlink replaced by a regular file (link target untouched)').toBe(false);
    const d2 = T(); const dest2 = path.join(d2, 'c.jsonl'); fs.mkdirSync(dest2); fs.writeFileSync(path.join(dest2, 'x'), 'inside');
    await expect(placeTranscript(realFs, dest2, async (w) => { await w(B('new\n')); })).rejects.toBeTruthy();
    expect(fs.readFileSync(path.join(dest2, 'x'), 'utf8')).toBe('inside');
  });
  it('findChatFile: first match wins across project folders; odd folder names; symlinked project folder', async () => {
    const d = T(); const root = path.join(d, 'projects'); fs.mkdirSync(path.join(root, 'weird dir \u00e9'), { recursive: true });
    fs.writeFileSync(path.join(root, 'weird dir \u00e9', 'abc.jsonl'), 'x\n');
    expect(await findChatFile(realFs, [{ runtime: 'claude-code', dir: root }], 'claude-code:abc')).toContain('weird dir');
    expect(await findChatFile(realFs, [{ runtime: 'claude-code', dir: root }], 'claude-code:nope')).toBeNull();
    // two copies in two folders: only the first is considered (the other is ignored, never touched)
    fs.mkdirSync(path.join(root, 'zz')); fs.writeFileSync(path.join(root, 'zz', 'abc.jsonl'), 'y\n');
    const f = await findChatFile(realFs, [{ runtime: 'claude-code', dir: root }], 'claude-code:abc'); expect(f).toBeTruthy();
  });
});
