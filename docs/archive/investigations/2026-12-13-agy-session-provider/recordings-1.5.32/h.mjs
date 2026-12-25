import fs from 'node:fs';import {start,CAPS,R,allow,sleep} from './lib.mjs';
const which=process.argv[2];const out=`${R}/rec/hook-${which}.jsonl`;
const a=start('h-'+which,{env:which==='off'?{}:{YC_PROBE_OUT:out}});a.setHandler(allow);await a.call('initialize',CAPS());
const n=await a.call('session/new',{cwd:R+'/work',mcpServers:[]});const id=n.result.sessionId;
for(const [c,v] of [['model','gemini-4-hydrogen'],['thought_level','medium']])await a.call('session/set_config_option',{sessionId:id,configId:c,value:v});
const P={sub:['Use two subagents (invoke_subagent): one reads README.md and counts its lines, one reads src/calc.py and lists its functions. Wait for both, then report in one sentence.'],
 cmp:['Read README.md and say ok.','/compact','Search the web for the Node.js LTS version and answer in one sentence.']}[which];
for(const t of P){const t1=Date.now();const r=await a.call('session/prompt',{sessionId:id,prompt:[{type:'text',text:t}]});console.log('PROMPT',t.slice(0,30),t1,Date.now(),r.result?.stopReason)}
await sleep(500);console.log('parent',id);
const H=fs.existsSync(out)?fs.readFileSync(out,'utf8').trim().split('\n').map(JSON.parse):[];
const t0=H[0]?.at;for(const h of H)console.log('HOOK',h.at-t0,h.hookEventName,'conv',h.conversationId?.slice(0,8),'root',h.rootConversationId?.slice(0,8),h.toolCall?.name||'',JSON.stringify(h.toolCall?.args||{}).slice(0,110),h.result!==undefined?'RES '+JSON.stringify(h.result).slice(0,160):'',h.terminationReason||'',h.fullyIdle??'',h.error||'');
console.log('ACP tool ids',a.events.map(e=>e.params?.update).filter(u=>u?.sessionUpdate==='tool_call').map(u=>u.name+':'+u.toolCallId.slice(0,24)).join(' | '));
if(which==='sub'){const kids=[...new Set(H.map(h=>h.conversationId))].filter(c=>c&&c!==id);
 const l=await a.call('session/list',{cwd:R+'/work'});console.log('kids in list?',kids.map(k=>(l.result?.sessions||[]).some(s=>s.sessionId===k)));
 for(const k of kids.slice(0,1)){const b0=a.events.length;const r=await a.call('session/load',{sessionId:k,cwd:R+'/work',mcpServers:[]},30000);await sleep(500);console.log('LOAD child',JSON.stringify(r.error||'ok'),a.events.slice(b0).filter(e=>e.params?.sessionId===k).map(e=>e.params.update.sessionUpdate+':'+(e.params.update.title||e.params.update.content?.text||'').slice(0,60)).join(' | ').slice(0,900))}}
await a.close();
