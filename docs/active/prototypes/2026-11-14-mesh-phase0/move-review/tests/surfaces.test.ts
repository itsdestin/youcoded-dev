// @vitest-environment jsdom
// Opening a file a chat names: right-click on a file pill, and the main-process guard that goes by the chat a path CAME FROM.
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@src/renderer/platform', async (orig) => ({ ...(await orig() as object), getCapabilities: () => ({ openInOs: true }) }));
import { applyWatchState } from '@src/renderer/state/watch-state';
import { buildContextMenu } from '@src/renderer/components/context-menu/build-menu';
import { isWatchedOrigin } from '@src/main/ipc/session';
import { bindRemoteChats } from '@src/main/mesh-remote-chats';
import { openPathFromElement } from '@src/renderer/utils/chat-shell';

afterEach(() => { bindRemoteChats(null); document.body.innerHTML = ''; });
const pill = (chat: string | null) => {
  document.body.innerHTML = `<div ${chat ? `data-chat-session-id="${chat}"` : ''}><div class="chat-scroll"><button data-file-path="/home/x/proj/notes.md">notes.md</button></div></div>`;
  return buildContextMenu(document.querySelector('button') as HTMLElement) ?? [];
};
const ids = (m: unknown[]) => (m as Array<{ type: string; id?: string }>).filter((e) => e.type === 'item').map((e) => e.id);

describe('files a chat names', () => {
  it('the file-pill right-click menu of a WATCHED chat offers only the copy items', () => {
    applyWatchState({ sessionId: 'w1', hostDevice: 'h', version: 'v', state: 'live' });
    expect(ids(pill('w1'))).toEqual(['copy-name', 'copy-path']);
  });
  it('the menu of a chat that runs on this device still offers Open file and View in folder', () => {
    expect(ids(pill('local-1'))).toEqual(expect.arrayContaining(['open-file', 'reveal', 'copy-path']));
  });
  it('opening from an element inside a chat carries that chat to the main process; an element outside any chat carries none', async () => {
    const calls: unknown[][] = [];
    (window as unknown as { claude: unknown }).claude = { shell: { openPath: (...a: unknown[]) => { calls.push(a); return ''; } } };
    document.body.innerHTML = '<div data-chat-session-id="w1"><i id="in"></i></div><i id="out"></i>';
    await openPathFromElement(document.getElementById('in') as Element, '/p/a'); await openPathFromElement(document.getElementById('out') as Element, '/p/b');
    expect(calls).toEqual([['/p/a', 'w1'], ['/p/b']]);
  });
  it('the main process refuses by the chat a path came from, not by a window: a watched chat\'s origin is refused, others and "no chat" are not', () => {
    bindRemoteChats({ owns: (id: string) => id === 'w1' } as never);
    expect(isWatchedOrigin('w1')).toBe(true); expect(isWatchedOrigin('local-1')).toBe(false); expect(isWatchedOrigin(undefined)).toBe(false); expect(isWatchedOrigin('')).toBe(false);
  });
  it('FINDING-LOW: a request that names no chat is never refused, so a screen that forgets the origin (or a request made by hand) opens THIS device\'s file of that name', () => {
    bindRemoteChats({ owns: () => true } as never);
    expect(isWatchedOrigin(undefined)).toBe(false);
  });
});
