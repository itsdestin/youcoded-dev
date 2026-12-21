import { start, CAPS, sleep } from './lib.mjs';
const a = start('s1');
console.log('init', JSON.stringify((await a.call('initialize', CAPS)).result?.agentInfo));
const n = await a.call('session/new', { cwd: '/tmp/agy-phase0/work', mcpServers: [] });
if (n.error) { console.log('new error', JSON.stringify(n.error)); a.close(); process.exit(); }
const R = n.result; const sid = R.sessionId;
console.log('MODES', JSON.stringify(R.modes));
console.log('CONFIG', JSON.stringify(R.configOptions).slice(0, 1800));
console.log('MODELS current', JSON.stringify(R.models?.currentModelId), 'count', R.models?.availableModels?.length);
console.log('NEW _meta', JSON.stringify(R._meta));
const sm = await a.call('session/set_model', { sessionId: sid, modelId: 'gemini-4-hydrogen-low' });
console.log('set_model', JSON.stringify(sm).slice(0, 300));
const t = Date.now();
const pr = await a.call('session/prompt', { sessionId: sid, prompt: [{ type: 'text', text: 'Reply with exactly the word: pong' }] });
console.log('PROMPT result', JSON.stringify(pr).slice(0, 700), 'ms', Date.now() - t);
await sleep(1000);
const kinds = {}; for (const e of a.events) { const u = e.params?.update?.sessionUpdate || e.method; kinds[u] = (kinds[u] || 0) + 1; }
console.log('update kinds', JSON.stringify(kinds));
for (const e of a.events) {
  const u = e.params?.update;
  if (u && ['usage_update', 'session_info_update', 'agent_message_chunk', 'agent_thought_chunk', 'current_mode_update', 'config_option_update'].includes(u.sessionUpdate)) console.log(' ', e.t, JSON.stringify(u).slice(0, 450));
}
a.close();
