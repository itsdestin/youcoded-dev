// Does agy's real TUI run inside a PTY the way pty-worker.js runs claude, and can we read its screen and type into it?
const pty = require('/home/destin/youcoded-dev/worktrees/sessions/agy-provider-mapping/youcoded/desktop/node_modules/node-pty');
const { Terminal } = require('/home/destin/youcoded-dev/worktrees/sessions/agy-provider-mapping/youcoded/desktop/node_modules/@xterm/headless');
const term = new Terminal({ cols: 110, rows: 32, allowProposedApi: true });
const p = pty.spawn('/tmp/agy-phase0/bin/agy', ['--model', 'gemini-4-hydrogen-low'], {
  name: 'xterm-256color', cols: 110, rows: 32, cwd: '/tmp/agy-phase0/work',
  env: { ...process.env, HOME: '/tmp/agy-phase0/home', DISPLAY: '' } });
let raw = 0; p.onData(d => { raw += d.length; term.write(d); });
let exited = null; p.onExit(e => { exited = e; });
const screen = () => { const b = term.buffer.active; const out = []; for (let i = 0; i < b.length; i++) { const l = b.getLine(i); if (l) out.push(l.translateToString(true)); } return out.join('\n').replace(/\n{3,}/g, '\n\n').trim(); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await sleep(7000);
  console.log('=== after 7 s (' + raw + ' bytes) ===\n' + screen().slice(-1800));
  // answer anything modal with Enter once (trust dialog etc.), then look again
  p.write('\r'); await sleep(2500);
  console.log('\n=== after Enter ===\n' + screen().slice(-1400));
  p.write('Reply with exactly: tui-ok'); await sleep(600); p.write('\r');
  await sleep(9000);
  console.log('\n=== after typing a message ===\n' + screen().slice(-1600));
  console.log('\nexited:', JSON.stringify(exited));
  try { p.write('\x03'); await sleep(400); p.write('\x03'); await sleep(800); } catch {}
  try { p.kill(); } catch {}
  process.exit(0);
})();
