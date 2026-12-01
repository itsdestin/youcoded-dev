// Review-8 helpers (own). Transport = the project's in-memory world (imported by path); everything else is mine.
import * as fs from 'node:fs'; import * as nodePath from 'node:path'; import { randomBytes } from 'node:crypto';
import { repWorld, wireId, lineSet, line as mkline, type World } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/tests/mesh/replicator-world';
import { deriveForkId } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/store/fork';
import { deriveRootId } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/main/mesh/replicator/directory';
export { repWorld, wireId, lineSet, mkline, deriveForkId }; export type { World };
export const KS = ['store', 'replicator', 'witness'];
export const down = async (w: World, n: string) => { await w.devs[n].rep.idle(); w.devs[n].rep.stop(); w.devs[n].link.stop(); await w.devs[n].store.close(); };
export const snap = (w: World, n: string, to: string, kinds = KS) => { fs.rmSync(to, { recursive: true, force: true }); fs.mkdirSync(to, { recursive: true }); for (const k of kinds) if (fs.existsSync(nodePath.join(w.dirs[n], k))) fs.cpSync(nodePath.join(w.dirs[n], k), nodePath.join(to, k), { recursive: true }); };
export const restore = (w: World, n: string, from: string, kinds = KS) => { for (const k of kinds) { fs.rmSync(nodePath.join(w.dirs[n], k), { recursive: true, force: true }); if (fs.existsSync(nodePath.join(from, k))) fs.cpSync(nodePath.join(from, k), nodePath.join(w.dirs[n], k), { recursive: true }); }
  const lp = nodePath.join(w.dirs[n], 'store', 'LOCK'); if (fs.existsSync(lp)) fs.writeFileSync(lp, JSON.stringify({ ...JSON.parse(fs.readFileSync(lp, 'utf8')), pid: 2147483646, start: 'dead' })); };
export function dirSize(d: string): number { let n = 0; const st = [d]; while (st.length) { const x = st.pop()!; let es: fs.Dirent[]; try { es = fs.readdirSync(x, { withFileTypes: true }); } catch { continue; } for (const e of es) { const q = nodePath.join(x, e.name); if (e.isDirectory()) st.push(q); else { try { n += fs.statSync(q).size; } catch { /* gone */ } } } } return n; }
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export const CHATID = 'synthetic:chat-1';
export async function createRoot(w: World, n: string, chat = CHATID): Promise<Buffer> { const nonce = randomBytes(16); const V = deriveRootId(w.setId, chat, w.ids[n].deviceId, nonce); await w.devs[n].rep.createVersion({ version: V, chatId: chat, runtime: 'claude-code', parent: null, forkLine: null, forkHash: null, token: null, nonce } as any); return V; }
export async function createFork(w: World, n: string, V: Buffer, p: number, tag: string): Promise<Buffer> { const lv = await w.local(n, V); const hp = (await w.devs[n].store.hashAt(lv, 0, p)) as string; const token = w.ids[n].deviceId.toString('hex') + ':' + tag; const F = deriveForkId(V, p, hp, token); await w.devs[n].rep.createVersion({ version: F, chatId: CHATID, runtime: 'claude-code', parent: V, forkLine: p, forkHash: Buffer.from(hp, 'hex'), token } as any); return F; }
export async function view(w: World, n: string) { const out: any[] = []; for (const v of w.devs[n].rep.versions()) { const d = w.devs[n].rep.describe(v)!; const st = await w.devs[n].rep.status(v); const ls = await w.readAll(n, v); out.push({ v: v.toString('hex').slice(0, 8), writer: d.writer.toString('hex').slice(0, 4), n: ls.length, st: st.state + (st.reason ? '(' + st.reason + ')' : ''), unl: (st as any).unlistedCopies ?? 0 }); } return out; }
export const unl = async (w: World, n: string) => (await (w.devs[n].rep as any).unlistedView()).map((x: any) => ({ lines: x.lines, ver: x.verified, parent: x.parent?.slice(0, 8) ?? null, copies: x.copies.length, part: x.partingPoint }));
/** Model of the REAL relay's per-connection flood limits (wecoded-marketplace/worker/src/mesh/relay-room.ts flood(); protocol.ts RATE_*): more than RATE_MAX_MESSAGES=300 messages of ANY kind (hold, pass, fetch, received...)
 *  in a rolling RATE_WINDOW_MS=10 s => the relay CLOSES the socket (4008); more than RATE_MAX_HOLDS=100 holds in 10 s => that hold is refused (over-limit; the link retries after 2 s).
 *  After a close the client reconnects with exponential backoff (modelled 1 s, 2 s, 4 s ... up to 30 s; reset after 30 s healthy). Virtual time. Returns counters. */
export function relayLimits(w: World, names: string[], o: { msgs?: number; holds?: number } = {}) {
  const stat = { closes: {} as Record<string, number>, overLimit: {} as Record<string, number> };
  for (const n of names) {
    const c: any = w.devs[n].carrier; const win: number[] = []; const hwin: number[] = []; let attempts = 0; let lastClose = -1e12;
    const count = (isHold: boolean): 'ok' | 'closed' | 'over' => {
      const now = w.clock.now(); while (win.length && now - win[0] >= 10_000) win.shift(); while (hwin.length && now - hwin[0] >= 10_000) hwin.shift();
      win.push(now);
      if (win.length > (o.msgs ?? 300)) {
        stat.closes[n] = (stat.closes[n] ?? 0) + 1; win.length = 0; hwin.length = 0;
        if (now - lastClose > 30_000) attempts = 0; lastClose = now; const delay = Math.min(30_000, 1000 * 2 ** attempts++);
        c.setOnline(false); w.clock.setTimeout(() => c.setOnline(true), delay); return 'closed';
      }
      if (isHold) { hwin.push(now); if (hwin.length > (o.holds ?? 100)) { stat.overLimit[n] = (stat.overLimit[n] ?? 0) + 1; return 'over'; } }
      return 'ok';
    };
    const pass = c.pass.bind(c); c.pass = (g: string, to: string, f: Uint8Array) => { if (!c.online) return false; return count(false) === 'closed' ? false : pass(g, to, f); };
    const hold = c.hold.bind(c); c.hold = async (...a: any[]) => { if (!c.online) throw new Error('offline'); const r = count(true); if (r === 'closed') throw new Error('offline'); if (r === 'over') throw new Error('hold refused: rate'); return hold(...a); };
    const fa = c.fetchAfter.bind(c); c.fetchAfter = async (...a: any[]) => { if (!c.online) throw new Error('offline'); if (count(false) === 'closed') throw new Error('offline'); return fa(...a); };
    const rc = c.received.bind(c); c.received = async (...a: any[]) => { if (!c.online) return; if (count(false) === 'closed') return; return rc(...a); };
  }
  return stat;
}
