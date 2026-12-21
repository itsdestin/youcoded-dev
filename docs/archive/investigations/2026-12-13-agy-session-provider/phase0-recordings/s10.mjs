// Where does agy itself place the steer message in its own history? Load the s9 sessions and print the replay order.
import fs from 'node:fs';
import { start, CAPS } from './lib.mjs';
for (const tag of ['s9-tool', 's9-text']) {
  const rec = fs.readFileSync(`/tmp/agy-phase0/rec/${tag}.jsonl`, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  const sid = rec.find(r => r.dir === 'in' && r.msg?.result?.sessionId)?.msg.result.sessionId;
  const a = start('s10-' + tag); await a.call('initialize', CAPS);
  const r = await a.call('session/load', { sessionId: sid, cwd: '/tmp/agy-phase0/work', mcpServers: [] }, 60000);
  const seq = []; for (const e of a.events) { const u = e.params?.update; const k = u?.sessionUpdate; if (k === 'user_message_chunk') seq.push('USER: ' + JSON.stringify((u.content?.text || '').slice(0, 70))); else if (k === 'agent_message_chunk') { const t = (u.content?.text || '').slice(0, 40); const last = seq[seq.length - 1]; if (last && last.startsWith('AGENT')) seq[seq.length - 1] = last.replace(/ \(\d+ chunks\)$/, '') ; seq.push('AGENT: ' + JSON.stringify(t)); } else if (k === 'tool_call') seq.push('TOOL: ' + (u.title || '').slice(0, 40)); }
  console.log('==', tag, 'load ok:', !r.error, '\n' + seq.join('\n')); a.close();
}
