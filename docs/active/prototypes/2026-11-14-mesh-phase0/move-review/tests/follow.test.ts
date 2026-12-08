// Review of mesh/move-follow.ts (HandOver, ensureRunning, withOnDemandStart), host-models.resolveChatModel, PromptAnswerer, peer policy. "FINDING" tests pass when the bug is present.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HandOver, ensureRunning, withOnDemandStart } from '@src/main/mesh/move-follow';
import type { MoveHostApp } from '@src/main/mesh/move-bridge';
import { resolveChatModel } from '@src/main/host-models';
import { PromptAnswerer } from '@src/main/mesh-prompt-answer';
import { ChatProviderRecordDamaged, ChatProviderRecords } from '@src/main/mesh/chat-provider-record';
import { checkPeerCall } from '@src/main/mesh/watch/policy';

const CHAT = 'claude-code:abc';
const mk = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pr-world-'));
function app() {
  const st = { session: true, ended: 0 };
  const a: MoveHostApp = { hasSession: () => st.session, replyRunning: () => false, endSession: async () => { st.session = false; st.ended++; return { windowId: 1 }; }, canStart: async () => null,
    startSession: async () => { st.session = true; return true; }, alwaysAllow: async () => false };
  return { a, st };
}

describe('the device being left (hand-over) and on-demand start', () => {
  const lines = () => { const calls: string[] = []; return { calls, hold: (c: string, to: string) => { calls.push(`hold ${to.slice(0, 2)}`); void c; }, release: () => { calls.push('release'); } }; };
  it('a move this device\'s own window made still ends the old session, and the window (not the hand-over) opens the other device\'s copy', async () => {
    const { a, st } = app(); const dir = mk(); const l = lines(); let opened = 0;
    const h = new HandOver({ dir, app: () => a, initiated: () => true, hold: l.hold, release: l.release, openWatch: async () => { opened++; return true; } });
    await h.learned('claude-code:h1', 'bb'.repeat(16));
    expect(st.session).toBe(false); expect(st.ended).toBe(1); expect(opened).toBe(0);
    expect(l.calls).toEqual(['hold bb', 'release']);          // new messages are refused until the session is gone
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('a move learned from the control log ends the session and opens the other device\'s copy in the window that showed it', async () => {
    const { a, st } = app(); const dir = mk(); let opened = 0;
    const h = new HandOver({ dir, app: () => a, initiated: () => false, hold: () => undefined, release: () => undefined, openWatch: async () => { opened++; return true; } });
    await h.learned('claude-code:h2', 'bb'.repeat(16));
    expect(st.session).toBe(false); expect(opened).toBe(1);
    expect(fs.readdirSync(dir)).toEqual([]);                  // the note is gone once the session ended
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('a note left by a kill is finished at the next start: the session ends and the hold is let go', async () => {
    const { a, st } = app(); const dir = mk(); const l = lines();
    const mkH = () => new HandOver({ dir, app: () => a, initiated: () => false, hold: l.hold, release: l.release, openWatch: async () => true });
    // a kill after the note was written: write the note by running a hand-over whose end fails, then "restart" with a working app
    const broken = app(); broken.a.endSession = async () => { throw new Error('killed'); };
    await new HandOver({ dir, app: () => broken.a, initiated: () => false, hold: l.hold, release: l.release, openWatch: async () => true }).learned('claude-code:h3', 'bb'.repeat(16)).catch(() => undefined);
    expect(fs.readdirSync(dir).length).toBe(1);
    st.session = true; await mkH().resume();
    expect(st.session).toBe(false); expect(fs.readdirSync(dir)).toEqual([]);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('a start already in flight when the move is learned does not bring a session up: the log is read again and the start gives up', async () => {
    const { a, st } = app(); st.session = false; const dir = mk(); let moved = false; let releaseFacts!: () => void;
    const started = ensureRunning({ app: () => a, factsOf: () => new Promise((r) => { releaseFacts = () => r({ cwd: '/p', runtime: 'claude', model: null, provider: null }); }), sessionIdOf: () => 'x', stillMine: async () => !moved }, 'claude-code:h4');
    const h = new HandOver({ dir, app: () => a, initiated: () => false, hold: () => undefined, release: () => undefined, openWatch: async () => true });
    moved = true; const learned = h.learned('claude-code:h4', 'bb'.repeat(16));   // waits for the start
    releaseFacts(); expect(await started).toBe(false); await learned;
    expect(st.session).toBe(false);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('a start that finishes AFTER the move is learned is ended at once (the second look at the log)', async () => {
    const { a, st } = app(); st.session = false; let moved = false;
    a.startSession = async () => { st.session = true; moved = true; return true; };      // the move becomes known while the session is coming up
    const ok = await ensureRunning({ app: () => a, factsOf: async () => ({ cwd: '/p', runtime: 'claude', model: null, provider: null }), sessionIdOf: () => 'x', stillMine: async () => !moved }, 'claude-code:h5');
    expect(ok).toBe(false); expect(st.session).toBe(false); expect(st.ended).toBe(1);
  });
  it('a log that cannot be read starts nothing (an unreadable log is not "mine")', async () => {
    const { a, st } = app(); st.session = false;
    const ok = await ensureRunning({ app: () => a, factsOf: async () => ({ cwd: '/p', runtime: 'claude', model: null, provider: null }), sessionIdOf: () => 'x', stillMine: async () => false }, 'claude-code:h6');
    expect(ok).toBe(false); expect(st.session).toBe(false);
  });
  it('two sends at once start ONE session', async () => {
    const { a, st } = app(); st.session = false; let n = 0; a.startSession = async () => { n++; await new Promise((r) => setTimeout(r, 20)); st.session = true; return true; };
    const d = { app: () => a, factsOf: async () => ({ cwd: '/p', runtime: 'claude', model: null, provider: null }), sessionIdOf: () => 'x', stillMine: async () => true };
    await Promise.all([ensureRunning(d, 'claude-code:h7'), ensureRunning(d, 'claude-code:h7')]); expect(n).toBe(1);
  });
  it('on-demand start is only for chats the control log says are this device\'s', async () => {
    let ensured = 0;
    const base = { hostEntryOf: () => null, open: async () => ({ ok: false as const, gone: true }), call: async () => 'x' };
    const p = withOnDemandStart(base as never, { chatOf: () => CHAT, hosted: () => null, ensure: async () => { ensured++; return true; } });
    await p.open('ab'); await p.call({} as never, 'ab', 'native:send', {}); expect(ensured).toBe(0);
  });
  it('FINDING: if ending the session FAILS, the hold is let go anyway and the old session keeps taking messages while the log names another device (the note only helps at the next start)', async () => {
    const { a, st } = app(); const dir = mk(); const l = lines(); a.endSession = async () => { throw new Error('teardown failed'); };
    const h = new HandOver({ dir, app: () => a, initiated: () => false, hold: l.hold, release: l.release, openWatch: async () => true });
    await expect(h.learned('claude-code:h8', 'bb'.repeat(16))).rejects.toThrow();
    expect(st.session).toBe(true); expect(l.calls).toEqual(['hold bb', 'release']);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('FINDING: after a hand-over nothing on this device remembers the move: while this device\'s copy of the log still names it (the other device\'s entry has not arrived), the next on-demand start brings the session back', async () => {
    const { a, st } = app(); const dir = mk();
    const h = new HandOver({ dir, app: () => a, initiated: () => true, hold: () => undefined, release: () => undefined, openWatch: async () => true });
    await h.learned('claude-code:h9', 'bb'.repeat(16)); expect(st.session).toBe(false);
    const ok = await ensureRunning({ app: () => a, factsOf: async () => ({ cwd: '/p', runtime: 'claude', model: null, provider: null }), sessionIdOf: () => 'x', stillMine: async () => true /* stale local log */ }, 'claude-code:h9');
    expect(ok).toBe(true); expect(st.session).toBe(true);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('FINDING: a start whose facts never arrive is never given up: the single-flight entry stays, so every later open or send of that chat waits on it and the hand-over of that chat waits too (no time limit anywhere)', async () => {
    const { a, st } = app(); st.session = false;
    const hung = ensureRunning({ app: () => a, factsOf: () => new Promise(() => undefined), sessionIdOf: () => 'x', stillMine: async () => true }, 'claude-code:h10');
    const later = ensureRunning({ app: () => a, factsOf: async () => ({ cwd: '/p', runtime: 'claude', model: null, provider: null }), sessionIdOf: () => 'x', stillMine: async () => true }, 'claude-code:h10');
    const outcome = await Promise.race([later, new Promise((r) => setTimeout(() => r('still waiting'), 300))]);
    expect(outcome).toBe('still waiting'); expect(hung).toBe(later); expect(st.session).toBe(false);
  });
});

describe('which model and provider an on-demand / move start uses', () => {
  const models = (native: Array<{ providerId: string; modelId: string }>) => ({ provider: 'native' as const, claudeAliases: [], native: native.map((n) => ({ ...n, label: n.modelId })), providerLabels: {}, binding: null });
  it('an assistant chat is started only on the provider it ran on', () => {
    const m = models([{ providerId: 'openrouter', modelId: 'gpt-x' }, { providerId: 'direct', modelId: 'gpt-x' }]);
    expect(resolveChatModel(m, 'native', 'gpt-x', 'direct')).toEqual({ ok: true, binding: { providerId: 'direct', modelId: 'gpt-x' } });
    expect(resolveChatModel(m, 'native', 'gpt-x', 'other').ok).toBe(false);
  });
  it('a model on ONE provider is not used when the chat\'s provider is not known or is a different one', () => {
    const m = models([{ providerId: 'openrouter', modelId: 'gpt-x' }]);
    expect(resolveChatModel(m, 'native', 'gpt-x').ok).toBe(false);
    expect(resolveChatModel(m, 'native', 'gpt-x', 'direct').ok).toBe(false);
    expect(resolveChatModel(m, 'native', 'gpt-x', 'openrouter').ok).toBe(true);
  });
  it('none, or no recorded model, is refused', () => {
    expect(resolveChatModel(models([]), 'native', 'm', 'a').ok).toBe(false);
    expect(resolveChatModel(models([{ providerId: 'a', modelId: 'm' }]), 'native', null, 'a').ok).toBe(false);
  });
});

describe('the provider record (one small file per chat)', () => {
  it('holds a provider id only, comes back as written, goes when cleared, and a damaged or renamed file is refused loudly', async () => {
    const dir = mk(); const r = new ChatProviderRecords(dir);
    expect(await r.get('native:a')).toBeNull();
    await r.set('native:a', 'openrouter'); expect(await r.get('native:a')).toBe('openrouter');
    const f = path.join(dir, fs.readdirSync(dir)[0]); expect(JSON.parse(fs.readFileSync(f, 'utf8'))).toEqual({ v: 1, chat: 'native:a', provider: 'openrouter' });
    fs.copyFileSync(f, path.join(dir, 'x'.repeat(40) + '.json'));
    await r.set('native:b', 'direct');
    // a file copied under another chat's name must not hand that chat a provider
    const bFile = fs.readdirSync(dir).map((n) => path.join(dir, n)).find((n) => JSON.parse(fs.readFileSync(n, 'utf8')).chat === 'native:b') as string;
    fs.copyFileSync(f, bFile); await expect(r.get('native:b')).rejects.toBeInstanceOf(ChatProviderRecordDamaged);
    fs.writeFileSync(f, '{nope'); await expect(r.get('native:a')).rejects.toBeInstanceOf(ChatProviderRecordDamaged);
    await r.clear('native:a'); expect(await r.get('native:a')).toBeNull();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('PromptAnswerer', () => {
  type Card = { instance?: string; buttons: Array<{ label: string; input: string }> };
  function mkAnswerer(open: { card: Card | null }) {
    const typed: string[] = [];
    const p = new PromptAnswerer({ read: () => 'Yes\nNo', write: (_s, d) => { typed.push(d); return true; }, settle: async () => undefined, now: () => 0, lock: { acquire: () => true, release: () => undefined } as never,
      promptOf: () => open.card as never, askEventOf: () => null, respond: () => true, after: (fn) => fn() });
    return { p, typed };
  }
  const buttons = [{ label: 'Yes', input: '1' }, { label: 'No', input: '2' }];
  it('an answer carries the showing it was made for, and is applied once', async () => {
    const open = { card: { instance: 'i1', buttons } as Card }; const { p, typed } = mkAnswerer(open);
    expect(await p.answer('s', 'dev', { kind: 'card', promptId: 'menu_yes_no', instance: 'i1', label: 'Yes' })).toEqual({ status: 'done' });
    expect(await p.answer('s', 'dev', { kind: 'card', promptId: 'menu_yes_no', instance: 'i1', label: 'Yes' })).toMatchObject({ status: 'refused', reason: 'already-answered' });
    expect(typed).toEqual(['1']);
  });
  it('a LATER card with the same words (same id, new showing) can be answered, and an answer made for the earlier showing is refused', async () => {
    const open = { card: { instance: 'i1', buttons } as Card }; const { p, typed } = mkAnswerer(open);
    expect(await p.answer('s', 'dev', { kind: 'card', promptId: 'menu_yes_no', instance: 'i1', label: 'Yes' })).toEqual({ status: 'done' });
    open.card = { instance: 'i2', buttons };                                   // the same-looking question comes up again
    expect(await p.answer('s', 'dev', { kind: 'card', promptId: 'menu_yes_no', instance: 'i1', label: 'No' })).toMatchObject({ status: 'refused', reason: 'already-answered' });
    expect(await p.answer('s', 'dev', { kind: 'card', promptId: 'menu_yes_no', instance: 'i2', label: 'No' })).toEqual({ status: 'done' });
    expect(typed).toEqual(['1', '2']);
  });
  it('an answer with no showing token (an older build) is refused and types nothing', async () => {
    const { p, typed } = mkAnswerer({ card: { instance: 'i1', buttons } });
    expect(await p.answer('s', 'dev', { kind: 'card', promptId: 'x', label: 'Yes' })).toMatchObject({ status: 'refused', reason: 'already-answered' }); expect(typed).toEqual([]);
  });
  it('a card whose own window answered it and then left the screen is gone for a watcher still showing it', async () => {
    const open = { card: null as Card | null }; const { p, typed } = mkAnswerer(open);
    expect(await p.answer('s', 'dev', { kind: 'card', promptId: 'menu_yes_no', instance: 'i1', label: 'No' })).toMatchObject({ status: 'refused', reason: 'already-answered' }); expect(typed).toEqual([]);
  });
  it('wrong label for the index is refused', async () => {
    const { p, typed } = mkAnswerer({ card: { instance: 'i1', buttons } });
    expect(await p.answer('s', 'dev', { kind: 'card', promptId: 'x', instance: 'i1', index: 0, label: 'No' })).toMatchObject({ reason: 'bad-choice' }); expect(typed).toEqual([]);
  });
});

describe('7. peer policy (HELD unless noted)', () => {
  const bad = (c: string, p: unknown) => expect(checkPeerCall(c, p).ok).toBe(false);
  it('mode:set / mode:cycle / models / prompt:menu close their schemas', () => {
    bad('mode:set', { setting: 'fast', value: 'on\r/exit' }); bad('mode:set', { setting: 'effort', value: 'high', x: 1 }); bad('mode:set', { setting: 'fast; /exit', value: 'on' });
    bad('mode:cycle', { sessionId: 'x' }); bad('models:available', { sessionId: 'x' }); bad('prompt:menu', { requestId: 'short' }); bad('prompt:menu', { requestId: 'a'.repeat(30), extra: 1 });
    expect(checkPeerCall('mode:set', { setting: 'effort', value: 'high' }).ok).toBe(true);
  });
  it('raw typing, move frames and unknown channels are not peer calls', () => { for (const c of ['session:input', 'mesh:move-chat', 'mesh:watch-call', 'terminal-ready', '__proto__', 'constructor']) bad(c, {}); });
  it('prompt:answer: control characters / escape in labels and feedback, extra keys, bad ids are refused', () => {
    const base = { kind: 'plan', requestId: 'a'.repeat(30), signature: 'sig' };
    bad('prompt:answer', { request: { ...base, answer: { kind: 'feedback', text: 'hi\x1b[Z' } } });
    bad('prompt:answer', { request: { ...base, answer: { kind: 'choice', number: 1, label: 'ok\x03' } } });
    bad('prompt:answer', { request: { ...base, answer: { kind: 'choice', number: 10, label: 'ok' } } });
    bad('prompt:answer', { request: { kind: 'card', promptId: 'a b', label: 'x' } });
    bad('prompt:answer', { request: { kind: 'card', promptId: 'ab', label: 'x' }, more: 1 });
    expect(checkPeerCall('prompt:answer', { request: { ...base, answer: { kind: 'feedback', text: 'line1\nline2' } } }).ok).toBe(true);
  });
  it('model switch closed: command model with free text refused', () => { bad('session:claude-control', { kind: 'command', command: 'model', args: 'opus\r/exit' }); });
});
