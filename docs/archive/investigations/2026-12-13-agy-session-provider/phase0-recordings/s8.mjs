import { start, CAPS } from './lib.mjs';
const a = start('s8'); await a.call('initialize', CAPS);
const n = await a.call('session/new', { cwd: '/tmp/agy-phase0/work', mcpServers: [] });
const sid = n.result.sessionId; await a.call('session/set_model', { sessionId: sid, modelId: 'gemini-4-hydrogen-low' });
a.setHandler(m => { if (m.method === 'session/request_permission') { console.log('ASK', m.params.toolCall?.kind, '|', m.params.toolCall?.title, '| options:', JSON.stringify(m.params.options)); return { outcome: { outcome: 'selected', optionId: m.params.options[0].optionId } }; } return { error: { code: -32601, message: 'x' } }; });
for (const t of ['Create the file /tmp/agy-phase0/outside-note.txt containing the word hi.', 'Fetch the web page https://example.com and tell me its title in three words.']) {
  const r = await a.call('session/prompt', { sessionId: sid, prompt: [{ type: 'text', text: t }] }, 90000);
  console.log('  turn ->', r.result?.stopReason ?? JSON.stringify(r.error));
}
a.close();
