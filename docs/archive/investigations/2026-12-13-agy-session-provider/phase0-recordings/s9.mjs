// Timing: when does agy ANSWER a mid-turn session/prompt, relative to the running turn and to what it streams?
import { start, CAPS, sleep } from './lib.mjs';
const scenario = process.argv[2] || 'tool';
const a = start('s9-' + scenario); await a.call('initialize', CAPS);
const n = await a.call('session/new', { cwd: '/tmp/agy-phase0/work', mcpServers: [] });
const sid = n.result.sessionId; await a.call('session/set_model', { sessionId: sid, modelId: 'gemini-4-hydrogen-low' });
const T0 = Date.now(); const now = () => Date.now() - T0;
const log = []; const mark = (what) => { log.push([now(), what]); };
a.setHandler(m => { if (m.method === 'session/request_permission') { mark('permission ask -> allow'); return { outcome: { outcome: 'selected', optionId: 'allow' } }; } return { error: { code: -32601, message: 'x' } }; });
// observe streamed updates as they arrive
let seen = 0;
const watch = setInterval(() => { for (; seen < a.events.length; seen++) { const e = a.events[seen]; const u = e.params?.update; const k = u?.sessionUpdate; if (!k || k === 'usage_update' || k === 'available_commands_update' || k === 'config_option_update') continue; const txt = u.content?.text ? ' ' + JSON.stringify(u.content.text.slice(0, 60)) : (u.title ? ' ' + u.title.slice(0, 50) : ''); mark('update ' + k + txt); } }, 20);
const first = scenario === 'tool'
  ? 'Run the shell command `sleep 14 && echo first-done`, wait for it, then write one sentence saying it finished.'
  : 'Write a numbered list of 40 short facts about octopuses, one per line, no tools.';
const steerAt = scenario === 'tool' ? 5000 : 2500;
const steerText = 'IMPORTANT CORRECTION: end your final message with the exact word PINEAPPLE.';
mark('send prompt 1');
const p1 = a.call('session/prompt', { sessionId: sid, prompt: [{ type: 'text', text: first }] }, 150000).then(r => { mark('prompt 1 ANSWERED stop=' + r.result?.stopReason); return r; });
await sleep(steerAt);
mark('send STEER (prompt 2)');
const p2 = a.call('session/prompt', { sessionId: sid, prompt: [{ type: 'text', text: steerText }] }, 150000).then(r => { mark('prompt 2 (steer) ANSWERED stop=' + (r.result?.stopReason ?? JSON.stringify(r.error))); return r; });
await Promise.all([p1, p2]); await sleep(600); clearInterval(watch);
for (; seen < a.events.length; seen++) { const u = a.events[seen].params?.update; if (u?.sessionUpdate === 'agent_message_chunk') mark('update agent_message_chunk ' + JSON.stringify((u.content?.text || '').slice(0, 60))); }
log.sort((x, y) => x[0] - y[0]);
const lines = log.map(([t, w]) => String(t).padStart(6) + ' ms  ' + w);
// collapse runs of agent_message_chunk to keep it readable
const out = []; let run = 0, first_t = 0, last_t = 0;
for (const l of lines) { if (l.includes('agent_message_chunk')) { if (!run) first_t = l; run++; last_t = l; } else { if (run) { out.push(first_t + (run > 1 ? '   (+' + (run - 1) + ' more chunks, last at ' + last_t.trim().split(' ')[0] + ' ms)' : '')); run = 0; } out.push(l); } }
if (run) out.push(first_t + (run > 1 ? '   (+' + (run - 1) + ' more chunks, last at ' + last_t.trim().split(' ')[0] + ' ms)' : ''));
console.log('SCENARIO', scenario); console.log(out.join('\n'));
const all = a.events.filter(e => e.params?.update?.sessionUpdate === 'agent_message_chunk').map(e => e.params.update.content?.text || '').join('');
console.log('reply mentions PINEAPPLE:', /PINEAPPLE/i.test(all), '| reply tail:', JSON.stringify(all.slice(-80)));
a.close();
