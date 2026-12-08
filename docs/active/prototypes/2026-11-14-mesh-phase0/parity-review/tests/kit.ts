// A copy of the world() builder in desktop/tests/mesh/watch-parity.test.ts (real devices, links, router, host port, upload code), with the host's app recording calls.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { enc, GROUP_WATCH, K, parseBody, type PeerContext } from '@src/main/mesh/watch';
import { makeHostPort } from '@src/main/mesh/watch/host-port';
import type { MeshHostApp } from '@src/main/mesh/watch/app-bridge';
import { makeMeshHostApp } from '@src/main/mesh-host-app';
import { AudienceFills } from '@src/main/audience-fill';
import { RemoteChats, bindRemoteChats } from '@src/main/mesh-remote-chats';
import { IPC } from '@src/shared/backend-contract';
import { settle, watchWorld } from '@t/mesh/watch-world';

export { settle, K, enc, parseBody, IPC, GROUP_WATCH };
export const V = 'chat-1'; export const HOST_SESSION = 'host-session-1';
export const UUID_A = '11111111-2222-4333-8444-555555555555'; export const UUID_B = '66666666-7777-4888-9999-aaaaaaaaaaaa';
export const enqueue = (sendId: string, text = 'hello', attachments: string[] = [], queueId = UUID_A) => ({ kind: 'enqueue', queueId, payload: { sendEpoch: UUID_B, sendId, originalText: text, displayContent: text, attachments } });
export const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex');
export const bytesOf = (n: number): Buffer => Buffer.from(Array.from({ length: n }, (_, i) => (i * 31 + 7) & 255));

export function sandboxTmp(): { root: string; project: string; restore(): void } {
  const saved = process.env.TMPDIR; const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'pr-world-'))); process.env.TMPDIR = root;
  const project = fs.mkdtempSync(path.join(root, 'project-'));
  return { root, project, restore: () => { bindRemoteChats(null); if (saved === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = saved; fs.rmSync(root, { recursive: true, force: true }); } };
}

export async function world(project: string, opts: { reply?: (channel: string, payload: any) => unknown | Promise<unknown>; names?: string[] } = {}) {
  const names = opts.names ?? ['host', 'watcher'];
  const w = await watchWorld(names);
  const host = w.devs.host; const watcher = w.devs.watcher;
  host.chat.hosted.set(V, 'claim-1');
  const appCalls: Array<{ channel: string; payload: any; peer: PeerContext }> = [];
  const real = makeMeshHostApp({ isLive: () => true, providerOf: () => 'claude', claudeIdOf: () => 'c', claudePairs: () => [], runtime: () => null, broadcast: () => undefined, cwdOf: () => project });
  const app: MeshHostApp = {
    sessionIdForChat: () => HOST_SESSION, chatIdForSession: () => 'claude-code:c', open: async () => ({ ok: true }),
    call: async (peer, channel, payload) => { appCalls.push({ channel, payload, peer }); return opts.reply ? opts.reply(channel, payload) : { status: 'done' }; },
    attachmentRoots: real.attachmentRoots, projectDir: real.projectDir, attachmentDenied: real.attachmentDenied, saveUpload: real.saveUpload,
  };
  const port = makeHostPort({ app: () => app, chatOfVersion: () => 'claude-code:c', hostEntryOfChat: () => host.chat.hosted.get(V) ?? null });
  host.chat.call = (peer, version, channel, payload) => port.call(peer, version, channel, payload);
  (host.chat as any).saveUpload = port.saveUpload;
  const baseOpen = host.chat.open.bind(host.chat);
  host.chat.open = async (v: string) => { const o = await baseOpen(v); return { ok: true as const, reply: { ...(o as any).reply, hostSessionId: HOST_SESSION } }; };
  const sent: Array<{ windowId: number; channel: string; args: unknown[] }> = [];
  const rc = new RemoteChats({ fills: new AudienceFills(), toWindow: (windowId, channel, args) => { sent.push({ windowId, channel, args }); }, isLocalSession: () => false, defaultWindowId: () => 7 });
  bindRemoteChats(rc);
  const proxy = watcher.watching.client.watch(host.hex, V);
  const showing = rc.show(proxy, {}); await settle(); await showing;
  const raw = (kind: string, body: any, from = watcher) => from.link.sendLive({ group: GROUP_WATCH, kind, body: enc(body), to: Buffer.from(host.hex, 'hex') });
  const callBody = (callId: string, channel: string, payload: unknown, over: Partial<{ hostEntry: string; bootId: string; afterBeat: number }> = {}) =>
    ({ callId, version: V, hostEntry: 'claim-1', bootId: host.watching.router.bootId, afterBeat: 0, channel, json: JSON.stringify(payload), ...over });
  const putBody = (uploadId: string, index: number, of: number, total: number, shaHex: string, data: Buffer, over: object = {}) =>
    ({ uploadId, version: V, hostEntry: 'claim-1', bootId: host.watching.router.bootId, afterBeat: 0, name: 'f.bin', index, of, total, sha256: shaHex, data: data.toString('base64'), ...over });
  const results: Array<{ callId: string; ok: boolean; refusal?: string; json?: string }> = [];
  const orig = watcher.watching.client.onFrame.bind(watcher.watching.client);
  watcher.watching.client.onFrame = (f) => { if (f.header.kind === K.result) results.push(parseBody(K.result, f.body) as never); return orig(f); };
  return { w, host, watcher, appCalls, rc, proxy, sent, states: () => sent.filter((s) => s.channel === IPC.SESSION_WATCH_STATE).map((s) => s.args[0] as any), raw, callBody, putBody, port, results };
}
export type World = Awaited<ReturnType<typeof world>>;
export const advance = async (x: World, ms: number) => { await x.w.clock.advance(ms); await settle(); };
export const uploadsDir = (): string => path.join(os.tmpdir(), 'claude-desktop-uploads');
export const filesInUploads = (): string[] => (fs.existsSync(uploadsDir()) ? fs.readdirSync(uploadsDir()) : []);
