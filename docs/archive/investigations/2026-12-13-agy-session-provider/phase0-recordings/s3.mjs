import { start, CAPS, sleep } from './lib.mjs';
const a = start('s3');
await a.call('initialize', CAPS);
const n = await a.call('session/new', { cwd: '/tmp/agy-phase0/work', mcpServers: [] });
const sid = n.result.sessionId;
await a.call('session/set_model', { sessionId: sid, modelId: 'gemini-4-hydrogen-low' });
a.setHandler(m => {
  if (m.method === 'session/request_permission') {
    console.log('  [ask]', m.params.toolCall?.title);
    return { outcome: { outcome: 'selected', optionId: 'allow' } };
  }
  return { error: { code: -32601, message: 'unsupported' } };
});
const show = (from) => { for (const e of a.events.slice(from)) { const u = e.params?.update; if (!u) continue;
  if (['agent_message_chunk','tool_call','current_mode_update'].includes(u.sessionUpdate) || (u.sessionUpdate==='tool_call_update'&&u.status!=='in_progress'&&u.status!=='pending'))
    console.log('   ', e.t, u.sessionUpdate, u.status||'', JSON.stringify(u.content?.text ?? u.title ?? u.rawInput ?? '').slice(0, 120)); } };

// ---- A. STEER: send a second prompt while the first is still running
console.log('A. steer: prompt 1 starts a slow command, prompt 2 sent 3 s in');
const t0 = Date.now();
const p1 = a.call('session/prompt', { sessionId: sid, prompt: [{ type: 'text', text: 'Run the shell command: sleep 12 && echo first-done . Then reply with the word FIRST.' }] }, 150000);
await sleep(3500);
console.log('  sending prompt 2 at', Date.now() - t0, 'ms');
const p2 = a.call('session/prompt', { sessionId: sid, prompt: [{ type: 'text', text: 'Also, when you reply, add the word SECOND at the end.' }] }, 150000);
const [r1, r2] = await Promise.all([p1, p2]);
console.log('  prompt1 returned', JSON.stringify(r1.result?.stopReason ?? r1.error ?? r1), '| prompt2 returned', JSON.stringify(r2.result?.stopReason ?? r2.error ?? r2), '| total ms', Date.now() - t0);
show(0);

// ---- B. CANCEL
console.log('B. cancel: start a slow command, cancel at 3 s');
const from = a.events.length;
const t1 = Date.now();
const p3 = a.call('session/prompt', { sessionId: sid, prompt: [{ type: 'text', text: 'Run the shell command: sleep 30 && echo never . Then say finished.' }] }, 150000);
await sleep(3500);
a.notify('session/cancel', { sessionId: sid });
console.log('  cancel sent at', Date.now() - t1, 'ms');
const r3 = await p3;
console.log('  prompt returned', JSON.stringify(r3.result ?? r3.error ?? r3), 'after', Date.now() - t1, 'ms');
await sleep(500);
show(from);

// ---- C. a follow-up works after cancel
const r4 = await a.call('session/prompt', { sessionId: sid, prompt: [{ type: 'text', text: 'Reply with exactly: alive' }] }, 60000);
console.log('C. after cancel:', JSON.stringify(r4.result?.stopReason ?? r4.error));
console.log('SESSION', sid);
a.close();
