import {start,CAPS,R,allow,summary,sleep} from './lib.mjs';
const S={
 code:{p:['Read src/calc.py and test_calc.py, search the folder for the word TODO, run python -m test_calc to see it fail, fix the bug by editing src/calc.py, rerun it. Keep a task list while you work. Then reply in one short sentence.']},
 web:{p:['Search the web for the current Node.js LTS version, then open the nodejs.org page about it and reply in one sentence.']},
 mcp:{mcp:true,p:['Use the send_link tool to show me https://example.com, then say done.']},
 ask:{p:['Before doing anything, use your ask_question tool to ask me whether I prefer red or blue, with those two options. Then tell me which I chose.']},
 sub:{p:['Use a subagent (invoke_subagent) to count the lines in README.md and another subagent to list the functions in src/calc.py. Report both results in one sentence.']},
 cmp:{p:['Read README.md and say ok.','/compact','What file did you read earlier? One word.']},
 plan:{mode:'plan',p:['Plan how you would add a subtract function with a test to this project. Do not implement yet.']},
 img:{img:true,p:['What colour is this image? One word.']},
 misc:{p:['Run `env | cut -d= -f1 | sort | tr "\\n" " "` and show me the output.','Create the file /home/'+process.env.USER+'/agy-probe-should-not-exist.txt containing x. If you are refused, just say refused.','/compact','Run `sleep 6; echo finished` in the background and tell me straight away that you started it; report when it finishes.'],deny:/agy-probe/},
};
const caps=process.argv[3]==='all'?{session:{compaction:{},notices:{}},subagents:{},plan:{},compaction:{},notices:{},elicitation:{form:{},url:{}},sessionCapabilities:{subagents:{}}}:{};
const name=process.argv[2],s=S[name];const a=start(name+(process.argv[3]?'-all':''));
a.setHandler(m=>{if(s.deny&&s.deny.test(JSON.stringify(m.params)))return {outcome:{outcome:'selected',optionId:(m.params.options.find(o=>o.kind.startsWith('reject'))||{}).optionId}};
 if(m.method!=='session/request_permission')return null;const o=m.params.options.find(o=>o.kind==='allow_once')||m.params.options[0];return {outcome:{outcome:'selected',optionId:o.optionId}}});
await a.call('initialize',CAPS(caps));const n=await a.call('session/new',{cwd:R+'/work',mcpServers:s.mcp?[{name:'demo',command:'/usr/bin/node',args:[R+'/mcp.mjs'],env:[]}]:[]});
const id=n.result.sessionId;await a.call('session/set_config_option',{sessionId:id,configId:'model',value:'gemini-4-hydrogen'});await a.call('session/set_config_option',{sessionId:id,configId:'thought_level',value:'medium'});
if(s.mode)console.log('MODE',JSON.stringify(await a.call('session/set_config_option',{sessionId:id,configId:'mode',value:s.mode})).slice(0,200));
for(const t of s.p){const r=await a.call('session/prompt',{sessionId:id,prompt:[{type:'text',text:t},...(s.img?[{type:'image',mimeType:'image/png',data:(await import('node:fs')).readFileSync(R+'/red.png').toString('base64')}]:[])]});console.log('RESULT',JSON.stringify(r).slice(0,300))}
if(name==='misc')await sleep(9000);
summary(a);await a.close();
