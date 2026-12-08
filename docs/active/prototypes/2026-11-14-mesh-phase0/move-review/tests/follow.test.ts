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
  // a hand-made timer so retries run when the test says
  const clock = () => { const q: Array<() => void> = []; return { setTimeout: (fn: () => void) => { q.push(fn); return { cancel: () => { const k = q.indexOf(fn); if (k >= 0) q.splice(k, 1); } }; }, pending: () => q.length, fire: async () => { const fn = q.shift(); fn?.(); await new Promise((r) => setTimeout(r, 5)); } }; };
  it('a session that will not end keeps the hold (messages stay refused) and is tried again; when it ends the hold is let go and the note goes', async () => {
    const { a, st } = app(); const dir = mk(); const l = lines(); const c = clock(); let fails = 2;
    const real = a.endSession; a.endSession = async (ch) => { if (fails-- > 0) throw new Error('teardown failed'); return real(ch); };
    const h = new HandOver({ dir, app: () => a, initiated: () => true, hold: l.hold, release: l.release, openWatch: async () => true, setTimeout: c.setTimeout });
    await h.learned('claude-code:h8', 'bb'.repeat(16));          // does not throw: the retry is scheduled
    expect(st.session).toBe(true); expect(l.calls).toEqual(['hold bb']); expect(c.pending()).toBe(1);
    await c.fire(); expect(st.session).toBe(true); expect(l.calls).not.toContain('release');
    await c.fire(); expect(st.session).toBe(false); expect(l.calls.at(-1)).toBe('release'); expect(fs.readdirSync(dir).filter((n) => !n.startsWith('handed-'))).toEqual([]);
    expect(c.pending()).toBe(0);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('FINDING-LOW: a session that can never end is retried for as long as the app runs and the hold is never let go: the person keeps hearing "moving, try again in a moment" and cannot move the chat again', async () => {
    const { a, st } = app(); const dir = mk(); const l = lines(); const c = clock(); a.endSession = async () => { throw new Error('never'); };
    const h = new HandOver({ dir, app: () => a, initiated: () => true, hold: l.hold, release: l.release, openWatch: async () => true, setTimeout: c.setTimeout });
    await h.learned('claude-code:h8b', 'bb'.repeat(16));
    for (let i = 0; i < 25; i++) await c.fire();
    expect(st.session).toBe(true); expect(l.calls).not.toContain('release'); expect(c.pending()).toBe(1);
    h.close(); expect(c.pending()).toBe(0);                       // only closing the mesh stops it
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('a retry for a hand-over that failed re-reads the log: if the chat came BACK to this device meanwhile the session is kept, the note and the hand-over memory go and the hold is let go', async () => {
    const { a, st } = app(); const dir = mk(); const c = clock(); const l = lines(); let fails = 1; let here = false; const real = a.endSession; a.endSession = async (ch) => { if (fails-- > 0) throw new Error('once'); return real(ch); };
    const h = new HandOver({ dir, app: () => a, initiated: () => true, hold: l.hold, release: l.release, openWatch: async () => true, setTimeout: c.setTimeout, hostIsHere: async () => here });
    await h.learned('claude-code:h8c', 'bb'.repeat(16), { record: true });
    expect(st.session).toBe(true); here = true; await h.forgetHanded('claude-code:h8c');   // the person took the chat back to this device (a real take-back clears the memory)
    await c.fire();
    expect(st.session).toBe(true); expect(st.ended).toBe(0); expect(h.handedTo('claude-code:h8c')).toBeNull(); expect(l.calls.at(-1)).toBe('release');
    expect(fs.readdirSync(dir)).toEqual([]);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('a retry whose log read FAILS neither ends the session nor lets the hold go; it looks again', async () => {
    const { a, st } = app(); const dir = mk(); const c = clock(); const l = lines(); let reads = 0; a.endSession = async () => { throw new Error('first'); };
    const h = new HandOver({ dir, app: () => a, initiated: () => true, hold: l.hold, release: l.release, openWatch: async () => true, setTimeout: c.setTimeout, hostIsHere: async () => { if (reads++ === 0) return false; throw new Error('unreadable'); } });
    await h.learned('claude-code:h8d', 'bb'.repeat(16));
    await c.fire(); await c.fire();
    expect(st.session).toBe(true); expect(l.calls).not.toContain('release'); expect(c.pending()).toBe(1);
    h.close(); fs.rmSync(dir, { recursive: true, force: true });
  });
  it('the move\'s own hand-over is not fooled by a lagging log: this device\'s copy still names it, but the handed-away memory says otherwise, so the session IS ended and the hold let go afterwards', async () => {
    const { a, st } = app(); const dir = mk(); const l = lines();
    const h = new HandOver({ dir, app: () => a, initiated: () => true, hold: l.hold, release: l.release, openWatch: async () => true, hostIsHere: async () => true /* stale local log */ });
    await h.learned('claude-code:h8e', 'bb'.repeat(16), { record: true });
    expect(st.session).toBe(false); expect(st.ended).toBe(1); expect(h.handedTo('claude-code:h8e')).toBe('bb'.repeat(16)); expect(l.calls.at(-1)).toBe('release');
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('after a restart the memory files are read before the notes: a note left by a kill is finished (session ended) even though the log copy still names this device', async () => {
    const { a, st } = app(); const dir = mk(); const broken = app(); broken.a.endSession = async () => { throw new Error('killed'); }; const c = clock();
    await new HandOver({ dir, app: () => broken.a, initiated: () => true, hold: () => undefined, release: () => undefined, openWatch: async () => true, setTimeout: c.setTimeout }).learned('claude-code:h8f', 'bb'.repeat(16), { record: true });
    const h = new HandOver({ dir, app: () => a, initiated: () => true, hold: () => undefined, release: () => undefined, openWatch: async () => true, hostIsHere: async () => true });
    await h.resume();
    expect(st.session).toBe(false); expect(h.handedTo('claude-code:h8f')).toBe('bb'.repeat(16));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('after a hand-over this device remembers the move (in memory and in a file) until its own log shows the new host: no session comes back meanwhile', async () => {
    const { a, st } = app(); const dir = mk(); const CH2 = 'claude-code:h9';
    const h = new HandOver({ dir, app: () => a, initiated: () => true, hold: () => undefined, release: () => undefined, openWatch: async () => true });
    await h.learned(CH2, 'bb'.repeat(16), { record: true }); expect(st.session).toBe(false); expect(h.handedTo(CH2)).toBe('bb'.repeat(16));
    const deps = { app: () => a, factsOf: async () => ({ cwd: '/p', runtime: 'claude', model: null, provider: null }), sessionIdOf: () => 'x', stillMine: async () => !h.handedTo(CH2) /* the local log copy still names this device */ };
    expect(await ensureRunning(deps, CH2)).toBe(false); expect(st.session).toBe(false);
    const h2 = new HandOver({ dir, app: () => a, initiated: () => true, hold: () => undefined, release: () => undefined, openWatch: async () => true });
    await h2.resume(); expect(h2.handedTo(CH2)).toBe('bb'.repeat(16));          // survives a restart
    await h2.forgetHanded(CH2); expect(h2.handedTo(CH2)).toBeNull(); expect(fs.readdirSync(dir).filter((n) => n.startsWith('handed-'))).toEqual([]);
    const h3 = new HandOver({ dir, app: () => a, initiated: () => true, hold: () => undefined, release: () => undefined, openWatch: async () => true }); await h3.resume(); expect(h3.handedTo(CH2)).toBeNull();
    expect(await ensureRunning({ ...deps, stillMine: async () => !h2.handedTo(CH2) }, CH2)).toBe(true);   // taken back / log updated: starts again
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('a damaged hand-over memory file is dropped and the log decides', async () => {
    const { a } = app(); const dir = mk(); fs.writeFileSync(path.join(dir, 'handed-' + 'a'.repeat(40) + '.json'), '{nope');
    const h = new HandOver({ dir, app: () => a, initiated: () => true, hold: () => undefined, release: () => undefined, openWatch: async () => true }); await h.resume();
    expect(fs.readdirSync(dir)).toEqual([]);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  it('a start whose facts never arrive: each caller is told failed at its own limit, and a later open JOINS that start instead of beginning another', async () => {
    const { a, st } = app(); st.session = false; let facts = 0; let starts = 0; a.startSession = async () => { starts++; st.session = true; return true; };
    const d = { app: () => a, factsOf: () => { facts++; return new Promise<never>(() => undefined); }, sessionIdOf: () => 'x', stillMine: async () => true, limitMs: 40 };
    expect(await ensureRunning(d, 'claude-code:h10')).toBe(false);
    expect(await ensureRunning(d, 'claude-code:h10')).toBe(false);
    expect(facts).toBe(1); expect(starts).toBe(0);
  });
  it('FINDING-LOW: because a later open joins the hung start, a start that never settles keeps that chat from starting on demand until the app restarts (every open is told "gone" after its limit)', async () => {
    const { a, st } = app(); st.session = false;
    await ensureRunning({ app: () => a, factsOf: () => new Promise<never>(() => undefined), sessionIdOf: () => 'x', stillMine: async () => true, limitMs: 30 }, 'claude-code:h10b');
    const later = await ensureRunning({ app: () => a, factsOf: async () => ({ cwd: '/p', runtime: 'claude', model: null, provider: null }), sessionIdOf: () => 'x', stillMine: async () => true, limitMs: 30 }, 'claude-code:h10b');
    expect(later).toBe(false); expect(st.session).toBe(false);
  });
  it('a slow but legitimate start (past the limit) is reported failed, but the session it brings up is KEPT while the chat is still this device\'s, and ended when it is not', async () => {
    for (const mineAtEnd of [true, false]) {
      const { a, st } = app(); st.session = false; let mine = true; const ch = `claude-code:h11${mineAtEnd}`;
      a.startSession = async () => { await new Promise((r) => setTimeout(r, 120)); st.session = true; mine = mineAtEnd; return true; };
      const r = await ensureRunning({ app: () => a, factsOf: async () => ({ cwd: '/p', runtime: 'claude', model: null, provider: null }), sessionIdOf: () => 'x', stillMine: async () => mine, limitMs: 30 }, ch);
      expect(r).toBe(false); await new Promise((res) => setTimeout(res, 250));
      expect(st.session).toBe(mineAtEnd);
    }
  });
  it('a second open while the slow start is still under way (past the limit) JOINS it: one start only, and the session is there when it finishes', async () => {
    const { a, st } = app(); st.session = false; let starts = 0;
    a.startSession = async () => { starts++; await new Promise((r) => setTimeout(r, 150)); st.session = true; return true; };
    const d = { app: () => a, factsOf: async () => ({ cwd: '/p', runtime: 'claude', model: null, provider: null }), sessionIdOf: () => 'x', stillMine: async () => true, limitMs: 30 };
    expect(await ensureRunning(d, 'claude-code:h12')).toBe(false);
    const second = ensureRunning(d, 'claude-code:h12'); expect(await second).toBe(false);
    await new Promise((r) => setTimeout(r, 250));
    expect(starts).toBe(1); expect(st.session).toBe(true);
    expect(await ensureRunning(d, 'claude-code:h12')).toBe(true);
  });
  it('the hand-over waits for a running start only up to the limit; after it, a session the late start brings up is ended because the chat is no longer this device\'s', async () => {
    const { a, st } = app(); st.session = false; const dir = mk(); let mine = true; let release!: () => void;
    a.startSession = async () => { await new Promise<void>((r) => { release = r; }); st.session = true; return true; };
    const started = ensureRunning({ app: () => a, factsOf: async () => ({ cwd: '/p', runtime: 'claude', model: null, provider: null }), sessionIdOf: () => 'x', stillMine: async () => mine, limitMs: 20 }, 'claude-code:h13');
    await new Promise((r) => setTimeout(r, 30)); expect(await started).toBe(false);
    mine = false;
    const h = new HandOver({ dir, app: () => a, initiated: () => true, hold: () => undefined, release: () => undefined, openWatch: async () => true });
    const learned = h.learned('claude-code:h13', 'bb'.repeat(16));
    release(); await learned; await new Promise((r) => setTimeout(r, 30));
    expect(st.session).toBe(false);
    fs.rmSync(dir, { recursive: true, force: true });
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
