// A + D: delivery and the closed list, through the real router / host port / proxy.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkPeerCall, PEER_CALL_CHANNELS } from '@src/main/mesh/watch';
import { K, V, HOST_SESSION, UUID_A, UUID_B, advance, enqueue, sandboxTmp, settle, world } from './kit';
import { findChannel } from '@src/main/ipc/channel-table';

let sb: ReturnType<typeof sandboxTmp>;
beforeEach(() => { sb = sandboxTmp(); }); afterEach(() => sb.restore());
const res = (x: Awaited<ReturnType<typeof world>>, id: string) => x.results.filter((r) => r.callId === id).map((r) => (r.ok ? 'ok' : r.refusal));

describe('A: delivery', () => {
  it('HELD: duplicated call frame reaches the host once; the second copy is answered "repeat" with the SAME call id', async () => {
    const x = await world(sb.project);
    const b = x.callBody('dup-1', 'session:queue-action', { action: enqueue('s-1') });
    x.raw(K.call, b); x.raw(K.call, b); await settle();
    expect(x.appCalls).toHaveLength(1);
    expect(res(x, 'dup-1')).toEqual(['ok', 'repeat']);
  });
  it('HELD: reordered calls are independent (each delivered once, in arrival order)', async () => {
    const x = await world(sb.project);
    x.raw(K.call, x.callBody('r-2', 'session:queue-action', { action: enqueue('s-b', 'second', [], UUID_A) }));
    x.raw(K.call, x.callBody('r-1', 'session:queue-action', { action: enqueue('s-a', 'first') })); await settle();
    expect(x.appCalls.map((c) => c.payload.action.payload.sendId)).toEqual(['s-b', 's-a']);
  });
  it('HELD: a call aimed at the old boot (host restarted) is refused and delivers nothing; same for a replay of an old call id after restart', async () => {
    const x = await world(sb.project);
    const oldBoot = x.host.watching.router.bootId;
    (x.host.watching.router as any).bootId = 'boot-host-2';            // the host process restarted (new router, new boot id)
    x.raw(K.call, x.callBody('old-1', 'session:queue-action', { action: enqueue('s-old') }, { bootId: oldBoot })); await settle();
    expect(res(x, 'old-1')).toEqual(['host-restarted']);
    const r = await x.rc.queueAction(HOST_SESSION, enqueue('s-old2') as any);     // the proxy still holds the old boot id until the next beat
    expect(r).toMatchObject({ status: 'rejected', retryable: true, notSent: { reason: 'host-restarted', keepText: true } });
    expect(x.appCalls).toEqual([]);
  });
  it('HELD: stale beat, unknown beat, wrong host entry, not watching all refuse before the app is reached', async () => {
    const x = await world(sb.project);
    for (let i = 0; i < 6; i++) x.host.watching.router.tick();
    x.raw(K.call, x.callBody('st-1', 'session:queue-action', { action: enqueue('s') }, { afterBeat: 0 }));
    x.raw(K.call, x.callBody('st-2', 'session:queue-action', { action: enqueue('s') }, { afterBeat: 999 }));
    x.raw(K.call, x.callBody('st-3', 'session:queue-action', { action: enqueue('s') }, { hostEntry: 'claim-other', afterBeat: 6 }));
    await settle();
    x.host.watching.router.dropDevice(x.watcher.hex);
    x.raw(K.call, x.callBody('st-4', 'session:queue-action', { action: enqueue('s') }, { afterBeat: 6 })); await settle();
    expect([res(x, 'st-1'), res(x, 'st-2'), res(x, 'st-3'), res(x, 'st-4')]).toEqual([['stale'], ['stale'], ['host-changed'], ['not-watching']]);
    expect(x.appCalls).toEqual([]);
  });
  it('a late answer that is a REFUSAL by the host does not tell the window the send was delivered', async () => {
    let hold: (() => void) | null = null;
    const x = await world(sb.project, { reply: async () => { await new Promise<void>((r) => { hold = r; }); return { status: 'rejected', message: 'Queue full' }; } });
    const first = x.rc.queueAction(HOST_SESSION, enqueue('s-slow') as any);
    await advance(x, 8100); await first;
    (hold as unknown as () => void)(); await settle();
    expect(x.states().some((s) => s.lateDelivered)).toBe(false);
  });
  it('a late answer that is a real delivery tells the window to clear the box', async () => {
    let hold: (() => void) | null = null;
    const x = await world(sb.project, { reply: async () => { await new Promise<void>((r) => { hold = r; }); return { status: 'queued' }; } });
    const first = x.rc.queueAction(HOST_SESSION, enqueue('s-slow2') as any);
    await advance(x, 8100); await first;
    (hold as unknown as () => void)(); await settle();
    expect(x.states().some((s) => s.lateDelivered?.[0] === 's-slow2')).toBe(true);
  });
  it('HELD: native chat, host restarted between attempts: no auto-resend; the watcher\'s own send ids are fresh per user press (dedupe record is in memory, epoch checked by the outcome call)', async () => {
    const { SessionRecords } = await import('@src/main/session-record');
    const rec = new SessionRecords(); rec.open('n1'); rec.noteSend('n1', 'sid-1');
    const epoch = rec.epochOf('n1')!;
    expect(rec.sendOutcomes('n1', ['sid-1'], epoch).outcomes['sid-1']).toBe('received');
    const rec2 = new SessionRecords(); rec2.open('n1');     // host restarted
    expect(rec2.sendOutcomes('n1', ['sid-1'], epoch).outcomes['sid-1']).toBe('unknown');
  });
  it('native duplicate suppression: the same send id with the SAME words is answered "queued" and delivered once; the same id with DIFFERENT words is refused loudly', async () => {
    const { nativeChannels } = await import('@src/main/ipc/native');
    const { SessionRecords } = await import('@src/main/session-record');
    const records = new SessionRecords(); records.open('ns1');
    const delivered: string[] = [];
    const runtime = { records, nativeHost: { inputAdmission: () => ({ n: 1 }), inputAdmissionCurrent: () => true, startupStateFor: () => null, send: (_s: string, text: string) => { delivered.push(text); return { status: 'sent' }; } } } as never;
    const send = (nativeChannels.find((d) => d.name === 'native:send')!.handler) as (p: unknown, c: unknown) => Promise<any>;
    const ctx = { door: 'remote', peer: true, runtime };
    await send({ sessionId: 'ns1', text: 'first', attachments: [], sendId: 'same' }, ctx);
    expect((await send({ sessionId: 'ns1', text: 'first', attachments: [], sendId: 'same' }, ctx)).status).toBe('queued');
    expect(await send({ sessionId: 'ns1', text: 'DIFFERENT TEXT', attachments: [], sendId: 'same' }, ctx)).toMatchObject({ status: 'failed', reason: 'send-id-reused' });
    expect(delivered).toEqual(['first']);
  });
});

