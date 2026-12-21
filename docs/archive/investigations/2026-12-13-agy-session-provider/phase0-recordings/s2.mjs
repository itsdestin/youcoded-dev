import { start, CAPS, sleep } from './lib.mjs';
import fs from 'node:fs';
const a = start('s2');
await a.call('initialize', CAPS);
const n = await a.call('session/new', { cwd: '/tmp/agy-phase0/work', mcpServers: [] });
const sid = n.result.sessionId;
await a.call('session/set_model', { sessionId: sid, modelId: 'gemini-4-hydrogen-low' });
const asks = [];
a.setHandler(m => {
  if (m.method === 'session/request_permission') {
    asks.push(m);
    console.log('PERMISSION REQUEST', JSON.stringify(m.params).slice(0, 1500));
    const opt = (m.params.options || []).find(o => o.kind === 'allow_once') || m.params.options?.[0];
    return { outcome: { outcome: 'selected', optionId: opt?.optionId } };
  }
  console.log('OTHER AGENT REQUEST', m.method, JSON.stringify(m.params).slice(0, 300));
  return { error: { code: -32601, message: 'unsupported' } };
});
const pr = await a.call('session/prompt', { sessionId: sid, prompt: [{ type: 'text', text: 'Create a file named hello.txt containing the single word hi, then run the shell command: cat hello.txt . Then say done.' }] }, 150000);
console.log('PROMPT result', JSON.stringify(pr).slice(0, 500));
await sleep(800);
const kinds = {}; for (const e of a.events) { const u = e.params?.update?.sessionUpdate || e.method; kinds[u] = (kinds[u] || 0) + 1; }
console.log('update kinds', JSON.stringify(kinds));
for (const e of a.events) {
  const u = e.params?.update; if (!u) continue;
  if (['tool_call', 'tool_call_update', 'agent_thought_chunk', 'agent_message_chunk', 'plan'].includes(u.sessionUpdate)) console.log(' ', e.t, JSON.stringify(u).slice(0, 900));
}
console.log('file on disk:', fs.existsSync('/tmp/agy-phase0/work/hello.txt') ? fs.readFileSync('/tmp/agy-phase0/work/hello.txt', 'utf8').trim() : 'MISSING');
a.close();
