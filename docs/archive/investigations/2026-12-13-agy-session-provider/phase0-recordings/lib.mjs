import { spawn } from 'node:child_process';
import fs from 'node:fs';
fs.mkdirSync('/tmp/agy-phase0/rec', { recursive: true });
fs.mkdirSync('/tmp/agy-phase0/work', { recursive: true });
export function start(tag, { args = [] } = {}) {
  const rec = fs.createWriteStream(`/tmp/agy-phase0/rec/${tag}.jsonl`);
  const p = spawn('/tmp/agy-phase0/bin/agy', ['acp', '--disable-telemetry', '--log-file', `/tmp/agy-phase0/rec/${tag}.log`, ...args], {
    cwd: '/tmp/agy-phase0/work', env: { ...process.env, HOME: '/tmp/agy-phase0/home' }, stdio: ['pipe', 'pipe', 'pipe'] });
  let buf = '', nid = 1; const pending = new Map(); const events = []; const t0 = Date.now();
  const redact = s => s.replace(/("(?:access|refresh|id)_?token"\s*:\s*")[^"]+/gi, '$1<r>');
  const log = (dir, o) => { rec.write(redact(JSON.stringify({ t: Date.now() - t0, dir, msg: o })) + '\n'); };
  let handler = null;
  p.stdout.on('data', d => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i); buf = buf.slice(i + 1); if (!l.trim()) continue;
      let m; try { m = JSON.parse(l); } catch { continue; }
      log('in', m);
      if (m.id !== undefined && m.method === undefined && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
      else if (m.method && m.id !== undefined) {
        const r = handler ? handler(m) : { error: { code: -32601, message: 'no handler' } };
        const out = { jsonrpc: '2.0', id: m.id, ...(r.error ? { error: r.error } : { result: r.result ?? r }) };
        log('out', out); p.stdin.write(JSON.stringify(out) + '\n');
      } else if (m.method) { events.push({ t: Date.now() - t0, ...m }); }
    }
  });
  p.stderr.on('data', d => log('err', String(d).slice(0, 500)));
  const call = (method, params, timeout = 120000) => new Promise(res => {
    const id = nid++; const to = setTimeout(() => { pending.delete(id); res({ timeout: true }); }, timeout);
    pending.set(id, m => { clearTimeout(to); res(m); });
    const o = { jsonrpc: '2.0', id, method, params }; log('out', o); p.stdin.write(JSON.stringify(o) + '\n');
  });
  const notify = (method, params) => { const o = { jsonrpc: '2.0', method, params }; log('out', o); p.stdin.write(JSON.stringify(o) + '\n'); };
  return { p, call, notify, events, setHandler: h => { handler = h; }, t0, close: () => { try { p.stdin.end(); } catch {} setTimeout(() => p.kill(), 1500); } };
}
export const CAPS = { protocolVersion: 1, clientInfo: { name: 'youcoded-probe', version: '0' }, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false, auth: { terminal: false } } };
export const sleep = ms => new Promise(r => setTimeout(r, ms));