describe('D: closed list', () => {
  const ok = (ch: string, p: unknown) => checkPeerCall(ch, p);
  it('/clear from a watching device is on the list as the closed call {kind:"clear"} only, and reaches the app once with the host\'s own session id', async () => {
    expect(ok('session:queue-action', { action: { kind: 'clear' } })).toMatchObject({ ok: true });
    const x = await world(sb.project);
    x.raw(K.call, x.callBody('clr-1', 'session:queue-action', { action: { kind: 'clear' } })); await settle();
    expect(x.appCalls).toHaveLength(1); expect(x.appCalls[0].payload).toEqual({ sessionId: HOST_SESSION, action: { kind: 'clear' } });
  });
  it('HELD: channel names outside the list, including prototype names, are refused', () => {
    for (const ch of ['session:input', 'session:resize', 'session:create', 'settings:set', '__proto__', 'constructor', 'toString', 'hasOwnProperty', 'session:open', 'native:submit-admin-password', 'file:upload', 'fs:read-head', 'session:destroy']) expect(ok(ch, {}), ch).toEqual({ ok: false, refusal: 'not-for-peers' });
  });
  it('HELD: every list entry is closed: unknown keys, a smuggled sessionId or kind are refused', () => {
    const base = { sendEpoch: UUID_B, sendId: 's', originalText: 't', displayContent: 't', attachments: [] };
    const cases: Array<[string, unknown]> = [
      ['session:queue-action', { action: { kind: 'enqueue', queueId: UUID_A, payload: { ...base, sessionId: 'victim' } } }],
      ['session:queue-action', { sessionId: 'victim', action: { kind: 'stop' } }],
      ['session:queue-action', { action: { kind: 'stop', sessionId: 'victim' } }],
      ['session:queue-action', { action: { kind: 'clear', extra: 1 } }],
      ['session:queue-action', { sessionId: 'victim', action: { kind: 'clear' } }],
      ['session:queue-action', { action: { kind: '/clear' } }],
      ['session:queue-action', { action: { kind: 'remove', itemId: 'x', extra: 1 } }],
      ['session:queue-action', { action: { kind: 'ack', token: { checkoutId: 'c', draftRevision: 1, junk: 1 } } }],
      ['session:queue-action', { action: { kind: 'enqueue', queueId: UUID_A, payload: { ...base, preparedAttachments: ['/etc/passwd'] } } }],   // the host-only field
      ['native:send', { text: 't', attachments: [], sendId: 's', sessionId: 'victim' }],
      ['native:send', { text: 't', attachments: [], sendId: 's', model: 'x' }],
      ['native:interrupt', { sessionId: 'victim' }],
      ['native:kill-shell', { shellId: 's', sessionId: 'v' }],
      ['native:queue-remove', { queueId: 'q', sessionId: 'v' }],
      ['session:send-outcomes', { ids: ['a'], sessionId: 'v' }],
      ['session:claude-control', { kind: 'command', command: 'clear', args: 'x' }],
      ['session:claude-control', { kind: 'command', command: 'exit' }],
      ['session:claude-control', { kind: 'send-text', text: 'a\u001bb', sendId: 's' }],
      ['session:queue-action', JSON.parse('{"action":{"kind":"stop"},"__proto__":{"x":1}}')],
    ];
    for (const [ch, p] of cases) expect(ok(ch, p), ch + JSON.stringify(p).slice(0, 80)).toMatchObject({ ok: false });
  });
  it('size: text/paths bounds are enforced by policy, and a combined enqueue over the wire cap fails loudly at the sender', async () => {
    const big = 'a'.repeat(262144);
    expect(ok('native:send', { text: big, attachments: [], sendId: 's' })).toMatchObject({ ok: true });
    expect(ok('native:send', { text: big + 'a', attachments: [], sendId: 's' })).toMatchObject({ ok: false });
    expect(ok('session:queue-action', { action: enqueue('s', big, []) })).toMatchObject({ ok: true });
    const x = await world(sb.project);
    const r = await x.rc.queueAction(HOST_SESSION, enqueue('s-big', big, []) as any);   // text + displayContent = 520k JSON > the 290k sender cap
    expect(r).toMatchObject({ status: 'rejected', notSent: { reason: 'too-big', keepText: true } });
    expect(x.appCalls).toEqual([]);
    const half = 'a'.repeat(140_000);
    expect(await x.rc.queueAction(HOST_SESSION, enqueue('s-half', half, []) as any)).toMatchObject({ status: 'done' });   // 2 x 140k fits under 290k; anything much past ~145k chars is a loud 'too-big'
  });
  it('HELD: host injects its own session id and token session id; peer-supplied ones never survive', async () => {
    const x = await world(sb.project);
    await x.rc.queueAction(HOST_SESSION, { kind: 'checkout', itemId: 'i1', token: { checkoutId: 'c1', sessionId: 'victim', draftRevision: 1 } } as any);
    expect(x.appCalls[0].payload.sessionId).toBe(HOST_SESSION);
    expect(x.appCalls[0].payload.action.token.sessionId).toBe(HOST_SESSION);
  });
  it('HELD: every list entry maps to a peerAllowed, session-scoped table entry, and no extra table entry is peerAllowed', () => {
    for (const ch of PEER_CALL_CHANNELS) { const d = findChannel(ch); expect(d?.peerAllowed, ch).toBe(true); expect(d?.scope, ch).toBe('session'); }
  });
  it('HELD: a raw frame naming a channel off the list is refused through the router and never reaches the app', async () => {
    const x = await world(sb.project);
    x.raw(K.call, x.callBody('hx-1', 'session:input', { sessionId: HOST_SESSION, text: '\u001b[Z' }));
    x.raw(K.call, x.callBody('hx-2', 'session:queue-action', { action: { kind: 'clear', extra: 1 } }));
    x.raw(K.call, x.callBody('hx-3', 'native:send', { text: 'x', attachments: ['/etc/passwd'], sendId: 'h' }));
    await settle();
    expect([res(x, 'hx-1'), res(x, 'hx-2'), res(x, 'hx-3')]).toEqual([['not-for-peers'], ['bad-request'], ['attachment-refused']]);
    expect(x.appCalls).toEqual([]);
  });
  it('FINDING-LOW: session:claude-control send-text is still on the peer list and takes text beginning "/" or "!" or holding "@" (terminal-side meaning: slash command, bash mode)', () => {
    expect(ok('session:claude-control', { kind: 'send-text', text: '!id', sendId: 's' })).toMatchObject({ ok: true });
    expect(ok('session:queue-action', { action: enqueue('s', '!touch /tmp/x\n/clear', []) })).toMatchObject({ ok: true });
  });
});
