// Status numbers after /clear follow.
import { afterEach, describe, expect, it } from 'vitest';
import { AudienceFills } from '@src/main/audience-fill';
import { RemoteChats, bindRemoteChats } from '@src/main/mesh-remote-chats';
import { settle, watchWorld } from '@t/mesh/watch-world';
afterEach(() => bindRemoteChats(null));
describe('9. status push', () => {
  it('after /clear the window follows to the new conversation and shows none of the OLD conversation\'s numbers until the host pushes new ones', async () => {
    const w = await watchWorld(['host', 'watcher']); const host = w.devs.host; const watcher = w.devs.watcher;
    for (const v of ['chat-1', 'chat-2']) host.chat.hosted.set(v, 'claim-' + v);
    const baseOpen = host.chat.open.bind(host.chat);
    host.chat.open = async (v: string) => { const o = await baseOpen(v); return { ok: true as const, reply: { ...(o as any).reply, hostSessionId: 'hs1' } }; };
    host.chat.onCall = (c) => (c.channel === 'session:claude-control' ? { status: 'accepted', follow: { version: 'chat-2' } } : { accepted: true });
    const rc = new RemoteChats({ fills: new AudienceFills(), toWindow: () => undefined, isLocalSession: () => false, defaultWindowId: () => 7, watchChat: (h, v) => watcher.watching.client.watch(h, v), followFillMs: 3000 });
    bindRemoteChats(rc);
    const showing = rc.show(watcher.watching.client.watch(host.hex, 'chat-1'), {}); await settle(); await showing;
    host.watching.router.pushStatus('chat-1', { contextPercent: 83, gitBranch: 'old', sessionStats: null, usage: null, chatgptUsage: null }); await settle();
    expect(rc.stateOf('hs1')?.status).toMatchObject({ contextPercent: 83 });
    const r = rc.control('hs1', { kind: 'command', command: 'clear' } as never); await settle(); await settle(); await r;
    expect(rc.stateOf('hs1')?.version).toBe('chat-2');                       // followed
    expect(rc.stateOf('hs1')?.status ?? null).toBeNull();                    // ...and the old conversation's number is gone
    host.watching.router.pushStatus('chat-2', { contextPercent: 5, gitBranch: 'new', sessionStats: null, usage: null, chatgptUsage: null }); await settle();
    expect(rc.stateOf('hs1')?.status).toMatchObject({ contextPercent: 5 });   // the new conversation's own numbers are shown when they arrive
  });
});
