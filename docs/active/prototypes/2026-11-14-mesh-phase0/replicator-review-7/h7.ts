// Review-6 helpers (own). Transport = the project's in-memory world; everything else here is mine.
import * as fs from 'node:fs'; import * as nodePath from 'node:path';
import { repWorld, wireId, lineSet, type World } from './world7';
import { deriveForkId } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/fork';
export { repWorld, wireId, lineSet, deriveForkId }; export type { World };
export const KS = ['store', 'replicator', 'witness'];
export const down = async (w: World, n: string) => { await w.devs[n].rep.idle(); w.devs[n].rep.stop(); w.devs[n].link.stop(); await w.devs[n].store.close(); };
export const snap = (w: World, n: string, to: string, kinds = KS) => { fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true }); for (const k of kinds) if (fs.existsSync(nodePath.join(w.dirs[n], k))) fs.cpSync(nodePath.join(w.dirs[n], k), nodePath.join(to, k), { recursive: true }); };
export const restore = (w: World, n: string, from: string, kinds = KS) => { for (const k of kinds) { fs.rmSync(nodePath.join(w.dirs[n], k), { recursive: true, force: true }); if (fs.existsSync(nodePath.join(from, k))) fs.cpSync(nodePath.join(from, k), nodePath.join(w.dirs[n], k), { recursive: true }); }
  const lp = nodePath.join(w.dirs[n], 'store', 'LOCK'); if (fs.existsSync(lp)) fs.writeFileSync(lp, JSON.stringify({ ...JSON.parse(fs.readFileSync(lp, 'utf8')), pid: 2147483646, start: 'dead' })); };
export function dirSize(d: string): number { let n = 0; const st = [d]; while (st.length) { const x = st.pop()!; let es: fs.Dirent[]; try { es = fs.readdirSync(x, { withFileTypes: true }); } catch { continue; } for (const e of es) { const q = nodePath.join(x, e.name); if (e.isDirectory()) st.push(q); else { try { n += fs.statSync(q).size; } catch { /* gone */ } } } } return n; }
export function countDirs(d: string): number { let n = 0; const st = [d]; while (st.length) { const x = st.pop()!; let es: fs.Dirent[]; try { es = fs.readdirSync(x, { withFileTypes: true }); } catch { continue; } for (const e of es) if (e.isDirectory()) { n++; st.push(nodePath.join(x, e.name)); } } return n; }
/** device -> versions(hex8) -> {writer, token, lines text} */
export async function view(w: World, n: string) { const out: any[] = []; for (const v of w.devs[n].rep.versions()) { const d = w.devs[n].rep.describe(v)!; const st = await w.devs[n].rep.status(v); const ls = await w.readAll(n, v); out.push({ v: v.toString('hex').slice(0, 8), writer: d.writer.toString('hex').slice(0, 4), token: d.token ? String(d.token).replace(/^[0-9a-f]{32}/, 'W').slice(0, 40) : null, parent: d.parent ? d.parent.toString('hex').slice(0, 8) : null, n: ls.length, st: st.state + (st.reason ? '(' + st.reason + ')' : ''), unl: (st as any).unlistedCopies ?? 0 }); } return out; }
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
import { randomBytes } from 'node:crypto';
import { deriveRootId } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/directory';
export const CHATID = 'synthetic:chat-1';
/** root version of a chat, written by device n (product's bound directory) */
export async function createRoot(w: World, n: string, chat = CHATID): Promise<Buffer> { const nonce = randomBytes(16); const V = deriveRootId(w.setId, chat, w.ids[n].deviceId, nonce); await w.devs[n].rep.createVersion({ version: V, chatId: chat, runtime: 'claude-code', parent: null, forkLine: null, forkHash: null, token: null, nonce } as any); return V; }
/** hostile (or any) device n announces a fork of V at p and returns its id */
export async function createFork(w: World, n: string, V: Buffer, p: number, tag: string): Promise<Buffer> { const lv = await w.local(n, V); const hp = (await w.devs[n].store.hashAt(lv, 0, p)) as string; const token = w.ids[n].deviceId.toString('hex') + ':' + tag; const F = deriveForkId(V, p, hp, token); await w.devs[n].rep.createVersion({ version: F, chatId: CHATID, runtime: 'claude-code', parent: V, forkLine: p, forkHash: Buffer.from(hp, 'hex'), token } as any); return F; }
export async function viewAll(w: World, names: string[]) { for (const n of names) console.log(n, JSON.stringify(await view(w, n))); }
export const rec = (w: World, n: string) => (w.devs[n].rep as any).recoveredVersions().map((x: any) => ({ v: x.version.toString('hex').slice(0, 8), by: x.by.slice(0, 4), origin: x.origin }));
