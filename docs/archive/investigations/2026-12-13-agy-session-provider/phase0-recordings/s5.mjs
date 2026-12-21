import { start, CAPS } from './lib.mjs';
const cwd = '/tmp/agy-phase0/work';
const seed = 'Earlier in this conversation the user asked you to run `sleep 12 && echo first-done`, and you ran it and replied FIRST SECOND. The user then asked you to run `sleep 30` and cancelled it.';
const ask = 'What was the first command I asked you to run earlier? One short sentence.';
async function trial(name, mk) {
  const a = start('s5-' + name); await a.call('initialize', CAPS);
  const n = await a.call('session/new', mk.new(cwd));
  if (n.error) { console.log(name, 'session/new error', JSON.stringify(n.error)); a.close(); return; }
  const sid = n.result.sessionId; await a.call('session/set_model', { sessionId: sid, modelId: 'gemini-4-hydrogen-low' });
  const r = await a.call('session/prompt', { sessionId: sid, prompt: mk.prompt }, 90000);
  const text = a.events.filter(e => e.params?.update?.sessionUpdate === 'agent_message_chunk').map(e => e.params.update.content.text).join('');
  console.log(name, '->', r.result?.stopReason ?? JSON.stringify(r.error), '|', text.slice(0, 220).replace(/\n/g, ' '));
  a.close();
}
// 1. systemPrompt as the spec's shape but with a plain string content
await trial('sys-string', { new: c => ({ cwd: c, mcpServers: [], systemPrompt: { mode: 'append', content: seed } }), prompt: [{ type: 'text', text: ask }] });
// 2. systemPrompt inside _meta.antigravity
await trial('sys-meta', { new: c => ({ cwd: c, mcpServers: [], _meta: { antigravity: { systemPrompt: { append: seed } } } }), prompt: [{ type: 'text', text: ask }] });
// 3. transcript carried in the first prompt itself
await trial('first-prompt', { new: c => ({ cwd: c, mcpServers: [] }), prompt: [{ type: 'text', text: 'Context restored from an earlier conversation:\n' + seed + '\n\nNow answer: ' + ask }] });
