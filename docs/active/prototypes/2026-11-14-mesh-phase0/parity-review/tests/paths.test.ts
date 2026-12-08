// C: path validation against attachment-paths.ts + the host app's deny list + what the host does with the paths afterwards.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { attachmentAllowed, requireAttachmentsAllowed } from '@src/main/mesh/watch/attachment-paths';
import { makeMeshHostApp } from '@src/main/mesh-host-app';
import { uploadDir } from '@src/main/upload-store';
import { prepareClaudeQueueInput } from '@src/main/claude-queue-input';
import { checkPeerCall } from '@src/main/mesh/watch/policy';

let savedTmp: string | undefined; let sandbox: string; let project: string; let outside: string; let up: string;
const w = (p: string, s = 'x') => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); return p; };
beforeEach(() => {
  savedTmp = process.env.TMPDIR; sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pr-paths-'))); process.env.TMPDIR = sandbox;
  project = path.join(sandbox, 'proj'); outside = path.join(sandbox, 'outside'); fs.mkdirSync(project); fs.mkdirSync(outside);
  up = uploadDir(); fs.mkdirSync(up, { recursive: true });
});
afterEach(() => { if (savedTmp === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = savedTmp; fs.rmSync(sandbox, { recursive: true, force: true }); });
const host = (cwd: string | undefined) => makeMeshHostApp({ isLive: () => true, providerOf: () => 'claude', claudeIdOf: () => 'c', claudePairs: () => [], runtime: () => null, broadcast: () => undefined, cwdOf: () => cwd });
const roots = () => [up, project];

describe('C: traversal shapes (all should be refused)', () => {
  it('file symlink out, dir symlink out, dotdot, prefix sibling, relative, NUL, Windows shapes', async () => {
    const secret = w(path.join(outside, 'secret.txt'));
    fs.symlinkSync(secret, path.join(project, 'lnk.txt'));
    fs.symlinkSync(outside, path.join(project, 'dirlnk'));
    const sib = project + '-evil'; fs.mkdirSync(sib); const sibf = w(path.join(sib, 'f.txt'));
    const shapes = [path.join(project, 'lnk.txt'), path.join(project, 'dirlnk', 'secret.txt'), path.join(project, '..', 'outside', 'secret.txt'), sibf, 'proj/x', './x', '', 'C:\\Users\\x\\f.txt', '\\\\server\\share\\f.txt', path.join(project, 'a\0b'), secret + '/', path.join(project, 'nonexistent')];
    for (const s of shapes) expect(await attachmentAllowed(s, roots()), JSON.stringify(s)).toBe(false);
  });
  it('legit shapes: in project, in upload folder, trailing slash on a dir, double slashes, dot segments', async () => {
    const a = w(path.join(project, 'a.txt')); const b = w(path.join(up, 'b.png'));
    expect(await attachmentAllowed(a, roots())).toBe(true);
    expect(await attachmentAllowed(b, roots())).toBe(true);
    expect(await attachmentAllowed(project + '//a.txt', roots())).toBe(true);
    expect(await attachmentAllowed(project + '/./sub/../a.txt', roots())).toBe(false); // sub does not exist: realpath fails, loud refusal
  });
  it('a legit file whose name merely STARTS with two dots inside the project is accepted', async () => {
    const f = w(path.join(project, '..notes.txt'));
    expect(await attachmentAllowed(f, roots())).toBe(true);
  });
  it('a directory is refused as an "attachment" (project dir itself, upload folder): only regular files', async () => {
    expect(await attachmentAllowed(project, roots())).toBe(false);
    expect(await attachmentAllowed(up, roots())).toBe(false);
  });
});

describe('C: check-to-use gap', () => {
  it('the host hands on the RESOLVED path it checked, so a link swapped after the check cannot change where the message points', async () => {
    const inside = w(path.join(project, 'ok.txt'));
    const link = path.join(project, 'swap.txt'); fs.symlinkSync(inside, link);
    const out = await requireAttachmentsAllowed([link], roots(), host(project).attachmentDenied);
    expect(out).toEqual([fs.realpathSync(inside)]);
    const secret = w(path.join(outside, 'secret.txt'), 'TOP SECRET'); fs.unlinkSync(link); fs.symlinkSync(secret, link);   // swapped after validation
    const prepared = await prepareClaudeQueueInput({ text: 'hi', attachments: out, cwd: project });
    expect(fs.readFileSync(prepared.files[0], 'utf8')).toBe('x');
  });
  it('hard link inside the project to an outside file passes the check, and the deny list sees only the innocent name', async () => {
    const key = w(path.join(outside, 'id_rsa'), 'KEY');
    const hl = path.join(project, 'notes.txt'); fs.linkSync(key, hl);
    expect(await attachmentAllowed(hl, roots())).toBe(true);
    expect(await host(project).attachmentDenied!(fs.realpathSync(hl))).toBe(false); // needs local write access to create; LOW
  });
});

describe('C: roots that are too wide', () => {
  it('project root "/" allows any file on the machine except the deny list', async () => {
    const h = host('/');
    const r = h.attachmentRoots!('s');
    expect(r).toContain('/');
    expect(await attachmentAllowed('/etc/hostname', r)).toBe(true);
  });
  it('project root = home allows home files, minus the deny list', async () => {
    const home = os.homedir(); // sandbox HOME
    w(path.join(home, 'Documents', 'taxes.pdf')); w(path.join(home, '.ssh', 'id_rsa'));
    const h = host(home); const r = h.attachmentRoots!('s');
    expect(await attachmentAllowed(path.join(home, 'Documents', 'taxes.pdf'), r)).toBe(true);
    await expect(requireAttachmentsAllowed([path.join(home, '.ssh', 'id_rsa')], r, h.attachmentDenied)).rejects.toMatchObject({ refusal: 'attachment-refused' });
  });
  it('a project root that is a symlink: roots are resolved, so the link target becomes the allowed root (by design)', async () => {
    fs.symlinkSync(outside, path.join(sandbox, 'projlink'));
    const f = w(path.join(outside, 'x.txt'));
    expect(await attachmentAllowed(f, [path.join(sandbox, 'projlink')])).toBe(true);
  });
});

describe('C: deny list vs the app\'s other phone-read gates', () => {
  const names = ['.env', '.env.local', '.env.production', '.envrc', '.git/config', '.SSH/id_rsa', '.config/gh/hosts.yml', 'secrets/server.PEM', '.npmrc', 'id_rsa.bak', '.aws/credentials', '.bash_history', '.netrc'];
  for (const n of names) {
    it(`deny ${n} inside the project`, async () => {
      const f = w(path.join(project, n));
      const denied = await host(project).attachmentDenied!(fs.realpathSync(f));
      expect(denied, n + ' is on the deny list').toBe(true);
    });
  }
  it('the app\'s OTHER phone gate (read-binary-access isSensitivePath) also denies dotenv', async () => {
    const { isSensitivePath } = await import('@src/main/artifacts/read-binary-access');
    expect(isSensitivePath(path.join(project, '.env'))).toBe(true);
  });
});

describe('C/D: what a paired device can make the assistant read via TEXT (not attachments)', () => {
  it('an @-mention of an existing file outside the project, or on the deny list, refuses the whole message and delivers nothing; a mention of a file inside the project goes through', async () => {
    const { world, sandboxTmp: sbx, K, settle: st, enqueue: enq } = await import('./kit');
    const s2 = sbx();
    try {
      const x = await world(s2.project);
      const secret = w(path.join(s2.root, 'secret.txt'), 'S'); const env = w(path.join(s2.project, '.env'), 'K'); const okf = w(path.join(s2.project, 'ok.txt'), 'fine');
      const res = (id: string) => x.results.filter((r) => r.callId === id).map((r) => (r.ok ? 'ok' : r.refusal));
      x.raw(K.call, x.callBody('m1', 'session:queue-action', { action: enq('m-1', `look @${secret}`) }));
      x.raw(K.call, x.callBody('m2', 'session:queue-action', { action: enq('m-2', `look @${env}`) }));
      x.raw(K.call, x.callBody('m3', 'session:queue-action', { action: enq('m-3', `look @ok.txt and @${okf}`) }));
      x.raw(K.call, x.callBody('m4', 'native:send', { text: `see @${secret}`, attachments: [], sendId: 'n-1' }));
      await st(); await st();
      expect([res('m1'), res('m2'), res('m3'), res('m4')]).toEqual([['mention-refused'], ['mention-refused'], ['ok'], ['mention-refused']]);
      expect(x.appCalls.map((c) => c.payload.action?.payload?.sendId)).toEqual(['m-3']);
    } finally { s2.restore(); }
  });
  it('the same @-mention in a Claude Code message sent as plain text (the "session:claude-control" send-text) is refused and never reaches the running device; ordinary text with "@" goes through', async () => {
    const { world, sandboxTmp: sbx, K, settle: st } = await import('./kit');
    const s2 = sbx();
    try {
      const x = await world(s2.project);
      const secret = w(path.join(s2.root, 'secret.txt'), 'S');
      const res = (id: string) => x.results.filter((r) => r.callId === id).map((r) => (r.ok ? 'ok' : r.refusal));
      const send = (id: string, text: string) => x.raw(K.call, x.callBody(id, 'session:claude-control', { kind: 'send-text', text, sendId: id }));
      send('c1', `look @${secret}`);
      send('c2', 'mail me@example.com or ask @alice, see @Override and @Autowired; also @nonexistent-file.txt');
      send('c3', 'plain words');
      await st(); await st(); await st();
      expect([res('c1'), res('c2'), res('c3')]).toEqual([['mention-refused'], ['ok'], ['ok']]);
      expect(x.appCalls.map((c) => c.payload.request.text)).toHaveLength(2);
    } finally { s2.restore(); }
  });
  it('FINDING-LOW: pasting more than 64 "@" words (for example 70 lines of "@Override") as plain text is refused as a mention, although the same text typed in the chat\'s own window is not checked at all', async () => {
    const { world, sandboxTmp: sbx, K, settle: st } = await import('./kit');
    const s2 = sbx();
    try {
      const x = await world(s2.project);
      x.raw(K.call, x.callBody('big', 'session:claude-control', { kind: 'send-text', text: Array.from({ length: 70 }, () => ' @Override').join('\n'), sendId: 'big' }));
      await st(); await st(); await st();
      expect(x.results.filter((r) => r.callId === 'big').map((r) => (r.ok ? 'ok' : r.refusal))).toEqual(['mention-refused']);
    } finally { s2.restore(); }
  });
});
