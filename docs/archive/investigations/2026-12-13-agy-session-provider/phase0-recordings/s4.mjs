import { start, CAPS, sleep } from './lib.mjs';
const OLD = process.argv[2];
const cwd = '/tmp/agy-phase0/work';
const a = start('s4');
await a.call('initialize', CAPS);
const kinds = (from) => { const k = {}; for (const e of a.events.slice(from)) { const u = e.params?.update?.sessionUpdate || e.method; k[u] = (k[u] || 0) + 1; } return JSON.stringify(k); };

const l = await a.call('session/list', { cwd });
console.log('LIST', JSON.stringify(l.result?.sessions?.map(s => ({ id: s.sessionId?.slice(0, 8), title: s.title, updatedAt: s.updatedAt })) ?? l.error));

// A. resume (no replay) in a fresh process
let from = a.events.length;
const r = await a.call('session/resume', { sessionId: OLD, cwd, mcpServers: [] });
await sleep(500);
console.log('RESUME ->', JSON.stringify(r.result ? Object.keys(r.result) : r.error), '| updates:', kinds(from));
const q = await a.call('session/prompt', { sessionId: OLD, prompt: [{ type: 'text', text: 'What was the first command I asked you to run in this conversation? One short sentence.' }] }, 90000);
console.log('  after resume, recall question ->', JSON.stringify(q.result?.stopReason ?? q.error));
console.log('  answer:', a.events.filter(e => e.params?.update?.sessionUpdate === 'agent_message_chunk').slice(-3).map(e => e.params.update.content.text).join('').slice(0, 300));

// B. load (replay) as a second session handle on the same id: count what replays
const a2 = start('s4b'); await a2.call('initialize', CAPS);
const f2 = a2.events.length; const t = Date.now();
const ld = await a2.call('session/load', { sessionId: OLD, cwd, mcpServers: [] }, 60000);
const k2 = {}; for (const e of a2.events.slice(f2)) { const u = e.params?.update?.sessionUpdate || e.method; k2[u] = (k2[u] || 0) + 1; }
console.log('LOAD ->', JSON.stringify(ld.result ? Object.keys(ld.result) : ld.error), 'ms', Date.now() - t, '| replayed:', JSON.stringify(k2));
for (const e of a2.events.slice(f2)) { const u = e.params?.update; if (u && ['user_message_chunk', 'agent_message_chunk', 'tool_call'].includes(u.sessionUpdate)) console.log('   ', u.sessionUpdate, JSON.stringify(u.content?.text ?? u.title ?? '').slice(0, 90)); }

// C. RE-SEED: a brand new conversation given only a transcript as context via systemPrompt append
const a3 = start('s4c'); await a3.call('initialize', CAPS);
const seed = 'Earlier in this conversation the user asked you to run `sleep 12 && echo first-done`, and you ran it and replied FIRST SECOND. The user then asked you to run `sleep 30` and cancelled it.';
const n3 = await a3.call('session/new', { cwd, mcpServers: [], systemPrompt: { mode: 'append', content: [{ type: 'text', text: 'Conversation so far (restored from a transcript):\n' + seed }] } });
console.log('RESEED session/new with systemPrompt ->', n3.error ? JSON.stringify(n3.error) : 'ok');
if (!n3.error) {
  await a3.call('session/set_model', { sessionId: n3.result.sessionId, modelId: 'gemini-4-hydrogen-low' });
  const q3 = await a3.call('session/prompt', { sessionId: n3.result.sessionId, prompt: [{ type: 'text', text: 'What was the first command I asked you to run earlier? One short sentence.' }] }, 90000);
  console.log('  reseed answer:', a3.events.filter(e => e.params?.update?.sessionUpdate === 'agent_message_chunk').map(e => e.params.update.content.text).join('').slice(0, 300));
}
a.close(); a2.close(); a3.close();
