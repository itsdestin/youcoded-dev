import { start, CAPS, sleep } from './lib.mjs';
const a = start('s7'); await a.call('initialize', CAPS);
const n = await a.call('session/new', { cwd: '/tmp/agy-phase0/work', mcpServers: [] });
const sid = n.result.sessionId; await a.call('session/set_model', { sessionId: sid, modelId: 'gemini-4-hydrogen-low' });
let asked = 0; a.setHandler(m => { if (m.method === 'session/request_permission') { asked++; return { outcome: { outcome: 'selected', optionId: 'allow' } }; } return { error: { code: -32601, message: 'x' } }; });
const r = await a.call('session/prompt', { sessionId: sid, prompt: [{ type: 'text', text: 'Run the shell command: echo hooktest' }] }, 90000);
console.log('stop', r.result?.stopReason, '| permission asks reaching ACP client:', asked, '| session', sid);
await sleep(500); a.close();
